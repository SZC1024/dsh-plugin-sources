import {
  buildPluginSourcesReport,
  checkGitHubUpdate,
  computeLocalDirFingerprint,
  detectInstallMethod,
  extractLocalPath,
  parseOwnersInput,
} from './sources.js'

export const name = 'plugin-sources'
export const inject = ['pluginManager']

export const API_PATH = '/api/plugin-sources/v1/list'
export const CHECK_GITHUB_PATH = '/api/plugin-sources/v1/check-github'
export const OWN_OWNERS_PATH = '/api/plugin-sources/v1/own-owners'

/**
 * Retained across config-edit fiber restarts within the same Host process so
 * saving `ownOwners` does not erase pending `localChanged` indicators.
 * @type {Map<string, string>}
 */
const persistedLocalBaselines = new Map()
let persistedBaselineSeeded = false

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
 *   - POST /api/plugin-sources/v1/own-owners    — persist `ownOwners` via `ctx.configEditor`
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ ownOwners?: string[] }} [config]
 */
export function apply(ctx, config = {}) {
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
          reason: 'Not a GitHub-installed plugin',
        }, 200)
      }

      const result = await checkGitHubUpdate({
        slug: item.sourceGitHub.slug,
        installedVersion: item.version,
        installedCommit: item.gitCommit,
        sourceSpec: item.sourceSpec,
        subpath: item.gitSubpath,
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
      return jsonResponse({ ok: true, ownOwners: parsed.owners }, 200)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse({ error: message }, 500)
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
      path: OWN_OWNERS_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: serveSaveOwnOwners,
    }), `plugin-sources: ${OWN_OWNERS_PATH}`)
  })
}
