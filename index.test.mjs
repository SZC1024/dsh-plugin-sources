import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  annotateDiscoveredPlugins,
  buildPluginSourcesReport,
  checkGitHubUpdate,
  classifyPluginSource,
  compareSemver,
  computeLocalDirFingerprint,
  decodeHtmlEntities,
  detectInstallMethod,
  discoverGitHubOwnerPlugins,
  extractLocalPath,
  listGitHubOwnerRepos,
  parseGitHubOrgReposHtml,
  parseGitHubRef,
  parseGitHubUserReposHtml,
  parseGitSpecFragment,
  parseGitUploadPackRefs,
  parseOwnersInput,
  parseSemver,
  probeGitHubRepoBundle,
  readGitOriginUrl,
  readLockedGitCommits,
  resolveOfficialUpdateTarget,
  sanitizeSpec,
  summarizeVersionList,
} from './sources.js'
import {
  API_PATH,
  CHECK_GITHUB_PATH,
  DISCOVER_GITHUB_PATH,
  OWN_OWNERS_PATH,
  apply,
  clearDiscoveryCache,
  inject,
  name,
} from './index.js'

const pkgDir = dirname(fileURLToPath(import.meta.url))

function pktLine(text) {
  const payload = Buffer.from(text + '\n', 'utf8')
  const len = (payload.length + 4).toString(16).padStart(4, '0')
  return Buffer.concat([Buffer.from(len, 'ascii'), payload])
}

test('parseSemver and compareSemver handle releases and prereleases accurately', () => {
  assert.equal(parseSemver('v1.2.3')?.normalized, '1.2.3')
  assert.equal(parseSemver('0.3.0-rc.3')?.normalized, '0.3.0-rc.3')
  assert.equal(parseSemver('not-a-version'), null)
  assert.ok(compareSemver('1.1.1', '1.1.0') > 0)
  assert.ok(compareSemver('1.2.0', '1.10.0') < 0)
  assert.ok(compareSemver('1.0.0', '1.0.0-rc.1') > 0)
  assert.ok(compareSemver('0.3.0-rc.3', '0.3.0-rc.2') > 0)
  assert.equal(compareSemver('v1.0.0', '1.0.0'), 0)
})

test('parseOwnersInput supports Chinese commas, @prefix, GitHub URLs, and rejects invalid tokens', () => {
  assert.deepEqual(parseOwnersInput('@SZC1024，https://github.com/my-org/repo；Alice'), {
    ok: true,
    owners: ['SZC1024', 'my-org', 'Alice'],
  })
  assert.deepEqual(parseOwnersInput(''), { ok: true, owners: [] })
  const bad = parseOwnersInput('SZC1024, bad_name, foo--bar')
  assert.equal(bad.ok, false)
  assert.deepEqual(bad.invalid, ['bad_name', 'foo--bar'])
})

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

test('parseGitSpecFragment extracts commit SHA, tag ref, and path subdir', () => {
  const sha = '33f1f14f896c27f949d6d1ed911e256bad1742a7'
  assert.deepEqual(parseGitSpecFragment(`github:SZC1024/repo#${sha}&path:packages/plugin`), {
    ref: sha,
    commit: sha,
    subpath: 'packages/plugin',
  })
  assert.deepEqual(parseGitSpecFragment('github:SZC1024/repo#v1.0.0'), {
    ref: 'v1.0.0',
    commit: null,
    subpath: null,
  })
  assert.deepEqual(parseGitSpecFragment('github:SZC1024/repo'), {
    ref: null,
    commit: null,
    subpath: null,
  })
})

