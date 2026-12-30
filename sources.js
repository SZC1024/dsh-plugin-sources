import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'coverage', '.vscode', '.idea'])
const RUNTIME_EXT_RE = /\.(?:[cm]?js|[cm]?ts|tsx|jsx|json|ya?ml|css|svg)$/i
const FULL_COMMIT_RE = /^[0-9a-f]{40}$/i
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/
const GITHUB_OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

const execFileAsync = promisify(execFile)

/**
 * Parse a SemVer string into comparable components, or `null` if invalid.
 *
 * @param {string | null | undefined} raw
 * @returns {{ major: number, minor: number, patch: number, prerelease: Array<number | string>, normalized: string } | null}
 */
export function parseSemver(raw) {
  if (typeof raw !== 'string') return null
  const m = SEMVER_RE.exec(raw.trim())
  if (!m) return null
  const major = Number(m[1])
  const minor = Number(m[2])
  const patch = Number(m[3])
  const preRaw = m[4]
  const prerelease = preRaw
    ? preRaw.split('.').map(part => (/^\d+$/.test(part) ? Number(part) : part))
    : []
  const normalized = `${major}.${minor}.${patch}${preRaw ? `-${preRaw}` : ''}`
  return { major, minor, patch, prerelease, normalized }
}

/**
 * Compare two SemVer strings according to SemVer 2.0.0 precedence.
 * Returns >0 when `a > b`, <0 when `a < b`, 0 when equal, or `null` if either is invalid.
 *
 * @param {string | null | undefined} a
 * @param {string | null | undefined} b
 * @returns {number | null}
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null
  if (pa.major !== pb.major) return pa.major - pb.major
  if (pa.minor !== pb.minor) return pa.minor - pb.minor
  if (pa.patch !== pb.patch) return pa.patch - pb.patch
  const aPre = pa.prerelease
  const bPre = pb.prerelease
  if (aPre.length === 0 && bPre.length === 0) return 0
  if (aPre.length === 0) return 1
  if (bPre.length === 0) return -1
  const len = Math.max(aPre.length, bPre.length)
  for (let i = 0; i < len; i++) {
    if (i >= aPre.length) return -1
    if (i >= bPre.length) return 1
    const ai = aPre[i]
    const bi = bPre[i]
    if (ai === bi) continue
    const aNum = typeof ai === 'number'
    const bNum = typeof bi === 'number'
    if (aNum && bNum) return ai - bi
    if (aNum) return -1
    if (bNum) return 1
    return String(ai) < String(bi) ? -1 : 1
  }
  return 0
}

/**
 * Validate and normalize user-provided GitHub owner handles (accepts array or
 * comma/semicolon/whitespace-separated text, including Chinese commas, `@user`,
 * and pasted `https://github.com/<owner>` URLs). Returns `{ ok: false, invalid }`
 * when any token cannot be parsed as a valid GitHub handle so invalid input never
 * silently wipes existing configuration.
 *
 * @param {unknown} raw
 * @returns {{ ok: true, owners: string[] } | { ok: false, invalid: string[] }}
 */
export function parseOwnersInput(raw) {
  let tokens
  if (Array.isArray(raw)) {
    tokens = raw.filter(v => typeof v === 'string').flatMap(v => v.split(/[\s,，;；]+/))
  } else if (typeof raw === 'string') {
    tokens = raw.split(/[\s,，;；]+/)
  } else {
    return { ok: false, invalid: [String(raw)] }
  }

  const seen = new Set()
  const owners = []
  const invalid = []

  for (const rawToken of tokens) {
    const trimmed = rawToken.trim()
    if (!trimmed) continue

    let candidate = trimmed.replace(/^@+/, '')
    const urlMatch = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)(?:\/.*)?$/i.exec(candidate)
    if (urlMatch) {
      candidate = urlMatch[1]
    } else if (/^github:/i.test(candidate)) {
      const ghRef = parseGitHubRef(candidate)
      if (ghRef) candidate = ghRef.owner
    }

    if (!GITHUB_OWNER_RE.test(candidate) || candidate.includes('--') || candidate.endsWith('-')) {
      invalid.push(trimmed)
      continue
    }

    const lower = candidate.toLowerCase()
    if (seen.has(lower)) continue
    seen.add(lower)
    owners.push(candidate)
  }

  if (invalid.length > 0) {
    return { ok: false, invalid }
  }
  return { ok: true, owners }
}

/**
 * Compute a lightweight fingerprint (mtime + size) across a local plugin's
 * runtime/manifest files so we can detect whether disk files actually changed
 * since the plugin was last loaded/reloaded.
 *
 * @param {string | null | undefined} dir
 * @param {number} [maxDepth=4]
 * @returns {string | null}
 */
export function computeLocalDirFingerprint(dir, maxDepth = 4) {
  if (typeof dir !== 'string' || !dir || !existsSync(dir)) return null
  const entries = []

  function walk(current, rel, depth) {
    if (depth > maxDepth) return
    let items
    try {
      items = readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of items) {
      if (IGNORED_DIRS.has(entry.name)) continue
      const full = join(current, entry.name)
      const relPath = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        walk(full, relPath, depth + 1)
      } else if (entry.isFile() && RUNTIME_EXT_RE.test(entry.name)) {
        try {
          const st = statSync(full)
          entries.push(`${relPath}:${st.size}:${Math.trunc(st.mtimeMs)}`)
        } catch {
          // ignore transient/unreadable file
        }
      }
    }
  }

  walk(dir, '', 0)
  entries.sort()
  return entries.join('|')
}

/**
 * Strip HTTP(S) basic-auth credentials (`user:pass@`) from a URL or spec string
 * before exposing it to the client.
 *
 * @param {string | undefined | null} raw
 * @returns {string | null}
 */
export function sanitizeSpec(raw) {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null
  return text.replace(/(https?:\/\/)([^@/\s]+)@/gi, '$1')
}

/**
 * Parse a GitHub repository reference from a repository URL, git spec, or homepage URL.
 * Supports:
 *   - github:owner/repo(#ref)
 *   - https://github.com/owner/repo(.git)(/tree/...)
 *   - git+https://github.com/owner/repo.git
 *   - git@github.com:owner/repo.git
 *   - ssh://git@github.com/owner/repo.git
 *
 * @param {string | undefined | null} raw
 * @returns {{ owner: string, repo: string, slug: string, url: string } | null}
 */
export function parseGitHubRef(raw) {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null

  const patterns = [
    /^github:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:#.*|\/.*)?$/i,
    /^(?:git\+)?https?:\/\/(?:[^@/\s]+@)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/i,
    /^(?:git\+)?ssh:\/\/(?:[^@/\s]+@)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/i,
    /^git@github\.com:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/i,
  ]

  for (const re of patterns) {
    const match = re.exec(text)
    if (match) {
      const owner = match[1]
      const repo = match[2].replace(/\.git$/i, '')
      if (owner && repo) {
        return {
          owner,
          repo,
          slug: `${owner}/${repo}`,
          url: `https://github.com/${owner}/${repo}`,
        }
      }
    }
  }
  return null
}

/**
 * Extract optional `#ref` and `path:<subdir>` parameters from a Git install spec.
 *
 * @param {string | undefined | null} spec
 * @returns {{ ref: string | null, commit: string | null, subpath: string | null }}
 */
export function parseGitSpecFragment(spec) {
  if (typeof spec !== 'string') return { ref: null, commit: null, subpath: null }
  const hashIdx = spec.indexOf('#')
  if (hashIdx === -1) return { ref: null, commit: null, subpath: null }
  const parts = spec.slice(hashIdx + 1).split('&').map(s => s.trim()).filter(Boolean)
  let subpath = null
  let ref = null
  for (const part of parts) {
    if (part.startsWith('path:')) {
      const cleaned = part.slice('path:'.length).replace(/^\/+|\/+$/g, '')
      if (cleaned) subpath = cleaned
    } else if (!part.startsWith('semver:')) {
      ref = part
    }
  }
  const commit = ref && FULL_COMMIT_RE.test(ref) ? ref.toLowerCase() : null
  return { ref, commit, subpath }
}

/**
 * Parse the Git smart-HTTP `info/refs?service=git-upload-pack` pkt-line payload
 * using UTF-8 byte lengths (per Git pkt-line spec, so non-ASCII branch/tag names
 * never desynchronize framing).
 *
 * @param {string | Uint8Array | Buffer} body
 * @returns {{
 *   valid: boolean,
 *   headCommit: string | null,
 *   defaultBranch: string | null,
 *   tags: Array<{ tag: string, commit: string, version: string, prerelease: boolean }>,
 * }}
 */
export function parseGitUploadPackRefs(body) {
  let valid = false
  let headCommit = null
  let defaultBranch = null
  /** @type {Map<string, string>} */
  const rawTags = new Map()
  /** @type {Map<string, string>} */
  const peeledTags = new Map()

  if (!body || (typeof body !== 'string' && !(body instanceof Uint8Array))) {
    return { valid, headCommit, defaultBranch, tags: [] }
  }

  const buf = typeof body === 'string' ? Buffer.from(body, 'utf8') : Buffer.from(body.buffer, body.byteOffset, body.byteLength)

  let offset = 0
  while (offset + 4 <= buf.length) {
    const lenHex = buf.subarray(offset, offset + 4).toString('ascii')
    if (!/^[0-9a-f]{4}$/i.test(lenHex)) break
    const len = Number.parseInt(lenHex, 16)
    if (len <= 2) {
      // 0000 flush-pkt, 0001 delim-pkt, 0002 response-end-pkt
      offset += 4
      continue
    }
    if (len < 4 || offset + len > buf.length) break
    const line = buf.subarray(offset + 4, offset + len).toString('utf8').replace(/\r?\n$/, '')
    offset += len

    if (line.startsWith('# service=git-upload-pack')) {
      valid = true
      continue
    }
    if (line.startsWith('#')) continue

    const nulIdx = line.indexOf('\0')
    const refPart = nulIdx === -1 ? line : line.slice(0, nulIdx)
    const capsPart = nulIdx === -1 ? '' : line.slice(nulIdx + 1)

    const spIdx = refPart.indexOf(' ')
    if (spIdx === -1) continue
    const sha = refPart.slice(0, spIdx).trim()
    const refName = refPart.slice(spIdx + 1).trim()
    if (!FULL_COMMIT_RE.test(sha)) continue
    valid = true

    if (refName === 'HEAD') {
      headCommit = sha.toLowerCase()
      const sym = /\bsymref=HEAD:refs\/heads\/([^\s]+)/.exec(capsPart)
      if (sym) defaultBranch = sym[1]
    } else if (refName.startsWith('refs/tags/')) {
      const rest = refName.slice('refs/tags/'.length)
      if (rest.endsWith('^{}')) {
        peeledTags.set(rest.slice(0, -3), sha.toLowerCase())
      } else {
        rawTags.set(rest, sha.toLowerCase())
      }
    }
  }

  const tags = []
  for (const [tag, sha] of rawTags.entries()) {
    const parsed = parseSemver(tag)
    if (!parsed) continue
    tags.push({
      tag,
      commit: peeledTags.get(tag) ?? sha,
      version: parsed.normalized,
      prerelease: parsed.prerelease.length > 0,
    })
  }
  // Newest SemVer first
  tags.sort((a, b) => (compareSemver(b.version, a.version) ?? 0))

  return { valid, headCommit, defaultBranch, tags }
}

