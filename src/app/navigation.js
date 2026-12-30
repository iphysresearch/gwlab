/* v1.7 information architecture layer.
 * This file only adds stable navigation metadata and a route summary. The
 * v1.0-v1.6 teaching controller keeps ownership of data loading and views.
 */
(function installIA17(root) {
  const ROUTES = Object.freeze({
    explore: { page: 'world', title: '事件概览', hint: '选择事件后开始分析' },
    single: { page: 'corner', title: '单事件分析', hint: '查看单个事件的后验与双星模型' },
    multi: { page: 'catalog', title: '多事件比较', hint: '浏览目录、比较后验并检查数据' },
    class: { page: 'class', title: '实验报告', hint: '记录观测结果并导出报告' },
    'tools-data': { page: 'catalog', title: '导入与数据', hint: '导入后验、应变与事件数据' },
    diagnostics: { page: 'catalog', title: '数据诊断', hint: '检查解析器、数据来源与性能状态' },
  });

  const NAV_IDS = Object.freeze({
    world: 'gw-u-nav-explore17',
    corner: 'gw-u-nav-single17',
    catalog: 'gw-u-nav-multi17',
    class: 'gw-u-nav-class17'
  });
  const LEGACY_TO_ROUTE = Object.freeze({ world: 'explore', corner: 'single', catalog: 'multi', class: 'class' });

  function install() {
    const host = root.document && root.document.querySelector('#gw-u');
    if (!host) return null;

    const name = host.querySelector('#gw-u-route17-name');
    const hint = host.querySelector('#gw-u-route17-source');
    const main = host.querySelector('#gw-u-mainnav17');
    const tools = host.querySelector('#gw-u-tools17');
    if (main) {
      main.dataset.iaVersion = '1.7';
      main.setAttribute('aria-label', '实验主流程');
    }
    if (tools) {
      tools.dataset.iaVersion = '1.7';
      const summary = tools.querySelector('summary');
      if (summary) summary.textContent = '数据';
    }

    let current = 'explore';
    function setRoute(routeKey) {
      const route = ROUTES[routeKey] || ROUTES.explore;
      current = ROUTES[routeKey] ? routeKey : current;
      if (name) name.textContent = route.title;
      if (hint) hint.textContent = route.hint;
      host.dataset.iaRoute17 = current;
      // Keep the legacy aria state in sync so screen readers and CDP tests see
      // the same active route as the v1.0-v1.6 controller.
      host.querySelectorAll('[data-tab10]').forEach(button => {
        const active = button.dataset.tab17 === current ||
          (['multi', 'tools-data', 'diagnostics'].includes(current) && button.dataset.tab10 === 'catalog');
        if (button.classList.contains('u-tab-main')) {
          button.classList.toggle('on', active);
          button.setAttribute('aria-selected', String(active));
        }
      });
      return route;
    }

    function onClick(event) {
      const button = event.target.closest && event.target.closest('[data-tab17],[data-tab10],[data-go10]');
      if (!button || !host.contains(button)) return;
      const key = button.dataset.tab17 || LEGACY_TO_ROUTE[button.dataset.tab10 || button.dataset.go10];
      if (!key) return;
      // The legacy click listener runs in the same event turn. Updating on a
      // microtask lets the existing render finish before announcing the route.
      root.queueMicrotask ? root.queueMicrotask(() => setRoute(key)) : setTimeout(() => setRoute(key), 0);
    }
    host.addEventListener('click', onClick, true);
    setRoute(current);

    const api = {
      version: '1.7.0',
      routes: ROUTES,
      navIds: NAV_IDS,
      get route() { return current; },
      setRoute,
      destroy() { host.removeEventListener('click', onClick, true); }
    };
    root.GWLabIA17 = api;
    return api;
  }

  if (root.document && root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})(globalThis);

;