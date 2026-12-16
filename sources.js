import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'coverage', '.vscode', '.idea'])
const RUNTIME_EXT_RE = /\.(?:[cm]?js|[cm]?ts|tsx|jsx|json|ya?ml|css|svg)$/i
const FULL_COMMIT_RE = /^[0-9a-f]{40}$/i
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/
const GITHUB_OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/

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
 * }} target
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   timeoutMs?: number,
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
      const rawUrl = `https://raw.githubusercontent.com/${slug}/${headCommit}/${pkgRel}`
      let rawFailedReason = null
      try {
        const pkgRes = await fetchFn(rawUrl, {
          method: 'GET',
          headers: { 'user-agent': 'dsh-plugin-sources' },
          signal: controller.signal,
        })
        if (!pkgRes.ok) {
          rawFailedReason = `Could not read ${pkgRel} from GitHub (HTTP ${pkgRes.status})`
        } else {
          const pkgJson = await pkgRes.json()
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
          if (eligibleTags.length === 0 && normInstalledCommit && headCommit !== normInstalledCommit) {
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

      // If we had no SemVer tags to rely on (or this is a subpath plugin), failing to read package.json is a refusal, not "latest".
      if (rawFailedReason && eligibleTags.length === 0) {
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
 * Extract the `origin` remote URL from a local `.git/config` file without spawning git.
 * Walks up to `maxDepth` parent directories so monorepo subdirectories still resolve.
 *
 * @param {string} dir
 * @param {number} [maxDepth=5]
 * @returns {string | null}
 */
export function readGitOriginUrl(dir, maxDepth = 5) {
  if (typeof dir !== 'string' || !dir) return null
  try {
    let current = resolve(dir)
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

        const configPath = join(gitDir, 'config')
        if (!existsSync(configPath)) return null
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
            if (match) return sanitizeSpec(match[1])
          }
        }
        return null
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
    const gitOriginUrl = localPath ? readGitOriginUrl(localPath) : null

    const sourceGitHub = installMethod === 'git' ? parseGitHubRef(sourceSpec) : null
    const github =
      parseGitHubRef(gitOriginUrl)
      ?? sourceGitHub
      ?? parseGitHubRef(repositoryUrl)
      ?? parseGitHubRef(homepage)

    const gitFrag = installMethod === 'git' ? parseGitSpecFragment(sourceSpec) : { ref: null, commit: null, subpath: null }
    const gitCommit = gitFrag.commit ?? (installMethod === 'git' ? (lockedCommits.get(bundle.name) ?? null) : null)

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
      gitRef: gitFrag.ref,
      gitCommit,
      gitSubpath: gitFrag.subpath,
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
