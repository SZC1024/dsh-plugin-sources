import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildPluginSourcesReport,
  classifyPluginSource,
  detectInstallMethod,
  extractLocalPath,
  parseGitHubRef,
  readGitOriginUrl,
  sanitizeSpec,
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

test('buildPluginSourcesReport classifies mine, local, public, and official plugins accurately', () => {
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
      { name: '@local/my-github-plugin', installed: true, official: false, enabled: true, version: '1.0.0', source: `link:${mineLocalDir}` },
      { name: '@local/local-only-plugin', installed: true, official: false, enabled: true, version: '0.1.0', source: `link:${pureLocalDir}` },
      { name: '@local/cloned-third-party', installed: true, official: false, enabled: true, version: '0.2.0', source: `link:${thirdPartyLocalDir}` },
      { name: 'dsh-pet', installed: true, official: false, enabled: true, version: '0.4.14', source: 'dsh-pet@0.4.14' },
      { name: 'my-remote-plugin', installed: true, official: false, enabled: false, version: '1.2.0', source: 'github:SZC1024/my-remote-plugin#v1.2.0' },
      { name: '@deepseek-ai/dsh-feishu', installed: true, official: false, enabled: false, version: '0.3.0-rc.2', source: '@deepseek-ai/dsh-feishu@0.3.0-rc.2' },
    ]

    // With explicit ownOwners, third-party cloned local plugin stays 'local' instead of polluting ownOwners
    const report = buildPluginSourcesReport(bundles, { profileDir, ownOwners: ['SZC1024'] })
    assert.deepEqual(report.ownOwners, ['szc1024'])
    assert.deepEqual(report.counts, { total: 6, mine: 2, local: 2, public: 1, official: 1 })

    const byName = Object.fromEntries(report.items.map(i => [i.name, i]))
    assert.equal(byName['@local/my-github-plugin'].category, 'mine')
    assert.equal(byName['@local/my-github-plugin'].installMethod, 'local')
    assert.equal(byName['@local/my-github-plugin'].installSpec, 'github:SZC1024/my-github-plugin')

    assert.equal(byName['my-remote-plugin'].category, 'mine')
    assert.equal(byName['my-remote-plugin'].installMethod, 'git')
    assert.equal(byName['my-remote-plugin'].installSpec, 'github:SZC1024/my-remote-plugin#v1.2.0')

    assert.equal(byName['@local/local-only-plugin'].category, 'local')
    assert.equal(byName['@local/local-only-plugin'].github, null)

    assert.equal(byName['@local/cloned-third-party'].category, 'local')
    assert.equal(byName['@local/cloned-third-party'].github?.slug, 'other-author/forked')

    assert.equal(byName['dsh-pet'].category, 'public')
    assert.equal(byName['dsh-pet'].github?.slug, 'PC2005-cloud/dsh-pet')
    assert.equal(byName['dsh-pet'].installSpec, 'dsh-pet@0.4.14')

    assert.equal(byName['@deepseek-ai/dsh-feishu'].category, 'official')
    assert.equal(byName['@deepseek-ai/dsh-feishu'].installSpec, '@deepseek-ai/dsh-feishu@0.3.0-rc.2')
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
          { name: 'dsh-pet', installed: true, official: false, enabled: true, version: '0.4.14', source: 'dsh-pet@0.4.14' },
        ]
      },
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
