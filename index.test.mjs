import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildPluginSourcesReport,
  classifyPluginSource,
  computeLocalDirFingerprint,
  detectInstallMethod,
  extractLocalPath,
  parseGitHubRef,
  readGitOriginUrl,
  resolveOfficialUpdateTarget,
  sanitizeSpec,
  summarizeVersionList,
} from './sources.js'
import { API_PATH, apply, inject, name } from './index.js'

const pkgDir = dirname(fileURLToPath(import.meta.url))

test('parseGitHubRef parses https, git+, ssh, and github: shorthands', () => {
  assert.deepEqual(parseGitHubRef('github:SZC1024/dsh-read-cap#v1.0.0'), {
    owner: 'SZC1024',
    repo: 'dsh-read-cap',
    slug: 'SZC1024/dsh-read-cap',
    url: 'https://github.com/SZC1024/dsh-read-cap',
  })
  assert.deepEqual(parseGitHubRef('git+https://github.com/PC2005-cloud/dsh-pet.git'), {
    owner: 'PC2005-cloud',
    repo: 'dsh-pet',
    slug: 'PC2005-cloud/dsh-pet',
    url: 'https://github.com/PC2005-cloud/dsh-pet',
  })
  assert.deepEqual(parseGitHubRef('git@github.com:SZC1024/dsh-anthropic-session-affinity.git'), {
    owner: 'SZC1024',
    repo: 'dsh-anthropic-session-affinity',
    slug: 'SZC1024/dsh-anthropic-session-affinity',
    url: 'https://github.com/SZC1024/dsh-anthropic-session-affinity',
  })
  assert.equal(parseGitHubRef('https://example.com/foo/bar'), null)
  assert.equal(parseGitHubRef(null), null)
})

test('sanitizeSpec strips HTTP basic-auth credentials', () => {
  assert.equal(
    sanitizeSpec('https://user:secret_token@github.com/SZC1024/private-plugin.git'),
    'https://github.com/SZC1024/private-plugin.git',
  )
  assert.equal(sanitizeSpec('git+https://token@github.com/a/b.git'), 'git+https://github.com/a/b.git')
})

test('detectInstallMethod and extractLocalPath classify link, relative file, git, registry, and tarball specs', () => {
  assert.equal(detectInstallMethod('link:D:/foo/bar'), 'local')
  assert.equal(extractLocalPath('link:D:/foo/bar'), 'D:/foo/bar')
  assert.equal(detectInstallMethod('file:../my-plugin'), 'local')
  assert.equal(extractLocalPath('file:../my-plugin', '/work/profile'), resolve('/work/profile', '../my-plugin'))
  assert.equal(detectInstallMethod('github:SZC1024/dsh-read-cap#v1.0.0'), 'git')
  assert.equal(detectInstallMethod('https://example.com/pkg-1.0.0.tgz'), 'tarball')
  assert.equal(detectInstallMethod('0.4.14'), 'registry')
  assert.equal(detectInstallMethod(undefined), 'builtin')
})

