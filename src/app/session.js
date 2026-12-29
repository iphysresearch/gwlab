/* v1.7 unified browser session store.
 * Keeps cross-panel state compact, deterministic and JSON serializable.
 * Large posterior rows, HEALPix arrays and GPU buffers are represented by metadata summaries.
 */
(function (root) {
  'use strict';
  const SCHEMA = 'gwlab.session.v1';
  const VERSION = '1.7.0';
  const finite = Number.isFinite;
  const now = () => new Date().toISOString();
  const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
  const clone = value => { if (value === undefined) return undefined; try { return JSON.parse(JSON.stringify(value)); } catch (_) { return null; } };
  function compact(value, depth = 0) {
    if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return finite(value) ? value : null;
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(value)) {
      const count = Number(value.length) || 0;
      const head = typeof value.slice === 'function' ? value.slice(0, 8) : new Uint8Array(value.buffer, value.byteOffset, Math.min(value.byteLength, 8));
      return { count, head: Array.from(head, Number) };
    }
    if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) return { byteLength: value.byteLength };
    if (depth > 4) return '[truncated]';
    if (Array.isArray(value)) return value.length <= 32 ? value.map(v => compact(v, depth + 1)) : { count: value.length, head: value.slice(0, 8).map(v => compact(v, depth + 1)) };
    if (typeof value !== 'object') return String(value);
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const k = key.toLowerCase();
      if (/(^|_)(rows|samples|prob|probability|indices|points|buffer|array|payload|data)(_|$)/.test(k) && Array.isArray(val) && val.length > 32) out[key] = { count: val.length };
      else out[key] = compact(val, depth + 1);
    }
    return out;
  }
  function summarizeEvent(event) {
    if (event === null || event === undefined || !isObject(event)) return event;
    const out = {};
    for (const [key, value] of Object.entries(event)) {
      const k = key.toLowerCase();
      if (['posterior', 'rows', 'samples', 'strain', 'sky', 'skymap', 'prob', 'probability'].some(x => k.includes(x))) continue;
      out[key] = compact(value);
    }
    return out;
  }
  function summarizeSource(source) {
    if (source === null || source === undefined || !isObject(source)) return source;
    const out = {};
    for (const [key, value] of Object.entries(source)) {
      const k = key.toLowerCase();
      if (/(rows|samples|strain|data|buffer|payload)/.test(k) && (Array.isArray(value) || isObject(value))) continue;
      out[key] = compact(value);
    }
    return out;
  }
  function summarizePosterior(posterior) {
    if (posterior === null || posterior === undefined || !isObject(posterior)) return posterior;
    const out = {};
    const fields = ['n_raw', 'n_finite', 'n_returned', 'row_count', 'preview_only', 'backend', 'format', 'event', 'model', 'parameters', 'quantiles', 'summary', 'source'];
    for (const key of fields) if (posterior[key] !== undefined) out[key] = key === 'source' ? summarizeSource(posterior[key]) : compact(posterior[key]);
    const rows = posterior.preview_samples || posterior.rows || posterior.samples;
    if (Array.isArray(rows)) {
      out.row_count = out.row_count || rows.length;
      out.preview_count = rows.length;
      out.preview_only = posterior.preview_only !== false;
      if (!out.parameters && rows[0] && isObject(rows[0])) out.parameters = Object.keys(rows[0]).slice(0, 64);
    }
    for (const [key, value] of Object.entries(posterior)) {
      if (out[key] !== undefined || ['preview_samples', 'rows', 'samples'].includes(key)) continue;
      if (/^(raw|chain|draw|payload|data|buffer)$/i.test(key)) continue;
      if (typeof value !== 'function') out[key] = compact(value);
    }
    return out;
  }
  function summarizeSky(sky) {
    if (sky === null || sky === undefined || !isObject(sky)) return sky;
    const out = {};
    const fields = ['nside', 'npix', 'nest', 'ordering', 'pixel_area_deg2', 'backend', 'format', 'path', 'event', 'credible_level', 'source', 'peak'];
    for (const key of fields) if (sky[key] !== undefined) out[key] = key === 'source' ? summarizeSource(sky[key]) : compact(sky[key]);
    if (sky.regions && isObject(sky.regions)) {
      out.regions = {};
      for (const [level, region] of Object.entries(sky.regions)) out.regions[level] = isObject(region) ? compact({ level, area_deg2: region.area_deg2, mass: region.mass, cell_count: region.cell_count, pixel_count: region.pixel_count, threshold: region.threshold }) : compact(region);
    }
    for (const [key, value] of Object.entries(sky)) {
      if (out[key] !== undefined || ['prob', 'probability', 'values', 'pixels', 'indices', 'points', 'regions'].includes(key)) continue;
      if (typeof value !== 'function') out[key] = compact(value);
    }
    const pixels = sky.probability || sky.prob || sky.values;
    if (Array.isArray(pixels) || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(pixels))) out.pixel_count = pixels.length;
    return out;
  }
  function defaultState() {
    return { schema: SCHEMA, version: VERSION, session_id: 'gwlab-' + Math.random().toString(36).slice(2, 10), updated_at: now(), event: null, source: null, posterior: null, sky: null, metrics: {}, approximation: {}, provenance: [] };
  }
  let state = defaultState();
  const listeners = new Set();
  let transactionDepth = 0, pendingReason = null;
  const snapshot = () => clone(state);
  function notify(reason) {
    state.updated_at = now();
    if (transactionDepth) { pendingReason = reason || pendingReason || 'update'; return snapshot(); }
    const snap = snapshot();
    for (const fn of [...listeners]) { try { fn(snap, reason || 'update'); } catch (_) {} }
    return snap;
  }
  function set(patch, reason = 'update') {
    if (!isObject(patch)) throw new TypeError('session patch must be an object');
    const next = { ...state };
    if (patch.event !== undefined) next.event = summarizeEvent(patch.event);
    if (patch.source !== undefined) next.source = summarizeSource(patch.source);
    if (patch.posterior !== undefined) next.posterior = summarizePosterior(patch.posterior);
    if (patch.sky !== undefined) next.sky = summarizeSky(patch.sky);
    if (patch.metrics !== undefined) next.metrics = { ...state.metrics, ...compact(patch.metrics) };
    if (patch.approximation !== undefined) next.approximation = { ...state.approximation, ...compact(patch.approximation) };
    if (patch.provenance !== undefined) next.provenance = (Array.isArray(patch.provenance) ? patch.provenance : [patch.provenance]).map(compact).filter(Boolean);
    if (patch.session_id !== undefined) next.session_id = String(patch.session_id);
    next.schema = SCHEMA; next.version = VERSION; state = next;
    return notify(reason);
  }
  const update = (key, value, reason = 'update') => set({ [key]: value }, reason);
  function record(patch = {}, reason = 'record') { if (!isObject(patch)) throw new TypeError('session record must be an object'); const { provenance, ...rest } = patch; set(rest, reason); if (provenance !== undefined) addProvenance(provenance, reason); return snapshot(); }
  function addProvenance(entry, reason = 'provenance') {
    const items = Array.isArray(entry) ? entry : [entry];
    state.provenance = state.provenance.concat(items.map(x => { const v = isObject(x) ? { ...x } : { value: x }; if (!v.at && !v.timestamp) v.at = now(); return compact(v); })).slice(-128);
    return notify(reason);
  }
  function reset() { state = defaultState(); return notify('reset'); }
  const serialize = (space = 0) => JSON.stringify(snapshot(), null, space);
  function restore(input, reason = 'restore') {
    const doc = typeof input === 'string' ? JSON.parse(input) : input;
    if (!isObject(doc)) throw new TypeError('session document must be an object or JSON string');
    const base = defaultState(); state = { ...base };
    return set({ session_id: doc.session_id || base.session_id, event: doc.event, source: doc.source, posterior: doc.posterior, sky: doc.sky, metrics: isObject(doc.metrics) ? doc.metrics : {}, approximation: isObject(doc.approximation) ? doc.approximation : {}, provenance: Array.isArray(doc.provenance) ? doc.provenance : [] }, reason);
  }
  function transaction(fn, reason = 'transaction') { transactionDepth++; try { return fn(api); } finally { transactionDepth--; if (!transactionDepth && pendingReason) { pendingReason = null; notify(reason); } } }
  function subscribe(fn) { if (typeof fn !== 'function') throw new TypeError('subscriber must be a function'); listeners.add(fn); return () => listeners.delete(fn); }
  const api = { schema: SCHEMA, version: VERSION, snapshot, get: snapshot, get state() { return snapshot(); }, set, update, record, addProvenance, getProvenance: () => clone(state.provenance), reset, serialize, toJSON: snapshot, restore, load: restore, transaction, subscribe, summarizeEvent, summarizeSource, summarizePosterior, summarizeSky };
  root.GWLabSession17 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

;