test('parseGitUploadPackRefs decodes UTF-8 byte-length pkt-lines including non-ASCII refs', () => {
  const sha100 = '1111111111111111111111111111111111111111'
  const tagObj100 = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  const sha111 = '33f1f14f896c27f949d6d1ed911e256bad1742a7'
  const tagObj111 = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
  const payload = Buffer.concat([
    pktLine('# service=git-upload-pack'),
    Buffer.from('0000', 'ascii'),
    pktLine(`${sha111} HEAD\0multi_ack symref=HEAD:refs/heads/main agent=git/github`),
    pktLine(`${sha111} refs/heads/中文分支`),
    pktLine(`${tagObj100} refs/tags/v1.0.0`),
    pktLine(`${sha100} refs/tags/v1.0.0^{}`),
    pktLine(`${tagObj111} refs/tags/v1.1.1`),
    pktLine(`${sha111} refs/tags/v1.1.1^{}`),
    pktLine(`${sha100} refs/tags/中文标签`),
    Buffer.from('0000', 'ascii'),
  ])

  const parsed = parseGitUploadPackRefs(payload)
  assert.equal(parsed.valid, true)
  assert.equal(parsed.headCommit, sha111)
  assert.equal(parsed.defaultBranch, 'main')
  assert.equal(parsed.tags.length, 2)
  assert.equal(parsed.tags[0].tag, 'v1.1.1')
  assert.equal(parsed.tags[0].version, '1.1.1')
  assert.equal(parsed.tags[0].commit, sha111)
  assert.equal(parsed.tags[1].tag, 'v1.0.0')
  assert.equal(parsed.tags[1].commit, sha100)
})

test('checkGitHubUpdate handles tags, untagged commit bumps, subpath monorepos, and malformed HTML refusals', async () => {
  const sha100 = '1111111111111111111111111111111111111111'
  const sha120 = '2222222222222222222222222222222222222222'
  const refsWithTags = Buffer.concat([
    pktLine('# service=git-upload-pack'),
    Buffer.from('0000', 'ascii'),
    pktLine(`${sha120} HEAD\0symref=HEAD:refs/heads/main`),
    pktLine(`${sha100} refs/tags/v1.0.0`),
    pktLine(`${sha120} refs/tags/v1.2.0`),
    Buffer.from('0000', 'ascii'),
  ])

  const resAvail = await checkGitHubUpdate(
    { slug: 'SZC1024/dsh-read-cap', installedVersion: '1.0.0', installedCommit: sha100.toUpperCase() },
    { fetchImpl: async () => new Response(refsWithTags, { status: 200 }) },
  )
  assert.equal(resAvail.status, 'available')
  assert.equal(resAvail.latestVersion, '1.2.0')
  assert.equal(resAvail.isCommitUpdate, false)
  assert.equal(resAvail.targetSpec, `github:SZC1024/dsh-read-cap#${sha120}`)

  const resLatest = await checkGitHubUpdate(
    { slug: 'SZC1024/dsh-read-cap', installedVersion: '1.2.0', installedCommit: sha120.toUpperCase() },
    { fetchImpl: async () => new Response(refsWithTags, { status: 200 }) },
  )
  assert.equal(resLatest.status, 'latest')
  assert.equal(resLatest.targetSpec, null)

  // Untagged repo with same version but moved HEAD commit -> commit update
  const refsNoTags = Buffer.concat([
    pktLine('# service=git-upload-pack'),
    Buffer.from('0000', 'ascii'),
    pktLine(`${sha120} HEAD\0symref=HEAD:refs/heads/main`),
    Buffer.from('0000', 'ascii'),
  ])
  const resSameVerCommit = await checkGitHubUpdate(
    { slug: 'SZC1024/untagged', installedVersion: '1.0.0', installedCommit: sha100 },
    {
      fetchImpl: async (url) => {
        if (String(url).includes('info/refs')) return new Response(refsNoTags, { status: 200 })
        return new Response(JSON.stringify({ name: '@local/untagged', version: '1.0.0' }), { status: 200 })
      },
    },
  )
  assert.equal(resSameVerCommit.status, 'available')
  assert.equal(resSameVerCommit.isCommitUpdate, true)
  assert.equal(resSameVerCommit.latestVersion, sha120.slice(0, 7))
  assert.equal(resSameVerCommit.targetSpec, `github:SZC1024/untagged#${sha120}`)

  // Monorepo subpath skips root v1.2.0 tag and checks packages/sub/package.json directly
  const resSubpath = await checkGitHubUpdate(
    { slug: 'SZC1024/mono', installedVersion: '0.5.0', installedCommit: sha100, subpath: 'packages/sub' },
    {
      fetchImpl: async (url) => {
        if (String(url).includes('info/refs')) return new Response(refsWithTags, { status: 200 })
        assert.match(String(url), /packages\/sub\/package\.json$/)
        return new Response(JSON.stringify({ name: '@local/sub', version: '0.6.0' }), { status: 200 })
      },
    },
  )
  assert.equal(resSubpath.status, 'available')
  assert.equal(resSubpath.latestVersion, '0.6.0')
  assert.equal(resSubpath.targetSpec, `github:SZC1024/mono#${sha120}&path:packages/sub`)

  // HTML captive portal / malformed 200 response must refuse instead of falsely reporting latest
  const resHtml = await checkGitHubUpdate(
    { slug: 'SZC1024/dsh-read-cap', installedVersion: '1.0.0' },
    { fetchImpl: async () => new Response('<html><body>Login</body></html>', { status: 200 }) },
  )
  assert.equal(resHtml.status, 'refused')

  // Private repo 401 reports clear authentication reason
  const resPrivate = await checkGitHubUpdate(
    { slug: 'SZC1024/private-repo', installedVersion: '1.0.0' },
    { fetchImpl: async () => new Response('Unauthorized', { status: 401 }) },
  )
  assert.equal(resPrivate.status, 'refused')
  assert.match(resPrivate.reason, /401/)
})