/**
 * Inspect a public GitHub repository for updates using Git smart-HTTP
 * (`info/refs?service=git-upload-pack`, no GitHub REST API rate limit) plus
 * `raw.githubusercontent.com` `package.json` inspection for untagged or
 * monorepo-subpath plugins.
 *
 * @param {{
 *   slug: string,
 *   installedVersion: string | null,
 *   installedCommit?: string | null,
 *   sourceSpec?: string | null,
 *   subpath?: string | null,
 *   localPath?: string | null,
 * }} target
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   isCommitAncestorImpl?: (dir: string, commitSha: string) => Promise<boolean>,
 * }} [options]
 * @returns {Promise<{
 *   status: 'available' | 'latest' | 'refused',
 *   latestVersion: string | null,
 *   latestTag: string | null,
 *   latestCommit: string | null,
 *   targetSpec: string | null,
 *   isCommitUpdate: boolean,
 *   reason: string | null,
 * }>}
 */
export async function checkGitHubUpdate(target, options = {}) {
  const fetchFn = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 12000

  const refused = reason => ({
    status: 'refused',
    latestVersion: null,
    latestTag: null,
    latestCommit: null,
    targetSpec: null,
    isCommitUpdate: false,
    reason,
  })

  if (!target || typeof target.slug !== 'string' || !target.slug.includes('/')) {
    return refused('Invalid GitHub repository slug')
  }
  if (typeof fetchFn !== 'function') {
    return refused('fetch unavailable')
  }

  const { slug, installedVersion, subpath = null } = target
  const normInstalledCommit = typeof target.installedCommit === 'string' && FULL_COMMIT_RE.test(target.installedCommit.trim())
    ? target.installedCommit.trim().toLowerCase()
    : null
  const localPath = typeof target.localPath === 'string' && target.localPath.trim() ? target.localPath.trim() : null
  const isCommitAncestorFn = typeof options.isCommitAncestorImpl === 'function'
    ? options.isCommitAncestorImpl
    : isLocalGitCommitAncestor
  const includePrerelease = Boolean(installedVersion && installedVersion.includes('-'))

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const refsUrl = `https://github.com/${slug}.git/info/refs?service=git-upload-pack`
    const res = await fetchFn(refsUrl, {
      method: 'GET',
      headers: {
        'user-agent': 'git/2.40.0',
        'accept': '*/*',
      },
      signal: controller.signal,
    })
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return refused(`Private repository or authentication required (HTTP ${res.status})`)
      }
      if (res.status === 404) {
        return refused('Repository not found or private (HTTP 404)')
      }
      return refused(`GitHub HTTP ${res.status}`)
    }

    const rawBytes = new Uint8Array(await res.arrayBuffer())
    const { valid, headCommit, tags } = parseGitUploadPackRefs(rawBytes)
    if (!valid || (!headCommit && tags.length === 0)) {
      return refused('Unexpected response from GitHub (check network or proxy)')
    }

    const buildPinnedSpec = (commitSha) => {
      const pathPart = subpath ? `&path:${subpath}` : ''
      return `github:${slug}#${commitSha}${pathPart}`
    }

    // Strategy 1: For root-level repos (no monorepo `path:`), compare SemVer tags against `installedVersion`.
    const eligibleTags = subpath ? [] : tags.filter(t => includePrerelease || !t.prerelease)
    if (eligibleTags.length > 0 && installedVersion) {
      const newest = eligibleTags[0]
      const cmp = compareSemver(newest.version, installedVersion)
      if (cmp !== null && cmp > 0) {
        return {
          status: 'available',
          latestVersion: newest.version,
          latestTag: newest.tag,
          latestCommit: newest.commit,
          targetSpec: buildPinnedSpec(newest.commit),
          isCommitUpdate: false,
          reason: null,
        }
      }
      if (headCommit && normInstalledCommit && headCommit === normInstalledCommit) {
        return {
          status: 'latest',
          latestVersion: newest.version,
          latestTag: newest.tag,
          latestCommit: newest.commit,
          targetSpec: null,
          isCommitUpdate: false,
          reason: null,
        }
      }
      if (!headCommit || headCommit === newest.commit) {
        return {
          status: 'latest',
          latestVersion: newest.version,
          latestTag: newest.tag,
          latestCommit: newest.commit,
          targetSpec: null,
          isCommitUpdate: false,
          reason: null,
        }
      }
    }

    // Strategy 2: Check HEAD's package.json (handles monorepo subpaths, untagged repos, or post-tag bumps on main).
    if (headCommit) {
      if (normInstalledCommit && headCommit === normInstalledCommit) {
        return {
          status: 'latest',
          latestVersion: installedVersion ?? null,
          latestTag: eligibleTags[0]?.tag ?? null,
          latestCommit: headCommit,
          targetSpec: null,
          isCommitUpdate: false,
          reason: null,
        }
      }

      const pkgRel = subpath ? `${subpath}/package.json` : 'package.json'
      let rawFailedReason = null
      try {
        const pkgFile = await fetchGitHubRepoTextFile(slug, headCommit, pkgRel, {
          fetchImpl: options.fetchImpl,
          timeoutMs: Math.min(timeoutMs, 8000),
          rawTimeoutMs: Math.min(timeoutMs, 4000),
          preferBlob: options.preferBlob,
          signal: controller.signal,
          expectJson: true,
        })
        if (pkgFile.status === 'not-found') {
          rawFailedReason = `Could not read ${pkgRel} from GitHub (HTTP 404)`
        } else if (pkgFile.status !== 'ok') {
          rawFailedReason = pkgFile.reason
            ? `Could not read ${pkgRel} from GitHub (${pkgFile.reason})`
            : `Could not read ${pkgRel} from GitHub`
        } else {
          const pkgJson = JSON.parse(pkgFile.text)
          const remoteVersion = typeof pkgJson?.version === 'string' ? pkgJson.version.trim() : null
          const cmp = (remoteVersion && installedVersion) ? compareSemver(remoteVersion, installedVersion) : null

          if (cmp !== null && cmp > 0) {
            return {
              status: 'available',
              latestVersion: parseSemver(remoteVersion)?.normalized ?? remoteVersion,
              latestTag: null,
              latestCommit: headCommit,
              targetSpec: buildPinnedSpec(headCommit),
              isCommitUpdate: false,
              reason: null,
            }
          }

          // For untagged repos (no SemVer tags), if the pinned commit moved ahead on the same or missing version,
          // surface it explicitly as a commit update (formatted `@<shortSha>`, installed via replace-spec).
          // For locally linked checkouts, first ensure the remote commit is not already an ancestor of local HEAD
          // so unpushed local commits ahead of origin never trigger false-positive update alerts.
          if (eligibleTags.length === 0 && normInstalledCommit && headCommit !== normInstalledCommit) {
            const alreadyInLocalHistory = localPath
              ? await isCommitAncestorFn(localPath, headCommit)
              : false
            if (!alreadyInLocalHistory) {
              return {
                status: 'available',
                latestVersion: headCommit.slice(0, 7),
                latestTag: null,
                latestCommit: headCommit,
                targetSpec: buildPinnedSpec(headCommit),
                isCommitUpdate: true,
                reason: null,
              }
            }
          }

          return {
            status: 'latest',
            latestVersion: (remoteVersion && parseSemver(remoteVersion)?.normalized) ?? installedVersion ?? null,
            latestTag: eligibleTags[0]?.tag ?? null,
            latestCommit: headCommit,
            targetSpec: null,
            isCommitUpdate: false,
            reason: null,
          }
        }
      } catch (err) {
        rawFailedReason = err instanceof Error ? err.message : String(err)
      }

      // We only reach Strategy 2 when HEAD differs from the newest tag / installed commit; failing to inspect HEAD's package.json is a refusal, not "latest".
      if (rawFailedReason) {
        return refused(rawFailedReason)
      }
    }

    return {
      status: 'latest',
      latestVersion: eligibleTags[0]?.version ?? installedVersion ?? null,
      latestTag: eligibleTags[0]?.tag ?? null,
      latestCommit: headCommit ?? eligibleTags[0]?.commit ?? null,
      targetSpec: null,
      isCommitUpdate: false,
      reason: null,
    }
  } catch (error) {
    const isAbort = error && typeof error === 'object' && error.name === 'AbortError'
    return refused(isAbort ? `Timed out after ${timeoutMs}ms` : (error instanceof Error ? error.message : String(error)))
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Locate the nearest Git worktree root and `.git` directory for `dir` without spawning git.
 * Supports regular repositories as well as worktrees/submodules where `.git` is a gitdir pointer file.
 *
 * @param {string} dir
 * @param {number} [maxDepth=5]
 * @returns {{ repoRoot: string, gitDir: string, commonDir: string, subpath: string | null } | null}
 */
function locateLocalGitRepo(dir, maxDepth = 5) {
  if (typeof dir !== 'string' || !dir) return null
  try {
    const start = resolve(dir)
    let current = start
    for (let depth = 0; depth <= maxDepth; depth++) {
      const gitEntry = join(current, '.git')
      if (existsSync(gitEntry)) {
        let gitDir = gitEntry
        try {
          const maybeFile = readFileSync(gitEntry, 'utf8')
          const match = /^\s*gitdir:\s*(.+?)\s*$/mi.exec(maybeFile)
          if (match) {
            gitDir = resolve(current, match[1])
          }
        } catch {
          // `.git` is a directory (normal case).
        }

        let commonDir = gitDir
        const commondirPath = join(gitDir, 'commondir')
        if (existsSync(commondirPath)) {
          try {
            const relCommon = readFileSync(commondirPath, 'utf8').trim()
            if (relCommon) commonDir = resolve(gitDir, relCommon)
          } catch {
            // fall back to gitDir
          }
        }

        const relRaw = relative(current, start).replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
        const subpath = relRaw && relRaw !== '.' && !relRaw.startsWith('..') ? relRaw : null
        return { repoRoot: current, gitDir, commonDir, subpath }
      }

      const parent = dirname(current)
      if (parent === current) break
      current = parent
    }
  } catch {
    return null
  }
  return null
}

/**
 * Resolve a Git ref name (e.g. `refs/heads/main`) to a 40-char commit SHA from loose
 * refs or `packed-refs` without spawning git.
 *
 * @param {string} gitDir
 * @param {string} commonDir
 * @param {string} refName
 * @returns {string | null}
 */
function resolveGitRefCommit(gitDir, commonDir, refName) {
  const cleanRef = refName.replace(/^\/+/, '')
  const looseCandidates = commonDir === gitDir
    ? [join(gitDir, cleanRef)]
    : [join(gitDir, cleanRef), join(commonDir, cleanRef)]

  for (const loosePath of looseCandidates) {
    if (!existsSync(loosePath)) continue
    try {
      const text = readFileSync(loosePath, 'utf8').trim()
      if (FULL_COMMIT_RE.test(text)) return text.toLowerCase()
    } catch {
      // continue to next candidate
    }
  }

  const packedCandidates = commonDir === gitDir
    ? [join(gitDir, 'packed-refs')]
    : [join(gitDir, 'packed-refs'), join(commonDir, 'packed-refs')]

  for (const packedPath of packedCandidates) {
    if (!existsSync(packedPath)) continue
    try {
      const lines = readFileSync(packedPath, 'utf8').split(/\r?\n/)
      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#') || line.startsWith('^')) continue
        const sp = line.indexOf(' ')
        if (sp === -1) continue
        const sha = line.slice(0, sp).trim()
        const name = line.slice(sp + 1).trim()
        if (name === cleanRef && FULL_COMMIT_RE.test(sha)) {
          return sha.toLowerCase()
        }
      }
    } catch {
      // ignore unreadable packed-refs
    }
  }
  return null
}