test('readGitOriginUrl extracts origin remote from .git/config and walks up monorepo subdirs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ps-git-'))
  try {
    mkdirSync(join(dir, '.git'))
    const sub = join(dir, 'packages', 'my-plugin')
    mkdirSync(sub, { recursive: true })
    writeFileSync(
      join(dir, '.git', 'config'),
      '[core]\n\trepositoryformatversion = 0\n[remote "origin"]\n\turl = https://tok@github.com/SZC1024/demo-plugin.git\n',
      'utf8',
    )
    assert.equal(readGitOriginUrl(dir), 'https://github.com/SZC1024/demo-plugin.git')
    assert.equal(readGitOriginUrl(sub), 'https://github.com/SZC1024/demo-plugin.git')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('summarizeVersionList picks newest compatible non-deprecated version or reports blocked/latest/refused', () => {
  const avail = summarizeVersionList({
    status: 'listed',
    installed: '1.3.3',
    registry: 'https://registry.npmjs.org/',
    versions: [
      { version: '2.0.0-beta.1', bundle: true, prerelease: true },
      { version: '1.4.0', bundle: true, prerelease: false, deprecated: 'bad release' },
      { version: '1.3.9', bundle: true, prerelease: false, publishedAt: '2026-12-15T10:00:00.000Z' },
    ],
  })
  assert.equal(avail.status, 'available')
  assert.equal(avail.latestVersion, '1.3.9')
  assert.equal(avail.registry, 'https://registry.npmjs.org/')

  const prereleaseAllowed = summarizeVersionList({
    status: 'listed',
    installed: '0.3.0-rc.2',
    registry: null,
    versions: [
      { version: '0.3.0-rc.3', bundle: true, prerelease: true },
    ],
  }, { includePrerelease: true })
  assert.equal(prereleaseAllowed.status, 'available')
  assert.equal(prereleaseAllowed.latestVersion, '0.3.0-rc.3')

  const blocked = summarizeVersionList({
    status: 'listed',
    installed: '1.0.0',
    registry: null,
    versions: [
      { version: '2.0.0', bundle: true, prerelease: false, incompatible: { version: '2.0.0', requirements: { dsh: '>=0.4.0' } } },
    ],
  })
  assert.equal(blocked.status, 'blocked')
  assert.equal(blocked.blockedVersion, '2.0.0')

  const latest = summarizeVersionList({ status: 'listed', installed: '1.0.0', registry: null, versions: [] })
  assert.equal(latest.status, 'latest')

  const noneInstallable = summarizeVersionList({
    status: 'listed',
    installed: '1.0.0',
    registry: null,
    versions: [{ version: '2.0.0-alpha.1', bundle: true, prerelease: true }],
  })
  assert.equal(noneInstallable.status, 'none-installable')

  const refused = summarizeVersionList({ status: 'refused', problem: 'network', reason: 'offline' })
  assert.equal(refused.status, 'refused')
  assert.equal(refused.reason, 'offline')
})

test('resolveOfficialUpdateTarget detects outdated official add-on targets', () => {
  assert.deepEqual(
    resolveOfficialUpdateTarget({
      installed: true,
      removable: true,
      availability: 'profile',
      version: '0.3.0-rc.2',
      source: '@deepseek-ai/dsh-subagent-codex@0.3.0-rc.2',
      installTarget: { spec: '@deepseek-ai/dsh-subagent-codex@0.3.0-rc.3', version: '0.3.0-rc.3' },
    }),
    { spec: '@deepseek-ai/dsh-subagent-codex@0.3.0-rc.3', version: '0.3.0-rc.3' },
  )
  assert.equal(
    resolveOfficialUpdateTarget({
      installed: true,
      removable: true,
      availability: 'profile',
      version: '0.3.0-rc.3',
      source: '@deepseek-ai/dsh-subagent-codex@0.3.0-rc.3',
      installTarget: { spec: '@deepseek-ai/dsh-subagent-codex@0.3.0-rc.3', version: '0.3.0-rc.3' },
    }),
    null,
  )
})

test('buildPluginSourcesReport classifies mine, local, public, and official plugins with update metadata', () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-ps-prof-'))
  try {
    const mineLocalDir = join(root, 'my-github-plugin')
    const pureLocalDir = join(root, 'local-only-plugin')
    const thirdPartyLocalDir = join(root, 'cloned-third-party')
    const profileDir = join(root, 'profile')

    mkdirSync(join(mineLocalDir, '.git'), { recursive: true })
    writeFileSync(join(mineLocalDir, '.git', 'config'), '[remote "origin"]\n\turl = https://github.com/SZC1024/my-github-plugin.git\n', 'utf8')
    writeFileSync(join(mineLocalDir, 'package.json'), JSON.stringify({ name: '@local/my-github-plugin', version: '1.0.0' }), 'utf8')

    mkdirSync(pureLocalDir, { recursive: true })
    writeFileSync(join(pureLocalDir, 'package.json'), JSON.stringify({ name: '@local/local-only-plugin', version: '0.1.0' }), 'utf8')

    mkdirSync(join(thirdPartyLocalDir, '.git'), { recursive: true })
    writeFileSync(join(thirdPartyLocalDir, '.git', 'config'), '[remote "origin"]\n\turl = https://github.com/other-author/forked.git\n', 'utf8')
    writeFileSync(join(thirdPartyLocalDir, 'package.json'), JSON.stringify({ name: '@local/cloned-third-party', version: '0.2.0' }), 'utf8')

    const pubModDir = join(profileDir, 'node_modules', 'dsh-pet')
    mkdirSync(pubModDir, { recursive: true })
    writeFileSync(
      join(pubModDir, 'package.json'),
      JSON.stringify({ name: 'dsh-pet', version: '0.4.14', repository: { type: 'git', url: 'git+https://github.com/PC2005-cloud/dsh-pet.git' } }),
      'utf8',
    )

    writeFileSync(
      join(profileDir, 'package.json'),
      JSON.stringify({
        name: 'test-profile',
        dependencies: {
          '@local/my-github-plugin': `link:${mineLocalDir}`,
          '@local/local-only-plugin': `link:${pureLocalDir}`,
          '@local/cloned-third-party': `link:${thirdPartyLocalDir}`,
          'dsh-pet': '0.4.14',
          'my-remote-plugin': 'github:SZC1024/my-remote-plugin#v1.2.0',
          '@deepseek-ai/dsh-feishu': '0.3.0-rc.2',
        },
      }),
      'utf8',
    )

    const bundles = [
      { name: '@deepseek-ai/dsh-base', installed: false, official: false, enabled: true, availability: 'installation' },
      {
        name: '@local/my-github-plugin', installed: true, official: false, enabled: true, removable: true,
        version: '1.0.0', source: `link:${mineLocalDir}`,
        rows: [{ rowId: 'my-gh', moduleName: '@local/my-github-plugin', entryId: 'include:my-gh' }],
      },
      { name: '@local/local-only-plugin', installed: true, official: false, enabled: true, removable: true, version: '0.1.0', source: `link:${pureLocalDir}`, rows: [] },
      { name: '@local/cloned-third-party', installed: true, official: false, enabled: true, removable: true, version: '0.2.0', source: `link:${thirdPartyLocalDir}`, rows: [] },
      { name: 'dsh-pet', installed: true, official: false, enabled: true, removable: true, update: 'registry', version: '0.4.14', source: 'dsh-pet@0.4.14', rows: [] },
      { name: 'my-remote-plugin', installed: true, official: false, enabled: false, removable: true, update: 'git', version: '1.2.0', source: 'github:SZC1024/my-remote-plugin#v1.2.0', rows: [] },
      {
        name: '@deepseek-ai/dsh-feishu', installed: true, official: false, enabled: false, removable: true,
        update: 'registry', version: '0.3.0-rc.2', source: '@deepseek-ai/dsh-feishu@0.3.0-rc.2',
        error: { code: 'incompatible-version' }, rows: [],
      },
    ]

    const report = buildPluginSourcesReport(bundles, { profileDir, ownOwners: ['SZC1024'] })
    assert.deepEqual(report.ownOwners, ['szc1024'])
    assert.deepEqual(report.counts, { total: 6, mine: 2, local: 2, public: 1, official: 1 })

    const byName = Object.fromEntries(report.items.map(i => [i.name, i]))
    assert.equal(byName['@local/my-github-plugin'].category, 'mine')
    assert.equal(byName['@local/my-github-plugin'].installMethod, 'local')
    assert.equal(byName['@local/my-github-plugin'].installSpec, 'github:SZC1024/my-github-plugin')
    assert.equal(byName['@local/my-github-plugin'].primaryEntryId, 'include:my-gh')
    assert.equal(byName['@local/my-github-plugin'].updateMode, null)

    assert.equal(byName['my-remote-plugin'].category, 'mine')
    assert.equal(byName['my-remote-plugin'].installMethod, 'git')
    assert.equal(byName['my-remote-plugin'].updateMode, 'git')

    assert.equal(byName['@local/local-only-plugin'].category, 'local')
    assert.equal(byName['@local/local-only-plugin'].github, null)

    assert.equal(byName['@local/cloned-third-party'].category, 'local')
    assert.equal(byName['@local/cloned-third-party'].github?.slug, 'other-author/forked')

    assert.equal(byName['dsh-pet'].category, 'public')
    assert.equal(byName['dsh-pet'].github?.slug, 'PC2005-cloud/dsh-pet')
    assert.equal(byName['dsh-pet'].installSpec, 'dsh-pet@0.4.14')
    assert.equal(byName['dsh-pet'].updateMode, 'registry')

    assert.equal(byName['@deepseek-ai/dsh-feishu'].category, 'official')
    assert.equal(byName['@deepseek-ai/dsh-feishu'].installSpec, '@deepseek-ai/dsh-feishu@0.3.0-rc.2')
    assert.equal(byName['@deepseek-ai/dsh-feishu'].updateMode, 'registry')
    assert.equal(byName['@deepseek-ai/dsh-feishu'].errorCode, 'incompatible-version')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('apply registers GET route on ctx.connection.fetch and disposes cleanly', async () => {
  assert.equal(name, 'plugin-sources')
  assert.deepEqual(inject, ['pluginManager'])

  let registeredRoute = null
  let disposed = false
  let effectCleanup = null

  const mockScope = {
    connection: {
      fetch: {
        register(route) {
          registeredRoute = route
          return () => { disposed = true }
        },
      },
    },
    effect(fn) {
      effectCleanup = fn()
    },
  }

  const mockCtx = {
    pluginManager: {
      async listBundles() {
        return [
          { name: 'dsh-pet', installed: true, official: false, enabled: true, update: 'registry', version: '0.4.14', source: 'dsh-pet@0.4.14' },
        ]
      },
    },
    on() {
      return () => {}
    },
    inject(deps, cb) {
      assert.deepEqual(deps, ['connection'])
      cb(mockScope)
    },
  }

  apply(mockCtx, { ownOwners: ['SZC1024'] })
  assert.ok(registeredRoute)
  assert.equal(registeredRoute.path, API_PATH)
  assert.deepEqual(registeredRoute.methods, ['GET'])
  assert.equal(registeredRoute.requestBody, 'buffered')

  const response = await registeredRoute.fetch()
  assert.equal(response.status, 200)
  const payload = await response.json()
  assert.equal(payload.counts.total, 1)
  assert.equal(payload.items[0].name, 'dsh-pet')
  assert.equal(payload.items[0].category, 'public')
  assert.equal(payload.items[0].updateMode, 'registry')

  assert.equal(disposed, false)
  effectCleanup()
  assert.equal(disposed, true)
})

test('manifest, locales, patch, client bundle, and icon satisfy DSH packaging constraints', () => {
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
  assert.equal(pkg.name, '@local/dsh-plugin-sources')
  assert.equal(pkg.engines?.dsh, '>=0.3.0-rc.2 <0.4.0-0')
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(pkg.dsh?.client?.inject.includes('@deepseek-ai/dsh-api-remotes'))
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.exports['./icon'], './icon.svg')

  for (const rel of ['index.js', 'sources.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'README.md']) {
    assert.equal(pkg.files.includes(rel), true, `${rel} should be listed in files`)
    assert.ok(statSync(join(pkgDir, rel)).size > 0, `${rel} should be non-empty`)
  }

  const clientCode = readFileSync(join(pkgDir, 'client.js'), 'utf8')
  assert.match(clientCode, /window\.__ModuleLoader__\.load\(/)
  assert.doesNotMatch(clientCode, /@deepseek-ai\/dsh-client-ui-primitives/)
  assert.doesNotMatch(clientCode, /require\(['"]@deepseek-ai\//)
  assert.doesNotMatch(clientCode, /role:\s*'tablist'/)
  assert.doesNotMatch(clientCode, /#ffffff/i)
  // Guard against Cordis 4 strict-inject regression: never read dotted remote.pluginManager on uninjected outer ctx
  assert.doesNotMatch(clientCode, /ctx\.get\(['"]remote\.pluginManager['"]\)/)
  assert.match(clientCode, /store\.setPmRemote\(scope\.remote\.pluginManager\)/)

  const en = JSON.parse(readFileSync(join(pkgDir, 'locale/en.json'), 'utf8'))
  const zh = JSON.parse(readFileSync(join(pkgDir, 'locale/zh.json'), 'utf8'))
  assert.ok(en.meta.title.length > 0 && en.meta.description.length > 0)
  assert.ok(zh.meta.title.length > 0 && zh.meta.description.length > 0)

  const icon = readFileSync(join(pkgDir, 'icon.svg'), 'utf8')
  assert.match(icon, /viewBox="0 0 36 36"/)
  assert.doesNotMatch(icon, /<(script|style|text|image|foreignObject)\b/i)
  assert.doesNotMatch(icon, /\son[a-z]+\s*=/i)
})

test('classifyPluginSource treats explicit ownOwners case-insensitively', () => {
  const owners = new Set(['szc1024'])
  assert.equal(
    classifyPluginSource(
      { name: 'some-plugin', installMethod: 'git', github: { owner: 'SZC1024', repo: 'x', slug: 'SZC1024/x', url: 'https://github.com/SZC1024/x' } },
      owners,
    ),
    'mine',
  )
})

test('computeLocalDirFingerprint detects disk changes for local plugins and clears when matching baseline', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ps-fp-'))
  try {
    writeFileSync(join(dir, 'index.js'), 'export function apply() {}', 'utf8')
    const fp1 = computeLocalDirFingerprint(dir)
    assert.ok(fp1 && fp1.includes('index.js:'))

    const bundles = [
      { name: '@local/demo', installed: true, official: false, enabled: true, version: '1.0.0', source: `link:${dir}`, rows: [] },
    ]
    const baselines = new Map([['@local/demo', fp1]])

    // Unchanged on disk -> localChanged must be false
    const clean = buildPluginSourcesReport(bundles, { localFingerprints: baselines })
    assert.equal(clean.items[0].localChanged, false)

    // Modify file -> fingerprint changes -> localChanged becomes true
    writeFileSync(join(dir, 'index.js'), 'export function apply() { return 42 }', 'utf8')
    const fp2 = computeLocalDirFingerprint(dir)
    assert.notEqual(fp2, fp1)

    const dirty = buildPluginSourcesReport(bundles, { localFingerprints: baselines })
    assert.equal(dirty.items[0].localChanged, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
