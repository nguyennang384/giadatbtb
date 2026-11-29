// Khởi động ứng dụng, điều hướng theo #tên-màn-hình.
import * as store from './store.js';
import { PLANS } from './config.js';
import { icon } from './ui.js';
import { renderDashboard } from './views/dashboard.js';
import { renderWorkbench } from './views/workbench.js';
import { renderCases } from './views/cases.js';
import { renderData } from './views/data.js';
import { renderSettings } from './views/settings.js';
import { renderReport } from './views/report.js';

const ROUTES = {
  'tong-quan': { label: 'Tổng quan', icon: 'home', render: renderDashboard },
  'tham-tra': { label: 'Thẩm tra', icon: 'plus', render: renderWorkbench, primary: true },
  'ho-so': { label: 'Hồ sơ', icon: 'folder', render: renderCases },
  'du-lieu': { label: 'Dữ liệu', icon: 'db', render: renderData },
  'cai-dat': { label: 'Cài đặt', icon: 'gear', render: renderSettings },
  'bao-cao': { label: 'Phiếu', icon: 'file', render: renderReport, hidden: true },
};

const session = {
  editingCaseId: null,
  reportCaseId: null,
};
try {
  Object.assign(session, JSON.parse(sessionStorage.getItem('dattot.session') || '{}'));
} catch {
  /* bỏ qua */
}
function saveSession() {
  try {
    sessionStorage.setItem('dattot.session', JSON.stringify(session));
  } catch {
    /* bỏ qua */
  }
}

let cleanup = null;

const ctx = {
  store,
  session,
  get state() {
    return store.get();
  },
  go(route, opts = {}) {
    Object.assign(session, opts);
    saveSession();
    if (location.hash === `#${route}`) render();
    else location.hash = route;
  },
  editCase(id) {
    ctx.go('tham-tra', { editingCaseId: id });
  },
  newCase() {
    ctx.go('tham-tra', { editingCaseId: null });
  },
  openReport(id) {
    ctx.go('bao-cao', { reportCaseId: id });
  },
  refreshChrome,
};

function currentRoute() {
  const r = location.hash.replace('#', '');
  return ROUTES[r] ? r : 'tong-quan';
}

function navHTML(active) {
  return Object.entries(ROUTES)
    .filter(([, r]) => !r.hidden)
    .map(
      ([k, r]) =>
        `<a class="navlink${r.primary ? ' primary' : ''}" href="#${k}"${k === active ? ' aria-current="page"' : ''}><span class="ico">${icon(r.icon)}</span><span>${r.label}</span></a>`,
    )
    .join('');
}

function refreshChrome(active = currentRoute()) {
  const navActive = active === 'bao-cao' ? 'ho-so' : active;
  document.getElementById('bottomnav').innerHTML = navHTML(navActive);
  document.getElementById('sidenav').innerHTML = `${navHTML(navActive)}<div class="foot">Dữ liệu lưu trên trình duyệt này.<br>Sao lưu định kỳ ở Cài đặt.</div>`;
  const plan = PLANS[store.get().settings.plan] || PLANS.free;
  document.getElementById('plan-chip').textContent = `Gói ${plan.label}`;
}

function render() {
  const route = currentRoute();
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  refreshChrome(route);
  // Mỗi lần chuyển màn hình tạo khung mới để sự kiện của màn cũ không còn sót lại.
  const view = document.getElementById('view');
  view.innerHTML = '';
  const root = document.createElement('div');
  view.appendChild(root);
  try {
    cleanup = ROUTES[route].render(root, ctx) || null;
  } catch (err) {
    console.error(err);
    root.innerHTML = `<div class="page"><div class="notice bad"><b>Có lỗi khi mở màn hình.</b> ${String(err.message || err)}</div></div>`;
  }
  document.title = `${ROUTES[route].label} · Đất Tốt Thẩm Tra`;
  window.scrollTo(0, 0);
}

store.load();
window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
