# Plugin sources (`@local/dsh-plugin-sources`)

Adds a **Sources** tab on the DeepSeek Harness **Plugins** page and prominent source badges on each plugin's detail page so you can tell at a glance where every installed plugin comes from and which ones have updates:

- **My repos**: plugins linked locally or installed from GitHub that belong to your own GitHub owner handle(s).
- **Local only**: plugins installed from a local directory (`link:` / `file:`) with no linked personal GitHub repository.
- **Public community**: third-party plugins installed from npm or another author's GitHub repository.
- **Official**: DSH official add-on bundles installed into the profile (plus **Built-in** badges on shipped bundle detail pages).
- **One-click updates (npm, GitHub & official)**:
  - Automatically checks npm registry packages (`pluginManager.listVersions`), public GitHub repositories (including locally linked Git checkouts whose `origin` points to GitHub, via Git smart-HTTP `info/refs`, unaffected by GitHub REST API rate limits), and official add-ons.
  - Highlights updatable cards with an **Updates** filter pill and supports in-place updates (native `pluginManager.updateBundle` with rollback for registry & commit-pinned Git bundles, pinned-commit upgrades for tag/branch GitHub installs, and safe fast-forward `git pull` + reload for clean locally linked GitHub checkouts).
  - Surfaces a **Reload** button for locally linked plugins only when their files on disk have actually changed since loading.
- **In-tab personal GitHub owner setup**: click **Set owners** directly inside the **Sources** tab to save `ownOwners` to your profile configuration — useful on machines where your own plugins are installed via `github:<owner>/<repo>` rather than local `link:` paths.
- **Automatic GitHub account plugin discovery & one-click install**: once your GitHub account(s) are set (or auto-detected), automatically scans your public repositories (personal accounts and organizations, without depending on unauthenticated GitHub REST API rate limits), detects every DSH bundle (`dsh.bundle.patch`), displays localized titles, descriptions, and icons, and lets you click **Install** directly through DSH's native install dialog without copying install specs.

## Install

A plain-JavaScript DSH bundle with no build step and no runtime dependencies.

From a Git repository, in **Plugins → Add plugin**:

```
github:SZC1024/dsh-plugin-sources
```

Pin a published tag or full commit to keep reinstalls reproducible:

```
github:SZC1024/dsh-plugin-sources#<tag-or-commit>
```

From a local checkout, enter the absolute directory path. The installed copy is a link, so later edits take effect when the plugin reloads.

Requires DSH `>=0.3.0-rc.1 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (`engines.dsh`). The same bundle runs on both release lines without a configuration change. The client uses `remote:pluginManager` on 0.4 and the legacy `remote.pluginManager` key on 0.3; it subscribes only once, even when both spellings work.

## Configuration

Row config in `cordis.patch.yml` (`id: plugin-sources`), editable directly from the **Sources** tab:

- `ownOwners`: Array of GitHub usernames/organizations treated as yours (for example `["SZC1024"]`). When empty, any GitHub owner found in your locally linked plugins' `.git/config` or `package.json` is automatically recognized.
