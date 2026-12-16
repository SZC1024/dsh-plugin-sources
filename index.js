import { buildPluginSourcesReport } from './sources.js'

export const name = 'plugin-sources'
export const inject = ['pluginManager']

export const API_PATH = '/api/plugin-sources/v1/list'

/**
 * Expose a read-only authenticated endpoint returning installed plugins grouped
 * by source (mine / local / public / official), including update eligibility
 * metadata (`updateMode`, `officialUpdateTarget`, `primaryEntryId`).
 *
 * Registers on `ctx.connection.fetch` (which handles both Desktop IPC and Web HTTP
 * under `/api`). Actual version checking and updates run directly through DSH's
 * official `ctx.remote.pluginManager` RPC methods on the client so permissions,
 * safety rollbacks, and HMR lifecycles stay 100% native.
 *
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ ownOwners?: string[] }} [config]
 */
export function apply(ctx, config = {}) {
  const ownOwners = Array.isArray(config?.ownOwners)
    ? config.ownOwners.filter(v => typeof v === 'string' && v.trim().length > 0)
    : []

  async function serveList() {
    try {
      const bundles = await ctx.pluginManager.listBundles()
      const report = buildPluginSourcesReport(bundles, {
        profileDir: process.env.DSH_PROFILE_DIR,
        ownOwners,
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
