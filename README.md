# Plugin sources (`@local/dsh-plugin-sources`)

Adds a **Sources** tab on the DeepSeek Harness **Plugins** page and prominent source badges on each plugin's detail page so you can tell at a glance where every installed plugin comes from and which ones have updates:

- **My repos**: plugins linked locally or installed from GitHub that belong to your own GitHub owner handle(s).
- **Local only**: plugins installed from a local directory (`link:` / `file:`) with no linked personal GitHub repository.
- **Public community**: third-party plugins installed from npm or another author's GitHub repository.
- **Official**: DSH official add-on bundles installed into the profile (plus **Built-in** badges on shipped bundle detail pages).
- **One-click updates**: automatically checks npm registry packages and official add-ons for newer compatible versions, highlights updatable cards with an **Updates** filter pill, updates in place through DSH's native `pluginManager.updateBundle()`, and surfaces a **Reload** button for locally linked plugins only when their files on disk have changed since loading.

## Install

A plain-JavaScript DSH bundle with no build step and no runtime dependencies.

From a Git repository, in **Plugins → Add plugin**:

```
github:SZC1024/dsh-plugin-sources
```

Pin a tag or full commit to keep reinstalls reproducible:

```
github:SZC1024/dsh-plugin-sources#v1.1.1
```

From a local checkout, enter the absolute directory path. The installed copy is a link, so later edits take effect when the plugin reloads.

Requires DSH `>=0.3.0-rc.2 <0.4.0-0` (`engines.dsh`); installation on another version is refused until that range is widened.

Updating a Git-installed copy means uninstall and install again: DSH lists versions only for registry packages, so a Git copy has no update button.

## Configuration

Optional row config in `cordis.patch.yml` (`id: plugin-sources`):

- `ownOwners`: Array of GitHub usernames/organizations treated as yours (for example `["SZC1024"]`). When empty, any GitHub owner found in your locally linked plugins' `.git/config` or `package.json` is automatically recognized.
