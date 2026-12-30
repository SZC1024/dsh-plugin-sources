import {
  annotateDiscoveredPlugins,
  buildPluginSourcesReport,
  checkGitHubUpdate,
  computeLocalDirFingerprint,
  detectInstallMethod,
  discoverGitHubOwnerPlugins,
  extractLocalPath,
  parseOwnersInput,
  pullLocalGitRepo,
  resetGitHubRawFallbackState,
} from './sources.js'

export const name = 'plugin-sources'
export const inject = ['pluginManager']

export const API_PATH = '/api/plugin-sources/v1/list'
export const CHECK_GITHUB_PATH = '/api/plugin-sources/v1/check-github'
export const OWN_OWNERS_PATH = '/api/plugin-sources/v1/own-owners'
export const DISCOVER_GITHUB_PATH = '/api/plugin-sources/v1/discover'
export const PULL_LOCAL_PATH = '/api/plugin-sources/v1/pull-local'

const DISCOVERY_CACHE_TTL_MS = 5 * 60 * 1000

/**
 * Retained across config-edit fiber restarts within the same Host process so
 * saving `ownOwners` does not erase pending `localChanged` indicators.
 * @type {Map<string, string>}
 */
const persistedLocalBaselines = new Map()
let persistedBaselineSeeded = false

/**
 * Retained across fiber restarts so switching tabs does not repeatedly scrape GitHub.
 * @type {Map<string, { expiresAt: number, data: any }>}
 */
const persistedDiscoveryCache = new Map()
/** @type {Map<string, Promise<any>>} */
const inflightDiscovery = new Map()
/**
 * Per-path serialization for local git pulls so concurrent requests from multiple
 * browser tabs never collide on `.git/index.lock`.
 * @type {Map<string, Promise<any>>}
 */
const inflightLocalPulls = new Map()

/** Clear cached GitHub discovery snapshots (primarily for testing). */
export function clearDiscoveryCache() {
  persistedDiscoveryCache.clear()
  inflightDiscovery.clear()
  resetGitHubRawFallbackState()
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Expose read-only and configuration endpoints for the Sources tab:
 *   - GET  /api/plugin-sources/v1/list          — classified installed plugins + local change status
 *   - GET  /api/plugin-sources/v1/check-github  — check a GitHub-installed bundle's remote tags/HEAD
 *   - GET  /api/plugin-sources/v1/discover      — discover DSH bundles across configured GitHub owners
 *   - POST /api/plugin-sources/v1/own-owners    — persist `ownOwners` via `ctx.configEditor`
 *   - POST /api/plugin-sources/v1/pull-local    — fast-forward a locally linked GitHub repo checkout
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ ownOwners?: string[] }} [config]
 */
