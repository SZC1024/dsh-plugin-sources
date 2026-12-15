window.__ModuleLoader__.load({
  id: '@local/dsh-plugin-sources',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useState, useMemo, useCallback, useRef } = React;

    const NS = 'pluginSources';
    const API_ROUTE = 'api/plugin-sources/v1/list';

    const DICT = {
      zh: {
        tabLabel: '来源',
        filterGroupLabel: '按来源筛选插件',
        summaryAll: '全部 ({count})',
        catMine: '我的仓库',
        catLocal: '仅本地',
        catPublic: '公开社区',
        catOfficial: '官方插件',
        badgeMineLocal: '本地 · 我的仓库',
        badgeMineGit: 'GitHub · 我的仓库',
        badgeLocal: '仅本地目录',
        badgePublicNpm: '公开 npm',
        badgePublicGit: '公开 GitHub',
        badgePublicOther: '公开来源',
        badgeOfficial: '官方按需',
        badgeBuiltIn: 'DSH 内置',
        methodLocal: '本地链接',
        methodGit: 'Git 仓库',
        methodRegistry: 'npm 公开源',
        methodTarball: '压缩包',
        stateEnabled: '已启用',
        stateDisabled: '已停用',
        refresh: '刷新',
        refreshing: '刷新中…',
        loading: '正在读取插件来源…',
        error: '无法读取插件来源，请重试。',
        retry: '重试',
        emptyAll: '当前没有通过用户安装的插件。',
        emptyCategory: '该分类下没有插件。',
        emptyMineHint: '暂无匹配插件；可在配置文件的 ownOwners 中填写你的 GitHub 用户名。',
        copyInstall: '复制安装标识',
        copied: '已复制',
        copyFailed: '复制失败',
        ownOwnersHint: '已识别的个人仓库账号：{owners}',
        sourcePathLabel: '本地目录：',
        repoLabel: '仓库：',
        specLabel: '安装方式：',
      },
      en: {
        tabLabel: 'Sources',
        filterGroupLabel: 'Filter plugins by source',
        summaryAll: 'All ({count})',
        catMine: 'My repos',
        catLocal: 'Local only',
        catPublic: 'Public community',
        catOfficial: 'Official',
        badgeMineLocal: 'Local · My repo',
        badgeMineGit: 'GitHub · My repo',
        badgeLocal: 'Local only',
        badgePublicNpm: 'Public npm',
        badgePublicGit: 'Public GitHub',
        badgePublicOther: 'Public',
        badgeOfficial: 'Official add-on',
        badgeBuiltIn: 'Built-in',
        methodLocal: 'Local link',
        methodGit: 'Git repo',
        methodRegistry: 'npm registry',
        methodTarball: 'Tarball',
        stateEnabled: 'Enabled',
        stateDisabled: 'Disabled',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        loading: 'Loading plugin sources…',
        error: 'Could not load plugin sources.',
        retry: 'Retry',
        emptyAll: 'No user-installed plugins in this profile.',
        emptyCategory: 'No plugins in this category.',
        emptyMineHint: 'No matching plugins yet; set ownOwners in cordis.patch.yml to mark your GitHub handle.',
        copyInstall: 'Copy install spec',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        ownOwnersHint: 'Recognized personal GitHub owner(s): {owners}',
        sourcePathLabel: 'Local path: ',
        repoLabel: 'Repo: ',
        specLabel: 'Installed via: ',
      },
    };

    const CSS = `
.dsh-ps-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: var(--dsw-alias-label-primary);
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
  opacity: 0.58;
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
  border-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 12%, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-primary);
  opacity: 1;
}
.dsh-ps-pill-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}
.dsh-ps-dot-mine { background: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
.dsh-ps-dot-local { background: var(--dsw-alias-state-warn-primary); }
.dsh-ps-dot-public { background: var(--dsw-alias-state-success-primary); }
.dsh-ps-dot-official { background: var(--dsw-alias-label-secondary); }

.dsh-ps-refresh {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.dsh-ps-refresh:disabled {
  opacity: 0.6;
  cursor: default;
}
@media (hover: hover) {
  .dsh-ps-refresh:hover:not(:disabled) {
    border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
    color: var(--dsw-alias-label-primary);
    background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1));
  }
}
.dsh-ps-hint {
  margin: -6px 0 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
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
  border-left-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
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
  color: var(--dsw-alias-link, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)));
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
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
@media (hover: hover) {
  .dsh-ps-btn:hover {
    border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
    background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  }
}
.dsh-ps-pill:focus-visible,
.dsh-ps-refresh:focus-visible,
.dsh-ps-name-btn:focus-visible,
.dsh-ps-btn:focus-visible,
.dsh-ps-link:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)));
  outline-offset: 2px;
}
.dsh-ps-badge {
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
  color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent);
}
.dsh-ps-badge[data-tone='public'] {
  color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 78%, var(--dsw-alias-label-primary));
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 13%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent);
}
.dsh-ps-badge[data-tone='official'] {
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2));
  border-color: var(--dsw-alias-border-l2);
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
`;

    function resolveApiUrl() {
      const base = (typeof document !== 'undefined' && document.baseURI)
        ? document.baseURI
        : (typeof location !== 'undefined' ? location.href : 'http://127.0.0.1/');
      try {
        return new URL(API_ROUTE, base).href;
      } catch {
        return '/' + API_ROUTE;
      }
    }

    function fetchHostApi() {
      const url = resolveApiUrl();
      const transport = typeof window !== 'undefined' ? window.__DSH_TRANSPORT__ : undefined;
      if (transport && typeof transport.fetch === 'function') {
        return transport.fetch(API_ROUTE, { method: 'GET', cache: 'no-store' });
      }
      return fetch(url, { cache: 'no-store', credentials: 'same-origin' });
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

    function createStore() {
      let state = { status: 'idle', refreshing: false, report: null, error: null };
      const listeners = new Set();
      let inflight = null;

      function emit() {
        for (const fn of listeners) fn();
      }

      async function load(force) {
        if (!force && state.status === 'ready' && state.report) return;
        if (inflight) return inflight;

        const hasData = state.report !== null;
        state = {
          ...state,
          status: hasData ? state.status : 'loading',
          refreshing: true,
          error: null,
        };
        emit();

        inflight = (async () => {
          try {
            const res = await fetchHostApi();
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            state = { status: 'ready', refreshing: false, report: data, error: null };
          } catch (err) {
            state = {
              status: 'error',
              refreshing: false,
              report: state.report,
              error: err instanceof Error ? err.message : String(err),
            };
          } finally {
            inflight = null;
            emit();
          }
        })();
        return inflight;
      }

      return {
        getSnapshot() { return state; },
        subscribe(fn) {
          listeners.add(fn);
          return () => { listeners.delete(fn); };
        },
        ensure() { void load(false); },
        refresh() { void load(true); },
        invalidate() {
          if (state.status !== 'idle') void load(true);
        },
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

    function resolveTitle(item, localeService) {
      const title = item.meta && item.meta.title;
      if (!title) return item.name;
      if (typeof title === 'string') return title;
      if (localeService && typeof localeService.resolveText === 'function') {
        try {
          return localeService.resolveText(title) || item.name;
        } catch {
          // fall through
        }
      }
      const lang = localeService && typeof localeService.getLocale === 'function'
        ? String(localeService.getLocale().active || 'en').toLowerCase()
        : 'en';
      if (lang.startsWith('zh') && title.zh) return title.zh;
      return title.en || Object.values(title)[0] || item.name;
    }

    function formatVersion(version) {
      if (!version) return null;
      return 'v' + String(version).replace(/^v/i, '');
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
      const [broken, setBroken] = useState(false);
      if (src && !broken) {
        return h('span', { className: 'dsh-ps-icon', 'aria-hidden': 'true' },
          h('img', { src, alt: '', onError: () => setBroken(true) })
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
        const t = ctx.locale.bind(NS);

        ctx.effect(() => ctx.on('connection/reset', () => store.invalidate()), 'plugin-sources: connection reset');
        ctx.inject(['remote'], (scope) => {
          scope.effect(
            () => scope.remote.$on('plugin-manager/changed', () => store.invalidate()),
            'plugin-sources: plugin-manager changed',
          );
        });

        function useSourcesState(shouldFetch = true) {
          const [snap, setSnap] = useState(() => store.getSnapshot());
          useEffect(() => {
            setSnap(store.getSnapshot());
            const unsub = store.subscribe(() => setSnap(store.getSnapshot()));
            if (shouldFetch) store.ensure();
            return unsub;
          }, [shouldFetch]);
          return snap;
        }

        function useActiveLocale() {
          const [rev, setRev] = useState(() => ctx.locale.getSnapshot().revision);
          useEffect(() => ctx.locale.subscribe(() => setRev(ctx.locale.getSnapshot().revision)), []);
          return rev;
        }

        function SourcesTab(props) {
          const localeRev = useActiveLocale();
          const snap = useSourcesState(true);
          const [filter, setFilter] = useState('all');
          const [copyState, setCopyState] = useState(null); // { key: string, ok: boolean } | null
          const copyTimerRef = useRef(null);

          useEffect(() => () => {
            if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
          }, []);

          const openPackage = props.openPackage;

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

          const groups = useMemo(() => {
            const defs = [
              { id: 'mine', labelKey: 'catMine', dot: 'dsh-ps-dot-mine' },
              { id: 'local', labelKey: 'catLocal', dot: 'dsh-ps-dot-local' },
              { id: 'public', labelKey: 'catPublic', dot: 'dsh-ps-dot-public' },
              { id: 'official', labelKey: 'catOfficial', dot: 'dsh-ps-dot-official' },
            ];
            return defs
              .filter(g => filter === 'all' || filter === g.id)
              .map(g => ({ ...g, label: t(g.labelKey), items: items.filter(item => item.category === g.id) }))
              .filter(g => g.items.length > 0);
          }, [items, filter, localeRev]);

          if (snap.status === 'loading' && !report) {
            return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
              h('p', { className: 'dsh-ps-status', role: 'status', 'aria-live': 'polite' }, t('loading'))
            );
          }

          if (snap.status === 'error' && !report) {
            return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
              h('div', { className: 'dsh-ps-error', role: 'alert' },
                h('span', null, t('error')),
                h('button', { type: 'button', className: 'dsh-ps-btn', onClick: () => store.refresh() }, t('retry'))
              )
            );
          }

          const counts = report ? report.counts : { total: 0, mine: 0, local: 0, public: 0, official: 0 };
          const pills = [
            { id: 'all', count: counts.total, label: t('summaryAll', { count: String(counts.total) }), dot: null },
            { id: 'mine', count: counts.mine, label: `${t('catMine')} (${counts.mine})`, dot: 'dsh-ps-dot-mine' },
            { id: 'local', count: counts.local, label: `${t('catLocal')} (${counts.local})`, dot: 'dsh-ps-dot-local' },
            { id: 'public', count: counts.public, label: `${t('catPublic')} (${counts.public})`, dot: 'dsh-ps-dot-public' },
            { id: 'official', count: counts.official, label: `${t('catOfficial')} (${counts.official})`, dot: 'dsh-ps-dot-official' },
          ];

          const emptyMessage = filter === 'all'
            ? t('emptyAll')
            : (filter === 'mine' ? t('emptyMineHint') : t('emptyCategory'));

          return h('section', { className: 'dsh-ps-wrap', 'data-plugin-sources-tab': '' },
            h('div', { className: 'dsh-ps-topbar' },
              h('div', { className: 'dsh-ps-filters', role: 'group', 'aria-label': t('filterGroupLabel') },
                pills.map(p =>
                  h('button', {
                    key: p.id,
                    type: 'button',
                    className: 'dsh-ps-pill',
                    'aria-pressed': filter === p.id,
                    'data-empty': p.id !== 'all' && p.count === 0 ? 'true' : 'false',
                    onClick: () => setFilter(p.id),
                  },
                    p.dot ? h('span', { className: 'dsh-ps-pill-dot ' + p.dot, 'aria-hidden': 'true' }) : null,
                    h('span', null, p.label)
                  )
                )
              ),
              h('button', {
                type: 'button',
                className: 'dsh-ps-refresh',
                disabled: snap.refreshing,
                'aria-busy': snap.refreshing,
                onClick: () => store.refresh(),
              }, snap.refreshing ? t('refreshing') : t('refresh'))
            ),
            snap.status === 'error' && report
              ? h('div', { className: 'dsh-ps-error', role: 'alert' },
                  h('span', null, t('error')),
                  h('button', { type: 'button', className: 'dsh-ps-btn', onClick: () => store.refresh() }, t('retry'))
                )
              : null,
            report && report.ownOwners && report.ownOwners.length > 0
              ? h('p', { className: 'dsh-ps-hint' }, t('ownOwnersHint', { owners: report.ownOwners.join(', ') }))
              : null,
            groups.length === 0
              ? h('p', { className: 'dsh-ps-status', role: 'status', 'aria-live': 'polite' }, emptyMessage)
              : groups.map(group =>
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
                      const copiedForThis = copyState && copyState.key === item.name ? copyState : null;
                      const copyLabel = copiedForThis
                        ? (copiedForThis.ok ? t('copied') : t('copyFailed'))
                        : t('copyInstall');

                      return h('li', { key: item.name, className: 'dsh-ps-card', 'data-cat': item.category },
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
                              versionLabel ? h('span', { className: 'dsh-ps-pkg' }, versionLabel) : null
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
                          item.installSpec
                            ? h('div', { className: 'dsh-ps-actions' },
                                h('button', {
                                  type: 'button',
                                  className: 'dsh-ps-btn',
                                  title: item.installSpec,
                                  onClick: () => onCopy(item.name, item.installSpec),
                                }, copyLabel)
                              )
                            : null
                        )
                      );
                    })
                  )
                )
              )
          );
        }

        function DetailSourceBadge(props) {
          useActiveLocale();
          const subject = props.subject;
          const isBundle = Boolean(subject && subject.kind === 'bundle' && subject.pkg);
          const pkg = isBundle ? subject.pkg : null;
          const needsReport = Boolean(pkg && pkg.installed);
          const snap = useSourcesState(needsReport);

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