/**
 * Inspect local Git metadata (`origin` remote URL, current branch, HEAD commit, and
 * monorepo subpath) directly from `.git` files without spawning git.
 *
 * @param {string} dir
 * @param {number} [maxDepth=5]
 * @returns {{
 *   repoRoot: string,
 *   originUrl: string | null,
 *   branch: string | null,
 *   headCommit: string | null,
 *   subpath: string | null,
 * } | null}
 */
export function readLocalGitInfo(dir, maxDepth = 5) {
  const repo = locateLocalGitRepo(dir, maxDepth)
  if (!repo) return null

  let originUrl = null
  const configPath = join(repo.commonDir, 'config')
  if (existsSync(configPath)) {
    try {
      const content = readFileSync(configPath, 'utf8')
      let inOrigin = false
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#') || line.startsWith(';')) continue
        if (line.startsWith('[')) {
          inOrigin = /^\[remote\s+"origin"\]$/i.test(line)
          continue
        }
        if (inOrigin) {
          const match = /^url\s*=\s*(.+)$/i.exec(line)
          if (match) {
            let rawUrl = match[1].trim()
            if (rawUrl.length >= 2 && rawUrl.startsWith('"') && rawUrl.endsWith('"')) {
              rawUrl = rawUrl.slice(1, -1).replace(/\\"/g, '"')
            }
            originUrl = sanitizeSpec(rawUrl)
            break
          }
        }
      }
    } catch {
      originUrl = null
    }
  }

  let branch = null
  let headCommit = null
  const headPath = join(repo.gitDir, 'HEAD')
  if (existsSync(headPath)) {
    try {
      const headText = readFileSync(headPath, 'utf8').trim()
      const refMatch = /^ref:\s*(.+)$/i.exec(headText)
      if (refMatch) {
        const refName = refMatch[1].trim()
        if (refName.startsWith('refs/heads/')) {
          branch = refName.slice('refs/heads/'.length)
        }
        headCommit = resolveGitRefCommit(repo.gitDir, repo.commonDir, refName)
      } else if (FULL_COMMIT_RE.test(headText)) {
        headCommit = headText.toLowerCase()
      }
    } catch {
      // ignore unreadable HEAD
    }
  }

  return {
    repoRoot: repo.repoRoot,
    originUrl,
    branch,
    headCommit,
    subpath: repo.subpath,
  }
}

/**
 * Extract the `origin` remote URL from a local `.git/config` file without spawning git.
 * Walks up to `maxDepth` parent directories so monorepo subdirectories still resolve.
 *
 * @param {string} dir
 * @param {number} [maxDepth=5]
 * @returns {string | null}
 */
export function readGitOriginUrl(dir, maxDepth = 5) {
  return readLocalGitInfo(dir, maxDepth)?.originUrl ?? null
}

/**
 * Check whether `commitSha` is already an ancestor of local `HEAD` (purely local, no network).
 * Returns `true` only when `git merge-base --is-ancestor` succeeds (exit code 0); returns
 * `false` when the commit is missing locally, not an ancestor, or git is unavailable.
 *
 * @param {string} dir
 * @param {string} commitSha
 * @param {{
 *   timeoutMs?: number,
 *   execFileImpl?: (file: string, args: readonly string[], options: any) => Promise<{ stdout: string, stderr: string }>,
 * }} [options]
 * @returns {Promise<boolean>}
 */
export async function isLocalGitCommitAncestor(dir, commitSha, options = {}) {
  if (typeof commitSha !== 'string' || !FULL_COMMIT_RE.test(commitSha.trim())) return false
  const repo = locateLocalGitRepo(dir)
  if (!repo) return false
  const runExec = typeof options.execFileImpl === 'function' ? options.execFileImpl : execFileAsync
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 5000
  try {
    await runExec('git', ['-C', repo.repoRoot, 'merge-base', '--is-ancestor', commitSha.trim().toLowerCase(), 'HEAD'], {
      timeout: timeoutMs,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    })
    return true
  } catch {
    return false
  }
}

/**
 * Safely fast-forward a locally linked Git checkout from its `origin` remote.
 * Refuses to run when the working tree has uncommitted changes, HEAD is detached,
 * or local commits cannot be fast-forwarded cleanly.
 *
 * @param {string} dir
 * @param {{
 *   timeoutMs?: number,
 *   execFileImpl?: (file: string, args: readonly string[], options: any) => Promise<{ stdout: string, stderr: string }>,
 * }} [options]
 * @returns {Promise<{
 *   ok: boolean,
 *   code: 'updated' | 'up-to-date' | 'not-git-repo' | 'dirty-worktree' | 'detached-head' | 'diverged' | 'git-failed',
 *   branch: string | null,
 *   beforeCommit: string | null,
 *   afterCommit: string | null,
 *   reason: string | null,
 * }>}
 */
export async function pullLocalGitRepo(dir, options = {}) {
  const runExec = typeof options.execFileImpl === 'function' ? options.execFileImpl : execFileAsync
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 30000

  const repo = locateLocalGitRepo(dir)
  if (!repo) {
    return { ok: false, code: 'not-git-repo', branch: null, beforeCommit: null, afterCommit: null, reason: 'Local directory is not a Git repository' }
  }

  const runGit = async (args) => {
    const res = await runExec('git', ['-C', repo.repoRoot, ...args], {
      timeout: timeoutMs,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    })
    return {
      stdout: typeof res?.stdout === 'string' ? res.stdout : String(res?.stdout ?? ''),
      stderr: typeof res?.stderr === 'string' ? res.stderr : String(res?.stderr ?? ''),
    }
  }

  try {
    const branchRes = await runGit(['rev-parse', '--abbrev-ref', 'HEAD'])
    const branch = branchRes.stdout.trim()
    if (!branch || branch === 'HEAD') {
      return { ok: false, code: 'detached-head', branch: null, beforeCommit: null, afterCommit: null, reason: 'Repository is in detached HEAD state' }
    }

    const statusRes = await runGit(['status', '--porcelain'])
    if (statusRes.stdout.trim().length > 0) {
      return {
        ok: false,
        code: 'dirty-worktree',
        branch,
        beforeCommit: null,
        afterCommit: null,
        reason: 'Working tree has uncommitted local changes; commit or stash them before pulling',
      }
    }

    const beforeRes = await runGit(['rev-parse', 'HEAD'])
    const beforeCommit = FULL_COMMIT_RE.test(beforeRes.stdout.trim()) ? beforeRes.stdout.trim().toLowerCase() : null

    let remoteName = 'origin'
    let upstreamRef = `refs/remotes/origin/${branch}`
    try {
      const upRes = await runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
      const candidate = upRes.stdout.trim()
      if (candidate) {
        upstreamRef = candidate
        const remoteMatch = /^refs\/remotes\/([^/]+)\//.exec(candidate)
        if (remoteMatch && remoteMatch[1]) {
          remoteName = remoteMatch[1]
        }
      }
    } catch {
      // Fall back to `refs/remotes/origin/<branch>` when no upstream tracking ref is configured.
    }
    await runGit(['fetch', remoteName, '--tags'])
    try {
      await runGit(['merge', '--ff-only', upstreamRef])
    } catch (mergeErr) {
      const detail = [mergeErr?.stderr, mergeErr?.stdout, mergeErr?.message]
        .filter(v => typeof v === 'string' && v.trim())
        .join('\n')
        .trim()
      const isDiverged = /not possible to fast-forward|diverging|cannot fast-forward/i.test(detail)
      return {
        ok: false,
        code: isDiverged ? 'diverged' : 'git-failed',
        branch,
        beforeCommit,
        afterCommit: beforeCommit,
        reason: detail || 'Fast-forward merge failed',
      }
    }

    const afterRes = await runGit(['rev-parse', 'HEAD'])
    const afterCommit = FULL_COMMIT_RE.test(afterRes.stdout.trim()) ? afterRes.stdout.trim().toLowerCase() : beforeCommit
    const updated = Boolean(beforeCommit && afterCommit && beforeCommit !== afterCommit)
    return {
      ok: true,
      code: updated ? 'updated' : 'up-to-date',
      branch,
      beforeCommit,
      afterCommit,
      reason: null,
    }
  } catch (error) {
    const detail = [error?.stderr, error?.stdout, error instanceof Error ? error.message : String(error)]
      .filter(v => typeof v === 'string' && v.trim())
      .join('\n')
      .trim()
    return {
      ok: false,
      code: 'git-failed',
      branch: null,
      beforeCommit: null,
      afterCommit: null,
      reason: detail || 'git command failed',
    }
  }
}

/**
 * Read `{ repositoryUrl, homepage }` from a package directory's `package.json`.
 *
 * @param {string} pkgDir
 * @returns {{ repositoryUrl: string | null, homepage: string | null }}
 */
export function readPackageLinks(pkgDir) {
  if (typeof pkgDir !== 'string' || !pkgDir) {
    return { repositoryUrl: null, homepage: null }
  }
  try {
    const manifestPath = join(pkgDir, 'package.json')
    if (!existsSync(manifestPath)) return { repositoryUrl: null, homepage: null }
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    let repositoryUrl = null
    if (typeof manifest.repository === 'string') {
      repositoryUrl = sanitizeSpec(manifest.repository)
    } else if (manifest.repository && typeof manifest.repository.url === 'string') {
      repositoryUrl = sanitizeSpec(manifest.repository.url)
    }
    const homepage = typeof manifest.homepage === 'string'
      ? sanitizeSpec(manifest.homepage)
      : null
    return { repositoryUrl, homepage }
  } catch {
    return { repositoryUrl: null, homepage: null }
  }
}

