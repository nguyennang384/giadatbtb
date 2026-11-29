// Lớp lưu trữ. Giai đoạn 1: localStorage trên máy người dùng.
// Muốn chuyển sang Supabase/Cloudflare D1, chỉ cần viết lại load()/persist() trong file này.
import { APP, DEFAULT_SETTINGS, DEFAULT_PARAMS } from './config.js';
import { demoComps, demoCases } from './demo-data.js';

let memory = null; // dự phòng khi trình duyệt chặn localStorage
let state = null;
const listeners = new Set();

function readRaw() {
  try {
    return localStorage.getItem(APP.storageKey);
  } catch {
    return memory;
  }
}

function writeRaw(text) {
  try {
    localStorage.setItem(APP.storageKey, text);
    return true;
  } catch {
    memory = text;
    return false;
  }
}

function freshState() {
  const now = new Date();
  return {
    version: 1,
    settings: structuredClone(DEFAULT_SETTINGS),
    comps: demoComps(now),
    cases: demoCases(now),
    seq: 0,
    meta: { seededAt: now.toISOString() },
  };
}

function normalize(s) {
  s.settings = { ...structuredClone(DEFAULT_SETTINGS), ...(s.settings || {}) };
  s.settings.params = { ...DEFAULT_PARAMS, ...(s.settings.params || {}) };
  s.settings.params.roadFactor = { ...DEFAULT_PARAMS.roadFactor, ...(s.settings.params.roadFactor || {}) };
  s.comps = Array.isArray(s.comps) ? s.comps : [];
  s.cases = Array.isArray(s.cases) ? s.cases : [];
  s.seq = Number(s.seq) || 0;
  s.meta = s.meta || {};
  return s;
}

export function load() {
  const raw = readRaw();
  if (raw) {
    try {
      state = normalize(JSON.parse(raw));
      return state;
    } catch {
      /* dữ liệu hỏng: tạo lại */
    }
  }
  state = freshState();
  persist();
  return state;
}

export function persist() {
  const ok = writeRaw(JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
  return ok;
}

export function storageAvailable() {
  try {
    const k = '__dt_probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export const get = () => state || load();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function upsertComp(comp) {
  const s = get();
  const i = s.comps.findIndex((c) => c.id === comp.id);
  if (i >= 0) s.comps[i] = comp;
  else s.comps.unshift(comp);
  persist();
}

export function deleteComp(id) {
  const s = get();
  s.comps = s.comps.filter((c) => c.id !== id);
  persist();
}

export function addComps(list) {
  const s = get();
  const ids = new Set(s.comps.map((c) => c.id));
  let added = 0;
  for (const c of list) {
    if (ids.has(c.id)) c.id = `${c.id}-${Math.random().toString(36).slice(2, 6)}`;
    s.comps.unshift(c);
    added += 1;
  }
  persist();
  return added;
}

export function nextCaseCode(date = new Date()) {
  const s = get();
  s.seq += 1;
  const y = String(date.getFullYear()).slice(2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `DT-${y}${m}-${String(s.seq).padStart(3, '0')}`;
}

export function upsertCase(c) {
  const s = get();
  const i = s.cases.findIndex((x) => x.id === c.id);
  c.updatedAt = new Date().toISOString();
  if (i >= 0) s.cases[i] = c;
  else s.cases.unshift(c);
  persist();
  return c;
}

export function deleteCase(id) {
  const s = get();
  s.cases = s.cases.filter((c) => c.id !== id);
  persist();
}

export function updateSettings(patch) {
  const s = get();
  s.settings = { ...s.settings, ...patch };
  persist();
}

export function exportJSON() {
  return JSON.stringify({ ...get(), exportedAt: new Date().toISOString(), app: APP.name }, null, 2);
}

export function importJSON(text) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.comps) || !Array.isArray(data.cases)) {
    throw new Error('File sao lưu không đúng định dạng (cần có comps và cases).');
  }
  state = normalize(data);
  persist();
  return state;
}

export function resetDemo() {
  state = freshState();
  persist();
}

export function clearAll() {
  state = { ...freshState(), comps: [], cases: [] };
  persist();
}

export function removeDemo() {
  const s = get();
  s.comps = s.comps.filter((c) => !c.demo);
  s.cases = s.cases.filter((c) => !c.demo);
  persist();
}