export function apply(ctx, config = {}) {
  const discoverFn = typeof config?._discoverImpl === 'function' ? config._discoverImpl : discoverGitHubOwnerPlugins
  const checkGitHubFn = typeof config?._checkGitHubImpl === 'function' ? config._checkGitHubImpl : checkGitHubUpdate
  const pullLocalFn = typeof config?._pullLocalImpl === 'function' ? config._pullLocalImpl : pullLocalGitRepo
  const initialParsed = parseOwnersInput(Array.isArray(config?.ownOwners) ? config.ownOwners : [])
  const ownOwners = initialParsed.ok ? initialParsed.owners : []

  async function refreshBaselines(bundlesArg) {
    try {
      const bundles = bundlesArg ?? await ctx.pluginManager.listBundles()
      const profileDir = process.env.DSH_PROFILE_DIR ?? null
      const next = new Map()
      for (const bundle of bundles) {
        if (!bundle || bundle.installed !== true) continue
        const spec = typeof bundle.source === 'string' ? bundle.source : null
        if (detectInstallMethod(spec) !== 'local') continue
        const dir = extractLocalPath(spec, profileDir)
        const fp = computeLocalDirFingerprint(dir)
        if (fp !== null) next.set(bundle.name, fp)
      }
      persistedLocalBaselines.clear()
      for (const [k, v] of next) persistedLocalBaselines.set(k, v)
      persistedBaselineSeeded = true
    } catch {
      // ignore transient read errors during startup/recomposition
    }
  }

  // Only seed baselines on first startup; keep them across config-edit fiber restarts.
  if (!persistedBaselineSeeded) {
    void refreshBaselines()
  }

  ctx.on('plugin-manager/changed', () => {
    void refreshBaselines()
  })
  ctx.on('hmr/reload', () => {
    void refreshBaselines()
  })

  function canSaveOwners() {
    try {
      const entry = ctx.fiber?.entry
      const editor = ctx.get('configEditor')
      if (!entry || !editor) return false
      if (typeof editor.entries === 'function') {
        return editor.entries().includes(entry)
      }
      return true
    } catch {
      return false
    }
  }

  async function serveList() {
    try {
      const bundles = await ctx.pluginManager.listBundles()
      if (!persistedBaselineSeeded) {
        await refreshBaselines(bundles)
      }
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
        localFingerprints: persistedLocalBaselines,
        canSaveOwners: canSaveOwners(),
      })
      return jsonResponse(report, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({ error: message }, 500)
    }
  }

  async function serveCheckGitHub(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      const pkgName = (url.searchParams.get('name') ?? '').trim()
      if (!pkgName) {
        return jsonResponse({ status: 'refused', reason: 'Missing plugin name' }, 400)
      }

      const bundles = await ctx.pluginManager.listBundles({ names: [pkgName] })
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
        localFingerprints: persistedLocalBaselines,
      })
      const item = report.items.find(it => it.name === pkgName)
      if (!item || !item.canCheckGitHub || !item.sourceGitHub) {
        return jsonResponse({
          status: 'refused',
          latestVersion: null,
          latestTag: null,
          latestCommit: null,
          targetSpec: null,
          isCommitUpdate: false,
          reason: 'Not a GitHub-backed plugin',
        }, 200)
      }

      const result = await checkGitHubFn({
        slug: item.sourceGitHub.slug,
        installedVersion: item.version,
        installedCommit: item.gitCommit,
        sourceSpec: item.sourceSpec,
        subpath: item.gitSubpath,
        localPath: item.localPath,
      })
      return jsonResponse(result, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({
        status: 'refused',
        latestVersion: null,
        latestTag: null,
        latestCommit: null,
        targetSpec: null,
        isCommitUpdate: false,
        reason: message,
      }, 200)
    }
  }

  async function serveSaveOwnOwners(request) {
    try {
      const entry = ctx.fiber?.entry
      const editor = ctx.get('configEditor')
      if (!entry || !editor || !canSaveOwners()) {
        return jsonResponse({ error: 'Configuration cannot be saved in this profile' }, 400)
      }
      const body = await request.json().catch(() => null)
      if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.hasOwn(body, 'ownOwners')) {
        return jsonResponse({ error: 'Request body must include ownOwners' }, 400)
      }
      const parsed = parseOwnersInput(body.ownOwners)
      if (!parsed.ok) {
        return jsonResponse({ error: `Invalid GitHub username(s): ${parsed.invalid.join(', ')}` }, 400)
      }
      await editor.edit(entry, current => ({ ...(current ?? {}), ownOwners: parsed.owners }))
      // Update in-memory state immediately so follow-up /list or /discover requests
      // arriving before the Cordis fiber restarts see the newly saved owners.
      ownOwners.splice(0, ownOwners.length, ...parsed.owners)
      return jsonResponse({ ok: true, ownOwners: parsed.owners }, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({ error: message }, 500)
    }
  }

  async function serveDiscoverGitHub(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      const force = url.searchParams.get('force') === '1'
      const bundles = await ctx.pluginManager.listBundles()
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
        localFingerprints: persistedLocalBaselines,
      })
      const targetOwners = report.configuredOwners.length > 0 ? report.configuredOwners : report.ownOwners
      if (targetOwners.length === 0) {
        return jsonResponse({
          scannedAt: new Date().toISOString(),
          owners: [],
          scannedRepos: 0,
          totalRepos: 0,
          failedRepos: 0,
          truncated: false,
          ownerErrors: [],
          probeErrors: [],
          plugins: [],
          cached: false,
        }, 200)
      }

      const cacheKey = [...targetOwners].map(o => o.toLowerCase()).sort().join(',')
      const now = Date.now()
      let base = null
      let cached = false

      if (!force) {
        const hit = persistedDiscoveryCache.get(cacheKey)
        if (hit && hit.expiresAt > now) {
          base = hit.data
          cached = true
        }
      } else {
        persistedDiscoveryCache.delete(cacheKey)
      }

      if (!base) {
        let task = !force ? inflightDiscovery.get(cacheKey) : undefined
        if (!task) {
          task = Promise.resolve(discoverFn(targetOwners)).finally(() => {
            if (inflightDiscovery.get(cacheKey) === task) {
              inflightDiscovery.delete(cacheKey)
            }
          })
          inflightDiscovery.set(cacheKey, task)
        }
        base = await task
        const hasOwnerErrors = Array.isArray(base?.ownerErrors) && base.ownerErrors.length > 0
        const hasProbeErrors = (typeof base?.failedRepos === 'number' && base.failedRepos > 0)
          || (Array.isArray(base?.probeErrors) && base.probeErrors.length > 0)
        if (base && !hasOwnerErrors && !hasProbeErrors) {
          persistedDiscoveryCache.set(cacheKey, { expiresAt: Date.now() + DISCOVERY_CACHE_TTL_MS, data: base })
        }
      }

      const annotated = annotateDiscoveredPlugins(base.plugins, bundles, report.items)
      const probeErrors = Array.isArray(base.probeErrors) ? base.probeErrors : []
      const failedRepos = typeof base.failedRepos === 'number' ? base.failedRepos : probeErrors.length
      return jsonResponse({
        ...base,
        failedRepos,
        probeErrors,
        plugins: annotated,
        cached,
      }, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({ error: message }, 500)
    }
  }

  async function servePullLocal(request) {
    try {
      const body = await request.json().catch(() => null)
      const pkgName = typeof body?.name === 'string' ? body.name.trim() : ''
      if (!pkgName) {
        return jsonResponse({ ok: false, code: 'invalid-request', reason: 'Missing plugin name' }, 400)
      }

      const bundles = await ctx.pluginManager.listBundles({ names: [pkgName] })
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
        localFingerprints: persistedLocalBaselines,
      })
      const item = report.items.find(it => it.name === pkgName)
      if (!item || item.installMethod !== 'local' || !item.localPath || !item.canCheckGitHub) {
        return jsonResponse({
          ok: false,
          code: 'not-local-git',
          branch: null,
          beforeCommit: null,
          afterCommit: null,
          reason: 'Plugin is not a locally linked GitHub repository',
        }, 400)
      }
      if (item.readOnlyReason) {
        return jsonResponse({
          ok: false,
          code: 'read-only',
          branch: null,
          beforeCommit: null,
          afterCommit: null,
          reason: 'Read-only bundle cannot be pulled from here',
        }, 403)
      }

      const pullKey = item.localPath.toLowerCase()
      let task = inflightLocalPulls.get(pullKey)
      if (!task) {
        task = Promise.resolve(pullLocalFn(item.localPath)).finally(() => {
          if (inflightLocalPulls.get(pullKey) === task) {
            inflightLocalPulls.delete(pullKey)
          }
        })
        inflightLocalPulls.set(pullKey, task)
      }
      const result = await task
      return jsonResponse(result, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({
        ok: false,
        code: 'git-failed',
        branch: null,
        beforeCommit: null,
        afterCommit: null,
        reason: message,
      }, 500)
    }
  }

  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: API_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: serveList,
    }), `plugin-sources: ${API_PATH}`)

    scope.effect(() => scope.connection.fetch.register({
      path: CHECK_GITHUB_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: serveCheckGitHub,
    }), `plugin-sources: ${CHECK_GITHUB_PATH}`)

    scope.effect(() => scope.connection.fetch.register({
      path: DISCOVER_GITHUB_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: serveDiscoverGitHub,
    }), `plugin-sources: ${DISCOVER_GITHUB_PATH}`)

    scope.effect(() => scope.connection.fetch.register({
      path: OWN_OWNERS_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: serveSaveOwnOwners,
    }), `plugin-sources: ${OWN_OWNERS_PATH}`)

    scope.effect(() => scope.connection.fetch.register({
      path: PULL_LOCAL_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: servePullLocal,
    }), `plugin-sources: ${PULL_LOCAL_PATH}`)
  })
}
