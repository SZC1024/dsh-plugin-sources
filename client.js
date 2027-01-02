window.__ModuleLoader__.load({
  id: '@local/dsh-plugin-sources',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useState, useMemo, useCallback, useRef } = React;

    const SELF_PACKAGE = '@local/dsh-plugin-sources';
    const NS = 'pluginSources';
    const API_LIST_ROUTE = 'api/plugin-sources/v1/list';
    const API_CHECK_GH_ROUTE = 'api/plugin-sources/v1/check-github';
    const API_DISCOVER_GH_ROUTE = 'api/plugin-sources/v1/discover';
    const API_OWN_OWNERS_ROUTE = 'api/plugin-sources/v1/own-owners';
    const API_PULL_LOCAL_ROUTE = 'api/plugin-sources/v1/pull-local';

    const DICT = {
      zh: {
        tabLabel: '来源',
        filterGroupLabel: '按来源筛选插件',
        summaryAll: '全部 ({count})',
        filterUpdates: '可更新 ({count})',
        filterDiscover: '可安装 ({count})',
        catMine: '我的仓库',
        catDiscoverAvailable: '账号可安装',
        catDiscoverInstalled: '账号中已安装',
        catLocal: '仅本地',
        catPublic: '公开社区',
        catOfficial: '官方插件',
        badgeMineLocal: '本地 · 我的仓库',
        badgeMineGit: 'GitHub · 我的仓库',
        badgeDiscovered: '账号发现',
        badgeFork: 'Fork',
        badgeArchived: '已归档',
        badgeLocal: '仅本地目录',
        badgePublicNpm: '公开 npm',
        badgePublicGit: '公开 GitHub',
        badgePublicOther: '公开来源',
        badgeOfficial: '官方按需',
        badgeBuiltIn: 'DSH 内置',
        badgeUpdateAvailable: '可更新 {label}',
        badgeLocalChanged: '本地已改动，待重载',
        badgeLocalChangedShort: '待重载',
        badgeLocalChangedSelf: '本地已改动，重启 DSH 生效',
        badgeLocalChangedSelfShort: '需重启 DSH',
        badgeUpdateBlocked: '新版需升级 DSH',
        badgeChecking: '检查中…',
        badgeCheckFailed: '检查失败',
        badgeIncompatible: '版本不兼容',
        badgeProblem: '插件异常',
        methodLocal: '本地链接',
        methodGit: 'Git 仓库',
        methodRegistry: 'npm 公开源',
        methodTarball: '压缩包',
        stateEnabled: '已启用',
        stateDisabled: '已停用',
        stateNotInstalled: '未安装',
        checkUpdates: '检查更新',
        checkingProgress: '检查中 {current}/{total}',
        refreshing: '刷新中…',
        loading: '正在读取插件来源…',
        error: '无法读取插件来源，请重试。',
        retry: '重试',
        dismiss: '关闭',
        emptyAll: '当前没有通过用户安装的插件。',
        emptyCategory: '该分类下没有插件。',
        emptyUpdates: '所有支持检查的 npm / GitHub / 官方插件均已是最新。',
        emptyMineHint: '暂无匹配插件；点击上方「设置账号」填入你的 GitHub 用户名，即可自动归类并发现账号下的所有公开 DSH 插件。',
        copyInstall: '复制安装标识',
        copyNewSpec: '复制新版标识',
        copyInstallAria: '复制 {name} 的安装标识',
        copied: '已复制',
        copyFailed: '复制失败',
        updateBtn: '更新到 {label}',
        updateBtnAria: '将 {name} 更新到 {label}',
        confirmUpdateBtn: '确认更新 {from} → {to}',
        confirmUpdateShortBtn: '确认更新到 {to}',
        confirmUpdateAria: '确认更新 {name} 到 {to}',
        cancel: '取消',
        updatingBtn: '更新中…',
        updateStepChecking: '校验中…',
        updateStepRemoving: '移除旧版…',
        updateStepInstalling: '安装新版…',
        updateStepRestoring: '回滚中…',
        updateDone: '已更新到 {label}',
        updateRestart: '已安装 {label}，重启 DSH 后生效',
        updateRestored: '更新失败，已自动恢复旧版',
        updateFailed: '更新失败：{reason}',
        updateNeedsBuildApproval: '新版包含安装脚本需授权，请前往详情页确认更新。',
        selfGitUpdateHint: '这是插件自身，请复制新版标识后在「添加插件」中重装。',
        selfLocalChangedHint: '这是插件自身，本地改动需重启 DSH 后生效。',
        reloadLocalBtn: '热重载',
        reloadLocalAria: '热重载本地插件 {name}',
        reloadingLocalBtn: '重载中…',
        reloadDone: '已重新加载',
        reloadRestart: '需重启 DSH 生效',
        reloadFailed: '重载失败：{reason}',
        pullLocalBtn: '拉取 {label}',
        pullLocalAria: '拉取本地仓库 {name} 到 {label}',
        confirmPullBtn: '确认拉取 {from} → {to}',
        confirmPullShortBtn: '确认拉取 {to}',
        confirmPullAria: '确认拉取 {name} 到 {to}',
        pullingLocalBtn: '拉取中…',
        pullDoneReloaded: '已拉取 {label} 并重载',
        pullDoneOnly: '已拉取 {label}',
        pullDoneReloadSelf: '已拉取 {label}，重启 DSH 后生效',
        pullDoneManualReload: '已拉取 {label}，请重载或重启 DSH 生效',
        pullDoneRestart: '已拉取 {label}，重启 DSH 后生效',
        pullDoneNeedReload: '已拉取 {label}，请手动热重载或重启 DSH（{reason}）',
        pullDoneUpToDate: '本地分支已是最新',
        pullDoneBranchUpToDate: '当前分支 {branch} 已是最新（远程默认分支可能有更新）',
        pullDirtyWorktree: '本地仓库有未提交改动，请先提交或暂存后再拉取。',
        pullDetachedHead: '本地仓库处于游离 HEAD 状态，请先切换到分支后再拉取。',
        pullDiverged: '本地分支与远程存在分叉，无法快进拉取，请手动 git pull 处理。',
        pullFailed: '拉取失败：{reason}',
        recheckOne: '重试检查',
        recheckOneAria: '重新检查 {name} 的更新',
        openDetailsBtn: '打开详情页',
        ownOwnersHint: '我的 GitHub 账号：{owners}',
        ownOwnersAutoHint: '我的 GitHub 账号：{owners}（自动识别）',
        ownOwnersUnset: '未设置个人 GitHub 账号（设置后自动发现账号下的 DSH 插件）',
        editOwnersBtn: '设置账号',
        ownersInputLabel: '个人 GitHub 用户名（多个用逗号分隔，留空恢复自动识别）',
        ownersPlaceholder: '例如 SZC1024（留空恢复自动识别）',
        saveOwnersBtn: '保存',
        savingOwnersBtn: '保存中…',
        savedOwnersNotice: '已保存',
        saveOwnersFailed: '保存失败：{reason}',
        updatesJumpBtn: '发现 {count} 个插件可更新，点击查看',
        updatesBannerNone: '已检查完毕（含 npm / GitHub / 官方插件），暂无可用更新',
        updatesNoCheckable: '当前没有可自动检查版本的插件',
        sourcePathLabel: '本地目录：',
        repoLabel: '仓库：',
        specLabel: '安装方式：',
        pkgNameLabel: '包名：',
        enginesLabel: 'DSH 要求：',
        installBtn: '安装',
        installBtnAria: '安装 {name}',
        installingBtn: '安装中…',
        installDone: '已安装并启用',
        installRestart: '已安装，重启 DSH 后生效',
        installFailed: '安装失败：{reason}',
        enableBtn: '启用',
        enableBtnAria: '启用 {name}',
        openDetailsAria: '打开 {name} 的详情页',
        enablingBtn: '启用中…',
        enableDone: '已启用',
        enableRestart: '已启用，重启 DSH 后生效',
        enableOverridden: '已启用，但当前被更高优先级配置覆盖',
        enableFailed: '启用失败：{reason}',
        discoverScanningShort: '正在扫描账号仓库…',
        discoverScanningAria: '正在扫描 GitHub 账号下的 DSH 插件',
        discoverScanningDetail: '正在扫描 {owners} 的公开仓库，查找可安装的 DSH 插件…',
        discoverSummaryAvail: '发现 {total} 个插件（{available} 个可安装）',
        discoverSummaryAllInstalled: '已发现 {total} 个插件，均已安装',
        discoverSummaryNone: '未发现公开 DSH 插件',
        discoverSummaryError: '仓库扫描失败',
        discoverSummaryPartialError: '发现 {total} 个插件（部分账号扫描失败）',
        discoverSummaryPartialProbeError: '发现 {total} 个插件（{failed} 个仓库探测失败）',
        discoverSummaryProbeIncompleteNone: '{failed}/{scanned} 个仓库探测失败，结果不完整',
        discoverRescanBtn: '重新扫描',
        discoverRetryBtn: '重试扫描',
        discoverAllInstalledHint: '已在 {owners} 的公开仓库中发现 {total} 个 DSH 插件，均已安装。',
        discoverNoPluginsHint: '在 {owners} 的公开仓库中未发现声明 dsh.bundle.patch 的 DSH 插件。',
        discoverUnsetHint: '填写你的 GitHub 账号后，将自动发现账号下的所有公开 DSH 插件，点击即可直接安装。',
        discoverTruncatedNote: '仓库数量较多，已优先扫描前 {scanned} / {total} 个仓库。',
        discoverOwnerError: '扫描 {owner} 失败：{reason}',
        discoverProbeErrorsBanner: '有 {failed}/{scanned} 个仓库因网络超时或异常未能检查（如 {sample}），发现数量可能不完整。',
        discoverProbeErrorsAllBanner: '全部 {scanned} 个仓库均未能完成检查（如 {sample}），请检查网络后重试。',
        discoverFatalError: '无法扫描 GitHub 账号仓库：{reason}',
      },
      en: {
        tabLabel: 'Sources',
        filterGroupLabel: 'Filter plugins by source',
        summaryAll: 'All ({count})',
        filterUpdates: 'Updates ({count})',
        filterDiscover: 'Available ({count})',
        catMine: 'My repos',
        catDiscoverAvailable: 'Available from my account',
        catDiscoverInstalled: 'Already installed from my account',
        catLocal: 'Local only',
        catPublic: 'Public community',
        catOfficial: 'Official',
        badgeMineLocal: 'Local · My repo',
        badgeMineGit: 'GitHub · My repo',
        badgeDiscovered: 'Account repo',
        badgeFork: 'Fork',
        badgeArchived: 'Archived',
        badgeLocal: 'Local only',
        badgePublicNpm: 'Public npm',
        badgePublicGit: 'Public GitHub',
        badgePublicOther: 'Public',
        badgeOfficial: 'Official add-on',
        badgeBuiltIn: 'Built-in',
        badgeUpdateAvailable: 'Update {label}',
        badgeLocalChanged: 'Local changes pending reload',
        badgeLocalChangedShort: 'Pending reload',
        badgeLocalChangedSelf: 'Local changes; restart DSH to apply',
        badgeLocalChangedSelfShort: 'Restart DSH',
        badgeUpdateBlocked: 'Needs newer DSH',
        badgeChecking: 'Checking…',
        badgeCheckFailed: 'Check failed',
        badgeIncompatible: 'Incompatible',
        badgeProblem: 'Problem',
        methodLocal: 'Local link',
        methodGit: 'Git repo',
        methodRegistry: 'npm registry',
        methodTarball: 'Tarball',
        stateEnabled: 'Enabled',
        stateDisabled: 'Disabled',
        stateNotInstalled: 'Not installed',
        checkUpdates: 'Check updates',
        checkingProgress: 'Checking {current}/{total}',
        refreshing: 'Refreshing…',
        loading: 'Loading plugin sources…',
        error: 'Could not load plugin sources.',
        retry: 'Retry',
        dismiss: 'Dismiss',
        emptyAll: 'No user-installed plugins in this profile.',
        emptyCategory: 'No plugins in this category.',
        emptyUpdates: 'All checkable npm / GitHub / official plugins are up to date.',
        emptyMineHint: 'No matching plugins yet; click "Set owners" above to categorize and auto-discover public DSH plugins on your GitHub account.',
        copyInstall: 'Copy install spec',
        copyNewSpec: 'Copy new spec',
        copyInstallAria: 'Copy install spec for {name}',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        updateBtn: 'Update to {label}',
        updateBtnAria: 'Update {name} to {label}',
        confirmUpdateBtn: 'Confirm {from} → {to}',
        confirmUpdateShortBtn: 'Confirm update to {to}',
        confirmUpdateAria: 'Confirm updating {name} to {to}',
        cancel: 'Cancel',
        updatingBtn: 'Updating…',
        updateStepChecking: 'Checking…',
        updateStepRemoving: 'Removing…',
        updateStepInstalling: 'Installing…',
        updateStepRestoring: 'Restoring…',
        updateDone: 'Updated to {label}',
        updateRestart: 'Installed {label}; restart DSH to apply',
        updateRestored: 'Update failed; previous version restored',
        updateFailed: 'Update failed: {reason}',
        updateNeedsBuildApproval: 'New version requires build script approval — open details to confirm.',
        selfGitUpdateHint: 'To update this plugin itself from GitHub, copy the new spec and reinstall via Add plugin.',
        selfLocalChangedHint: 'This is the plugin itself; restart DSH to apply local changes.',
        reloadLocalBtn: 'Reload',
        reloadLocalAria: 'Reload local plugin {name}',
        reloadingLocalBtn: 'Reloading…',
        reloadDone: 'Reloaded',
        reloadRestart: 'Restart DSH to apply',
        reloadFailed: 'Reload failed: {reason}',
        pullLocalBtn: 'Pull {label}',
        pullLocalAria: 'Pull local repository {name} to {label}',
        confirmPullBtn: 'Confirm pull {from} → {to}',
        confirmPullShortBtn: 'Confirm pull {to}',
        confirmPullAria: 'Confirm pulling {name} to {to}',
        pullingLocalBtn: 'Pulling…',
        pullDoneReloaded: 'Pulled {label} and reloaded',
        pullDoneOnly: 'Pulled {label}',
        pullDoneReloadSelf: 'Pulled {label}; restart DSH to apply',
        pullDoneManualReload: 'Pulled {label}; reload or restart DSH to apply',
        pullDoneRestart: 'Pulled {label}; restart DSH to apply',
        pullDoneNeedReload: 'Pulled {label}; reload or restart DSH to apply ({reason})',
        pullDoneUpToDate: 'Local branch is already up to date',
        pullDoneBranchUpToDate: 'Current branch {branch} is already up to date (remote default branch may be ahead)',
        pullDirtyWorktree: 'Local repo has uncommitted changes; commit or stash them before pulling.',
        pullDetachedHead: 'Local repo is on a detached HEAD; check out a branch before pulling.',
        pullDiverged: 'Local branch diverged from origin and cannot fast-forward; run git pull manually.',
        pullFailed: 'Pull failed: {reason}',
        recheckOne: 'Retry check',
        recheckOneAria: 'Retry update check for {name}',
        openDetailsBtn: 'Open details',
        ownOwnersHint: 'My GitHub owner(s): {owners}',
        ownOwnersAutoHint: 'My GitHub owner(s): {owners} (auto)',
        ownOwnersUnset: 'No personal GitHub owner set (set yours to auto-discover your DSH plugins)',
        editOwnersBtn: 'Set owners',
        ownersInputLabel: 'Personal GitHub usernames (comma-separated, leave blank for auto-detect)',
        ownersPlaceholder: 'e.g. SZC1024 (blank = auto)',
        saveOwnersBtn: 'Save',
        savingOwnersBtn: 'Saving…',
        savedOwnersNotice: 'Saved',
        saveOwnersFailed: 'Save failed: {reason}',
        updatesJumpBtn: '{count} update(s) available — view',
        updatesBannerNone: 'All checked npm / GitHub / official plugins are up to date',
        updatesNoCheckable: 'No auto-checkable plugins installed',
        sourcePathLabel: 'Local path: ',
        repoLabel: 'Repo: ',
        specLabel: 'Installed via: ',
        pkgNameLabel: 'Package: ',
        enginesLabel: 'DSH engine: ',
        installBtn: 'Install',
        installBtnAria: 'Install {name}',
        installingBtn: 'Installing…',
        installDone: 'Installed and enabled',
        installRestart: 'Installed; restart DSH to apply',
        installFailed: 'Install failed: {reason}',
        enableBtn: 'Enable',
        enableBtnAria: 'Enable {name}',
        openDetailsAria: 'Open details for {name}',
        enablingBtn: 'Enabling…',
        enableDone: 'Enabled',
        enableRestart: 'Enabled; restart DSH to apply',
        enableOverridden: 'Enabled, but overridden by a higher-priority layer',
        enableFailed: 'Enable failed: {reason}',
        discoverScanningShort: 'Scanning account repos…',
        discoverScanningAria: 'Scanning GitHub account repositories for DSH plugins',
        discoverScanningDetail: 'Scanning public repositories under {owners} for DSH plugins…',
        discoverSummaryAvail: '{total} plugin(s) found ({available} available)',
        discoverSummaryAllInstalled: '{total} plugin(s) found, all installed',
        discoverSummaryNone: 'No public DSH plugins found',
        discoverSummaryError: 'Repo scan failed',
        discoverSummaryPartialError: '{total} plugin(s) found (some owners failed)',
        discoverSummaryPartialProbeError: '{total} plugin(s) found ({failed} repo probe(s) failed)',
        discoverSummaryProbeIncompleteNone: '{failed}/{scanned} repo probe(s) failed; result incomplete',
        discoverRescanBtn: 'Rescan',
        discoverRetryBtn: 'Retry scan',
        discoverAllInstalledHint: 'Found {total} DSH plugin(s) under {owners}; all are already installed.',
        discoverNoPluginsHint: 'No public repositories with dsh.bundle.patch were found under {owners}.',
        discoverUnsetHint: 'Set your GitHub username above to automatically discover public DSH plugins on your account for one-click install.',
        discoverTruncatedNote: 'Large account: prioritized the first {scanned} of {total} repositories.',
        discoverOwnerError: 'Could not scan {owner}: {reason}',
        discoverProbeErrorsBanner: '{failed} of {scanned} repositories could not be inspected (e.g. {sample}); plugin count may be incomplete.',
        discoverProbeErrorsAllBanner: 'None of the {scanned} repositories could be inspected (e.g. {sample}); check network and retry.',
        discoverFatalError: 'Could not scan GitHub account repositories: {reason}',
      },
    };

    const CSS = `
.dsh-ps-wrap {
  --ps-warn-text: color-mix(in srgb, var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)) 58%, var(--dsw-alias-label-primary));
  --ps-success-text: color-mix(in srgb, var(--dsw-alias-state-success-primary) 55%, var(--dsw-alias-label-primary));
  --ps-accent: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--dsw-alias-label-primary);
}
body[data-ds-dark-theme] .dsh-ps-wrap,
body[data-ds-dark-theme] .dsh-ps-badge {
  --ps-warn-text: color-mix(in srgb, var(--dsw-alias-state-warn-secondary, var(--dsw-alias-state-warn-primary)) 82%, var(--dsw-alias-label-primary));
  --ps-success-text: color-mix(in srgb, var(--dsw-alias-state-success-secondary, var(--dsw-alias-state-success-primary)) 82%, var(--dsw-alias-label-primary));
}
.dsh-ps-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 12px;
}
.dsh-ps-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.dsh-ps-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.dsh-ps-pill[data-empty='true'] {
  opacity: 0.56;
}
.dsh-ps-pill[data-highlight='true'] {
  border-color: color-mix(in srgb, var(--ps-accent) 45%, transparent);
  color: var(--ps-accent);
}
@media (hover: hover) {
  .dsh-ps-pill:hover {
    border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
    background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
    color: var(--dsw-alias-label-primary);
    opacity: 1;
  }
}
.dsh-ps-pill[aria-pressed='true'] {
  border-color: var(--ps-accent);
  background: color-mix(in srgb, var(--ps-accent) 12%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-primary);
  opacity: 1;
}
.dsh-ps-pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.dsh-ps-dot-mine { background: var(--ps-accent); }
.dsh-ps-dot-local { background: var(--dsw-alias-state-warn-primary); }
.dsh-ps-dot-public { background: var(--dsw-alias-state-success-primary); }
.dsh-ps-dot-official { background: var(--dsw-alias-label-secondary); }
.dsh-ps-dot-updates { background: var(--ps-accent); }
.dsh-ps-dot-discover { background: var(--ps-accent); }

.dsh-ps-refresh {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.dsh-ps-refresh:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
@media (hover: hover) {
  .dsh-ps-refresh:hover:not(:disabled) {
    border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
    color: var(--dsw-alias-label-primary);
    background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1));
  }
}
.dsh-ps-subbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-top: -6px;
}
.dsh-ps-owners-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dsh-ps-hint {
  margin: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-owners-form {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  max-width: 100%;
}
.dsh-ps-input {
  height: 28px;
  flex: 1 1 200px;
  min-width: 180px;
  max-width: 100%;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  box-sizing: border-box;
}
.dsh-ps-input:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--ps-accent));
  outline-offset: 1px;
  border-color: var(--ps-accent);
}
.dsh-ps-link-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-link, var(--ps-accent));
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-ps-link-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
@media (hover: hover) {
  .dsh-ps-link-btn:hover:not(:disabled) {
    text-decoration: underline;
  }
}
.dsh-ps-live {
  min-height: 0;
}
.dsh-ps-summary-note {
  margin: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-jump-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-link, var(--ps-accent));
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
@media (hover: hover) {
  .dsh-ps-jump-btn:hover {
    text-decoration: underline;
  }
}
.dsh-ps-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dsh-ps-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dsh-ps-group-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}
.dsh-ps-group-count {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-ps-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-left-width: 3px;
  border-radius: 12px;
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1));
}
.dsh-ps-card[data-cat='mine'] {
  border-left-color: var(--ps-accent);
}
.dsh-ps-card[data-cat='local'] {
  border-left-color: var(--dsw-alias-state-warn-primary);
}
.dsh-ps-card[data-cat='public'] {
  border-left-color: var(--dsw-alias-state-success-primary);
}
.dsh-ps-card[data-cat='official'] {
  border-left-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
}
.dsh-ps-card[data-cat='discover'] {
  border-left-color: var(--ps-accent);
}
.dsh-ps-card[data-has-update='true'] {
  border-top-color: color-mix(in srgb, var(--ps-accent) 40%, var(--dsw-alias-border-l2));
  border-right-color: color-mix(in srgb, var(--ps-accent) 40%, var(--dsw-alias-border-l2));
  border-bottom-color: color-mix(in srgb, var(--ps-accent) 40%, var(--dsw-alias-border-l2));
}
.dsh-ps-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0.5px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
}
.dsh-ps-icon img {
  width: 28px;
  height: 28px;
  object-fit: contain;
  display: block;
}
.dsh-ps-card-body {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}
.dsh-ps-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
}
.dsh-ps-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dsh-ps-name-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  text-align: left;
  text-decoration: none;
  overflow-wrap: anywhere;
  cursor: pointer;
}
@media (hover: hover) {
  .dsh-ps-name-btn:hover {
    text-decoration: underline;
  }
}
.dsh-ps-pkg {
  font-family: var(--ds-font-family-code, 'SF Mono', Consolas, Menlo);
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-state {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.dsh-ps-state-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-state-idle-primary);
}
.dsh-ps-state[data-enabled='true'] .dsh-ps-state-dot {
  background: var(--dsw-alias-state-success-primary);
}
.dsh-ps-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-meta-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}
.dsh-ps-meta-label {
  flex: none;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-code {
  font-family: var(--ds-font-family-code, 'SF Mono', Consolas, Menlo);
  font-size: 11.5px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.dsh-ps-link {
  color: var(--dsw-alias-link, var(--ps-accent));
  text-decoration: none;
  overflow-wrap: anywhere;
}
@media (hover: hover) {
  .dsh-ps-link:hover {
    text-decoration: underline;
  }
}
.dsh-ps-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}
.dsh-ps-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-ps-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.dsh-ps-btn[data-variant='primary'] {
  border-color: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary));
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary));
  color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base));
}
@media (hover: hover) {
  .dsh-ps-btn:hover:not(:disabled) {
    border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
    background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  }
  .dsh-ps-btn[data-variant='primary']:hover:not(:disabled) {
    border-color: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary));
    background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary));
  }
}
.dsh-ps-pill:focus-visible,
.dsh-ps-refresh:focus-visible,
.dsh-ps-name-btn:focus-visible,
.dsh-ps-btn:focus-visible,
.dsh-ps-link:focus-visible,
.dsh-ps-jump-btn:focus-visible,
.dsh-ps-link-btn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)));
  outline-offset: 2px;
}
.dsh-ps-badge {
  --ps-warn-text: color-mix(in srgb, var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)) 58%, var(--dsw-alias-label-primary));
  --ps-success-text: color-mix(in srgb, var(--dsw-alias-state-success-primary) 55%, var(--dsw-alias-label-primary));
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 19px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  border: 0.5px solid transparent;
}
.dsh-ps-badge[data-tone='mine'] {
  color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 12%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 28%, transparent);
}
.dsh-ps-badge[data-tone='local'] {
  color: var(--ps-warn-text);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
}
.dsh-ps-badge[data-tone='public'] {
  color: var(--ps-success-text);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
}
.dsh-ps-badge[data-tone='official'] {
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2));
  border-color: var(--dsw-alias-border-l2);
}
.dsh-ps-badge[data-tone='update'] {
  color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 15%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 40%, transparent);
  font-weight: 600;
}
.dsh-ps-badge[data-tone='warn'] {
  color: var(--ps-warn-text);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
}
.dsh-ps-badge[data-tone='error'] {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent);
}
.dsh-ps-feedback-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.dsh-ps-feedback {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-ps-feedback[data-tone='success'] {
  color: var(--ps-success-text);
}
.dsh-ps-feedback[data-tone='warn'] {
  color: var(--ps-warn-text);
}
.dsh-ps-feedback[data-tone='error'] {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-ps-status {
  margin: 0;
  font-size: 13px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ps-error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  font-size: 13px;
  color: var(--dsw-alias-label-primary);
}
.dsh-ps-error-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dsh-ps-error > span,
.dsh-ps-warn-box > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.dsh-ps-owners-cluster {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dsh-ps-ext-icon {
  margin-left: 3px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  font-weight: 400;
}
.dsh-ps-sep {
  color: var(--dsw-alias-border-l2);
  font-size: 12px;
  user-select: none;
}
.dsh-ps-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dsh-ps-progress {
  position: relative;
  height: 3px;
  width: 100%;
  border-radius: 999px;
  background: var(--dsw-alias-border-l1, var(--dsw-alias-bg-layer-2));
  overflow: hidden;
}
.dsh-ps-progress-bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: 36%;
  border-radius: 999px;
  background: var(--ps-accent);
  animation: dsh-ps-indeterminate 1.25s ease-in-out infinite;
}
@keyframes dsh-ps-indeterminate {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(380%); }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-ps-progress-bar {
    width: 100%;
    opacity: 0.45;
    animation: none;
  }
}
.dsh-ps-empty-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1));
}
.dsh-ps-empty-box > .dsh-ps-status {
  min-width: 0;
  flex: 1 1 200px;
  overflow-wrap: anywhere;
}
.dsh-ps-warn-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 9px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent);
  font-size: 12.5px;
  color: var(--dsw-alias-label-primary);
}
@media (max-width: 480px) {
  .dsh-ps-owners-bar,
  .dsh-ps-owners-form {
    width: 100%;
  }
  .dsh-ps-input {
    flex: 1 1 100%;
    min-width: 0;
  }
  .dsh-ps-card {
    padding: 10px 12px;
    gap: 10px;
  }
  .dsh-ps-icon {
    width: 32px;
    height: 32px;
    border-radius: 8px;
  }
  .dsh-ps-icon img {
    width: 22px;
    height: 22px;
  }
}
@media (pointer: coarse) {
  .dsh-ps-input {
    font-size: 16px;
  }
}
`;

    function resolveApiUrl(route) {
      const base = (typeof document !== 'undefined' && document.baseURI)
        ? document.baseURI
        : (typeof location !== 'undefined' ? location.href : 'http://127.0.0.1/');
      try {
        return new URL(route, base).href;
      } catch {
        return '/' + route;
      }
    }

    function sendOnce(route, init) {
      const transport = typeof window !== 'undefined' ? window.__DSH_TRANSPORT__ : undefined;
      if (transport && typeof transport.fetch === 'function') {
        return transport.fetch(route, { cache: 'no-store', ...init });
      }
      return fetch(resolveApiUrl(route), { cache: 'no-store', credentials: 'same-origin', ...init });
    }

    async function callHostApi(route, init) {
      let res = await sendOnce(route, init);
      // Retry briefly on 404 in case the Host plugin fiber is mid-restart after a config edit.
      if (res.status === 404) {
        await new Promise(r => setTimeout(r, 180));
        res = await sendOnce(route, init);
      }
      return res;
    }

    function mountStyle() {
      if (typeof document === 'undefined' || !document.head) return () => {};
      const el = document.createElement('style');
      el.setAttribute('data-dsh-plugin-sources', '');
      el.textContent = CSS;
      document.head.appendChild(el);
      return () => {
        el.remove();
      };
    }

    function makeRequestId() {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
      return 'ps-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    }

    function cleanVersion(version) {
      return String(version || '').replace(/^v/i, '');
    }

    function formatVersion(version) {
      if (!version) return null;
      return 'v' + cleanVersion(version);
    }

    function formatUpdateLabel(avail) {
      if (!avail || !avail.version) return '';
      if (avail.isCommitUpdate) return '@' + String(avail.version).replace(/^@/, '');
      return 'v' + cleanVersion(avail.version);
    }

    function parseSemverLite(raw) {
      if (typeof raw !== 'string') return null;
      const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(raw.trim());
      if (!m) return null;
      return {
        major: Number(m[1]),
        minor: Number(m[2]),
        patch: Number(m[3]),
        pre: m[4] ? m[4].split('.').map(p => (/^\d+$/.test(p) ? Number(p) : p)) : [],
      };
    }

    function isSemverGreater(a, b) {
      const pa = parseSemverLite(a);
      const pb = parseSemverLite(b);
      if (!pa || !pb) return false;
      if (pa.major !== pb.major) return pa.major > pb.major;
      if (pa.minor !== pb.minor) return pa.minor > pb.minor;
      if (pa.patch !== pb.patch) return pa.patch > pb.patch;
      if (pa.pre.length === 0 && pb.pre.length === 0) return false;
      if (pa.pre.length === 0) return true;
      if (pb.pre.length === 0) return false;
      const len = Math.max(pa.pre.length, pb.pre.length);
      for (let i = 0; i < len; i++) {
        if (i >= pa.pre.length) return false;
        if (i >= pb.pre.length) return true;
        if (pa.pre[i] === pb.pre[i]) continue;
        const aNum = typeof pa.pre[i] === 'number';
        const bNum = typeof pb.pre[i] === 'number';
        if (aNum && bNum) return pa.pre[i] > pb.pre[i];
        if (aNum) return false;
        if (bNum) return true;
        return String(pa.pre[i]) > String(pb.pre[i]);
      }
      return false;
    }

    function summarizeVersionList(list, includePrerelease) {
      if (!list || list.status !== 'listed') {
        return {
          status: 'refused',
          latestVersion: null,
          registry: null,
          publishedAt: null,
          blockedVersion: null,
          blockedRequirements: null,
          reason: (list && list.reason) ? list.reason : null,
        };
      }
      const versions = Array.isArray(list.versions) ? list.versions : [];
      const registry = typeof list.registry === 'string' ? list.registry : null;
      const usable = v => Boolean(v && v.bundle && !v.incompatible);
      const stable = versions.find(v => usable(v) && !v.deprecated && !v.prerelease);
      const pre = includePrerelease ? versions.find(v => usable(v) && !v.deprecated) : undefined;
      const pick = stable || pre;
      if (pick) {
        return {
          status: 'available',
          latestVersion: pick.version,
          registry,
          publishedAt: typeof pick.publishedAt === 'string' ? pick.publishedAt : null,
          blockedVersion: null,
          blockedRequirements: null,
          reason: null,
        };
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
        };
      }
      const blocked = versions.find(v => v && (!v.prerelease || includePrerelease) && v.incompatible);
      if (blocked && blocked.incompatible) {
        return {
          status: 'blocked',
          latestVersion: null,
          registry,
          publishedAt: null,
          blockedVersion: blocked.version || null,
          blockedRequirements: blocked.incompatible.requirements || null,
          reason: null,
        };
      }
      return {
        status: 'none-installable',
        latestVersion: null,
        registry,
        publishedAt: null,
        blockedVersion: null,
        blockedRequirements: null,
        reason: null,
      };
    }

    function isCheckableRegistryItem(item) {
      return Boolean(item && item.updateMode === 'registry');
    }

    function isCheckableGitHubItem(item) {
      return Boolean(item && item.canCheckGitHub && item.sourceGitHub && item.sourceGitHub.slug);
    }

    function isCheckableItem(item, canListRegistry) {
      if (isCheckableGitHubItem(item)) return true;
      return Boolean(canListRegistry && isCheckableRegistryItem(item));
    }

    function availableUpdateFor(item, checkEntry) {
      if (item.officialUpdateTarget && item.officialUpdateTarget.version !== item.version) {
        return {
          kind: 'official',
          version: item.officialUpdateTarget.version,
          registry: null,
          spec: item.officialUpdateTarget.spec,
          isCommitUpdate: false,
        };
      }
      if (
        checkEntry
        && checkEntry.phase === 'done'
        && checkEntry.installedVersion === item.version
        && checkEntry.summary
        && checkEntry.summary.status === 'available'
        && checkEntry.summary.latestVersion
      ) {
        if (checkEntry.kind === 'github') {
          const itemCommit = item.gitCommit || null;
          if (checkEntry.installedCommit !== itemCommit) return null;
          return {
            kind: item.installMethod === 'local' ? 'local-git' : 'github',
            version: checkEntry.summary.latestVersion,
            registry: null,
            spec: checkEntry.summary.targetSpec,
            tag: checkEntry.summary.latestTag || null,
            commit: checkEntry.summary.latestCommit || null,
            isCommitUpdate: Boolean(checkEntry.summary.isCommitUpdate),
          };
        }
        if (checkEntry.summary.latestVersion !== item.version) {
          return {
            kind: 'registry',
            version: checkEntry.summary.latestVersion,
            registry: checkEntry.summary.registry,
            spec: null,
            isCommitUpdate: false,
          };
        }
      }
      return null;
    }

    function normalizeOwnersKey(owners) {
      if (!Array.isArray(owners) || owners.length === 0) return '';
      return [...owners]
        .filter(o => typeof o === 'string' && o.trim().length > 0)
        .map(o => o.trim().toLowerCase())
        .sort()
        .join(',');
    }

    function reconcileDiscoveredPlugin(plugin, installedItems) {
      const slugLower = String(plugin.slug || '').toLowerCase();
      const live = Array.isArray(installedItems)
        ? installedItems.find(it =>
            it.name === plugin.packageName
            || (it.github && String(it.github.slug || '').toLowerCase() === slugLower)
          )
        : null;
      if (live) {
        return {
          ...plugin,
          installed: true,
          enabled: Boolean(live.enabled),
          installedName: live.name,
          installedVersion: live.version || null,
          installedMethod: live.installMethod || null,
          readOnlyReason: live.readOnlyReason || null,
          errorCode: live.errorCode || null,
        };
      }
      // When live report items are loaded, trust live membership for profile-installed packages
      // while keeping built-in/non-profile installation matches from the Host annotation.
      if (Array.isArray(installedItems) && plugin.installed && plugin.installedMethod !== 'builtin') {
        return {
          ...plugin,
          installed: false,
          enabled: false,
          installedName: null,
          installedVersion: null,
          installedMethod: null,
          readOnlyReason: null,
          errorCode: null,
        };
      }
      return plugin;
    }

    function createStore() {
      let state = {
        status: 'idle',
        refreshing: false,
        report: null,
        error: null,
        checks: {},
        checkingProgress: null,
        actions: {},
        lastCheckedNone: false,
        discovery: {
          status: 'idle',
          ownersKey: '',
          data: null,
          error: null,
          refreshing: false,
        },
      };
      const listeners = new Set();
      let pmRemote = null;
      let inflightLoad = null;
      let rerunLoad = false;
      let inflightCheckAll = null;
      let discoverySeq = 0;
      const inflightSingleChecks = new Map();
      let wantAutoCheck = false;
      let canListVersionsNow = false;
      let disposed = false;

      function emit() {
        if (disposed) return;
        for (const fn of listeners) fn();
      }

      function patch(next) {
        if (disposed) return;
        state = { ...state, ...next };
        emit();
      }

      function getPmRemote() {
        return pmRemote;
      }

      function setPmRemote(pm) {
        pmRemote = pm || null;
        if (pmRemote && state.report) {
          void checkUnchecked(state.report);
        }
      }

      function isAnyMutationRunning() {
        return Object.values(state.actions).some(a => a && a.phase === 'running');
      }

      function reconcileWithItems(items) {
        const byName = new Map(items.map(it => [it.name, it]));
        const nextChecks = {};
        let checksChanged = false;
        for (const [pkgName, entry] of Object.entries(state.checks)) {
          const item = byName.get(pkgName);
          const stillCheckable = item && (isCheckableRegistryItem(item) || isCheckableGitHubItem(item));
          const sameCommit = entry.kind !== 'github' || entry.installedCommit === (item && item.gitCommit ? item.gitCommit : null);
          if (!stillCheckable || entry.installedVersion !== item.version || !sameCommit) {
            checksChanged = true;
            continue;
          }
          nextChecks[pkgName] = entry;
        }
        const nextActions = {};
        let actionsChanged = false;
        for (const [pkgName, act] of Object.entries(state.actions)) {
          if (!act) continue;
          const item = byName.get(pkgName);
          if (act.phase === 'done' && item && act.settledVersion && act.settledVersion !== item.version) {
            actionsChanged = true;
            continue;
          }
          nextActions[pkgName] = act;
        }
        if (checksChanged || actionsChanged) {
          patch({
            ...(checksChanged ? { checks: nextChecks } : {}),
            ...(actionsChanged ? { actions: nextActions } : {}),
          });
        }
      }

      async function load(force) {
        if (!force && state.status === 'ready' && state.report) return state.report;
        if (inflightLoad) {
          if (force) rerunLoad = true;
          return inflightLoad;
        }

        const hasData = state.report !== null;
        patch({
          status: hasData ? state.status : 'loading',
          refreshing: true,
          error: null,
        });

        inflightLoad = (async () => {
          let lastData = null;
          try {
            do {
              rerunLoad = false;
              const res = await callHostApi(API_LIST_ROUTE, { method: 'GET' });
              if (!res.ok) throw new Error('HTTP ' + res.status);
              const data = await res.json();
              lastData = data;
              patch({ status: 'ready', refreshing: rerunLoad, report: data, error: null });
              reconcileWithItems(Array.isArray(data.items) ? data.items : []);
            } while (rerunLoad && !disposed);
            return lastData;
          } catch (err) {
            rerunLoad = false;
            patch({
              status: 'error',
              refreshing: false,
              error: err instanceof Error ? err.message : String(err),
            });
            return null;
          } finally {
            inflightLoad = null;
          }
        })();
        return inflightLoad;
      }

      async function checkOneRegistry(item) {
        const pm = getPmRemote();
        if (!pm || typeof pm.listVersions !== 'function' || !canListVersionsNow) return;
        const targetVersionAtStart = item.version;
        patch({
          checks: {
            ...state.checks,
            [item.name]: { phase: 'checking', kind: 'registry', installedVersion: targetVersionAtStart },
          },
        });
        try {
          const answer = await pm.listVersions(item.name, {});
          if (disposed) return;
          const latestItems = state.report && Array.isArray(state.report.items) ? state.report.items : [];
          const curItem = latestItems.find(it => it.name === item.name);
          if (!curItem || curItem.version !== targetVersionAtStart || !isCheckableRegistryItem(curItem)) {
            const cleaned = { ...state.checks };
            delete cleaned[item.name];
            patch({ checks: cleaned });
            return;
          }
          const includePrerelease = Boolean(targetVersionAtStart && targetVersionAtStart.includes('-'));
          const summary = answer && answer.ok
            ? summarizeVersionList(answer.value, includePrerelease)
            : {
                status: 'refused',
                latestVersion: null,
                registry: null,
                publishedAt: null,
                blockedVersion: null,
                blockedRequirements: null,
                reason: answer && answer.error ? answer.error.message : 'RPC error',
              };
          patch({
            checks: {
              ...state.checks,
              [item.name]: {
                phase: 'done',
                kind: 'registry',
                installedVersion: targetVersionAtStart,
                summary,
                checkedAt: Date.now(),
              },
            },
          });
        } catch (err) {
          if (disposed) return;
          patch({
            checks: {
              ...state.checks,
              [item.name]: {
                phase: 'done',
                kind: 'registry',
                installedVersion: targetVersionAtStart,
                summary: {
                  status: 'refused',
                  latestVersion: null,
                  registry: null,
                  publishedAt: null,
                  blockedVersion: null,
                  blockedRequirements: null,
                  reason: err instanceof Error ? err.message : String(err),
                },
                checkedAt: Date.now(),
              },
            },
          });
        }
      }

      async function checkOneGitHub(item) {
        const targetVersionAtStart = item.version;
        const targetCommitAtStart = item.gitCommit || null;
        patch({
          checks: {
            ...state.checks,
            [item.name]: {
              phase: 'checking',
              kind: 'github',
              installedVersion: targetVersionAtStart,
              installedCommit: targetCommitAtStart,
            },
          },
        });
        try {
          const route = API_CHECK_GH_ROUTE + '?name=' + encodeURIComponent(item.name);
          const res = await callHostApi(route, { method: 'GET' });
          if (disposed) return;
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          const latestItems = state.report && Array.isArray(state.report.items) ? state.report.items : [];
          const curItem = latestItems.find(it => it.name === item.name);
          const curCommit = curItem && curItem.gitCommit ? curItem.gitCommit : null;
          if (!curItem || curItem.version !== targetVersionAtStart || curCommit !== targetCommitAtStart || !isCheckableGitHubItem(curItem)) {
            const cleaned = { ...state.checks };
            delete cleaned[item.name];
            patch({ checks: cleaned });
            return;
          }
          const summary = {
            status: data && (data.status === 'available' || data.status === 'latest') ? data.status : 'refused',
            latestVersion: data && data.latestVersion ? data.latestVersion : null,
            latestTag: data && data.latestTag ? data.latestTag : null,
            latestCommit: data && data.latestCommit ? data.latestCommit : null,
            targetSpec: data && data.targetSpec ? data.targetSpec : null,
            isCommitUpdate: Boolean(data && data.isCommitUpdate),
            registry: null,
            reason: data && data.reason ? data.reason : null,
          };
          patch({
            checks: {
              ...state.checks,
              [item.name]: {
                phase: 'done',
                kind: 'github',
                installedVersion: targetVersionAtStart,
                installedCommit: targetCommitAtStart,
                summary,
                checkedAt: Date.now(),
              },
            },
          });
        } catch (err) {
          if (disposed) return;
          patch({
            checks: {
              ...state.checks,
              [item.name]: {
                phase: 'done',
                kind: 'github',
                installedVersion: targetVersionAtStart,
                installedCommit: targetCommitAtStart,
                summary: {
                  status: 'refused',
                  latestVersion: null,
                  latestTag: null,
                  latestCommit: null,
                  targetSpec: null,
                  isCommitUpdate: false,
                  registry: null,
                  reason: err instanceof Error ? err.message : String(err),
                },
                checkedAt: Date.now(),
              },
            },
          });
        }
      }

      async function checkOne(item) {
        if (!item || isAnyMutationRunning()) return;
        if (inflightSingleChecks.has(item.name)) return inflightSingleChecks.get(item.name);

        const task = (isCheckableGitHubItem(item)
          ? checkOneGitHub(item)
          : checkOneRegistry(item)
        ).finally(() => {
          inflightSingleChecks.delete(item.name);
        });
        inflightSingleChecks.set(item.name, task);
        return task;
      }

      async function checkTargets(targets) {
        if (inflightCheckAll || disposed) return;
        if (targets.length === 0) {
          patch({ lastCheckedNone: true });
          return;
        }
        patch({ lastCheckedNone: false });
        inflightCheckAll = (async () => {
          for (let i = 0; i < targets.length; i++) {
            if (disposed || isAnyMutationRunning()) return;
            patch({ checkingProgress: { current: i + 1, total: targets.length } });
            await checkOne(targets[i]);
          }
        })().finally(() => {
          inflightCheckAll = null;
          patch({ checkingProgress: null });
        });
        return inflightCheckAll;
      }

      async function checkUnchecked(report) {
        if (!wantAutoCheck || isAnyMutationRunning()) return;
        const canReg = canListVersionsNow && Boolean(getPmRemote());
        const items = report && Array.isArray(report.items) ? report.items : [];
        const unchecked = items.filter((it) => {
          if (!isCheckableItem(it, canReg)) return false;
          const existing = state.checks[it.name];
          if (!existing || existing.installedVersion !== it.version) return true;
          if (existing.kind === 'github' && existing.installedCommit !== (it.gitCommit || null)) return true;
          return false;
        });
        if (unchecked.length > 0) {
          await checkTargets(unchecked);
        }
      }

      async function checkAllAndRefresh() {
        if (inflightCheckAll || isAnyMutationRunning()) return;
        const activeOnly = {};
        for (const [k, v] of Object.entries(state.actions)) {
          if (v && v.phase === 'running') activeOnly[k] = v;
        }
        patch({ actions: activeOnly, lastCheckedNone: false });
        const report = await load(true);
        if (!report || !Array.isArray(report.items)) return;
        ensureDiscoveryForReport(report, true);
        const canReg = canListVersionsNow && Boolean(getPmRemote());
        const targets = report.items.filter(it => isCheckableItem(it, canReg));
        await checkTargets(targets);
      }

      async function loadDiscovery(owners, force) {
        const key = normalizeOwnersKey(owners);
        if (!key) {
          discoverySeq += 1;
          if (state.discovery.status !== 'idle' || state.discovery.data !== null || state.discovery.ownersKey !== '') {
            patch({
              discovery: { status: 'idle', ownersKey: '', data: null, error: null, refreshing: false },
            });
          }
          return null;
        }
        const prevData = state.discovery.data;
        const prevIncomplete = Boolean(
          prevData && (
            (Array.isArray(prevData.ownerErrors) && prevData.ownerErrors.length > 0)
            || (typeof prevData.failedRepos === 'number' && prevData.failedRepos > 0)
            || (Array.isArray(prevData.probeErrors) && prevData.probeErrors.length > 0)
          )
        );
        if (
          !force
          && state.discovery.ownersKey === key
          && (state.discovery.status === 'loading' || state.discovery.refreshing || (state.discovery.status === 'ready' && !prevIncomplete))
        ) {
          return state.discovery.data;
        }

        const seq = ++discoverySeq;
        const sameOwnersData = state.discovery.ownersKey === key ? state.discovery.data : null;
        patch({
          discovery: {
            status: sameOwnersData ? state.discovery.status : 'loading',
            ownersKey: key,
            data: sameOwnersData,
            error: null,
            refreshing: true,
          },
        });

        try {
          const route = force ? (API_DISCOVER_GH_ROUTE + '?force=1') : API_DISCOVER_GH_ROUTE;
          const res = await callHostApi(route, { method: 'GET' });
          if (disposed || seq !== discoverySeq) return null;
          const data = await res.json().catch(() => null);
          if (!res.ok || !data) {
            throw new Error((data && data.error) || ('HTTP ' + res.status));
          }
          patch({
            discovery: {
              status: 'ready',
              ownersKey: key,
              data,
              error: null,
              refreshing: false,
            },
          });
          return data;
        } catch (err) {
          if (disposed || seq !== discoverySeq) return null;
          patch({
            discovery: {
              status: 'error',
              ownersKey: key,
              data: sameOwnersData,
              error: err instanceof Error ? err.message : String(err),
              refreshing: false,
            },
          });
          return null;
        }
      }

      function ensureDiscoveryForReport(report, force) {
        if (!wantAutoCheck || !report) return;
        const owners = Array.isArray(report.configuredOwners) && report.configuredOwners.length > 0
          ? report.configuredOwners
          : (Array.isArray(report.ownOwners) ? report.ownOwners : []);
        void loadDiscovery(owners, Boolean(force));
      }

      function onUpdateProgress(progress) {
        if (!progress || !progress.requestId) return;
        for (const [pkgName, act] of Object.entries(state.actions)) {
          if (act && act.phase === 'running' && act.requestId === progress.requestId) {
            patch({
              actions: {
                ...state.actions,
                [pkgName]: { ...act, step: progress.step },
              },
            });
            break;
          }
        }
      }

      async function settleAfterMutation(pkgName, checkItemAfter) {
        const refreshed = await load(true);
        const updatedItem = refreshed && Array.isArray(refreshed.items)
          ? refreshed.items.find(it => it.name === pkgName)
          : null;
        if (updatedItem && state.actions[pkgName] && state.actions[pkgName].phase === 'done') {
          patch({
            actions: {
              ...state.actions,
              [pkgName]: { ...state.actions[pkgName], settledVersion: updatedItem.version },
            },
          });
        }
        if (checkItemAfter && updatedItem) {
          const canReg = canListVersionsNow && Boolean(getPmRemote());
          if (isCheckableItem(updatedItem, canReg)) {
            await checkOne(updatedItem);
          }
        }
      }

      function handleUpdateBundleAnswer(pkgName, targetLabel, displayTitle, answer) {
        if (!answer || !answer.ok) {
          const msg = answer && answer.error ? answer.error.message : 'RPC error';
          patch({
            actions: {
              ...state.actions,
              [pkgName]: { phase: 'done', tone: 'error', key: 'updateFailed', params: { reason: msg }, pkgTitle: displayTitle },
            },
          });
          return;
        }
        const res = answer.value;
        const change = res && res.result;
        const failed = !change || change.application === 'failed' || change.application === 'cancelled';
        const restoreFailed = Boolean(res && res.restore && (res.restore.application === 'failed' || res.restore.application === 'cancelled'));

        if (!failed) {
          const isRestart = change.application === 'restart-required';
          patch({
            actions: {
              ...state.actions,
              [pkgName]: {
                phase: 'done',
                tone: isRestart ? 'warn' : 'success',
                key: isRestart ? 'updateRestart' : 'updateDone',
                params: { label: targetLabel },
                pkgTitle: displayTitle,
              },
            },
          });
        } else if (!restoreFailed && change && Array.isArray(change.pendingBuilds) && change.pendingBuilds.length > 0) {
          patch({
            actions: {
              ...state.actions,
              [pkgName]: {
                phase: 'done',
                tone: 'warn',
                key: 'updateNeedsBuildApproval',
                params: {},
                openDetails: true,
                pkgTitle: displayTitle,
              },
            },
          });
        } else if (res && res.restore && !restoreFailed) {
          patch({
            actions: {
              ...state.actions,
              [pkgName]: { phase: 'done', tone: 'error', key: 'updateRestored', params: {}, pkgTitle: displayTitle },
            },
          });
        } else {
          const reason =
            (change && change.error && (change.error.diagnostic || change.error.code))
            || 'unknown error';
          patch({
            actions: {
              ...state.actions,
              [pkgName]: { phase: 'done', tone: 'error', key: 'updateFailed', params: { reason }, pkgTitle: displayTitle },
            },
          });
        }
      }

      async function runRegistryUpdate(item, targetVersion, registry, displayTitle) {
        const pm = getPmRemote();
        if (!pm || typeof pm.updateBundle !== 'function') return;
        if (isAnyMutationRunning()) return;

        const targetLabel = 'v' + cleanVersion(targetVersion);
        const requestId = makeRequestId();
        patch({
          actions: {
            ...state.actions,
            [item.name]: { phase: 'running', kind: 'update', step: 'checking', requestId, pkgTitle: displayTitle },
          },
        });

        try {
          const opts = { requestId };
          if (registry !== undefined && registry !== null) opts.registry = registry;
          const answer = await pm.updateBundle(item.name, targetVersion, opts);
          handleUpdateBundleAnswer(item.name, targetLabel, displayTitle, answer);
          await settleAfterMutation(item.name, true);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: 'error',
                key: 'updateFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(item.name, false);
        }
      }

      async function runReplaceWithSpec(item, targetSpec, targetLabel, displayTitle, saveExact) {
        const pm = getPmRemote();
        if (!pm || isAnyMutationRunning()) return;

        // Prefer rolling back to a commit-pinned spec when available so a broken upstream branch never breaks rollback.
        let rollbackSpec = item.sourceSpec;
        if (item.installMethod === 'git' && item.sourceGitHub && item.gitCommit) {
          const pathPart = item.gitSubpath ? `&path:${item.gitSubpath}` : '';
          rollbackSpec = `github:${item.sourceGitHub.slug}#${item.gitCommit}${pathPart}`;
        }

        patch({
          actions: {
            ...state.actions,
            [item.name]: { phase: 'running', kind: 'update', step: 'removing', requestId: null, pkgTitle: displayTitle },
          },
        });

        let removedOk = false;
        async function tryRollback() {
          if (!removedOk || !rollbackSpec) return false;
          patch({
            actions: {
              ...state.actions,
              [item.name]: { phase: 'running', kind: 'update', step: 'restoring', requestId: null, pkgTitle: displayTitle },
            },
          });
          try {
            const rb = await pm.installBundle(rollbackSpec, {
              enabled: item.enabled,
              saveExact: saveExact && !rollbackSpec.startsWith('link:'),
            });
            return Boolean(rb && rb.ok && rb.value && rb.value.application !== 'failed' && rb.value.application !== 'cancelled');
          } catch {
            return false;
          }
        }

        try {
          const removed = await pm.removeBundle(item.name);
          if (!removed || !removed.ok) {
            throw new Error(removed && removed.error ? removed.error.message : 'remove failed');
          }
          if (removed.value.application === 'failed' && (!removed.value.error || removed.value.error.code !== 'stop-profile')) {
            throw new Error(removed.value.error ? (removed.value.error.diagnostic || removed.value.error.code) : 'remove failed');
          }
          removedOk = removed.value.application !== 'failed';

          patch({
            actions: {
              ...state.actions,
              [item.name]: { phase: 'running', kind: 'update', step: 'installing', requestId: null, pkgTitle: displayTitle },
            },
          });

          let installed;
          try {
            installed = await pm.installBundle(targetSpec, {
              enabled: item.enabled,
              saveExact,
            });
          } catch (installErr) {
            const restored = await tryRollback();
            patch({
              actions: {
                ...state.actions,
                [item.name]: restored
                  ? { phase: 'done', tone: 'error', key: 'updateRestored', params: {}, pkgTitle: displayTitle }
                  : {
                      phase: 'done',
                      tone: 'error',
                      key: 'updateFailed',
                      params: { reason: installErr instanceof Error ? installErr.message : String(installErr) },
                      pkgTitle: displayTitle,
                    },
              },
            });
            await settleAfterMutation(item.name, false);
            return;
          }

          if (!installed || !installed.ok) {
            const restored = await tryRollback();
            const reason = installed && installed.error ? installed.error.message : 'install failed';
            patch({
              actions: {
                ...state.actions,
                [item.name]: restored
                  ? { phase: 'done', tone: 'error', key: 'updateRestored', params: {}, pkgTitle: displayTitle }
                  : { phase: 'done', tone: 'error', key: 'updateFailed', params: { reason }, pkgTitle: displayTitle },
              },
            });
            await settleAfterMutation(item.name, false);
            return;
          }

          const ch = installed.value;
          if (ch.application === 'failed' || ch.application === 'cancelled') {
            const hasPendingBuilds = Array.isArray(ch.pendingBuilds) && ch.pendingBuilds.length > 0;
            const restored = await tryRollback();
            if (restored && hasPendingBuilds) {
              patch({
                actions: {
                  ...state.actions,
                  [item.name]: {
                    phase: 'done',
                    tone: 'warn',
                    key: 'updateNeedsBuildApproval',
                    params: {},
                    openDetails: true,
                    pkgTitle: displayTitle,
                  },
                },
              });
            } else if (restored) {
              patch({
                actions: {
                  ...state.actions,
                  [item.name]: { phase: 'done', tone: 'error', key: 'updateRestored', params: {}, pkgTitle: displayTitle },
                },
              });
            } else {
              const reason = ch.error ? (ch.error.diagnostic || ch.error.code) : ch.application;
              patch({
                actions: {
                  ...state.actions,
                  [item.name]: { phase: 'done', tone: 'error', key: 'updateFailed', params: { reason }, pkgTitle: displayTitle },
                },
              });
            }
            await settleAfterMutation(item.name, false);
            return;
          }

          const isRestart = ch.application === 'restart-required';
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: isRestart ? 'warn' : 'success',
                key: isRestart ? 'updateRestart' : 'updateDone',
                params: { label: targetLabel },
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(item.name, true);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: 'error',
                key: 'updateFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(item.name, false);
        }
      }

      async function runGitHubUpdate(item, avail, displayTitle, canUseUpdateBundle) {
        const pm = getPmRemote();
        if (!pm || !avail || !avail.spec || isAnyMutationRunning()) return;

        const targetLabel = formatUpdateLabel(avail);
        // Only use DSH's native `updateBundle` when installed copy is commit-pinned (`updateMode === 'git'`),
        // caller has permission, and the target SemVer is strictly greater than installed version.
        if (
          canUseUpdateBundle
          && item.updateMode === 'git'
          && typeof pm.updateBundle === 'function'
          && !avail.isCommitUpdate
          && isSemverGreater(avail.version, item.version)
        ) {
          const requestId = makeRequestId();
          patch({
            actions: {
              ...state.actions,
              [item.name]: { phase: 'running', kind: 'update', step: 'checking', requestId, pkgTitle: displayTitle },
            },
          });
          try {
            const answer = await pm.updateBundle(item.name, avail.version, { spec: avail.spec, requestId });
            handleUpdateBundleAnswer(item.name, targetLabel, displayTitle, answer);
            await settleAfterMutation(item.name, true);
          } catch (err) {
            patch({
              actions: {
                ...state.actions,
                [item.name]: {
                  phase: 'done',
                  tone: 'error',
                  key: 'updateFailed',
                  params: { reason: err instanceof Error ? err.message : String(err) },
                  pkgTitle: displayTitle,
                },
              },
            });
            await settleAfterMutation(item.name, false);
          }
          return;
        }

        await runReplaceWithSpec(item, avail.spec, targetLabel, displayTitle, false);
      }

      async function runOfficialTargetUpdate(item, displayTitle) {
        const target = item.officialUpdateTarget;
        if (!target) return;
        await runReplaceWithSpec(item, target.spec, 'v' + cleanVersion(target.version), displayTitle, !target.spec.startsWith('link:'));
      }

      async function runLocalReload(item, displayTitle) {
        const pm = getPmRemote();
        if (!pm || typeof pm.setBundleEnabled !== 'function' || isAnyMutationRunning()) return;
        if (item.name === SELF_PACKAGE || item.readOnlyReason) return;

        patch({
          actions: {
            ...state.actions,
            [item.name]: { phase: 'running', kind: 'reload', step: 'installing', requestId: null, pkgTitle: displayTitle },
          },
        });

        try {
          const answer = await pm.setBundleEnabled(item.name, true);
          if (!answer || !answer.ok) {
            throw new Error(answer && answer.error ? answer.error.message : 'RPC error');
          }
          const ch = answer.value;
          if (ch.application === 'failed') {
            throw new Error(ch.error ? (ch.error.diagnostic || ch.error.code) : 'failed');
          }
          const isRestart = ch.application === 'restart-required';
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: isRestart ? 'warn' : 'success',
                key: isRestart ? 'reloadRestart' : 'reloadDone',
                params: {},
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(item.name, false);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: 'error',
                key: 'reloadFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
        }
      }

      async function runLocalGitPull(item, avail, displayTitle, canReload) {
        if (!item || !avail || isAnyMutationRunning()) return;
        const targetLabel = formatUpdateLabel(avail);
        const isSelf = item.name === SELF_PACKAGE;

        patch({
          actions: {
            ...state.actions,
            [item.name]: { phase: 'running', kind: 'pull', step: 'installing', requestId: null, pkgTitle: displayTitle },
          },
        });

        try {
          const res = await callHostApi(API_PULL_LOCAL_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: item.name }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data || !data.ok) {
            const code = data && data.code ? data.code : null;
            const reason = (data && data.reason) || ('HTTP ' + res.status);
            const key = code === 'dirty-worktree'
              ? 'pullDirtyWorktree'
              : (code === 'detached-head'
                  ? 'pullDetachedHead'
                  : (code === 'diverged' ? 'pullDiverged' : 'pullFailed'));
            patch({
              actions: {
                ...state.actions,
                [item.name]: { phase: 'done', tone: 'error', key, params: { reason }, pkgTitle: displayTitle },
              },
            });
            return;
          }

          if (data.code === 'up-to-date') {
            const branchName = typeof data.branch === 'string' && data.branch.trim() ? data.branch.trim() : null;
            patch({
              actions: {
                ...state.actions,
                [item.name]: {
                  phase: 'done',
                  tone: branchName ? 'warn' : 'success',
                  key: branchName ? 'pullDoneBranchUpToDate' : 'pullDoneUpToDate',
                  params: branchName ? { branch: branchName } : {},
                  pkgTitle: displayTitle,
                },
              },
            });
            await settleAfterMutation(item.name, true);
            return;
          }

          const pm = getPmRemote();
          if (!isSelf && item.enabled && !item.readOnlyReason && canReload && pm && typeof pm.setBundleEnabled === 'function') {
            patch({
              actions: {
                ...state.actions,
                [item.name]: { phase: 'running', kind: 'pull', step: 'reloading', requestId: null, pkgTitle: displayTitle },
              },
            });
            try {
              const answer = await pm.setBundleEnabled(item.name, true);
              if (!answer || !answer.ok) {
                throw new Error(answer && answer.error ? answer.error.message : 'RPC error');
              }
              const ch = answer.value;
              if (ch.application === 'failed') {
                throw new Error(ch.error ? (ch.error.diagnostic || ch.error.code) : 'failed');
              }
              const isRestart = ch.application === 'restart-required';
              patch({
                actions: {
                  ...state.actions,
                  [item.name]: {
                    phase: 'done',
                    tone: isRestart ? 'warn' : 'success',
                    key: isRestart ? 'pullDoneRestart' : 'pullDoneReloaded',
                    params: { label: targetLabel },
                    pkgTitle: displayTitle,
                  },
                },
              });
            } catch (reloadErr) {
              patch({
                actions: {
                  ...state.actions,
                [item.name]: {
                  phase: 'done',
                  tone: 'warn',
                  key: 'pullDoneNeedReload',
                  params: { label: targetLabel, reason: reloadErr instanceof Error ? reloadErr.message : String(reloadErr) },
                  pkgTitle: displayTitle,
                },
              },
            });
            }
          } else if (!item.enabled) {
            patch({
              actions: {
                ...state.actions,
                [item.name]: {
                  phase: 'done',
                  tone: 'success',
                  key: 'pullDoneOnly',
                  params: { label: targetLabel },
                  pkgTitle: displayTitle,
                },
              },
            });
          } else {
            patch({
              actions: {
                ...state.actions,
                [item.name]: {
                  phase: 'done',
                  tone: 'warn',
                  key: isSelf ? 'pullDoneReloadSelf' : 'pullDoneManualReload',
                  params: { label: targetLabel },
                  pkgTitle: displayTitle,
                },
              },
            });
          }

          await settleAfterMutation(item.name, true);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [item.name]: {
                phase: 'done',
                tone: 'error',
                key: 'pullFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
        }
      }

      async function saveOwnOwners(rawText) {
        const res = await callHostApi(API_OWN_OWNERS_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ownOwners: rawText }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || ('HTTP ' + res.status));
        }
        const refreshed = await load(true);
        if (!refreshed) {
          throw new Error('Reload failed after save');
        }
        ensureDiscoveryForReport(refreshed, true);
        return data.ownOwners || [];
      }

      async function runInstallDiscovered(plugin, displayTitle) {
        const pm = getPmRemote();
        if (!pm || typeof pm.installBundle !== 'function' || isAnyMutationRunning()) return;
        const key = plugin.packageName;
        patch({
          actions: {
            ...state.actions,
            [key]: { phase: 'running', kind: 'install', step: 'installing', requestId: null, pkgTitle: displayTitle },
          },
        });
        try {
          const answer = await pm.installBundle(plugin.installSpec, { enabled: true });
          if (!answer || !answer.ok) {
            throw new Error(answer && answer.error ? answer.error.message : 'RPC error');
          }
          const ch = answer.value;
          if (ch.application === 'failed' || ch.application === 'cancelled') {
            const reason = (ch.error && (ch.error.diagnostic || ch.error.code)) || ch.application;
            throw new Error(reason);
          }
          const isRestart = ch.application === 'restart-required';
          patch({
            actions: {
              ...state.actions,
              [key]: {
                phase: 'done',
                tone: isRestart ? 'warn' : 'success',
                key: isRestart ? 'installRestart' : 'installDone',
                params: {},
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(key, false);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [key]: {
                phase: 'done',
                tone: 'error',
                key: 'installFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
        }
      }

      async function runEnableBundle(pkgName, displayTitle) {
        const pm = getPmRemote();
        if (!pm || typeof pm.setBundleEnabled !== 'function' || isAnyMutationRunning()) return;
        patch({
          actions: {
            ...state.actions,
            [pkgName]: { phase: 'running', kind: 'enable', step: 'installing', requestId: null, pkgTitle: displayTitle },
          },
        });
        try {
          const answer = await pm.setBundleEnabled(pkgName, true);
          if (!answer || !answer.ok) {
            throw new Error(answer && answer.error ? answer.error.message : 'RPC error');
          }
          const ch = answer.value;
          if (ch.application === 'failed' || ch.application === 'cancelled') {
            throw new Error(ch.error ? (ch.error.diagnostic || ch.error.code) : ch.application);
          }
          const isRestart = ch.application === 'restart-required';
          const isOverridden = ch.application === 'overridden';
          patch({
            actions: {
              ...state.actions,
              [pkgName]: {
                phase: 'done',
                tone: (isRestart || isOverridden) ? 'warn' : 'success',
                key: isRestart ? 'enableRestart' : (isOverridden ? 'enableOverridden' : 'enableDone'),
                params: {},
                pkgTitle: displayTitle,
              },
            },
          });
          await settleAfterMutation(pkgName, false);
        } catch (err) {
          patch({
            actions: {
              ...state.actions,
              [pkgName]: {
                phase: 'done',
                tone: 'error',
                key: 'enableFailed',
                params: { reason: err instanceof Error ? err.message : String(err) },
                pkgTitle: displayTitle,
              },
            },
          });
        }
      }

      function dismissAction(pkgName) {
        if (!state.actions[pkgName]) return;
        const next = { ...state.actions };
        delete next[pkgName];
        patch({ actions: next });
      }

      return {
        getSnapshot() { return state; },
        subscribe(fn) {
          listeners.add(fn);
          return () => { listeners.delete(fn); };
        },
        ensure(autoCheck, canList) {
          if (autoCheck) wantAutoCheck = true;
          if (typeof canList === 'boolean') canListVersionsNow = canList;
          void load(false).then((report) => {
            if (report) {
              void checkUnchecked(report);
              ensureDiscoveryForReport(report, false);
            }
          });
        },
        setCanListVersions(canList) {
          const prev = canListVersionsNow;
          canListVersionsNow = Boolean(canList);
          if (!prev && canListVersionsNow && state.report) {
            void checkUnchecked(state.report);
          }
        },
        setPmRemote,
        refreshAndCheck() { void checkAllAndRefresh(); },
        rescanDiscovery() {
          if (state.report) ensureDiscoveryForReport(state.report, true);
        },
        retryLoad() {
          void load(true).then((report) => {
            if (report) {
              void checkUnchecked(report);
              ensureDiscoveryForReport(report, false);
            }
          });
        },
        checkOne(item) { void checkOne(item); },
        runRegistryUpdate(item, version, registry, displayTitle) { void runRegistryUpdate(item, version, registry, displayTitle); },
        runGitHubUpdate(item, avail, displayTitle, canUseUpdateBundle) { void runGitHubUpdate(item, avail, displayTitle, canUseUpdateBundle); },
        runOfficialTargetUpdate(item, displayTitle) { void runOfficialTargetUpdate(item, displayTitle); },
        runLocalReload(item, displayTitle) { void runLocalReload(item, displayTitle); },
        runLocalGitPull(item, avail, displayTitle, canReload) { void runLocalGitPull(item, avail, displayTitle, canReload); },
        runInstallDiscovered(plugin, displayTitle) { void runInstallDiscovered(plugin, displayTitle); },
        runEnableBundle(pkgName, displayTitle) { void runEnableBundle(pkgName, displayTitle); },
        saveOwnOwners,
        dismissAction,
        onUpdateProgress,
        invalidate() {
          if (state.status === 'idle') return;
          if (isAnyMutationRunning()) return;
          void load(true).then((report) => {
            if (report) {
              void checkUnchecked(report);
              ensureDiscoveryForReport(report, false);
            }
          });
        },
        dispose() { disposed = true; },
      };
    }

    function badgeInfoForItem(item, t) {
      if (item.category === 'mine') {
        return {
          tone: 'mine',
          label: item.installMethod === 'local' ? t('badgeMineLocal') : t('badgeMineGit'),
        };
      }
      if (item.category === 'local') {
        return { tone: 'local', label: t('badgeLocal') };
      }
      if (item.category === 'official') {
        return { tone: 'official', label: t('badgeOfficial') };
      }
      if (item.installMethod === 'registry') {
        return { tone: 'public', label: t('badgePublicNpm') };
      }
      if (item.installMethod === 'git') {
        return { tone: 'public', label: t('badgePublicGit') };
      }
      return { tone: 'public', label: t('badgePublicOther') };
    }

    function methodLabel(method, t) {
      if (method === 'local') return t('methodLocal');
      if (method === 'git') return t('methodGit');
      if (method === 'tarball') return t('methodTarball');
      return t('methodRegistry');
    }

    function resolveLocalizedText(value, fallback, localeService) {
      if (!value) return fallback;
      if (typeof value === 'string') return value;
      if (localeService && typeof localeService.resolveText === 'function') {
        try {
          return localeService.resolveText(value) || fallback;
        } catch {
          // fall through
        }
      }
      const lang = localeService && typeof localeService.getLocale === 'function'
        ? String(localeService.getLocale().active || 'en').toLowerCase()
        : 'en';
      if (lang.startsWith('zh') && value.zh) return value.zh;
      return value.en || Object.values(value)[0] || fallback;
    }

    function resolveTitle(item, localeService) {
      const fallback = item.name || item.packageName || item.repo || '';
      return resolveLocalizedText(item.meta && item.meta.title, fallback, localeService);
    }

    function resolveDescription(item, localeService) {
      return resolveLocalizedText(item.meta && item.meta.description, item.description || '', localeService);
    }

    function updateStepLabel(action, t) {
      if (!action || action.phase !== 'running') return '';
      if (action.kind === 'pull') {
        return action.step === 'reloading' ? t('reloadingLocalBtn') : t('pullingLocalBtn');
      }
      if (action.kind === 'reload') return t('reloadingLocalBtn');
      if (action.kind === 'install') return t('installingBtn');
      if (action.kind === 'enable') return t('enablingBtn');
      if (action.step === 'checking') return t('updateStepChecking');
      if (action.step === 'removing') return t('updateStepRemoving');
      if (action.step === 'installing') return t('updateStepInstalling');
      if (action.step === 'restoring') return t('updateStepRestoring');
      return t('updatingBtn');
    }

    function fallbackCopyText(text) {
      if (typeof document === 'undefined' || !document.body) return false;
      const previousFocus = document.activeElement;
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-9999px';
      textarea.style.left = '-9999px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      let ok = false;
      try {
        textarea.select();
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      } finally {
        textarea.remove();
        if (previousFocus && typeof previousFocus.focus === 'function') {
          try { previousFocus.focus(); } catch { /* ignore */ }
        }
      }
      return ok;
    }

    async function copyText(text) {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          // fall through to execCommand fallback
        }
      }
      return fallbackCopyText(text);
    }

    function PluginGlyph({ src }) {
      const [failedSrc, setFailedSrc] = useState(null);
      if (src && src !== failedSrc) {
        return h('span', { className: 'dsh-ps-icon', 'aria-hidden': 'true' },
          h('img', { src, alt: '', onError: () => setFailedSrc(src) })
        );
      }
      return h('span', { className: 'dsh-ps-icon', 'aria-hidden': 'true' },
        h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none' },
          h('rect', { x: 4, y: 4, width: 16, height: 16, rx: 4, stroke: 'currentColor', strokeWidth: 1.8 }),
          h('circle', { cx: 12, cy: 12, r: 3, fill: 'currentColor' })
        )
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'plugin-sources: locale');
        ctx.effect(mountStyle, 'plugin-sources: styles');

        const store = createStore();
        ctx.effect(() => () => store.dispose(), 'plugin-sources: store');
        const t = ctx.locale.bind(NS);

        ctx.effect(() => ctx.on('connection/reset', () => store.invalidate()), 'plugin-sources: connection reset');
        // Probe the declaration, not the service: only the injected scope may read it.
        // If the namespace mounts later, 0.4 also normalizes the 0.3 spelling (Cordis P19).
        const managerKey = 'remote:pluginManager' in ctx ? 'remote:pluginManager' : 'remote.pluginManager';
        ctx.inject(['remote', managerKey], (scope) => {
          store.setPmRemote(scope.remote.pluginManager);
          scope.effect(() => () => store.setPmRemote(null), 'plugin-sources: plugin-manager handle');
          scope.effect(() => {
            const offChanged = scope.remote.$on('plugin-manager/changed', () => store.invalidate());
            const offUpdate = scope.remote.$on('plugin-manager/update-state', (progress) => store.onUpdateProgress(progress));
            return () => {
              if (typeof offChanged === 'function') offChanged();
              if (typeof offUpdate === 'function') offUpdate();
            };
          }, 'plugin-sources: plugin-manager events');
        });

        function useSourcesState(shouldFetch = true, autoCheck = false, canList = false) {
          const [snap, setSnap] = useState(() => store.getSnapshot());
          useEffect(() => {
            setSnap(store.getSnapshot());
            const unsub = store.subscribe(() => setSnap(store.getSnapshot()));
            if (shouldFetch) store.ensure(autoCheck, canList);
            return unsub;
          }, [shouldFetch, autoCheck, canList]);
          useEffect(() => {
            if (autoCheck) store.setCanListVersions(canList);
          }, [autoCheck, canList]);
          return snap;
        }

        function useActiveLocale() {
          const [rev, setRev] = useState(() => ctx.locale.getSnapshot().revision);
          useEffect(() => ctx.locale.subscribe(() => setRev(ctx.locale.getSnapshot().revision)), []);
          return rev;
        }

        function SourcesTab(props) {
          const localeRev = useActiveLocale();
          const hasAccessFn = typeof props.useRemoteAccess === 'function';
          const canListVersions = hasAccessFn ? Boolean(props.useRemoteAccess('pluginManager/listVersions')) : true;
          const canUpdateRegistry = hasAccessFn ? Boolean(props.useRemoteAccess('pluginManager/updateBundle')) : true;
          const canRemove = hasAccessFn ? Boolean(props.useRemoteAccess('pluginManager/removeBundle')) : true;
          const canInstall = hasAccessFn ? Boolean(props.useRemoteAccess('pluginManager/installBundle')) : true;
          const canSetBundle = hasAccessFn ? Boolean(props.useRemoteAccess('pluginManager/setBundleEnabled')) : true;
          const canReplaceBundle = canRemove && canInstall;

          const snap = useSourcesState(true, true, canListVersions);
          const [filter, setFilter] = useState('all');
          const [confirmingPkg, setConfirmingPkg] = useState(null);
          const [copyState, setCopyState] = useState(null);
          const [editingOwners, setEditingOwners] = useState(false);
          const [ownersDraft, setOwnersDraft] = useState('');
          const [savingOwners, setSavingOwners] = useState(false);
          const [ownersError, setOwnersError] = useState(null);
          const [ownersSaved, setOwnersSaved] = useState(false);
          const copyTimerRef = useRef(null);
          const savedTimerRef = useRef(null);
          const editOwnersBtnRef = useRef(null);

          useEffect(() => () => {
            if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
            if (savedTimerRef.current !== null) clearTimeout(savedTimerRef.current);
          }, []);

          const openPackage = props.openPackage;
          const hostInstall = typeof props.install === 'function' ? props.install : null;

          const onCopy = useCallback((key, text) => {
            copyText(text).then((ok) => {
              if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
              setCopyState({ key, ok });
              copyTimerRef.current = setTimeout(() => {
                copyTimerRef.current = null;
                setCopyState(cur => (cur && cur.key === key ? null : cur));
              }, 1600);
            });
          }, []);

          const report = snap.report;
          const items = report ? report.items : [];
          const checks = snap.checks || {};
          const actions = snap.actions || {};
          const discovery = snap.discovery || { status: 'idle', ownersKey: '', data: null, error: null, refreshing: false };
          const anyActionRunning = Object.values(actions).some(a => a && a.phase === 'running');

          const reconciledDiscovered = useMemo(() => {
            const raw = discovery.data && Array.isArray(discovery.data.plugins) ? discovery.data.plugins : [];
            return raw.map(p => reconcileDiscoveredPlugin(p, items));
          }, [discovery.data, items]);

          const availableDiscovered = useMemo(
            () => reconciledDiscovered.filter(p => !p.installed),
            [reconciledDiscovered],
          );
          const installedDiscovered = useMemo(
            () => reconciledDiscovered.filter(p => p.installed),
            [reconciledDiscovered],
          );

          const triggerDiscoverInstall = useCallback((plugin, title) => {
            if (!canInstall || !plugin || !plugin.installSpec) return;
            if (hostInstall) {
              hostInstall({
                spec: plugin.installSpec,
                title,
                version: plugin.version || 'HEAD',
              });
              return;
            }
            store.runInstallDiscovered(plugin, title);
          }, [canInstall, hostInstall]);

          const openOwnersEditor = useCallback(() => {
            const configured = (report && Array.isArray(report.configuredOwners)) ? report.configuredOwners : [];
            setOwnersDraft(configured.join(', '));
            setOwnersError(null);
            setOwnersSaved(false);
            setEditingOwners(true);
          }, [report]);

          const cancelOwnersEditor = useCallback(() => {
            if (savingOwners) return;
            setEditingOwners(false);
            setOwnersError(null);
            setTimeout(() => {
              if (editOwnersBtnRef.current) editOwnersBtnRef.current.focus();
            }, 0);
          }, [savingOwners]);

          const submitOwners = useCallback((event) => {
            if (event && typeof event.preventDefault === 'function') event.preventDefault();
            if (savingOwners) return;
            setSavingOwners(true);
            setOwnersError(null);
            store.saveOwnOwners(ownersDraft)
              .then(() => {
                setSavingOwners(false);
                setEditingOwners(false);
                setOwnersSaved(true);
                if (savedTimerRef.current !== null) clearTimeout(savedTimerRef.current);
                savedTimerRef.current = setTimeout(() => {
                  savedTimerRef.current = null;
                  setOwnersSaved(false);
                }, 2200);
                setTimeout(() => {
                  if (editOwnersBtnRef.current) editOwnersBtnRef.current.focus();
                }, 0);
              })
              .catch((err) => {
                setSavingOwners(false);
                setOwnersError(err instanceof Error ? err.message : String(err));
              });
          }, [ownersDraft, savingOwners]);

          const updatableCount = useMemo(() => {
            let n = 0;
            for (const item of items) {
              if (availableUpdateFor(item, checks[item.name]) || (item.installMethod === 'local' && item.localChanged && item.enabled)) {
                n += 1;
              }
            }
            return n;
          }, [items, checks]);

          const anyChecked = useMemo(
            () => items.some(it => checks[it.name] && checks[it.name].phase === 'done'),
            [items, checks],
          );

          const orphanedAlerts = useMemo(() => {
            const present = new Set(items.map(it => it.name));
            for (const p of reconciledDiscovered) {
              if (p.packageName) present.add(p.packageName);
              if (p.installedName) present.add(p.installedName);
            }
            return Object.entries(actions)
              .filter(([pkgName, act]) => act && act.phase === 'done' && !present.has(pkgName))
              .map(([pkgName, act]) => ({ pkgName, act }));
          }, [items, reconciledDiscovered, actions]);

          const groups = useMemo(() => {
            const defs = [
              { id: 'mine', labelKey: 'catMine', dot: 'dsh-ps-dot-mine' },
              { id: 'local', labelKey: 'catLocal', dot: 'dsh-ps-dot-local' },
              { id: 'public', labelKey: 'catPublic', dot: 'dsh-ps-dot-public' },
              { id: 'official', labelKey: 'catOfficial', dot: 'dsh-ps-dot-official' },
            ];
            return defs
              .filter(g => filter === 'all' || filter === 'updates' || filter === g.id)
              .map((g) => {
                const groupItems = items
                  .filter((item) => {
                    if (item.category !== g.id) return false;
                    if (filter === 'updates') {
                      return Boolean(availableUpdateFor(item, checks[item.name]) || (item.installMethod === 'local' && item.localChanged && item.enabled));
                    }
                    return true;
                  })
                  .sort((a, b) => {
                    const aUp = (availableUpdateFor(a, checks[a.name]) || (a.installMethod === 'local' && a.localChanged && a.enabled)) ? 0 : 1;
                    const bUp = (availableUpdateFor(b, checks[b.name]) || (b.installMethod === 'local' && b.localChanged && b.enabled)) ? 0 : 1;
                    return aUp - bUp;
                  });
                return { ...g, label: t(g.labelKey), items: groupItems };
              })
              .filter(g => g.items.length > 0);
          }, [items, checks, filter, localeRev]);

          if (snap.status === 'loading' && !report) {
            return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
              h('p', { className: 'dsh-ps-status', role: 'status', 'aria-live': 'polite' }, t('loading'))
            );
          }

          if (snap.status === 'error' && !report) {
            return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
              h('div', { className: 'dsh-ps-error', role: 'alert' },
                h('span', null, t('error')),
                h('button', { type: 'button', className: 'dsh-ps-btn', onClick: () => store.retryLoad() }, t('retry'))
              )
            );
          }

          const counts = report ? report.counts : { total: 0, mine: 0, local: 0, public: 0, official: 0 };
          const availableCount = availableDiscovered.length;
          const configuredOwners = (report && Array.isArray(report.configuredOwners)) ? report.configuredOwners : [];
          const effectiveOwners = (report && Array.isArray(report.ownOwners)) ? report.ownOwners : [];
          const displayOwners = configuredOwners.length > 0 ? configuredOwners : effectiveOwners;
          const isAutoOwners = configuredOwners.length === 0 && effectiveOwners.length > 0;
          const canEditOwners = Boolean(report && report.canSaveOwners);
          const isScanningDiscovery = Boolean(discovery.refreshing || discovery.status === 'loading');
          const discoveryOwnerErrors = discovery.data && Array.isArray(discovery.data.ownerErrors) ? discovery.data.ownerErrors : [];
          const discoveryProbeErrors = discovery.data && Array.isArray(discovery.data.probeErrors) ? discovery.data.probeErrors : [];
          const failedRepoCount = discovery.data && typeof discovery.data.failedRepos === 'number'
            ? discovery.data.failedRepos
            : discoveryProbeErrors.length;
          const scannedRepoCount = discovery.data && typeof discovery.data.scannedRepos === 'number' ? discovery.data.scannedRepos : 0;
          const allOwnersFailed = displayOwners.length > 0 && discoveryOwnerErrors.length >= displayOwners.length && reconciledDiscovered.length === 0;
          const allProbesFailed = scannedRepoCount > 0 && failedRepoCount >= scannedRepoCount && reconciledDiscovered.length === 0;
          const showAvailableInCurrentFilter = (filter === 'all' || filter === 'mine' || filter === 'discover') && availableDiscovered.length > 0;
          const showDiscoveryProgressBar = isScanningDiscovery;

          const pills = [
            { id: 'all', empty: false, label: t('summaryAll', { count: String(counts.total) }), dot: null, highlight: false },
            { id: 'updates', empty: updatableCount === 0, label: t('filterUpdates', { count: String(updatableCount) }), dot: 'dsh-ps-dot-updates', highlight: updatableCount > 0 },
            { id: 'discover', empty: availableCount === 0 && displayOwners.length > 0 && !isScanningDiscovery && reconciledDiscovered.length === 0 && failedRepoCount === 0 && discoveryOwnerErrors.length === 0, label: t('filterDiscover', { count: String(availableCount) }), dot: 'dsh-ps-dot-discover', highlight: availableCount > 0 },
            { id: 'mine', empty: counts.mine === 0 && availableCount === 0, label: `${t('catMine')} (${counts.mine})`, dot: 'dsh-ps-dot-mine', highlight: false },
            { id: 'local', empty: counts.local === 0, label: `${t('catLocal')} (${counts.local})`, dot: 'dsh-ps-dot-local', highlight: false },
            { id: 'public', empty: counts.public === 0, label: `${t('catPublic')} (${counts.public})`, dot: 'dsh-ps-dot-public', highlight: false },
            { id: 'official', empty: counts.official === 0, label: `${t('catOfficial')} (${counts.official})`, dot: 'dsh-ps-dot-official', highlight: false },
          ];

          const progress = snap.checkingProgress;
          const isChecking = Boolean(progress);
          const checkButtonLabel = isChecking
            ? t('checkingProgress', { current: String(progress.current), total: String(progress.total) })
            : (snap.refreshing ? t('refreshing') : t('checkUpdates'));

          const emptyMessage = filter === 'all'
            ? (isScanningDiscovery ? t('discoverScanningDetail', { owners: displayOwners.join(', ') }) : t('emptyAll'))
            : (filter === 'updates'
                ? t('emptyUpdates')
                : (filter === 'mine'
                    ? (isScanningDiscovery
                        ? t('discoverScanningDetail', { owners: displayOwners.join(', ') })
                        : (displayOwners.length > 0 ? t('emptyCategory') : t('emptyMineHint')))
                    : t('emptyCategory')));

          function renderDiscoveredCard(plugin) {
            const title = resolveTitle(plugin, ctx.locale);
            const desc = resolveDescription(plugin, ctx.locale);
            const versionLabel = formatVersion(plugin.installed ? (plugin.installedVersion || plugin.version) : plugin.version);
            const iconSrc = plugin.meta && typeof plugin.meta.icon === 'string' ? plugin.meta.icon : null;
            const copyKey = 'discover:' + plugin.slug;
            const copiedForThis = copyState && copyState.key === copyKey ? copyState : null;
            const copyLabel = copiedForThis
              ? (copiedForThis.ok ? t('copied') : t('copyFailed'))
              : t('copyInstall');
            const actionKey = plugin.installedName || plugin.packageName;
            const actionEntry = actions[actionKey];
            const isActionRunning = Boolean(actionEntry && actionEntry.phase === 'running');

            const actionButtons = [];
            if (!plugin.installed) {
              if (canInstall) {
                actionButtons.push(
                  h('button', {
                    key: 'install',
                    type: 'button',
                    className: 'dsh-ps-btn',
                    'data-variant': 'primary',
                    disabled: anyActionRunning || isActionRunning,
                    'aria-busy': isActionRunning,
                    'aria-label': t('installBtnAria', { name: title }),
                    onClick: () => triggerDiscoverInstall(plugin, title),
                  }, isActionRunning ? updateStepLabel(actionEntry, t) : t('installBtn'))
                );
              }
              actionButtons.push(
                h('button', {
                  key: 'copy',
                  type: 'button',
                  className: 'dsh-ps-btn',
                  title: plugin.installSpec,
                  'aria-label': t('copyInstallAria', { name: title }),
                  onClick: () => onCopy(copyKey, plugin.installSpec),
                }, copyLabel)
              );
            } else {
              if (
                !plugin.enabled
                && !plugin.readOnlyReason
                && !plugin.errorCode
                && plugin.installedName
                && plugin.installedName !== SELF_PACKAGE
                && canSetBundle
              ) {
                actionButtons.push(
                  h('button', {
                    key: 'enable',
                    type: 'button',
                    className: 'dsh-ps-btn',
                    'data-variant': 'primary',
                    disabled: anyActionRunning || isActionRunning,
                    'aria-busy': isActionRunning,
                    'aria-label': t('enableBtnAria', { name: title }),
                    onClick: () => store.runEnableBundle(plugin.installedName, title),
                  }, isActionRunning ? updateStepLabel(actionEntry, t) : t('enableBtn'))
                );
              }
              if (typeof openPackage === 'function' && plugin.installedName) {
                actionButtons.push(
                  h('button', {
                    key: 'details',
                    type: 'button',
                    className: 'dsh-ps-btn',
                    'aria-label': t('openDetailsAria', { name: title }),
                    onClick: () => openPackage(plugin.installedName),
                  }, t('openDetailsBtn'))
                );
              }
            }

            const stateLabel = plugin.installed
              ? (plugin.enabled ? t('stateEnabled') : t('stateDisabled'))
              : t('stateNotInstalled');

            return h('li', {
              key: plugin.slug,
              className: 'dsh-ps-card',
              'data-cat': plugin.installed ? 'mine' : 'discover',
              'data-discovered-repo': plugin.slug,
            },
              h(PluginGlyph, { src: iconSrc }),
              h('div', { className: 'dsh-ps-card-body' },
                h('div', { className: 'dsh-ps-card-top' },
                  h('div', { className: 'dsh-ps-title-row' },
                    plugin.installed && typeof openPackage === 'function' && plugin.installedName
                      ? h('button', {
                          type: 'button',
                          className: 'dsh-ps-name-btn',
                          onClick: () => openPackage(plugin.installedName),
                        }, title)
                      : h('a', {
                          className: 'dsh-ps-name-btn',
                          href: plugin.url,
                          target: '_blank',
                          rel: 'noreferrer noopener',
                        },
                          title,
                          h('span', { className: 'dsh-ps-ext-icon', 'aria-hidden': 'true' }, '↗')
                        ),
                    h('span', { className: 'dsh-ps-badge', 'data-tone': 'mine' }, t('badgeDiscovered')),
                    versionLabel ? h('span', { className: 'dsh-ps-pkg' }, versionLabel) : null,
                    plugin.isFork ? h('span', { className: 'dsh-ps-badge', 'data-tone': 'official' }, t('badgeFork')) : null,
                    plugin.isArchived ? h('span', { className: 'dsh-ps-badge', 'data-tone': 'warn' }, t('badgeArchived')) : null
                  ),
                  h('span', { className: 'dsh-ps-state', 'data-enabled': plugin.installed && plugin.enabled ? 'true' : 'false' },
                    h('span', { className: 'dsh-ps-state-dot', 'aria-hidden': 'true' }),
                    h('span', null, stateLabel)
                  )
                ),
                desc ? h('p', { className: 'dsh-ps-desc' }, desc) : null,
                h('div', { className: 'dsh-ps-meta' },
                  h('div', { className: 'dsh-ps-meta-line' },
                    h('span', { className: 'dsh-ps-meta-label' }, t('pkgNameLabel')),
                    h('code', { className: 'dsh-ps-code' }, plugin.packageName),
                    plugin.enginesDsh
                      ? [
                          h('span', { key: 'sep', className: 'dsh-ps-sep', 'aria-hidden': 'true' }, '·'),
                          h('span', { key: 'eng-l', className: 'dsh-ps-meta-label' }, t('enginesLabel')),
                          h('code', { key: 'eng-v', className: 'dsh-ps-code' }, plugin.enginesDsh),
                        ]
                      : null
                  ),
                  h('div', { className: 'dsh-ps-meta-line' },
                    h('span', { className: 'dsh-ps-meta-label' }, t('repoLabel')),
                    h('a', {
                      className: 'dsh-ps-link',
                      href: plugin.url,
                      target: '_blank',
                      rel: 'noreferrer noopener',
                    }, plugin.slug)
                  )
                ),
                actionButtons.length > 0
                  ? h('div', { className: 'dsh-ps-actions' }, ...actionButtons)
                  : null,
                actionEntry && actionEntry.phase === 'done'
                  ? h('p', {
                      className: 'dsh-ps-feedback',
                      'data-tone': actionEntry.tone,
                      role: actionEntry.tone === 'error' ? 'alert' : 'status',
                    }, t(actionEntry.key, actionEntry.params))
                  : null
              )
            );
          }

          let discoverySubbarNodes = null;
          if (!editingOwners && displayOwners.length > 0) {
            if (isScanningDiscovery) {
              discoverySubbarNodes = h('span', { key: 'd-cluster', className: 'dsh-ps-owners-cluster' },
                h('span', { className: 'dsh-ps-hint', role: 'status', 'aria-live': 'polite' }, t('discoverScanningShort'))
              );
            } else if (discovery.status === 'error' || allOwnersFailed || allProbesFailed) {
              discoverySubbarNodes = h('span', { key: 'd-cluster', className: 'dsh-ps-owners-cluster' },
                h('span', { className: 'dsh-ps-feedback', 'data-tone': 'error', role: 'status', 'aria-live': 'polite' }, t('discoverSummaryError')),
                h('button', {
                  type: 'button',
                  className: 'dsh-ps-link-btn',
                  disabled: isScanningDiscovery || anyActionRunning,
                  onClick: () => store.rescanDiscovery(),
                }, t('discoverRetryBtn'))
              );
            } else if (discovery.status === 'ready' && discovery.data) {
              const totalDiscovered = reconciledDiscovered.length;
              const hasOwnerErrors = discoveryOwnerErrors.length > 0;
              const hasProbeErrors = failedRepoCount > 0;
              const hasAnyPartialError = hasOwnerErrors || hasProbeErrors;
              const summaryText = hasOwnerErrors
                ? t('discoverSummaryPartialError', { total: String(totalDiscovered) })
                : (hasProbeErrors
                    ? (totalDiscovered > 0
                        ? t('discoverSummaryPartialProbeError', { total: String(totalDiscovered), failed: String(failedRepoCount) })
                        : t('discoverSummaryProbeIncompleteNone', { failed: String(failedRepoCount), scanned: String(scannedRepoCount || failedRepoCount) }))
                    : (availableCount > 0
                        ? t('discoverSummaryAvail', { total: String(totalDiscovered), available: String(availableCount) })
                        : (totalDiscovered > 0
                            ? t('discoverSummaryAllInstalled', { total: String(totalDiscovered) })
                            : t('discoverSummaryNone'))));
              const canJumpToDiscover = totalDiscovered > 0 && filter !== 'discover';
              discoverySubbarNodes = h('span', { key: 'd-cluster', className: 'dsh-ps-owners-cluster' },
                canJumpToDiscover
                  ? h('button', {
                      type: 'button',
                      className: 'dsh-ps-jump-btn',
                      onClick: () => setFilter('discover'),
                    }, summaryText)
                  : h('span', {
                      className: hasAnyPartialError ? 'dsh-ps-feedback' : 'dsh-ps-hint',
                      ...(hasAnyPartialError ? { 'data-tone': 'warn' } : {}),
                      role: 'status',
                      'aria-live': 'polite',
                    }, summaryText),
                h('button', {
                  type: 'button',
                  className: 'dsh-ps-link-btn',
                  disabled: isScanningDiscovery || anyActionRunning,
                  onClick: () => store.rescanDiscovery(),
                }, hasAnyPartialError ? t('discoverRetryBtn') : t('discoverRescanBtn'))
              );
            }
          }

          return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
            h('div', { className: 'dsh-ps-topbar' },
              h('div', { className: 'dsh-ps-filters', role: 'group', 'aria-label': t('filterGroupLabel') },
                pills.map(p =>
                  h('button', {
                    key: p.id,
                    type: 'button',
                    className: 'dsh-ps-pill',
                    'aria-pressed': filter === p.id,
                    'data-empty': p.empty ? 'true' : 'false',
                    'data-highlight': p.highlight ? 'true' : 'false',
                    onClick: () => {
                      setConfirmingPkg(null);
                      setFilter(p.id);
                    },
                  },
                    p.dot ? h('span', { className: 'dsh-ps-pill-dot ' + p.dot, 'aria-hidden': 'true' }) : null,
                    h('span', null, p.label)
                  )
                )
              ),
              h('button', {
                type: 'button',
                className: 'dsh-ps-refresh',
                disabled: isChecking || snap.refreshing || anyActionRunning,
                'aria-busy': isChecking || snap.refreshing,
                onClick: () => {
                  setConfirmingPkg(null);
                  store.refreshAndCheck();
                },
              }, checkButtonLabel)
            ),
            snap.status === 'error' && report
              ? h('div', { className: 'dsh-ps-error', role: 'alert' },
                  h('span', null, t('error')),
                  h('button', { type: 'button', className: 'dsh-ps-btn', onClick: () => store.retryLoad() }, t('retry'))
                )
              : null,
            orphanedAlerts.map(({ pkgName, act }) =>
              h('div', { key: pkgName, className: 'dsh-ps-error', role: 'alert' },
                h('span', null, (act.pkgTitle || pkgName) + ' — ' + t(act.key, act.params)),
                h('span', { className: 'dsh-ps-error-actions' },
                  h('button', {
                    type: 'button',
                    className: 'dsh-ps-btn',
                    onClick: () => store.dismissAction(pkgName),
                  }, t('dismiss'))
                )
              )
            ),
            h('div', { className: 'dsh-ps-subbar' },
              h('div', { className: 'dsh-ps-owners-bar' },
                editingOwners
                  ? h('form', { className: 'dsh-ps-owners-form', onSubmit: submitOwners },
                      h('input', {
                        type: 'text',
                        className: 'dsh-ps-input',
                        autoFocus: true,
                        'aria-label': t('ownersInputLabel'),
                        value: ownersDraft,
                        placeholder: t('ownersPlaceholder'),
                        disabled: savingOwners,
                        onChange: e => setOwnersDraft(e.target.value),
                        onKeyDown: (e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelOwnersEditor();
                          }
                        },
                      }),
                      h('button', {
                        type: 'submit',
                        className: 'dsh-ps-btn',
                        'data-variant': 'primary',
                        disabled: savingOwners,
                      }, savingOwners ? t('savingOwnersBtn') : t('saveOwnersBtn')),
                      h('button', {
                        type: 'button',
                        className: 'dsh-ps-btn',
                        disabled: savingOwners,
                        onClick: cancelOwnersEditor,
                      }, t('cancel'))
                    )
                  : [
                      h('p', { key: 'hint', className: 'dsh-ps-hint' },
                        displayOwners.length > 0
                          ? t(isAutoOwners ? 'ownOwnersAutoHint' : 'ownOwnersHint', { owners: displayOwners.join(', ') })
                          : t('ownOwnersUnset')),
                      canEditOwners
                        ? h('button', {
                            key: 'edit',
                            ref: editOwnersBtnRef,
                            type: 'button',
                            className: 'dsh-ps-link-btn',
                            onClick: openOwnersEditor,
                          }, t('editOwnersBtn'))
                        : null,
                      ownersSaved
                        ? h('span', { key: 'saved', className: 'dsh-ps-feedback', 'data-tone': 'success', role: 'status' }, t('savedOwnersNotice'))
                        : null,
                      discoverySubbarNodes,
                    ],
                ownersError
                  ? h('p', { className: 'dsh-ps-feedback', 'data-tone': 'error', role: 'alert' },
                      t('saveOwnersFailed', { reason: ownersError }))
                  : null
              ),
              h('div', { className: 'dsh-ps-live', role: 'status', 'aria-live': 'polite' },
                !isChecking && updatableCount > 0 && filter !== 'updates'
                  ? h('button', {
                      type: 'button',
                      className: 'dsh-ps-jump-btn',
                      onClick: () => setFilter('updates'),
                    }, t('updatesJumpBtn', { count: String(updatableCount) }))
                  : (!isChecking && updatableCount === 0 && anyChecked
                      ? h('p', { className: 'dsh-ps-summary-note' }, t('updatesBannerNone'))
                      : (!isChecking && snap.lastCheckedNone
                          ? h('p', { className: 'dsh-ps-summary-note' }, t('updatesNoCheckable'))
                          : null))
              )
            ),
            showDiscoveryProgressBar
              ? h('div', {
                  className: 'dsh-ps-progress',
                  role: 'progressbar',
                  'aria-label': t('discoverScanningAria'),
                  'aria-valuetext': t('discoverScanningShort'),
                },
                  h('div', { className: 'dsh-ps-progress-bar' })
                )
              : null,
            (filter === 'discover' || filter === 'mine' || filter === 'all') && discovery.status === 'error'
              ? h('div', { className: 'dsh-ps-error', role: 'alert' },
                  h('span', null, t('discoverFatalError', { reason: discovery.error || 'unknown error' })),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ps-btn',
                    disabled: isScanningDiscovery,
                    onClick: () => store.rescanDiscovery(),
                  }, t('discoverRetryBtn'))
                )
              : null,
            (filter === 'discover' || filter === 'mine' || filter === 'all') && discoveryOwnerErrors.length > 0
              ? discoveryOwnerErrors.map(oe =>
                  h('div', { key: oe.owner, className: 'dsh-ps-warn-box', role: 'alert' },
                    h('span', null, t('discoverOwnerError', { owner: oe.owner, reason: oe.reason })),
                    h('button', {
                      type: 'button',
                      className: 'dsh-ps-btn',
                      disabled: isScanningDiscovery,
                      onClick: () => store.rescanDiscovery(),
                    }, t('discoverRetryBtn'))
                  )
                )
              : null,
            (filter === 'discover' || filter === 'mine' || filter === 'all') && failedRepoCount > 0
              ? h('div', { className: 'dsh-ps-warn-box', role: 'alert' },
                  h('span', null, t(
                    allProbesFailed ? 'discoverProbeErrorsAllBanner' : 'discoverProbeErrorsBanner',
                    {
                      failed: String(failedRepoCount),
                      scanned: String(scannedRepoCount || failedRepoCount),
                      sample: discoveryProbeErrors.length > 0
                        ? `${discoveryProbeErrors[0].repo}: ${discoveryProbeErrors[0].reason}`
                        : 'timeout',
                    },
                  )),
                  h('button', {
                    type: 'button',
                    className: 'dsh-ps-btn',
                    disabled: isScanningDiscovery,
                    onClick: () => store.rescanDiscovery(),
                  }, t('discoverRetryBtn'))
                )
              : null,
            showAvailableInCurrentFilter
              ? h('div', { className: 'dsh-ps-group', 'data-source-group': 'discover-available' },
                  h('div', { className: 'dsh-ps-group-head' },
                    h('span', { className: 'dsh-ps-pill-dot dsh-ps-dot-discover', 'aria-hidden': 'true' }),
                    h('h3', { className: 'dsh-ps-group-title' }, t('catDiscoverAvailable')),
                    h('span', { className: 'dsh-ps-group-count' }, String(availableDiscovered.length))
                  ),
                  h('ul', { className: 'dsh-ps-list', 'aria-label': t('catDiscoverAvailable') },
                    availableDiscovered.map(renderDiscoveredCard)
                  )
                )
              : null,
            filter === 'discover'
              ? (displayOwners.length === 0
                  ? h('div', { className: 'dsh-ps-empty-box' },
                      h('p', { className: 'dsh-ps-status', role: 'status' }, t('discoverUnsetHint')),
                      canEditOwners && !editingOwners
                        ? h('button', {
                            type: 'button',
                            className: 'dsh-ps-btn',
                            'data-variant': 'primary',
                            onClick: openOwnersEditor,
                          }, t('editOwnersBtn'))
                        : null
                    )
                  : (isScanningDiscovery && !discovery.data
                      ? h('p', { className: 'dsh-ps-status', role: 'status', 'aria-live': 'polite' },
                          t('discoverScanningDetail', { owners: displayOwners.join(', ') }))
                      : (discovery.status === 'error' && !discovery.data
                          ? null
                          : [
                              availableDiscovered.length === 0 && installedDiscovered.length > 0
                                ? h('p', { key: 'all-inst', className: 'dsh-ps-status', role: 'status' },
                                    t('discoverAllInstalledHint', { owners: displayOwners.join(', '), total: String(reconciledDiscovered.length) }))
                                : null,
                              availableDiscovered.length === 0 && installedDiscovered.length === 0 && !allOwnersFailed && failedRepoCount === 0
                                ? h('div', { key: 'none', className: 'dsh-ps-empty-box' },
                                    h('p', { className: 'dsh-ps-status', role: 'status' }, t('discoverNoPluginsHint', { owners: displayOwners.join(', ') })),
                                    h('button', {
                                      type: 'button',
                                      className: 'dsh-ps-btn',
                                      disabled: isScanningDiscovery,
                                      onClick: () => store.rescanDiscovery(),
                                    }, t('discoverRescanBtn'))
                                  )
                                : null,
                              installedDiscovered.length > 0
                                ? h('div', { key: 'disc-inst', className: 'dsh-ps-group', 'data-source-group': 'discover-installed' },
                                    h('div', { className: 'dsh-ps-group-head' },
                                      h('span', { className: 'dsh-ps-pill-dot dsh-ps-dot-mine', 'aria-hidden': 'true' }),
                                      h('h3', { className: 'dsh-ps-group-title' }, t('catDiscoverInstalled')),
                                      h('span', { className: 'dsh-ps-group-count' }, String(installedDiscovered.length))
                                    ),
                                    h('ul', { className: 'dsh-ps-list', 'aria-label': t('catDiscoverInstalled') },
                                      installedDiscovered.map(renderDiscoveredCard)
                                    )
                                  )
                                : null,
                              discovery.data && discovery.data.truncated
                                ? h('p', { key: 'trunc', className: 'dsh-ps-hint' },
                                    t('discoverTruncatedNote', {
                                      scanned: String(discovery.data.scannedRepos || 0),
                                      total: String(discovery.data.totalRepos || 0),
                                    }))
                                : null,
                            ])))
              : groups.length === 0 && !showAvailableInCurrentFilter
              ? h('p', { className: 'dsh-ps-status', role: 'status', 'aria-live': 'polite' }, emptyMessage)
              : [
                  ...groups.map(group =>
                h('div', { key: group.id, className: 'dsh-ps-group', 'data-source-group': group.id },
                  h('div', { className: 'dsh-ps-group-head' },
                    h('span', { className: 'dsh-ps-pill-dot ' + group.dot, 'aria-hidden': 'true' }),
                    h('h3', { className: 'dsh-ps-group-title' }, group.label),
                    h('span', { className: 'dsh-ps-group-count' }, String(group.items.length))
                  ),
                  h('ul', { className: 'dsh-ps-list', 'aria-label': group.label },
                    group.items.map((item) => {
                      const badge = badgeInfoForItem(item, t);
                      const title = resolveTitle(item, ctx.locale);
                      const versionLabel = formatVersion(item.version);
                      const iconSrc = item.meta && typeof item.meta.icon === 'string' ? item.meta.icon : null;
                      const checkEntry = checks[item.name];
                      const actionEntry = actions[item.name];
                      const isActionRunning = Boolean(actionEntry && actionEntry.phase === 'running');
                      const avail = availableUpdateFor(item, checkEntry);
                      const availLabel = avail ? formatUpdateLabel(avail) : '';
                      const checkable = isCheckableItem(item, canListVersions);
                      const isSelf = item.name === SELF_PACKAGE;
                      const isConfirming = confirmingPkg === item.name && Boolean(avail) && !isActionRunning;
                      const isCopyingNewSpec = Boolean(avail && avail.kind === 'github' && avail.spec);
                      const copyValue = isCopyingNewSpec ? avail.spec : item.installSpec;
                      const copiedForThis = copyState && copyState.key === item.name ? copyState : null;
                      const copyLabel = copiedForThis
                        ? (copiedForThis.ok ? t('copied') : t('copyFailed'))
                        : (isCopyingNewSpec ? t('copyNewSpec') : t('copyInstall'));

                      const errorBadge = item.errorCode
                        ? h('span', { className: 'dsh-ps-badge', 'data-tone': 'error' },
                            item.errorCode === 'incompatible-version' ? t('badgeIncompatible') : t('badgeProblem'))
                        : null;

                      let updateBadge = null;
                      if (avail) {
                        updateBadge = h('span', { className: 'dsh-ps-badge', 'data-tone': 'update' },
                          t('badgeUpdateAvailable', { label: availLabel }));
                      } else if (item.localChanged && item.enabled) {
                        updateBadge = h('span', { className: 'dsh-ps-badge', 'data-tone': 'warn' },
                          t(isSelf ? 'badgeLocalChangedSelf' : 'badgeLocalChanged'));
                      } else if (checkEntry && checkEntry.phase === 'checking') {
                        updateBadge = h('span', { className: 'dsh-ps-badge', 'data-tone': 'official' }, t('badgeChecking'));
                      } else if (checkEntry && checkEntry.phase === 'done' && checkEntry.summary) {
                        const st = checkEntry.summary.status;
                        if (st === 'blocked') {
                          updateBadge = h('span', { className: 'dsh-ps-badge', 'data-tone': 'warn' }, t('badgeUpdateBlocked'));
                        } else if (st === 'refused') {
                          updateBadge = h('span', {
                            className: 'dsh-ps-badge',
                            'data-tone': 'error',
                            title: checkEntry.summary.reason || '',
                          }, t('badgeCheckFailed'));
                        }
                      }
                      const localChangedExtraBadge = (avail && item.localChanged && item.enabled)
                        ? h('span', { className: 'dsh-ps-badge', 'data-tone': 'warn' },
                            t(isSelf ? 'badgeLocalChangedSelfShort' : 'badgeLocalChangedShort'))
                        : null;

                      const primaryButtons = [];
                      let extraHint = null;
                      const isUpdateActionRunning = Boolean(isActionRunning && (actionEntry.kind === 'update' || actionEntry.kind === 'pull'));
                      const isReloadActionRunning = Boolean(isActionRunning && actionEntry.kind === 'reload');
                      const isEnableActionRunning = Boolean(isActionRunning && actionEntry.kind === 'enable');
                      if (avail) {
                        const isLocalGitUpdate = avail.kind === 'local-git';
                        const canPullLocal = isLocalGitUpdate && !item.readOnlyReason && (canUpdateRegistry || canReplaceBundle || canSetBundle);
                        const canDirectUpdate = canPullLocal || (!isSelf && (
                          (avail.kind === 'official' && canReplaceBundle)
                          || (avail.kind === 'registry' && item.updateMode === 'registry' && canUpdateRegistry)
                          || (avail.kind === 'github' && Boolean(avail.spec) && (
                            (item.updateMode === 'git' && canUpdateRegistry && !avail.isCommitUpdate && isSemverGreater(avail.version, item.version))
                            || canReplaceBundle
                          ))
                        ));
                        if (canDirectUpdate) {
                          if (isUpdateActionRunning) {
                            primaryButtons.push(
                              h('button', {
                                key: 'updating',
                                type: 'button',
                                className: 'dsh-ps-btn',
                                'data-variant': 'primary',
                                disabled: true,
                                'aria-busy': true,
                              }, updateStepLabel(actionEntry, t))
                            );
                          } else if (isConfirming) {
                            const confirmText = versionLabel
                              ? t(isLocalGitUpdate ? 'confirmPullBtn' : 'confirmUpdateBtn', { from: versionLabel, to: availLabel })
                              : t(isLocalGitUpdate ? 'confirmPullShortBtn' : 'confirmUpdateShortBtn', { to: availLabel });
                            primaryButtons.push(
                              h('button', {
                                key: 'confirm',
                                type: 'button',
                                className: 'dsh-ps-btn',
                                'data-variant': 'primary',
                                disabled: anyActionRunning,
                                'aria-label': t(isLocalGitUpdate ? 'confirmPullAria' : 'confirmUpdateAria', { name: title, to: availLabel }),
                                onClick: () => {
                                  setConfirmingPkg(null);
                                  if (avail.kind === 'official') {
                                    store.runOfficialTargetUpdate(item, title);
                                  } else if (isLocalGitUpdate) {
                                    store.runLocalGitPull(item, avail, title, canSetBundle);
                                  } else if (avail.kind === 'github') {
                                    store.runGitHubUpdate(item, avail, title, canUpdateRegistry);
                                  } else {
                                    store.runRegistryUpdate(item, avail.version, avail.registry, title);
                                  }
                                },
                              }, confirmText),
                              h('button', {
                                key: 'cancel',
                                type: 'button',
                                className: 'dsh-ps-btn',
                                onClick: () => setConfirmingPkg(null),
                              }, t('cancel'))
                            );
                          } else {
                            primaryButtons.push(
                              h('button', {
                                key: 'update',
                                type: 'button',
                                className: 'dsh-ps-btn',
                                'data-variant': 'primary',
                                disabled: anyActionRunning,
                                'aria-label': t(isLocalGitUpdate ? 'pullLocalAria' : 'updateBtnAria', { name: title, label: availLabel }),
                                onClick: () => setConfirmingPkg(item.name),
                              }, t(isLocalGitUpdate ? 'pullLocalBtn' : 'updateBtn', { label: availLabel }))
                            );
                          }
                        } else if (isSelf && avail.kind === 'github') {
                          extraHint = h('p', { className: 'dsh-ps-feedback', 'data-tone': 'warn' }, t('selfGitUpdateHint'));
                        } else {
                          primaryButtons.push(
                            h('button', {
                              key: 'open-for-update',
                              type: 'button',
                              className: 'dsh-ps-btn',
                              'data-variant': 'primary',
                              onClick: () => { if (typeof openPackage === 'function') openPackage(item.name); },
                            }, t('openDetailsBtn'))
                          );
                        }
                        if (item.installMethod === 'local' && item.localChanged && item.enabled && !item.readOnlyReason && !isSelf && canSetBundle && !isConfirming) {
                          primaryButtons.push(
                            h('button', {
                              key: 'reload',
                              type: 'button',
                              className: 'dsh-ps-btn',
                              disabled: anyActionRunning,
                              'aria-busy': isReloadActionRunning,
                              'aria-label': t('reloadLocalAria', { name: title }),
                              onClick: () => {
                                setConfirmingPkg(null);
                                store.runLocalReload(item, title);
                              },
                            }, isReloadActionRunning ? updateStepLabel(actionEntry, t) : t('reloadLocalBtn'))
                          );
                        }
                      } else if (item.installMethod === 'local' && item.localChanged && item.enabled && !item.readOnlyReason && !isSelf && canSetBundle) {
                        primaryButtons.push(
                          h('button', {
                            key: 'reload',
                            type: 'button',
                            className: 'dsh-ps-btn',
                            'data-variant': 'primary',
                            disabled: anyActionRunning,
                            'aria-busy': isReloadActionRunning,
                            'aria-label': t('reloadLocalAria', { name: title }),
                            onClick: () => {
                              setConfirmingPkg(null);
                              store.runLocalReload(item, title);
                            },
                          }, isReloadActionRunning ? updateStepLabel(actionEntry, t) : t('reloadLocalBtn'))
                        );
                      } else if (checkEntry && checkEntry.phase === 'done' && checkEntry.summary && checkEntry.summary.status === 'refused' && checkable) {
                        primaryButtons.push(
                          h('button', {
                            key: 'recheck',
                            type: 'button',
                            className: 'dsh-ps-btn',
                            disabled: anyActionRunning,
                            'aria-label': t('recheckOneAria', { name: title }),
                            onClick: () => store.checkOne(item),
                          }, t('recheckOne'))
                        );
                      } else if (item.errorCode) {
                        primaryButtons.push(
                          h('button', {
                            key: 'open-err',
                            type: 'button',
                            className: 'dsh-ps-btn',
                            onClick: () => { if (typeof openPackage === 'function') openPackage(item.name); },
                          }, t('openDetailsBtn'))
                        );
                      }
                      if (!item.enabled && !item.errorCode && !item.readOnlyReason && !isSelf && canSetBundle && !isConfirming) {
                        const enableProps = {
                          key: 'enable',
                          type: 'button',
                          className: 'dsh-ps-btn',
                          disabled: anyActionRunning || isActionRunning,
                          'aria-busy': isEnableActionRunning,
                          'aria-label': t('enableBtnAria', { name: title }),
                          onClick: () => {
                            setConfirmingPkg(null);
                            store.runEnableBundle(item.name, title);
                          },
                        };
                        if (!avail) enableProps['data-variant'] = 'primary';
                        primaryButtons.push(
                          h('button', enableProps, isEnableActionRunning ? updateStepLabel(actionEntry, t) : t('enableBtn'))
                        );
                      }

                      const hasSelfRestartFeedback = Boolean(actionEntry && actionEntry.phase === 'done' && actionEntry.key === 'pullDoneReloadSelf');
                      if (!extraHint && isSelf && item.installMethod === 'local' && item.localChanged && item.enabled && !hasSelfRestartFeedback) {
                        extraHint = h('p', { className: 'dsh-ps-feedback', 'data-tone': 'warn' }, t('selfLocalChangedHint'));
                      }

                      const actionFeedback = actionEntry && actionEntry.phase === 'done'
                        ? h('div', { className: 'dsh-ps-feedback-row' },
                            h('p', {
                              className: 'dsh-ps-feedback',
                              'data-tone': actionEntry.tone,
                              role: actionEntry.tone === 'error' ? 'alert' : 'status',
                            }, t(actionEntry.key, actionEntry.params)),
                            actionEntry.openDetails
                              ? h('button', {
                                  type: 'button',
                                  className: 'dsh-ps-btn',
                                  onClick: () => { if (typeof openPackage === 'function') openPackage(item.name); },
                                }, t('openDetailsBtn'))
                              : null
                          )
                        : null;

                      return h('li', {
                        key: item.name,
                        className: 'dsh-ps-card',
                        'data-cat': item.category,
                        'data-has-update': (avail || (item.installMethod === 'local' && item.localChanged && item.enabled)) ? 'true' : 'false',
                      },
                        h(PluginGlyph, { src: iconSrc }),
                        h('div', { className: 'dsh-ps-card-body' },
                          h('div', { className: 'dsh-ps-card-top' },
                            h('div', { className: 'dsh-ps-title-row' },
                              h('button', {
                                type: 'button',
                                className: 'dsh-ps-name-btn',
                                onClick: () => { if (typeof openPackage === 'function') openPackage(item.name); },
                              }, title),
                              h('span', { className: 'dsh-ps-badge', 'data-tone': badge.tone }, badge.label),
                              versionLabel ? h('span', { className: 'dsh-ps-pkg' }, versionLabel) : null,
                              errorBadge,
                              updateBadge,
                              localChangedExtraBadge
                            ),
                            h('span', { className: 'dsh-ps-state', 'data-enabled': item.enabled ? 'true' : 'false' },
                              h('span', { className: 'dsh-ps-state-dot', 'aria-hidden': 'true' }),
                              h('span', null, item.enabled ? t('stateEnabled') : t('stateDisabled'))
                            )
                          ),
                          h('div', { className: 'dsh-ps-meta' },
                            h('div', { className: 'dsh-ps-meta-line' },
                              h('span', { className: 'dsh-ps-meta-label' }, t('specLabel')),
                              h('span', null, methodLabel(item.installMethod, t)),
                              title !== item.name ? h('code', { className: 'dsh-ps-code' }, item.name) : null
                            ),
                            item.localPath
                              ? h('div', { className: 'dsh-ps-meta-line' },
                                  h('span', { className: 'dsh-ps-meta-label' }, t('sourcePathLabel')),
                                  h('code', { className: 'dsh-ps-code' }, item.localPath)
                                )
                              : null,
                            item.github
                              ? h('div', { className: 'dsh-ps-meta-line' },
                                  h('span', { className: 'dsh-ps-meta-label' }, t('repoLabel')),
                                  h('a', {
                                    className: 'dsh-ps-link',
                                    href: item.github.url,
                                    target: '_blank',
                                    rel: 'noreferrer noopener',
                                  }, item.github.slug)
                                )
                              : null
                          ),
                          (primaryButtons.length > 0 || copyValue)
                            ? h('div', { className: 'dsh-ps-actions' },
                                ...primaryButtons,
                                copyValue
                                  ? h('button', {
                                      type: 'button',
                                      className: 'dsh-ps-btn',
                                      title: copyValue,
                                      'aria-label': t('copyInstallAria', { name: title }),
                                      onClick: () => onCopy(item.name, copyValue),
                                    }, copyLabel)
                                  : null
                              )
                            : null,
                          extraHint,
                          actionFeedback
                        )
                      );
                    })
                  )
                )
              ),
                  showAvailableInCurrentFilter && discovery.data && discovery.data.truncated
                    ? h('p', { key: 'trunc-list', className: 'dsh-ps-hint' },
                        t('discoverTruncatedNote', {
                          scanned: String(discovery.data.scannedRepos || 0),
                          total: String(discovery.data.totalRepos || 0),
                        }))
                    : null,
                ]
          );
        }

        function DetailSourceBadge(props) {
          useActiveLocale();
          const subject = props.subject;
          const isBundle = Boolean(subject && subject.kind === 'bundle' && subject.pkg);
          const pkg = isBundle ? subject.pkg : null;
          const needsReport = Boolean(pkg && pkg.installed);
          const snap = useSourcesState(needsReport, false, false);

          if (!pkg) return null;

          if (!pkg.installed) {
            if (pkg.availability === 'installation') {
              return h('span', { className: 'dsh-ps-badge', 'data-tone': 'official' }, t('badgeBuiltIn'));
            }
            if (pkg.official) {
              return h('span', { className: 'dsh-ps-badge', 'data-tone': 'official' }, t('badgeOfficial'));
            }
            return null;
          }

          const items = snap.report && Array.isArray(snap.report.items) ? snap.report.items : [];
          const found = items.find(it => it.name === pkg.name);
          if (!found) return null;

          const badge = badgeInfoForItem(found, t);
          return h('span', {
            className: 'dsh-ps-badge',
            'data-tone': badge.tone,
            title: found.github ? found.github.url : (found.localPath || found.sourceSpec || ''),
          }, badge.label);
        }

        ctx.slots.inject('plugins.tab', () => ctx.slots.register({
          name: 'plugins.tab',
          id: 'plugin-sources',
          order: 5,
          label: () => t('tabLabel'),
        }, SourcesTab));

        ctx.slots.inject('plugins.detail.badge', () => ctx.slots.register({
          name: 'plugins.detail.badge',
          id: 'plugin-sources-badge',
          order: 1,
        }, DetailSourceBadge));
      },
    };
  },
});
