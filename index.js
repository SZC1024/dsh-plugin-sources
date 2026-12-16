import { buildPluginSourcesReport, computeLocalDirFingerprint, detectInstallMethod, extractLocalPath } from './sources.js'

export const name = 'plugin-sources'
export const inject = ['pluginManager']

export const API_PATH = '/api/plugin-sources/v1/list'

/**
 * Expose a read-only authenticated endpoint returning installed plugins grouped
 * by source (mine / local / public / official), including update eligibility
 * metadata (`updateMode`, `officialUpdateTarget`, `localChanged`).
 *
 * Baselines the disk fingerprint of each locally linked plugin when this plugin
 * starts and refreshes those baselines whenever `plugin-manager/changed` fires
 * (reload/enable/reinstall), so `localChanged` is `true` ONLY when a local
 * plugin's files have actually changed on disk since it was loaded.
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ ownOwners?: string[] }} [config]
 */
export function apply(ctx, config = {}) {
  const ownOwners = Array.isArray(config?.ownOwners)
    ? config.ownOwners.filter(v => typeof v === 'string' && v.trim().length > 0)
    : []

  /** @type {Map<string, string>} */
  const localFingerprints = new Map()
  let baselineSeeded = false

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
      localFingerprints.clear()
      for (const [k, v] of next) localFingerprints.set(k, v)
      baselineSeeded = true
    } catch {
      // ignore transient read errors during startup/recomposition
    }
  }

  // Capture initial disk fingerprints at startup (matches what DSH just loaded).
  void refreshBaselines()

  // Update the baseline of a reloaded local bundle so its `localChanged` clears
  // after reload, while keeping other untouched dirty plugins flagged.
  ctx.on('plugin-manager/changed', () => {
    void refreshBaselines()
  })
  ctx.on('hmr/reload', () => {
    void refreshBaselines()
  })

  async function serveList() {
    try {
      const bundles = await ctx.pluginManager.listBundles()
      if (!baselineSeeded) {
        await refreshBaselines(bundles)
      }
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
        localFingerprints,
      })
      return new Response(JSON.stringify(report), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return new Response(JSON.stringify({ error: message }), {
        status: 500,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      })
    }
  }

  // Primary transport: Connection fetch works across both Web HTTP and Electron Desktop.
  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: API_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: serveList,
    }), `plugin-sources: ${API_PATH}`)
  })
}
