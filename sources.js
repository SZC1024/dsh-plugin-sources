import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'

const IGNORED_DIRS = new Set(['.git', 'node_modules', 'coverage', '.vscode', '.idea'])
const RUNTIME_EXT_RE = /\.(?:[cm]?js|[cm]?ts|tsx|jsx|json|ya?ml|css|svg)$/i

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
        // Support worktrees / submodules where `.git` is a file pointing to `gitdir: ...`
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

  // Fallback: auto-detect owners from locally linked plugins that already point to a GitHub repo.
  const discovered = new Set()
  for (const item of rawItems) {
    if (item.installMethod === 'local' && item.github?.owner) {
      discovered.add(item.github.owner.toLowerCase())
    }
  }
  return discovered
}

/**
 * Classify a single plugin into one of four user-facing source categories:
 *   - 'mine'     : linked/installed plugin belonging to the user's own GitHub repo
 *   - 'local'    : local link/path plugin with no GitHub repo (or non-own repo)
 *   - 'public'   : third-party npm / public GitHub / tarball plugin
 *   - 'official' : official DSH bundle (`official === true` or `@deepseek-ai/*`)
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
 * Mirrors DSH's own `updateCandidate`: newest non-deprecated, compatible bundle version,
 * preferring stable releases over prereleases.
 *
 * @param {any} list - Result from `pluginManager.listVersions()`
 * @param {{ includePrerelease?: boolean }} [options]
 * @returns {{
 *   status: 'available' | 'latest' | 'blocked' | 'none-installable' | 'refused',
 *   latestVersion: string | null,
 *   registry: string | null,
 *   publishedAt: string | null,
 *   blockedVersion: string | null,
 *   blockedRequirements: Record<string, string> | null,
 *   reason: string | null,
 * }}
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

  // Only inspect user-installed profile bundles (plus official profile-installed ones like @deepseek-ai/dsh-feishu).
  const installedBundles = bundles.filter(b => b && b.installed === true)

  const preliminary = installedBundles.map((bundle) => {
    // Prefer `bundle.source` (normalized to absolute paths & credentials stripped by pluginManager),
    // falling back to profile `package.json` dependency spec.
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

    const github =
      parseGitHubRef(gitOriginUrl)
      ?? parseGitHubRef(sourceSpec)
      ?? parseGitHubRef(repositoryUrl)
      ?? parseGitHubRef(homepage)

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

  const ownOwners = resolveOwnOwners(options.ownOwners, preliminary)

  const items = preliminary.map((item) => {
    const category = classifyPluginSource(item, ownOwners)
    let installSpec = item.sourceSpec
    if (item.installMethod === 'registry') {
      installSpec = item.version ? `${item.name}@${item.version}` : item.name
    } else if (item.installMethod === 'git') {
      installSpec = item.sourceSpec
    } else if (item.github) {
      // Do not assume a `v<version>` git tag exists; copy `github:owner/repo` which always works.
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
    ownOwners: [...ownOwners].sort(),
    counts,
    items,
  }
}