/**
 * Best-effort read of resolved 40-char git commit SHAs for root importer
 * dependencies from `pnpm-lock.yaml` (`importers:` -> `  .:` -> `    dependencies:`).
 *
 * @param {string | null} profileDir
 * @returns {Map<string, string>}
 */
export function readLockedGitCommits(profileDir) {
  /** @type {Map<string, string>} */
  const map = new Map()
  if (!profileDir) return map
  try {
    const lockPath = join(profileDir, 'pnpm-lock.yaml')
    if (!existsSync(lockPath)) return map
    const content = readFileSync(lockPath, 'utf8')
    let inImporters = false
    let inRootImporter = false
    let inDeps = false
    let currentPkg = null

    for (const rawLine of content.split(/\r?\n/)) {
      if (!rawLine.trim()) continue
      if (/^\S/.test(rawLine)) {
        inImporters = /^importers:\s*$/.test(rawLine)
        inRootImporter = false
        inDeps = false
        currentPkg = null
        continue
      }
      if (!inImporters) continue

      if (/^\s{2}\S/.test(rawLine)) {
        inRootImporter = /^\s{2}['"]?\.['"]?:\s*$/.test(rawLine)
        inDeps = false
        currentPkg = null
        continue
      }
      if (!inRootImporter) continue

      if (/^\s{4}\S/.test(rawLine)) {
        inDeps = /^\s{4}dependencies:\s*$/.test(rawLine)
        currentPkg = null
        continue
      }
      if (!inDeps) continue

      const pkgMatch = /^\s{6}['"]?([^'":\s]+)['"]?:\s*$/.exec(rawLine)
      if (pkgMatch) {
        currentPkg = pkgMatch[1]
        continue
      }
      if (currentPkg) {
        const verMatch = /^\s{8}version:\s*['"]?(.+?)['"]?\s*$/.exec(rawLine)
        if (verMatch) {
          const shaMatch = /(?:[#/]|tar\.gz\/)([0-9a-f]{40})(?![0-9a-f])/i.exec(verMatch[1])
          if (shaMatch) map.set(currentPkg, shaMatch[1].toLowerCase())
        }
      }
    }
  } catch {
    // ignore malformed lockfile
  }
  return map
}

/**
 * Classify how a dependency spec was installed.
 *
 * @param {string | undefined | null} spec
 * @returns {'local' | 'git' | 'registry' | 'tarball' | 'builtin'}
 */
export function detectInstallMethod(spec) {
  if (typeof spec !== 'string' || !spec.trim()) return 'builtin'
  const s = spec.trim()
  if (/^(?:link:|file:)/i.test(s) || /^[a-zA-Z]:[\\/]/.test(s) || s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('~/')) {
    return 'local'
  }
  if (/^(?:github:|git\+|git@|ssh:\/\/)/i.test(s) || /^https?:\/\/(?:[^@/\s]+@)?(?:github\.com|gitlab\.com|bitbucket\.org)\//i.test(s)) {
    return 'git'
  }
  if (/^https?:\/\/.+\.(?:tgz|tar\.gz)(?:[?#].*)?$/i.test(s)) {
    return 'tarball'
  }
  return 'registry'
}

/**
 * Extract and normalize the local filesystem path from a `link:` or `file:` spec.
 * Resolves relative paths against `baseDir` (the profile directory) and expands `~/`.
 *
 * @param {string | undefined | null} spec
 * @param {string | null} [baseDir]
 * @returns {string | null}
 */
export function extractLocalPath(spec, baseDir = null) {
  if (typeof spec !== 'string') return null
  const s = spec.trim()
  let raw = null
  if (/^(?:link:|file:)/i.test(s)) {
    raw = s.replace(/^(?:link:|file:)/i, '')
  } else if (/^[a-zA-Z]:[\\/]/.test(s) || s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('~/')) {
    raw = s
  }
  if (!raw) return null
  if (raw.startsWith('~/') || raw.startsWith('~\\')) {
    raw = join(homedir(), raw.slice(2))
  } else if (!isAbsolute(raw) && !/^[a-zA-Z]:[\\/]/.test(raw) && baseDir) {
    raw = resolve(baseDir, raw)
  }
  return raw
}

/**
 * Normalize configured + auto-discovered owner handles (lower-cased).
 * When explicit `configuredOwners` is non-empty, treat it as authoritative so
 * locally cloned third-party plugins do not pollute the "My repos" classification.
 *
 * @param {readonly string[] | undefined} configuredOwners
 * @param {readonly Array<{ installMethod: string, github: { owner: string } | null }>} rawItems
 * @returns {Set<string>}
 */
export function resolveOwnOwners(configuredOwners, rawItems) {
  const explicit = new Set()
  if (Array.isArray(configuredOwners)) {
    for (const owner of configuredOwners) {
      if (typeof owner === 'string' && owner.trim()) {
        explicit.add(owner.trim().toLowerCase())
      }
    }
  }
  if (explicit.size > 0) return explicit

  const discovered = new Set()
  for (const item of rawItems) {
    if (item.installMethod === 'local' && item.github?.owner) {
      discovered.add(item.github.owner.toLowerCase())
    }
  }
  return discovered
}

/**
 * Classify a single plugin into one of four user-facing source categories.
 *
 * @param {{
 *   name: string,
 *   official?: boolean,
 *   installed?: boolean,
 *   availability?: string,
 *   installMethod: string,
 *   github: { owner: string, repo: string, slug: string, url: string } | null,
 * }} item
 * @param {Set<string>} ownOwners
 * @returns {'mine' | 'local' | 'public' | 'official'}
 */
export function classifyPluginSource(item, ownOwners) {
  if (item.official || item.name.startsWith('@deepseek-ai/')) {
    return 'official'
  }
  if (item.github && ownOwners.has(item.github.owner.toLowerCase())) {
    return 'mine'
  }
  if (item.installMethod === 'local') {
    return 'local'
  }
  return 'public'
}

/**
 * Pick the best installable version from `pluginManager.listVersions()` output.
 *
 * @param {any} list - Result from `pluginManager.listVersions()`
 * @param {{ includePrerelease?: boolean }} [options]
 */
export function summarizeVersionList(list, options = {}) {
  if (!list || list.status !== 'listed') {
    return {
      status: 'refused',
      latestVersion: null,
      registry: null,
      publishedAt: null,
      blockedVersion: null,
      blockedRequirements: null,
      reason: list?.reason ?? 'Unable to query registry versions',
    }
  }

  const versions = Array.isArray(list.versions) ? list.versions : []
  const registry = typeof list.registry === 'string' ? list.registry : null
  const isInstallable = v => Boolean(v && v.bundle && !v.incompatible)

  const stableCandidate = versions.find(v => isInstallable(v) && !v.deprecated && !v.prerelease)
  const prereleaseCandidate = options.includePrerelease
    ? versions.find(v => isInstallable(v) && !v.deprecated)
    : undefined
  const candidate = stableCandidate ?? prereleaseCandidate

  if (candidate) {
    return {
      status: 'available',
      latestVersion: candidate.version,
      registry,
      publishedAt: typeof candidate.publishedAt === 'string' ? candidate.publishedAt : null,
      blockedVersion: null,
      blockedRequirements: null,
      reason: null,
    }
  }

  if (versions.length === 0) {
    return {
      status: 'latest',
      latestVersion: null,
      registry,
      publishedAt: null,
      blockedVersion: null,
      blockedRequirements: null,
      reason: null,
    }
  }

  const blocked = versions.find(v => v && (!v.prerelease || options.includePrerelease) && v.incompatible)
  if (blocked?.incompatible) {
    return {
      status: 'blocked',
      latestVersion: null,
      registry,
      publishedAt: null,
      blockedVersion: blocked.version ?? null,
      blockedRequirements: blocked.incompatible.requirements ?? null,
      reason: null,
    }
  }

  return {
    status: 'none-installable',
    latestVersion: null,
    registry,
    publishedAt: null,
    blockedVersion: null,
    blockedRequirements: null,
    reason: null,
  }
}

/**
 * Determine whether a bundle's `installTarget` offers a newer official version.
 *
 * @param {any} bundle
 * @returns {{ spec: string, version: string } | null}
 */
export function resolveOfficialUpdateTarget(bundle) {
  if (!bundle || !bundle.installed || !bundle.removable || bundle.availability === 'installation') {
    return null
  }
  const target = bundle.installTarget
  if (!target || typeof target.spec !== 'string' || typeof target.version !== 'string') {
    return null
  }
  const differs =
    bundle.version !== target.version
    || ((target.spec.startsWith('link:') || bundle.source?.startsWith('link:') === true) && bundle.source !== target.spec)
  return differs ? { spec: target.spec, version: target.version } : null
}

/**
 * Build the complete classified plugin source report for a profile.
 *
 * @param {readonly any[]} bundles - Output from `pluginManager.listBundles()`
 * @param {{
 *   profileDir?: string,
 *   ownOwners?: readonly string[],
 *   localFingerprints?: ReadonlyMap<string, string>,
 *   fingerprintFn?: (dir: string) => string | null,
 *   canSaveOwners?: boolean,
 * }} [options]
 */
export function buildPluginSourcesReport(bundles, options = {}) {
  const profileDir = typeof options.profileDir === 'string' && options.profileDir ? options.profileDir : null
  let depSpecs = {}
  if (profileDir) {
    try {
      const profileManifestPath = join(profileDir, 'package.json')
      if (existsSync(profileManifestPath)) {
        const profileManifest = JSON.parse(readFileSync(profileManifestPath, 'utf8'))
        if (profileManifest?.dependencies && typeof profileManifest.dependencies === 'object') {
          depSpecs = profileManifest.dependencies
        }
      }
    } catch {
      depSpecs = {}
    }
  }
  const lockedCommits = readLockedGitCommits(profileDir)

  const installedBundles = bundles.filter(b => b && b.installed === true)

  const preliminary = installedBundles.map((bundle) => {
    const rawBundleSource = typeof bundle.source === 'string' && bundle.source.trim() ? bundle.source.trim() : null
    const rawDepSpec = typeof depSpecs[bundle.name] === 'string' && depSpecs[bundle.name].trim() ? depSpecs[bundle.name].trim() : null
    const sourceSpec = sanitizeSpec(rawBundleSource ?? rawDepSpec)

    const installMethod = detectInstallMethod(sourceSpec)
    const localPath = installMethod === 'local' ? extractLocalPath(sourceSpec, profileDir) : null

    const pkgDir = localPath
      ? localPath
      : (profileDir ? join(profileDir, 'node_modules', ...bundle.name.split('/')) : null)

    const { repositoryUrl, homepage } = pkgDir ? readPackageLinks(pkgDir) : { repositoryUrl: null, homepage: null }
    const localGit = localPath ? readLocalGitInfo(localPath) : null
    const gitOriginUrl = localGit?.originUrl ?? null

    const localOriginGitHub = installMethod === 'local' ? parseGitHubRef(gitOriginUrl) : null
    const sourceGitHub = installMethod === 'git'
      ? parseGitHubRef(sourceSpec)
      : localOriginGitHub
    const github =
      sourceGitHub
      ?? parseGitHubRef(repositoryUrl)
      ?? parseGitHubRef(homepage)

    const gitFrag = installMethod === 'git' ? parseGitSpecFragment(sourceSpec) : { ref: null, commit: null, subpath: null }
    const gitRef = installMethod === 'git' ? gitFrag.ref : (localGit?.branch ?? null)
    const gitCommit = installMethod === 'git'
      ? (gitFrag.commit ?? (lockedCommits.get(bundle.name) ?? null))
      : (localGit?.headCommit ?? null)
    const gitSubpath = installMethod === 'git' ? gitFrag.subpath : (localGit?.subpath ?? null)

    const updateMode = bundle.update === 'registry' || bundle.update === 'git' ? bundle.update : null
    const officialUpdateTarget = resolveOfficialUpdateTarget(bundle)
    const primaryEntryId = Array.isArray(bundle.rows)
      ? (bundle.rows.find(r => typeof r?.entryId === 'string')?.entryId ?? null)
      : null

    let localChanged = false
    if (localPath && options.localFingerprints) {
      const baseline = options.localFingerprints.get(bundle.name)
      if (baseline !== undefined) {
        const compute = typeof options.fingerprintFn === 'function' ? options.fingerprintFn : computeLocalDirFingerprint
        const current = compute(localPath)
        if (current !== null && current !== baseline) {
          localChanged = true
        }
      }
    }

    return {
      name: bundle.name,
      version: bundle.version ?? null,
      enabled: Boolean(bundle.enabled),
      official: Boolean(bundle.official),
      availability: bundle.availability ?? 'profile',
      removable: Boolean(bundle.removable),
      readOnlyReason: typeof bundle.readOnlyReason === 'string' ? bundle.readOnlyReason : null,
      updateMode,
      officialUpdateTarget,
      primaryEntryId,
      localChanged,
      canCheckGitHub: Boolean(sourceGitHub),
      sourceGitHub,
      gitRef,
      gitCommit,
      gitSubpath,
      errorCode: bundle.error?.code ?? null,
      meta: bundle.meta ?? null,
      description: bundle.description ?? null,
      sourceSpec,
      installMethod,
      localPath,
      gitOriginUrl,
      repositoryUrl,
      homepage,
      github,
    }
  })

  const configuredOwners = Array.isArray(options.ownOwners)
    ? options.ownOwners.filter(v => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
    : []
  const ownOwners = resolveOwnOwners(configuredOwners, preliminary)

  const items = preliminary.map((item) => {
    const category = classifyPluginSource(item, ownOwners)
    let installSpec = item.sourceSpec
    if (item.installMethod === 'registry') {
      installSpec = item.version ? `${item.name}@${item.version}` : item.name
    } else if (item.installMethod === 'git') {
      installSpec = item.sourceSpec
    } else if (item.github) {
      installSpec = `github:${item.github.slug}`
    }

    return {
      ...item,
      category,
      installSpec,
    }
  })

  const categoryOrder = { mine: 0, local: 1, public: 2, official: 3 }
  items.sort((a, b) => {
    const catDiff = categoryOrder[a.category] - categoryOrder[b.category]
    if (catDiff !== 0) return catDiff
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  const counts = {
    total: items.length,
    mine: items.filter(i => i.category === 'mine').length,
    local: items.filter(i => i.category === 'local').length,
    public: items.filter(i => i.category === 'public').length,
    official: items.filter(i => i.category === 'official').length,
  }

  return {
    generatedAt: new Date().toISOString(),
    profileDir,
    configuredOwners,
    ownOwners: [...ownOwners].sort(),
    canSaveOwners: Boolean(options.canSaveOwners),
    counts,
    items,
  }
}

const ICON_MIME_TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}
const MAX_DISCOVERED_ICON_BYTES = 65536
const DSH_REPO_HINT_RE = /(?:^|[-_\s])(?:dsh|deepseek|harness|plugin)(?:$|[-_\s])/i
const RAW_FALLBACK_TTL_MS = 10 * 60 * 1000
const DEFAULT_RAW_ATTEMPT_TIMEOUT_MS = 4000

/**
 * Short-lived runtime hint noting that `raw.githubusercontent.com` recently failed
 * while `github.com/blob` succeeded, so subsequent fetches skip the stalled raw hop.
 * Only consulted when no custom `fetchImpl` is injected.
 */
let rawImpairedUntil = 0

/** Reset the runtime `raw.githubusercontent.com` impairment hint (primarily for testing). */
export function resetGitHubRawFallbackState() {
  rawImpairedUntil = 0
}

/**
 * Decode common HTML character references and collapse inner whitespace.
 *
 * @param {string} raw
 * @returns {string}
 */
export function decodeHtmlEntities(raw) {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, ent) => {
      const lower = ent.toLowerCase()
      if (lower === 'amp') return '&'
      if (lower === 'lt') return '<'
      if (lower === 'gt') return '>'
      if (lower === 'quot') return '"'
      if (lower === 'apos') return "'"
      if (lower === 'nbsp') return ' '
      if (lower.startsWith('#x')) {
        const cp = Number.parseInt(lower.slice(2), 16)
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match
      }
      if (lower.startsWith('#')) {
        const cp = Number.parseInt(lower.slice(1), 10)
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match
      }
      return match
    })
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Validate and normalize a package-relative path (rejecting traversal, URLs, or absolute paths).
 *
 * @param {unknown} raw
 * @returns {string | null}
 */
function sanitizePackageRelPath(raw) {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/^\.\//, '')
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return null
  }
  const parts = trimmed.split('/')
  if (parts.some(p => !p || p === '.' || p === '..')) return null
  return parts.join('/')
}

/**
 * Reject SVG payloads with active content (scripts, event handlers, foreignObject).
 *
 * @param {string} text
 * @returns {boolean}
 */
function isSafeSvgContent(text) {
  if (typeof text !== 'string' || !/<svg[\s>]/i.test(text)) return false
  if (/<(?:script|foreignObject|iframe|object|embed)\b/i.test(text)) return false
  if (/\son[a-z]+\s*=/i.test(text)) return false
  if (/javascript\s*:/i.test(text)) return false
  return true
}

/**
 * Fetch a URL with a per-request timeout.
 *
 * @param {typeof fetch} fetchFn
 * @param {string} url
 * @param {RequestInit} init
 * @param {number} timeoutMs
 * @param {AbortSignal | null} [parentSignal]
 * @returns {Promise<Response>}
 */
async function fetchWithTimeout(fetchFn, url, init, timeoutMs, parentSignal = null) {
  if (parentSignal?.aborted) {
    const err = new Error('The operation was aborted')
    err.name = 'AbortError'
    throw err
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onParentAbort = () => controller.abort()
  if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true })
  }
  try {
    return await fetchFn(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
    if (parentSignal) {
      parentSignal.removeEventListener('abort', onParentAbort)
    }
  }
}

/**
 * Extract plain UTF-8 file text from a GitHub blob HTML page
 * (`https://github.com/<owner>/<repo>/blob/<ref>/<path>`).
 *
 * @param {string} html
 * @returns {string | null}
 */
export function parseGitHubBlobHtml(html) {
  if (typeof html !== 'string' || !html) return null
  const scriptRe = /<script\b[^>]*data-target=["']react-app\.embeddedData["'][^>]*>([\s\S]*?)<\/script>/gi
  let match
  while ((match = scriptRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1])
      const payload = parsed?.payload
      if (!payload || typeof payload !== 'object') continue
      const lineCandidates = [
        payload['codeViewBlobLayoutRoute.StyledBlob']?.rawLines,
        payload.blob?.rawLines,
        payload.codeViewBlobLayoutRoute?.blob?.rawLines,
        payload.codeViewBlobRoute?.blob?.rawLines,
      ]
      for (const lines of lineCandidates) {
        if (Array.isArray(lines) && lines.every(l => typeof l === 'string')) {
          return lines.join('\n')
        }
      }
      const rawBlob = payload['codeViewBlobLayoutRoute.StyledBlob']?.rawBlob ?? payload.blob?.rawBlob
      if (typeof rawBlob === 'string') return rawBlob
    } catch {
      // try next embeddedData script block
    }
  }
  return null
}

/**
 * Fetch a UTF-8 text file from a public GitHub repository with resilience against
 * flaky or blocked `raw.githubusercontent.com` routes.
 *
 * Distinguishes authoritative HTTP 404 (`not-found`) from transport/timeout/5xx
 * failures (`error`), automatically falling back to `github.com/<slug>/blob/<ref>/<path>`
 * embedded blob payloads (same host as repo listing, unaffected by GitHub REST API limits)
 * and retrying `raw.githubusercontent.com` once if both primary hops fail.
 *
 * @param {string} slug
 * @param {string} ref
 * @param {string} relPath
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   rawTimeoutMs?: number,
 *   preferBlob?: boolean,
 *   onFallbackToBlob?: () => void,
 *   signal?: AbortSignal | null,
 *   expectJson?: boolean,
 * }} [options]
 * @returns {Promise<
 *   | { status: 'ok', text: string, source: 'raw' | 'blob' }
 *   | { status: 'not-found', text: null, source: 'raw' | 'blob' }
 *   | { status: 'error', text: null, source: null, reason: string }
 * >}
 */
export async function fetchGitHubRepoTextFile(slug, ref, relPath, options = {}) {
  const customFetch = typeof options.fetchImpl === 'function'
  const fetchFn = customFetch ? options.fetchImpl : globalThis.fetch
  if (typeof fetchFn !== 'function') {
    return { status: 'error', text: null, source: null, reason: 'fetch unavailable' }
  }
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 8000
  const rawTimeoutMs = typeof options.rawTimeoutMs === 'number' && options.rawTimeoutMs > 0
    ? Math.min(timeoutMs, options.rawTimeoutMs)
    : Math.min(timeoutMs, DEFAULT_RAW_ATTEMPT_TIMEOUT_MS)
  const parentSignal = options.signal ?? null
  const expectJson = Boolean(options.expectJson)

  const encodedRef = encodeURIComponent(ref)
  const encodedPath = relPath.split('/').map(encodeURIComponent).join('/')
  const rawUrl = `https://raw.githubusercontent.com/${slug}/${encodedRef}/${encodedPath}`
  const blobUrl = `https://github.com/${slug}/blob/${encodedRef}/${encodedPath}`

  async function tryRaw(attemptMs) {
    try {
      const res = await fetchWithTimeout(
        fetchFn,
        rawUrl,
        { method: 'GET', headers: { 'user-agent': 'dsh-plugin-sources' } },
        attemptMs,
        parentSignal,
      )
      if (res.status === 404) return { status: 'not-found', text: null, source: 'raw' }
      if (!res.ok) return { status: 'error', text: null, source: null, reason: `HTTP ${res.status}` }
      const text = await res.text()
      if (expectJson && /^\s*</.test(text)) {
        return { status: 'error', text: null, source: null, reason: 'Unexpected HTML response from raw.githubusercontent.com' }
      }
      return { status: 'ok', text, source: 'raw' }
    } catch (error) {
      const isAbort = error && typeof error === 'object' && error.name === 'AbortError'
      const reason = isAbort
        ? (parentSignal?.aborted ? 'Aborted' : `Timed out after ${attemptMs}ms`)
        : (error instanceof Error ? error.message : String(error))
      return { status: 'error', text: null, source: null, reason }
    }
  }

  async function tryBlob(attemptMs) {
    try {
      const res = await fetchWithTimeout(
        fetchFn,
        blobUrl,
        {
          method: 'GET',
          headers: {
            'user-agent': 'dsh-plugin-sources',
            'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'accept-language': 'en-US,en;q=0.9',
          },
          redirect: 'follow',
        },
        attemptMs,
        parentSignal,
      )
      if (res.status === 404) return { status: 'not-found', text: null, source: 'blob' }
      if (!res.ok) return { status: 'error', text: null, source: null, reason: `GitHub blob HTTP ${res.status}` }
      const html = await res.text()
      const text = parseGitHubBlobHtml(html)
      if (text === null) {
        return { status: 'error', text: null, source: null, reason: 'Unexpected GitHub blob HTML layout' }
      }
      return { status: 'ok', text, source: 'blob' }
    } catch (error) {
      const isAbort = error && typeof error === 'object' && error.name === 'AbortError'
      const reason = isAbort
        ? (parentSignal?.aborted ? 'Aborted' : `Timed out after ${attemptMs}ms`)
        : (error instanceof Error ? error.message : String(error))
      return { status: 'error', text: null, source: null, reason }
    }
  }

  const useBlobFirst = typeof options.preferBlob === 'boolean'
    ? options.preferBlob
    : (!customFetch && Date.now() < rawImpairedUntil)

  if (useBlobFirst) {
    const b1 = await tryBlob(timeoutMs)
    if (b1.status !== 'error' || parentSignal?.aborted) return b1
    const r1 = await tryRaw(timeoutMs)
    if (r1.status !== 'error' && !customFetch) {
      rawImpairedUntil = 0
    }
    return r1.status !== 'error' ? r1 : { status: 'error', text: null, source: null, reason: r1.reason || b1.reason }
  }

  const r1 = await tryRaw(rawTimeoutMs)
  if (r1.status !== 'error' || parentSignal?.aborted) return r1

  const b1 = await tryBlob(timeoutMs)
  if (b1.status !== 'error') {
    if (!customFetch) {
      rawImpairedUntil = Date.now() + RAW_FALLBACK_TTL_MS
    }
    if (typeof options.onFallbackToBlob === 'function') {
      options.onFallbackToBlob()
    }
    return b1
  }
  if (parentSignal?.aborted) return b1

  const r2 = await tryRaw(timeoutMs)
  if (r2.status !== 'error') return r2
  return { status: 'error', text: null, source: null, reason: r2.reason || r1.reason || b1.reason }
}

/**
 * Run an async worker across `items` with bounded concurrency, preserving order.
 *
 * @template T, R
 * @param {readonly T[]} items
 * @param {number} concurrency
 * @param {(item: T, index: number) => Promise<R>} worker
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length)
  const limit = Math.max(1, Math.min(concurrency, items.length || 1))
  let cursor = 0

  async function runner() {
    while (cursor < items.length) {
      const idx = cursor++
      results[idx] = await worker(items[idx], idx)
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runner()))
  return results
}

/**
 * Parse a GitHub user repositories HTML page (`https://github.com/<owner>?tab=repositories`).
 *
 * @param {string} html
 * @param {string} owner
 * @returns {{
 *   repos: Array<{
 *     owner: string,
 *     repo: string,
 *     slug: string,
 *     url: string,
 *     description: string | null,
 *     isFork: boolean,
 *     isArchived: boolean,
 *     updatedAt: string | null,
 *   }>,
 *   nextPageUrl: string | null,
 *   isOrgHint: boolean,
 *   recognizedPage: boolean,
 * }}
 */
export function parseGitHubUserReposHtml(html, owner) {
  const repos = []
  const seen = new Set()
  if (typeof html !== 'string' || !html) {
    return { repos, nextPageUrl: null, isOrgHint: false, recognizedPage: false }
  }

  const ownerLower = owner.toLowerCase()
  const isOrgHint = new RegExp(`href=["']/orgs/${owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/repositories\\b`, 'i').test(html)
    || html.includes('"orgReposPageRoute"')

  const liStartRe = /<li\b([^>]*\bitemprop=["']owns["'][^>]*)>/gi
  const starts = []
  let m
  while ((m = liStartRe.exec(html)) !== null) {
    starts.push({ index: m.index, attrs: m[1] || '', bodyStart: m.index + m[0].length })
  }

  for (let i = 0; i < starts.length; i++) {
    const end = i + 1 < starts.length ? starts[i + 1].index : html.length
    const slice = html.slice(starts[i].bodyStart, end)
    const liCloseIdx = slice.indexOf('</li>')
    const block = liCloseIdx === -1 ? slice : slice.slice(0, liCloseIdx)

    const linkMatch = /<a\b[^>]*href=["']\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)["'][^>]*itemprop=["'][^"']*codeRepository[^"']*["'][^>]*>|<a\b[^>]*itemprop=["'][^"']*codeRepository[^"']*["'][^>]*href=["']\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)["'][^>]*>/i.exec(block)
    if (!linkMatch) continue
    const repoOwner = linkMatch[1] || linkMatch[3]
    const repoName = linkMatch[2] || linkMatch[4]
    if (!repoOwner || !repoName || repoOwner.toLowerCase() !== ownerLower) continue
    const key = `${repoOwner}/${repoName}`.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    const descMatch = /<p\b[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/p>/i.exec(block)
    const description = descMatch ? (decodeHtmlEntities(descMatch[1]) || null) : null
    const classMatch = /\bclass=["']([^"']*)["']/i.exec(starts[i].attrs)
    const liClasses = classMatch ? classMatch[1] : ''
    const isFork = /\bfork\b/i.test(liClasses) || /\bForked from\b/i.test(block)
    const isArchived = /\barchived\b/i.test(liClasses) || /\bPublic archive\b/i.test(block)
    const timeMatch = /<relative-time\b[^>]*datetime=["']([^"']+)["']/i.exec(block)
    const updatedAt = timeMatch ? timeMatch[1] : null

    repos.push({
      owner: repoOwner,
      repo: repoName,
      slug: `${repoOwner}/${repoName}`,
      url: `https://github.com/${repoOwner}/${repoName}`,
      description,
      isFork,
      isArchived,
      updatedAt,
    })
  }

  // Fallback: direct `codeRepository` links if GitHub changes `<li>` wrapper attributes.
  if (repos.length === 0) {
    const fallbackRe = /<a\b[^>]*href=["']\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)["'][^>]*itemprop=["'][^"']*codeRepository[^"']*["'][^>]*>/gi
    let fm
    while ((fm = fallbackRe.exec(html)) !== null) {
      const repoOwner = fm[1]
      const repoName = fm[2]
      if (repoOwner.toLowerCase() !== ownerLower) continue
      const key = `${repoOwner}/${repoName}`.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      repos.push({
        owner: repoOwner,
        repo: repoName,
        slug: `${repoOwner}/${repoName}`,
        url: `https://github.com/${repoOwner}/${repoName}`,
        description: null,
        isFork: false,
        isArchived: false,
        updatedAt: null,
      })
    }
  }

  let nextPageUrl = null
  const anchorRe = /<a\b[^>]*>/gi
  let am
  while ((am = anchorRe.exec(html)) !== null) {
    const tag = am[0]
    if (!/\brel=["']next["']/i.test(tag) && !/\bclass=["'][^"']*\bnext_page\b[^"']*["']/i.test(tag)) {
      continue
    }
    const hrefMatch = /\bhref=["']([^"']+)["']/i.exec(tag)
    if (hrefMatch && hrefMatch[1]) {
      const decodedHref = hrefMatch[1].replace(/&amp;/g, '&')
      if (decodedHref.includes('tab=repositories')) {
        nextPageUrl = decodedHref.startsWith('http') ? decodedHref : `https://github.com${decodedHref}`
        break
      }
    }
  }

  const recognizedPage = repos.length > 0
    || html.includes('id="user-repositories-list"')
    || /doesn.?t have any public repositories yet/i.test(html)

  return { repos, nextPageUrl, isOrgHint, recognizedPage }
}

/**
 * Parse a GitHub organization repositories HTML page (`https://github.com/orgs/<owner>/repositories`).
 *
 * @param {string} html
 * @param {string} owner
 * @returns {{
 *   repos: Array<{
 *     owner: string,
 *     repo: string,
 *     slug: string,
 *     url: string,
 *     description: string | null,
 *     isFork: boolean,
 *     isArchived: boolean,
 *     updatedAt: string | null,
 *   }>,
 *   pageCount: number,
 *   recognizedPage: boolean,
 * }}
 */
export function parseGitHubOrgReposHtml(html, owner) {
  const repos = []
  if (typeof html !== 'string' || !html) {
    return { repos, pageCount: 0, recognizedPage: false }
  }

  const scriptRe = /<script\b[^>]*data-target=["']react-app\.embeddedData["'][^>]*>([\s\S]*?)<\/script>/gi
  let match
  while ((match = scriptRe.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1])
      const route = parsed?.payload?.orgReposPageRoute
      if (!route || !Array.isArray(route.repositories)) continue
      const seen = new Set()
      for (const entry of route.repositories) {
        const repoName = typeof entry?.name === 'string' ? entry.name.trim() : ''
        const repoOwner = typeof entry?.owner === 'string' && entry.owner.trim() ? entry.owner.trim() : owner
        if (!repoName) continue
        const key = `${repoOwner}/${repoName}`.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        const typeStr = typeof entry?.type === 'string' ? entry.type : ''
        repos.push({
          owner: repoOwner,
          repo: repoName,
          slug: `${repoOwner}/${repoName}`,
          url: `https://github.com/${repoOwner}/${repoName}`,
          description: typeof entry?.description === 'string' && entry.description.trim() ? entry.description.trim() : null,
          isFork: Boolean(entry?.isFork),
          isArchived: Boolean(entry?.isArchived || /archive/i.test(typeStr)),
          updatedAt: typeof entry?.lastUpdated?.timestamp === 'string' ? entry.lastUpdated.timestamp : null,
        })
      }
      const pageCount = Number.isInteger(route.pageCount) && route.pageCount > 0 ? route.pageCount : 1
      return { repos, pageCount, recognizedPage: true }
    } catch {
      // try next embeddedData script block
    }
  }

  return { repos, pageCount: 0, recognizedPage: false }
}

/**
 * List public repositories owned by a GitHub user or organization.
 * Prefers GitHub web pages (immune to shared-IP unauthenticated REST API rate limits)
 * and falls back to the GitHub REST API only if HTML retrieval/parsing fails.
 *
 * @param {string} owner
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number, maxPages?: number }} [options]
 */
export async function listGitHubOwnerRepos(owner, options = {}) {
  const fetchFn = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 12000
  const maxPages = typeof options.maxPages === 'number' && options.maxPages > 0 ? options.maxPages : 5

  if (typeof fetchFn !== 'function') {
    return { ok: false, notFound: false, repos: [], truncated: false, reason: 'fetch unavailable' }
  }

  const htmlHeaders = {
    'user-agent': 'dsh-plugin-sources',
    'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
    'accept-language': 'en-US,en;q=0.9',
  }

  const encodedOwner = encodeURIComponent(owner)
  let webFailureReason = null

  async function fetchOrgPages() {
    const firstUrl = `https://github.com/orgs/${encodedOwner}/repositories`
    const firstRes = await fetchWithTimeout(fetchFn, firstUrl, { method: 'GET', headers: htmlHeaders, redirect: 'follow' }, timeoutMs)
    if (!firstRes.ok) return null
    const firstHtml = await firstRes.text()
    const firstParsed = parseGitHubOrgReposHtml(firstHtml, owner)
    if (!firstParsed.recognizedPage) return null

    const collected = [...firstParsed.repos]
    const seen = new Set(collected.map(r => r.slug.toLowerCase()))
    const totalPages = Math.min(firstParsed.pageCount, maxPages)

    for (let page = 2; page <= totalPages; page++) {
      const pageUrl = `${firstUrl}?page=${page}`
      const pageRes = await fetchWithTimeout(fetchFn, pageUrl, { method: 'GET', headers: htmlHeaders, redirect: 'follow' }, timeoutMs)
      if (!pageRes.ok) break
      const parsed = parseGitHubOrgReposHtml(await pageRes.text(), owner)
      for (const r of parsed.repos) {
        const key = r.slug.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        collected.push(r)
      }
    }

    return {
      ok: true,
      notFound: false,
      repos: collected,
      truncated: firstParsed.pageCount > maxPages,
      reason: null,
    }
  }

  try {
    const firstUrl = `https://github.com/${encodedOwner}?tab=repositories`
    const firstRes = await fetchWithTimeout(fetchFn, firstUrl, { method: 'GET', headers: htmlHeaders, redirect: 'follow' }, timeoutMs)
    if (firstRes.status === 404) {
      return { ok: false, notFound: true, repos: [], truncated: false, reason: `GitHub account "${owner}" not found (HTTP 404)` }
    }
    if (firstRes.ok) {
      const html = await firstRes.text()
      const finalUrl = typeof firstRes.url === 'string' ? firstRes.url : ''
      const parsed = parseGitHubUserReposHtml(html, owner)

      // Organizations redirect `/{org}?tab=repositories` to `/{org}` without the user repo list.
      const redirectedAwayFromTab = Boolean(finalUrl && !finalUrl.includes('tab=repositories'))
      if (parsed.isOrgHint || (redirectedAwayFromTab && parsed.repos.length === 0)) {
        const orgResult = await fetchOrgPages()
        if (orgResult) return orgResult
      }

      if (parsed.recognizedPage) {
        const collected = [...parsed.repos]
        const seen = new Set(collected.map(r => r.slug.toLowerCase()))
        let nextUrl = parsed.nextPageUrl
        let page = 1
        while (nextUrl && page < maxPages) {
          page += 1
          const pageRes = await fetchWithTimeout(fetchFn, nextUrl, { method: 'GET', headers: htmlHeaders, redirect: 'follow' }, timeoutMs)
          if (!pageRes.ok) break
          const pageParsed = parseGitHubUserReposHtml(await pageRes.text(), owner)
          for (const r of pageParsed.repos) {
            const key = r.slug.toLowerCase()
            if (seen.has(key)) continue
            seen.add(key)
            collected.push(r)
          }
          nextUrl = pageParsed.nextPageUrl
        }
        return {
          ok: true,
          notFound: false,
          repos: collected,
          truncated: Boolean(nextUrl),
          reason: null,
        }
      }
      webFailureReason = 'Unexpected GitHub HTML layout'
    } else {
      webFailureReason = `GitHub HTTP ${firstRes.status}`
    }
  } catch (error) {
    const isAbort = error && typeof error === 'object' && error.name === 'AbortError'
    webFailureReason = isAbort ? `Timed out after ${timeoutMs}ms` : (error instanceof Error ? error.message : String(error))
  }

  // Fallback: GitHub REST API (subject to unauthenticated IP rate limits).
  try {
    const apiUrl = `https://api.github.com/users/${encodedOwner}/repos?per_page=100&type=owner&sort=updated`
    const apiRes = await fetchWithTimeout(
      fetchFn,
      apiUrl,
      {
        method: 'GET',
        headers: {
          'user-agent': 'dsh-plugin-sources',
          'accept': 'application/vnd.github+json',
        },
      },
      timeoutMs,
    )
    if (apiRes.status === 404) {
      return { ok: false, notFound: true, repos: [], truncated: false, reason: `GitHub account "${owner}" not found (HTTP 404)` }
    }
    if (apiRes.status === 403 || apiRes.status === 429) {
      return { ok: false, notFound: false, repos: [], truncated: false, reason: `GitHub API rate limit exceeded (${webFailureReason ?? `HTTP ${apiRes.status}`})` }
    }
    if (!apiRes.ok) {
      return { ok: false, notFound: false, repos: [], truncated: false, reason: webFailureReason ?? `GitHub API HTTP ${apiRes.status}` }
    }
    const list = await apiRes.json()
    if (!Array.isArray(list)) {
      return { ok: false, notFound: false, repos: [], truncated: false, reason: webFailureReason ?? 'Unexpected GitHub API response' }
    }
    const repos = []
    for (const entry of list) {
      if (!entry || typeof entry.name !== 'string') continue
      const repoOwner = typeof entry.owner?.login === 'string' ? entry.owner.login : owner
      repos.push({
        owner: repoOwner,
        repo: entry.name,
        slug: `${repoOwner}/${entry.name}`,
        url: typeof entry.html_url === 'string' ? entry.html_url : `https://github.com/${repoOwner}/${entry.name}`,
        description: typeof entry.description === 'string' && entry.description.trim() ? entry.description.trim() : null,
        isFork: Boolean(entry.fork),
        isArchived: Boolean(entry.archived),
        updatedAt: typeof entry.pushed_at === 'string' ? entry.pushed_at : (typeof entry.updated_at === 'string' ? entry.updated_at : null),
      })
    }
    return { ok: true, notFound: false, repos, truncated: list.length >= 100, reason: null }
  } catch (error) {
    const isAbort = error && typeof error === 'object' && error.name === 'AbortError'
    const apiReason = isAbort ? `Timed out after ${timeoutMs}ms` : (error instanceof Error ? error.message : String(error))
    return { ok: false, notFound: false, repos: [], truncated: false, reason: webFailureReason ?? apiReason }
  }
}

/**
 * Probe one GitHub repository's HEAD `package.json` to determine whether it is a DSH bundle
 * (`dsh.bundle.patch`), distinguishing authoritative non-bundles (`not-bundle`) from transient
 * network/timeout/HTTP failures (`error`) so callers never miscount failed probes as non-plugins.
 *
 * @param {{
 *   owner: string,
 *   repo: string,
 *   slug: string,
 *   url: string,
 *   description?: string | null,
 *   isFork?: boolean,
 *   isArchived?: boolean,
 *   updatedAt?: string | null,
 * }} repoInfo
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   rawTimeoutMs?: number,
 *   preferBlob?: boolean,
 *   onFallbackToBlob?: () => void,
 * }} [options]
 * @returns {Promise<
 *   | { status: 'found', plugin: any, reason: null }
 *   | { status: 'not-bundle', plugin: null, reason: null }
 *   | { status: 'error', plugin: null, reason: string }
 * >}
 */
export async function probeGitHubRepoBundleDetailed(repoInfo, options = {}) {
  const fetchFn = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 8000
  if (!repoInfo?.slug || typeof fetchFn !== 'function') {
    return { status: 'error', plugin: null, reason: 'fetch unavailable' }
  }

  let localPreferBlob = options.preferBlob
  const fileOpts = () => ({
    fetchImpl: options.fetchImpl,
    timeoutMs,
    rawTimeoutMs: options.rawTimeoutMs,
    preferBlob: localPreferBlob,
    onFallbackToBlob: () => {
      localPreferBlob = true
      if (typeof options.onFallbackToBlob === 'function') options.onFallbackToBlob()
    },
  })

  const rawBase = `https://raw.githubusercontent.com/${repoInfo.slug}/HEAD/`
  const rawHeaders = { 'user-agent': 'dsh-plugin-sources' }

  const pkgFile = await fetchGitHubRepoTextFile(repoInfo.slug, 'HEAD', 'package.json', {
    ...fileOpts(),
    expectJson: true,
  })
  if (pkgFile.status === 'not-found') {
    return { status: 'not-bundle', plugin: null, reason: null }
  }
  if (pkgFile.status !== 'ok') {
    return { status: 'error', plugin: null, reason: pkgFile.reason ?? 'Failed to fetch package.json' }
  }

  let pkg
  try {
    pkg = JSON.parse(pkgFile.text)
  } catch {
    return { status: 'not-bundle', plugin: null, reason: null }
  }

  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) {
    return { status: 'not-bundle', plugin: null, reason: null }
  }
  const packageName = typeof pkg.name === 'string' ? pkg.name.trim() : ''
  const bundlePatch = typeof pkg.dsh?.bundle?.patch === 'string' ? pkg.dsh.bundle.patch.trim() : ''
  if (!packageName || !bundlePatch) {
    return { status: 'not-bundle', plugin: null, reason: null }
  }

  // Resolve optional locale JSON paths from `exports['./locale/*.json']` (default `locale/*.json`).
  let localeTemplate = 'locale/*.json'
  const exportedLocale = pkg.exports && typeof pkg.exports === 'object' ? pkg.exports['./locale/*.json'] : null
  if (typeof exportedLocale === 'string' && exportedLocale.includes('*')) {
    const probe = sanitizePackageRelPath(exportedLocale.replace('*', 'en'))
    if (probe) {
      localeTemplate = exportedLocale.trim().replace(/^\.\//, '')
    }
  }

  async function readLocaleMeta(lang) {
    const rel = sanitizePackageRelPath(localeTemplate.replace('*', lang))
    if (!rel) return null
    try {
      const res = await fetchGitHubRepoTextFile(repoInfo.slug, 'HEAD', rel, { ...fileOpts(), expectJson: true })
      if (res.status !== 'ok') return null
      const data = JSON.parse(res.text)
      const meta = data?.meta
      if (!meta || typeof meta !== 'object') return null
      return {
        title: typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim() : null,
        description: typeof meta.description === 'string' && meta.description.trim() ? meta.description.trim() : null,
      }
    } catch {
      return null
    }
  }

  async function readIconDataUrl() {
    const rawIconPath = typeof pkg.icon === 'string'
      ? pkg.icon
      : (pkg.exports && typeof pkg.exports === 'object' && typeof pkg.exports['./icon'] === 'string'
          ? pkg.exports['./icon']
          : null)
    const rel = sanitizePackageRelPath(rawIconPath)
    if (!rel) return null
    const dotIdx = rel.lastIndexOf('.')
    const ext = dotIdx === -1 ? '' : rel.slice(dotIdx).toLowerCase()
    const mime = ICON_MIME_TYPES[ext]
    if (!mime) return null
    if (mime === 'image/svg+xml') {
      const svgRes = await fetchGitHubRepoTextFile(repoInfo.slug, 'HEAD', rel, fileOpts())
      if (svgRes.status !== 'ok') return null
      const bytes = Buffer.from(svgRes.text, 'utf8')
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_DISCOVERED_ICON_BYTES) return null
      if (!isSafeSvgContent(svgRes.text)) return null
      return `data:${mime};base64,${bytes.toString('base64')}`
    }
    // Binary raster icon: retry once on transient network/5xx failure.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchWithTimeout(fetchFn, `${rawBase}${rel}`, { method: 'GET', headers: rawHeaders }, timeoutMs)
        if (res.status === 404) return null
        if (!res.ok) {
          if (attempt === 0) continue
          return null
        }
        const bytes = new Uint8Array(await res.arrayBuffer())
        if (bytes.byteLength === 0 || bytes.byteLength > MAX_DISCOVERED_ICON_BYTES) return null
        const b64 = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
        return `data:${mime};base64,${b64}`
      } catch {
        if (attempt === 0) continue
      }
    }
    return null
  }

  const [zhMeta, enMeta, iconDataUrl] = await Promise.all([
    readLocaleMeta('zh'),
    readLocaleMeta('en'),
    readIconDataUrl(),
  ])

  const titleMap = {}
  if (enMeta?.title) titleMap.en = enMeta.title
  if (zhMeta?.title) titleMap.zh = zhMeta.title
  const descMap = {}
  if (enMeta?.description) descMap.en = enMeta.description
  if (zhMeta?.description) descMap.zh = zhMeta.description

  const meta = {}
  if (Object.keys(titleMap).length > 0) meta.title = titleMap
  if (Object.keys(descMap).length > 0) meta.description = descMap
  if (iconDataUrl) meta.icon = iconDataUrl

  const version = typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : null
  const description = typeof pkg.description === 'string' && pkg.description.trim()
    ? pkg.description.trim()
    : (repoInfo.description ?? null)
  const enginesDsh = typeof pkg.engines?.dsh === 'string' && pkg.engines.dsh.trim() ? pkg.engines.dsh.trim() : null

  return {
    status: 'found',
    reason: null,
    plugin: {
      packageName,
      version,
      description,
      enginesDsh,
      meta: Object.keys(meta).length > 0 ? meta : null,
      owner: repoInfo.owner,
      repo: repoInfo.repo,
      slug: repoInfo.slug,
      url: repoInfo.url,
      installSpec: `github:${repoInfo.slug}`,
      isFork: Boolean(repoInfo.isFork),
      isArchived: Boolean(repoInfo.isArchived),
      updatedAt: repoInfo.updatedAt ?? null,
    },
  }
}

/**
 * Probe one GitHub repository's HEAD `package.json` to determine whether it is a DSH bundle
 * (`dsh.bundle.patch`), returning the bundle descriptor or `null`.
 *
 * @param {{
 *   owner: string,
 *   repo: string,
 *   slug: string,
 *   url: string,
 *   description?: string | null,
 *   isFork?: boolean,
 *   isArchived?: boolean,
 *   updatedAt?: string | null,
 * }} repoInfo
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number, rawTimeoutMs?: number, preferBlob?: boolean }} [options]
 */
export async function probeGitHubRepoBundle(repoInfo, options = {}) {
  const res = await probeGitHubRepoBundleDetailed(repoInfo, options)
  return res.status === 'found' ? res.plugin : null
}

/**
 * Prioritize DSH-likely repositories first so large GitHub accounts probe plugin repos
 * before hitting `maxReposPerOwner`.
 *
 * @template T
 * @param {readonly T[]} repos
 * @returns {T[]}
 */
function rankCandidateRepos(repos) {
  const score = (r) => {
    const hinted = DSH_REPO_HINT_RE.test(r.repo) || (r.description ? DSH_REPO_HINT_RE.test(r.description) : false)
    if (!r.isArchived && hinted) return 0
    if (!r.isArchived && !r.isFork) return 1
    if (!r.isArchived && r.isFork) return 2
    return 3
  }
  return [...repos].sort((a, b) => score(a) - score(b))
}

/**
 * Discover all public DSH plugin bundles across one or more GitHub user/organization accounts.
 *
 * @param {readonly string[]} owners
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
 *   rawTimeoutMs?: number,
 *   preferBlob?: boolean,
 *   maxPages?: number,
 *   maxReposPerOwner?: number,
 *   concurrency?: number,
 * }} [options]
 */
export async function discoverGitHubOwnerPlugins(owners, options = {}) {
  const maxReposPerOwner = typeof options.maxReposPerOwner === 'number' && options.maxReposPerOwner > 0
    ? options.maxReposPerOwner
    : 60
  const concurrency = typeof options.concurrency === 'number' && options.concurrency > 0 ? options.concurrency : 6

  const normalizedOwners = []
  const seenOwners = new Set()
  for (const raw of Array.isArray(owners) ? owners : []) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim()
    if (!trimmed) continue
    const lower = trimmed.toLowerCase()
    if (seenOwners.has(lower)) continue
    seenOwners.add(lower)
    normalizedOwners.push(trimmed)
  }

  if (normalizedOwners.length === 0) {
    return {
      scannedAt: new Date().toISOString(),
      owners: [],
      scannedRepos: 0,
      totalRepos: 0,
      failedRepos: 0,
      truncated: false,
      ownerErrors: [],
      probeErrors: [],
      plugins: [],
    }
  }

  const ownerErrors = []
  const candidates = []
  const seenSlugs = new Set()
  let totalRepos = 0
  let truncated = false

  for (const owner of normalizedOwners) {
    const listed = await listGitHubOwnerRepos(owner, options)
    if (!listed.ok) {
      ownerErrors.push({ owner, reason: listed.reason ?? 'Failed to list repositories' })
      continue
    }
    totalRepos += listed.repos.length
    if (listed.truncated) truncated = true

    const ranked = rankCandidateRepos(listed.repos)
    if (ranked.length > maxReposPerOwner) truncated = true
    for (const repo of ranked.slice(0, maxReposPerOwner)) {
      const key = repo.slug.toLowerCase()
      if (seenSlugs.has(key)) continue
      seenSlugs.add(key)
      candidates.push(repo)
    }
  }

  const scanState = { preferBlob: options.preferBlob }
  const probed = await mapWithConcurrency(candidates, concurrency, async (repo) => {
    const result = await probeGitHubRepoBundleDetailed(repo, {
      ...options,
      preferBlob: scanState.preferBlob,
      onFallbackToBlob: () => {
        scanState.preferBlob = true
        if (typeof options.onFallbackToBlob === 'function') options.onFallbackToBlob()
      },
    })
    return { repo, result }
  })

  const plugins = []
  const probeErrors = []
  for (const { repo, result } of probed) {
    if (result.status === 'found' && result.plugin) {
      plugins.push(result.plugin)
    } else if (result.status === 'error') {
      probeErrors.push({
        owner: repo.owner,
        repo: repo.repo,
        slug: repo.slug,
        reason: result.reason ?? 'Failed to inspect repository',
      })
    }
  }

  plugins.sort((a, b) => {
    if (a.isArchived !== b.isArchived) return a.isArchived ? 1 : -1
    if (a.isFork !== b.isFork) return a.isFork ? 1 : -1
    return a.packageName.localeCompare(b.packageName)
  })

  return {
    scannedAt: new Date().toISOString(),
    owners: normalizedOwners,
    scannedRepos: candidates.length,
    totalRepos,
    failedRepos: probeErrors.length,
    truncated,
    ownerErrors,
    probeErrors,
    plugins,
  }
}

/**
 * Annotate discovered GitHub DSH plugins with live installation/enablement status
 * against the profile's current bundles and classified source items.
 *
 * @param {readonly any[]} discoveredPlugins
 * @param {readonly any[]} bundles - Output from `pluginManager.listBundles()`
 * @param {readonly any[]} [reportItems] - Output items from `buildPluginSourcesReport()`
 */
export function annotateDiscoveredPlugins(discoveredPlugins, bundles, reportItems = []) {
  const byPackageName = new Map()
  for (const bundle of Array.isArray(bundles) ? bundles : []) {
    if (!bundle || typeof bundle.name !== 'string') continue
    if (bundle.installed !== true && bundle.availability !== 'installation') continue
    byPackageName.set(bundle.name, {
      name: bundle.name,
      enabled: Boolean(bundle.enabled),
      version: bundle.version ?? null,
      availability: bundle.availability ?? 'profile',
      installMethod: detectInstallMethod(bundle.source),
      readOnlyReason: typeof bundle.readOnlyReason === 'string' ? bundle.readOnlyReason : null,
      errorCode: bundle.error?.code ?? null,
    })
  }

  const byGitHubSlug = new Map()
  for (const item of Array.isArray(reportItems) ? reportItems : []) {
    if (item?.github?.slug) {
      byGitHubSlug.set(item.github.slug.toLowerCase(), {
        name: item.name,
        enabled: Boolean(item.enabled),
        version: item.version ?? null,
        availability: item.availability ?? 'profile',
        installMethod: item.installMethod ?? null,
        readOnlyReason: typeof item.readOnlyReason === 'string' ? item.readOnlyReason : null,
        errorCode: item.errorCode ?? null,
      })
    }
  }

  return (Array.isArray(discoveredPlugins) ? discoveredPlugins : []).map((plugin) => {
    const match = byPackageName.get(plugin.packageName)
      ?? byGitHubSlug.get(String(plugin.slug || '').toLowerCase())
      ?? null
    return {
      ...plugin,
      installed: Boolean(match),
      enabled: Boolean(match?.enabled),
      installedName: match?.name ?? null,
      installedVersion: match?.version ?? null,
      installedMethod: match?.installMethod ?? null,
      readOnlyReason: match?.readOnlyReason ?? null,
      errorCode: match?.errorCode ?? null,
    }
  })
}