test('readLockedGitCommits reads 40-char commit SHAs strictly from root importer dependencies', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-ps-lock-'))
  try {
    const sha = '33f1f14f896c27f949d6d1ed911e256bad1742a7'
    writeFileSync(
      join(dir, 'pnpm-lock.yaml'),
      [
        "lockfileVersion: '9.0'",
        'importers:',
        '  .:',
        '    dependencies:',
        "      '@local/dsh-read-cap':",
        '        specifier: github:SZC1024/dsh-read-cap#v1.0.0',
        `        version: https://codeload.github.com/SZC1024/dsh-read-cap/tar.gz/${sha}`,
        '      dsh-pet:',
        '        specifier: 0.4.14',
        '        version: 0.4.14',
        '  packages/other:',
        '    dependencies:',
        "      '@local/other':",
        '        specifier: github:other/repo',
        '        version: https://codeload.github.com/other/repo/tar.gz/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      ].join('\n'),
      'utf8',
    )
    const map = readLockedGitCommits(dir)
    assert.equal(map.get('@local/dsh-read-cap'), sha)
    assert.equal(map.has('dsh-pet'), false)
    assert.equal(map.has('@local/other'), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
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

test('buildPluginSourcesReport classifies sources and restricts canCheckGitHub strictly to GitHub sourceSpec', () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-ps-prof-'))
  try {
    const mineLocalDir = join(root, 'my-github-plugin')
    const pureLocalDir = join(root, 'local-only-plugin')
    const profileDir = join(root, 'profile')

    mkdirSync(join(mineLocalDir, '.git'), { recursive: true })
    writeFileSync(join(mineLocalDir, '.git', 'config'), '[remote "origin"]\n\turl = https://github.com/SZC1024/my-github-plugin.git\n', 'utf8')
    writeFileSync(join(mineLocalDir, 'package.json'), JSON.stringify({ name: '@local/my-github-plugin', version: '1.0.0' }), 'utf8')

    mkdirSync(pureLocalDir, { recursive: true })
    writeFileSync(join(pureLocalDir, 'package.json'), JSON.stringify({ name: '@local/local-only-plugin', version: '0.1.0' }), 'utf8')

    const gitlabModDir = join(profileDir, 'node_modules', 'gitlab-pkg')
    mkdirSync(gitlabModDir, { recursive: true })
    writeFileSync(
      join(gitlabModDir, 'package.json'),
      JSON.stringify({ name: 'gitlab-pkg', version: '1.0.0', homepage: 'https://github.com/mirror/gitlab-pkg' }),
      'utf8',
    )

    writeFileSync(
      join(profileDir, 'package.json'),
      JSON.stringify({
        name: 'test-profile',
        dependencies: {
          '@local/my-github-plugin': `link:${mineLocalDir}`,
          '@local/local-only-plugin': `link:${pureLocalDir}`,
          'my-remote-plugin': 'github:SZC1024/my-remote-plugin#v1.2.0',
          'gitlab-pkg': 'https://gitlab.com/org/gitlab-pkg.git',
        },
      }),
      'utf8',
    )

    const bundles = [
      { name: '@local/my-github-plugin', installed: true, official: false, enabled: true, removable: true, version: '1.0.0', source: `link:${mineLocalDir}`, rows: [] },
      { name: '@local/local-only-plugin', installed: true, official: false, enabled: true, removable: true, version: '0.1.0', source: `link:${pureLocalDir}`, rows: [] },
      { name: 'my-remote-plugin', installed: true, official: false, enabled: false, removable: true, update: 'git', version: '1.2.0', source: 'github:SZC1024/my-remote-plugin#v1.2.0', rows: [] },
      { name: 'gitlab-pkg', installed: true, official: false, enabled: true, removable: true, version: '1.0.0', source: 'https://gitlab.com/org/gitlab-pkg.git', rows: [] },
    ]

    const report = buildPluginSourcesReport(bundles, { profileDir, ownOwners: ['SZC1024'], canSaveOwners: true })
    const byName = Object.fromEntries(report.items.map(i => [i.name, i]))

    assert.equal(byName['my-remote-plugin'].canCheckGitHub, true)
    assert.equal(byName['my-remote-plugin'].sourceGitHub?.slug, 'SZC1024/my-remote-plugin')

    // GitLab install must NOT be marked canCheckGitHub even if homepage points to GitHub
    assert.equal(byName['gitlab-pkg'].canCheckGitHub, false)
    assert.equal(byName['gitlab-pkg'].sourceGitHub, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('apply registers list, check-github, and own-owners routes and rejects invalid owner inputs with 400', async () => {
  assert.equal(name, 'plugin-sources')
  assert.deepEqual(inject, ['pluginManager'])

  const routes = new Map()
  let savedConfig = null
  const fakeEntry = { id: 'include:plugin-sources' }

  const mockScope = {
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return () => {}
        },
      },
    },
    effect(fn) {
      return fn()
    },
  }

  const mockCtx = {
    fiber: { entry: fakeEntry },
    get(key) {
      if (key === 'configEditor') {
        return {
          entries() { return [fakeEntry] },
          async edit(_entry, fn) {
            savedConfig = fn({ ownOwners: [] })
          },
        }
      }
      return undefined
    },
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
  assert.ok(routes.has(API_PATH))
  assert.ok(routes.has(CHECK_GITHUB_PATH))
  assert.ok(routes.has(OWN_OWNERS_PATH))

  // Valid save with Chinese comma & GitHub URL
  const saveOk = await routes.get(OWN_OWNERS_PATH).fetch(new Request('http://localhost' + OWN_OWNERS_PATH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ownOwners: '@SZC1024，https://github.com/other-org' }),
  }))
  assert.equal(saveOk.status, 200)
  assert.deepEqual((await saveOk.json()).ownOwners, ['SZC1024', 'other-org'])
  assert.deepEqual(savedConfig, { ownOwners: ['SZC1024', 'other-org'] })

  // Immediate /list read reflects newly saved ownOwners before fiber restart
  const listAfterSave = await (await routes.get(API_PATH).fetch(new Request('http://localhost' + API_PATH))).json()
  assert.deepEqual(listAfterSave.configuredOwners, ['SZC1024', 'other-org'])

  // Invalid username must return 400 and NOT overwrite savedConfig
  const saveBad = await routes.get(OWN_OWNERS_PATH).fetch(new Request('http://localhost' + OWN_OWNERS_PATH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ownOwners: 'bad_handle!' }),
  }))
  assert.equal(saveBad.status, 400)
  assert.deepEqual(savedConfig, { ownOwners: ['SZC1024', 'other-org'] })

  // Malformed JSON must return 400
  const saveMalformed = await routes.get(OWN_OWNERS_PATH).fetch(new Request('http://localhost' + OWN_OWNERS_PATH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: 'not json',
  }))
  assert.equal(saveMalformed.status, 400)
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

    const clean = buildPluginSourcesReport(bundles, { localFingerprints: baselines })
    assert.equal(clean.items[0].localChanged, false)

    writeFileSync(join(dir, 'index.js'), 'export function apply() { return 42 }', 'utf8')
    const fp2 = computeLocalDirFingerprint(dir)
    assert.notEqual(fp2, fp1)

    const dirty = buildPluginSourcesReport(bundles, { localFingerprints: baselines })
    assert.equal(dirty.items[0].localChanged, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('decodeHtmlEntities decodes named and numeric entities and strips HTML tags', () => {
  assert.equal(decodeHtmlEntities('A &amp; B &lt;3&gt; &quot;hi&quot; &#39;ok&#x21; <b>bold</b>'), 'A & B <3> "hi" \'ok! bold')
})

test('parseGitHubUserReposHtml extracts source, fork, archived repos, description, and next page link', () => {
  const html = `
    <div id="user-repositories-list"><ul>
      <li class="col-12 public source" itemprop="owns">
        <h3><a href="/SZC1024/dsh-read-cap" itemprop="name codeRepository">dsh-read-cap</a></h3>
        <p itemprop="description">Cap &amp; limit read output</p>
        <relative-time datetime="2026-12-10T01:02:03Z"></relative-time>
      </li>
      <li class="col-12 public fork archived" itemprop="owns">
        <h3><a href="/SZC1024/old-fork" itemprop="name codeRepository">old-fork</a></h3>
        <span>Forked from <a href="/other/repo">other/repo</a></span>
      </li>
    </ul>
    <a class="next_page" rel="next" href="/SZC1024?page=2&amp;tab=repositories">Next</a>
    </div>
  `
  const parsed = parseGitHubUserReposHtml(html, 'szc1024')
  assert.equal(parsed.recognizedPage, true)
  assert.equal(parsed.isOrgHint, false)
  assert.equal(parsed.nextPageUrl, 'https://github.com/SZC1024?page=2&tab=repositories')
  assert.equal(parsed.repos.length, 2)
  assert.deepEqual(parsed.repos[0], {
    owner: 'SZC1024',
    repo: 'dsh-read-cap',
    slug: 'SZC1024/dsh-read-cap',
    url: 'https://github.com/SZC1024/dsh-read-cap',
    description: 'Cap & limit read output',
    isFork: false,
    isArchived: false,
    updatedAt: '2026-12-10T01:02:03Z',
  })
  assert.equal(parsed.repos[1].isFork, true)
  assert.equal(parsed.repos[1].isArchived, true)
})

test('parseGitHubOrgReposHtml parses embeddedData orgReposPageRoute payload', () => {
  const embedded = JSON.stringify({
    payload: {
      orgReposPageRoute: {
        pageCount: 2,
        repositories: [
          {
            name: 'dsh-demo',
            owner: 'my-org',
            description: 'Org DSH bundle',
            isFork: false,
            type: 'Public',
            lastUpdated: { timestamp: '2026-12-12T00:00:00Z' },
          },
          {
            name: 'old-tool',
            owner: 'my-org',
            description: null,
            isFork: true,
            type: 'Public archive',
          },
        ],
      },
    },
  })
  const html = `<html><script type="application/json" data-target="react-app.embeddedData">${embedded}</script></html>`
  const parsed = parseGitHubOrgReposHtml(html, 'my-org')
  assert.equal(parsed.recognizedPage, true)
  assert.equal(parsed.pageCount, 2)
  assert.equal(parsed.repos.length, 2)
  assert.equal(parsed.repos[0].slug, 'my-org/dsh-demo')
  assert.equal(parsed.repos[1].isFork, true)
  assert.equal(parsed.repos[1].isArchived, true)
})

test('listGitHubOwnerRepos handles pagination, org redirect, 404, and REST API rate-limit fallback', async () => {
  const page1Html = `
    <div id="user-repositories-list">
      <li class="public source" itemprop="owns">
        <a href="/alice/dsh-one" itemprop="name codeRepository">dsh-one</a>
      </li>
      <a class="next_page" rel="next" href="/alice?page=2&amp;tab=repositories">Next</a>
    </div>
  `
  const page2Html = `
    <div id="user-repositories-list">
      <li class="public source" itemprop="owns">
        <a href="/alice/dsh-two" itemprop="name codeRepository">dsh-two</a>
      </li>
    </div>
  `
  const paged = await listGitHubOwnerRepos('alice', {
    fetchImpl: async (url) => {
      const u = String(url)
      if (u.includes('page=2')) return new Response(page2Html, { status: 200 })
      return new Response(page1Html, { status: 200 })
    },
  })
  assert.equal(paged.ok, true)
  assert.deepEqual(paged.repos.map(r => r.slug), ['alice/dsh-one', 'alice/dsh-two'])

  // Account not found returns 404 immediately without API fallback
  let calls = 0
  const notFound = await listGitHubOwnerRepos('no-such-user-xyz', {
    fetchImpl: async () => {
      calls += 1
      return new Response('Not Found', { status: 404 })
    },
  })
  assert.equal(notFound.ok, false)
  assert.equal(notFound.notFound, true)
  assert.equal(calls, 1)

  // HTML failure falls back to REST API and reports rate limit cleanly
  const rateLimited = await listGitHubOwnerRepos('bob', {
    fetchImpl: async (url) => {
      if (String(url).startsWith('https://api.github.com/')) {
        return new Response('rate limit', { status: 403 })
      }
      return new Response('gateway error', { status: 502 })
    },
  })
  assert.equal(rateLimited.ok, false)
  assert.match(rateLimited.reason, /rate limit/i)
})

test('probeGitHubRepoBundle validates dsh.bundle.patch, loads localized meta and safe SVG icon, and rejects unsafe SVG', async () => {
  const validSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><circle cx="18" cy="18" r="10"/></svg>'
  const unsafeSvg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'

  const validBundle = await probeGitHubRepoBundle(
    { owner: 'SZC1024', repo: 'dsh-demo', slug: 'SZC1024/dsh-demo', url: 'https://github.com/SZC1024/dsh-demo', isFork: false, isArchived: false },
    {
      fetchImpl: async (url) => {
        const u = String(url)
        if (u.endsWith('/package.json')) {
          return new Response(JSON.stringify({
            name: '@local/dsh-demo',
            version: '1.2.3',
            description: 'Fallback desc',
            engines: { dsh: '>=0.3.0-rc.2 <0.4.0-0' },
            exports: { './locale/*.json': './locale/*.json', './icon': './icon.svg' },
            dsh: { bundle: { patch: './cordis.patch.yml' } },
          }), { status: 200 })
        }
        if (u.endsWith('/locale/zh.json')) {
          return new Response(JSON.stringify({ meta: { title: '演示插件', description: '中文简介' } }), { status: 200 })
        }
        if (u.endsWith('/locale/en.json')) {
          return new Response(JSON.stringify({ meta: { title: 'Demo plugin', description: 'English desc' } }), { status: 200 })
        }
        if (u.endsWith('/icon.svg')) {
          return new Response(validSvg, { status: 200 })
        }
        return new Response('Not Found', { status: 404 })
      },
    },
  )
  assert.ok(validBundle)
  assert.equal(validBundle.packageName, '@local/dsh-demo')
  assert.equal(validBundle.version, '1.2.3')
  assert.equal(validBundle.installSpec, 'github:SZC1024/dsh-demo')
  assert.equal(validBundle.enginesDsh, '>=0.3.0-rc.2 <0.4.0-0')
  assert.deepEqual(validBundle.meta?.title, { en: 'Demo plugin', zh: '演示插件' })
  assert.deepEqual(validBundle.meta?.description, { en: 'English desc', zh: '中文简介' })
  assert.match(validBundle.meta?.icon ?? '', /^data:image\/svg\+xml;base64,/)

  // Non-DSH package without dsh.bundle.patch is ignored
  const nonDsh = await probeGitHubRepoBundle(
    { owner: 'SZC1024', repo: 'plain-js', slug: 'SZC1024/plain-js', url: 'https://github.com/SZC1024/plain-js' },
    {
      fetchImpl: async () => new Response(JSON.stringify({ name: 'plain-js', version: '1.0.0' }), { status: 200 }),
    },
  )
  assert.equal(nonDsh, null)

  // Unsafe SVG icon is dropped while preserving bundle metadata
  const unsafeIconBundle = await probeGitHubRepoBundle(
    { owner: 'SZC1024', repo: 'dsh-xss', slug: 'SZC1024/dsh-xss', url: 'https://github.com/SZC1024/dsh-xss' },
    {
      fetchImpl: async (url) => {
        const u = String(url)
        if (u.endsWith('/package.json')) {
          return new Response(JSON.stringify({
            name: '@local/dsh-xss',
            version: '1.0.0',
            icon: './icon.svg',
            dsh: { bundle: { patch: './cordis.patch.yml' } },
          }), { status: 200 })
        }
        if (u.endsWith('/icon.svg')) return new Response(unsafeSvg, { status: 200 })
        return new Response('Not Found', { status: 404 })
      },
    },
  )
  assert.ok(unsafeIconBundle)
  assert.equal(unsafeIconBundle.meta?.icon, undefined)
})

test('discoverGitHubOwnerPlugins prioritizes DSH repos, tolerates partial owner errors, and annotateDiscoveredPlugins matches live installs', async () => {
  const goodHtml = `
    <div id="user-repositories-list">
      <li class="public source" itemprop="owns"><a href="/SZC1024/random-app" itemprop="name codeRepository">random-app</a></li>
      <li class="public source" itemprop="owns"><a href="/SZC1024/dsh-alpha" itemprop="name codeRepository">dsh-alpha</a></li>
      <li class="public source" itemprop="owns"><a href="/SZC1024/dsh-beta" itemprop="name codeRepository">dsh-beta</a></li>
    </div>
  `
  const res = await discoverGitHubOwnerPlugins(['SZC1024', 'missing-owner'], {
    maxReposPerOwner: 2,
    fetchImpl: async (url) => {
      const u = String(url)
      if (u.includes('github.com/SZC1024')) return new Response(goodHtml, { status: 200 })
      if (u.includes('github.com/missing-owner')) return new Response('Not Found', { status: 404 })
      if (u.includes('/SZC1024/dsh-alpha/HEAD/package.json')) {
        return new Response(JSON.stringify({ name: '@local/dsh-alpha', version: '1.0.0', dsh: { bundle: { patch: './cordis.patch.yml' } } }), { status: 200 })
      }
      if (u.includes('/SZC1024/dsh-beta/HEAD/package.json')) {
        return new Response(JSON.stringify({ name: '@local/dsh-beta', version: '2.0.0', dsh: { bundle: { patch: './cordis.patch.yml' } } }), { status: 200 })
      }
      return new Response('Not Found', { status: 404 })
    },
  })
  // Even with maxReposPerOwner=2 across 3 repos, both `dsh-*` repos were prioritized ahead of `random-app`
  assert.equal(res.truncated, true)
  assert.equal(res.scannedRepos, 2)
  assert.equal(res.ownerErrors.length, 1)
  assert.equal(res.ownerErrors[0].owner, 'missing-owner')
  assert.deepEqual(res.plugins.map(p => p.packageName), ['@local/dsh-alpha', '@local/dsh-beta'])

  const annotated = annotateDiscoveredPlugins(
    res.plugins,
    [{ name: '@local/dsh-alpha', installed: true, enabled: false, version: '1.0.0', source: 'github:SZC1024/dsh-alpha' }],
    [],
  )
  assert.equal(annotated[0].installed, true)
  assert.equal(annotated[0].enabled, false)
  assert.equal(annotated[0].installedName, '@local/dsh-alpha')
  assert.equal(annotated[1].installed, false)
})

test('Host discover endpoint caches scan results, supports force=1, and re-annotates against live bundles', async () => {
  clearDiscoveryCache()
  const routes = new Map()
  let discoverCalls = 0
  let liveBundles = []

  const mockScope = {
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return () => {}
        },
      },
    },
    effect(fn) { return fn() },
  }
  const mockCtx = {
    fiber: { entry: { id: 'include:plugin-sources' } },
    get() { return undefined },
    pluginManager: {
      async listBundles() { return liveBundles },
    },
    on() { return () => {} },
    inject(_deps, cb) { cb(mockScope) },
  }

  apply(mockCtx, {
    ownOwners: ['SZC1024'],
    _discoverImpl: async (owners) => {
      discoverCalls += 1
      return {
        scannedAt: '2026-12-24T00:00:00.000Z',
        owners,
        scannedRepos: 4,
        totalRepos: 4,
        truncated: false,
        ownerErrors: [],
        plugins: [
          {
            packageName: '@local/dsh-read-cap',
            version: '1.0.0',
            description: 'Read cap',
            enginesDsh: '>=0.3.0-rc.1 <0.4.0-0',
            meta: null,
            owner: 'SZC1024',
            repo: 'dsh-read-cap',
            slug: 'SZC1024/dsh-read-cap',
            url: 'https://github.com/SZC1024/dsh-read-cap',
            installSpec: 'github:SZC1024/dsh-read-cap',
            isFork: false,
            isArchived: false,
            updatedAt: null,
          },
        ],
      }
    },
  })

  assert.ok(routes.has(DISCOVER_GITHUB_PATH))

  // First request runs discovery
  const r1 = await (await routes.get(DISCOVER_GITHUB_PATH).fetch(new Request('http://localhost' + DISCOVER_GITHUB_PATH))).json()
  assert.equal(discoverCalls, 1)
  assert.equal(r1.cached, false)
  assert.equal(r1.plugins[0].installed, false)

  // After bundle installs, second cached request still reflects live installed=true without re-scraping GitHub
  liveBundles = [{ name: '@local/dsh-read-cap', installed: true, enabled: true, version: '1.0.0', source: 'github:SZC1024/dsh-read-cap' }]
  const r2 = await (await routes.get(DISCOVER_GITHUB_PATH).fetch(new Request('http://localhost' + DISCOVER_GITHUB_PATH))).json()
  assert.equal(discoverCalls, 1)
  assert.equal(r2.cached, true)
  assert.equal(r2.plugins[0].installed, true)
  assert.equal(r2.plugins[0].enabled, true)

  // force=1 bypasses cache
  const r3 = await (await routes.get(DISCOVER_GITHUB_PATH).fetch(new Request('http://localhost' + DISCOVER_GITHUB_PATH + '?force=1'))).json()
  assert.equal(discoverCalls, 2)
  assert.equal(r3.cached, false)
  clearDiscoveryCache()
})
