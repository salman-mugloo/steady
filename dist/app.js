import { createNotebook } from './notebook.js';
import { savePdfCanvases } from './pdf.js';
import { createMathAcademy } from './academy-ui.js';
import { createRoutineUI } from './routine-ui.js';
import { automaticBackup, readSnapshots } from './snapshots.js';
import { capacity, shiftDate } from './routine.js';
import { syncTaskReminders, salahReminders } from './reminders.js';
import { roadmaps } from './roadmaps.js';
import { connectDesktopFocus } from './focus-sync.js';
import { validateBackup } from './backup.js';
import { createAIUI } from './ai-ui.js';
import { localAI } from './ai.js';
import { qrSvg } from './qr.js';
import { categories, prayerNames, dayKey, dateLabel, minutes, duration, humanMinutes, emptyState, emptyDay, validatePlan, sortedTasks, nextTask, progress, typingScore, typingKeyStats, typingStats } from './core.js';
import { courses, milestones } from './curriculum.js';
import { typingUnits, typingLevels, keyboardRows, describeTargetKey, typingLevelLabel, typingLevelStats, nextRecommendedLevel } from './typing-curriculum.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], main = $('#main'), dialog = $('#dialog'), KEY = 'steady.v1';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = n => String(n || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'SU';
const icon = n => `<svg aria-hidden="true"><use href="#${n}"/></svg>`;
const uid = () => crypto.randomUUID();
function formatDobDisplay(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim()); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; }
function parseDobInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  let d, m, y;
  const dmy = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dmy) { d = Number(dmy[1]); m = Number(dmy[2]); y = Number(dmy[3]); }
  else if (ymd) { y = Number(ymd[1]); m = Number(ymd[2]); d = Number(ymd[3]); }
  else return null;
  if (y < 1900 || y > new Date().getFullYear() || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const managedSections = [['today', 'Today'], ['calendar', 'Calendar'], ['coach', 'Coach'], ['learn', 'Learning'], ['speed', 'Speed reading'], ['progress', 'Progress'], ['salah', 'Salah'], ['journal', 'Journal'], ['notebook', 'Notes'], ['projects', 'Projects'], ['books', 'Books'], ['journey', 'Germany']];
let state = emptyState(), lastStored = null, blocked = false, typingAI = { busy: false, error: '', preview: null, controller: null }, storageError = false, currentDate = dayKey(), selectedDate = currentDate, calendarMonth = currentDate.slice(0, 7), view = 'today', editing = false, draft = [], activeCourse = null, activeRoadmap = null, activeCustomCourse = null, lessonIndex = 0, progressPeriod = 'week', progressCategory = 'All', adminProfileMode = 'view', toastTimer, typing = null, typingUnit = 'home', showTypingKeyboard = true, pendingImport = null, unlockedThisSession = false, pendingUnlockAction = null, pendingEncryptedBackup = null;
const openAdminCards = new Set();
document.addEventListener('toggle', e => {
  const det = e.target;
  const card = det?.dataset?.adminCard;
  if (!card) return;
  if (det.open) openAdminCards.add(card);
  else openAdminCards.delete(card);
}, true);
const defaultSpeedText = 'Rapid serial visual presentation helps you read faster by flashing one short chunk of words at a single focal point. Instead of moving your eyes back and forth across lines or re-reading words you already saw, your attention stays locked on one spot. Start at a comfortable pace around 300 words per minute, then gradually step up by 10 or 50 words per minute as your focus settles.';
let speed = { wpm: 300, chunk: 1, font: 'normal', smartPause: true, playing: false, timer: null, text: defaultSpeedText, words: defaultSpeedText.trim().split(/\s+/), index: 0, activeId: null };
async function hashPasscode(code) { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('steady.lock:' + code)); return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const toB64 = u8 => btoa(String.fromCharCode(...u8));
const safeHttpUrl = u => { const s = String(u || '').trim(); return /^https?:\/\//i.test(s) ? s : ''; };
let unlockFailures = 0, unlockBlockedUntil = 0;
function getAIConfig() { try { return JSON.parse(localStorage.getItem('steady.aiConfig') || '{}') || {}; } catch { return {}; } }
function hasConfiguredAI() { const c = getAIConfig(); return isWebHost || (c.provider === 'ollama-lan' && !!getSyncBase()) || ((c.provider === 'gemini' || c.provider === 'openai') && !!c.apiKey); }
async function callConfiguredAI(prompt) {
  const c = getAIConfig(), prov = c.provider || (isWebHost ? 'ollama-local' : '');
  if (prov === 'ollama-local' || prov === 'ollama-lan') {
    const base = prov === 'ollama-local' ? '' : getSyncBase();
    if (prov === 'ollama-lan' && !base) throw Error('Link your host computer under Administrator first.');
    const res = await fetch(base + '/api/ai-prompt', { method: 'POST', headers: syncHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prompt, model: c.model || '' }), signal: AbortSignal.timeout(120000) });
    const d = await res.json(); if (!res.ok) throw Error(d.error || 'Ollama request failed.'); return String(d.text || '');
  }
  if (prov === 'gemini') {
    if (!c.apiKey) throw Error('Add your Gemini API key in Administrator.');
    const model = (c.model || 'gemini-2.5-flash').trim();
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(c.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }), signal: AbortSignal.timeout(60000) });
    const d = await res.json(); if (!res.ok) throw Error(d.error?.message || 'Gemini request failed.'); return String(d.candidates?.[0]?.content?.parts?.[0]?.text || '');
  }
  if (prov === 'openai') {
    if (!c.apiKey) throw Error('Add your API key in Administrator.');
    const base = (c.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, ''), model = (c.model || 'gpt-4o-mini').trim();
    const res = await fetch(base + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + c.apiKey }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }), signal: AbortSignal.timeout(60000) });
    const d = await res.json(); if (!res.ok) throw Error(d.error?.message || 'AI API request failed.'); return String(d.choices?.[0]?.message?.content || '');
  }
  throw Error('Configure an AI provider in Administrator first, or use ChatGPT below.');
}
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveBackupKey(password, salt, usage) { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, [usage]); }
async function encryptBackupText(plain, password) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await deriveBackupKey(password, salt, 'encrypt'), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)); return JSON.stringify({ steadyEncrypted: 1, alg: 'AES-GCM', iter: 100000, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(ct)) }, null, 2); }
async function decryptBackupText(payload, password) { const key = await deriveBackupKey(password, fromB64(payload.salt), 'decrypt'), pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(payload.iv) }, key, fromB64(payload.data)); return new TextDecoder().decode(pt); }
function clearFormErrors(form) {
  if (!form) return;
  form.querySelectorAll('.is-invalid').forEach(el => { el.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); });
  form.querySelectorAll('.field-error').forEach(el => el.remove());
  const box = form.querySelector('.error,[data-form-error]');
  if (box) box.textContent = '';
}
function clearFieldError(el) {
  if (!el) return;
  el.classList.remove('is-invalid');
  el.removeAttribute('aria-invalid');
  const wrap = el.closest('.steady-select');
  if (wrap) wrap.querySelector('.steady-select-trigger')?.classList.remove('is-invalid');
  const container = el.closest('.field,.task-name,.task-start,.task-end') || el.parentElement;
  container?.querySelectorAll('.field-error').forEach(e => e.remove());
}
function setFieldError(form, fieldOrName, msg) {
  const rawEl = typeof fieldOrName === 'string' ? (form?.elements?.[fieldOrName] || form?.querySelector(`[name="${fieldOrName}"]`)) : fieldOrName;
  if (!rawEl) { setFormError(form, msg); return; }
  const visual = rawEl.classList?.contains('steady-select-native') ? (rawEl.closest('.steady-select')?.querySelector('.steady-select-trigger') || rawEl) : rawEl;
  rawEl.classList.add('is-invalid');
  rawEl.setAttribute('aria-invalid', 'true');
  if (visual !== rawEl) { visual.classList.add('is-invalid'); visual.setAttribute('aria-invalid', 'true'); }
  const container = rawEl.closest('.field,.task-name,.task-start,.task-end') || rawEl.parentElement;
  if (container) {
    container.querySelectorAll('.field-error').forEach(e => e.remove());
    const err = document.createElement('span');
    err.className = 'field-error';
    err.setAttribute('role', 'alert');
    err.textContent = msg;
    container.append(err);
  }
  visual.focus?.({ preventScroll: true });
  visual.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}
function setFormError(form, msg) { const el = form?.querySelector('.error,[data-form-error]'); if (el) el.textContent = msg || ''; }
function requireUnlock(fn) { if (!state.settings.lockHash || unlockedThisSession) { fn(); return; } pendingUnlockAction = fn; modal('Requires password', `<p class="tiny muted">Enter your privacy passcode to access Journal and Backup & settings.</p><form id="unlock-form"><label class="field">Passcode<input class="input" type="password" name="passcode" required autofocus placeholder="Enter passcode"></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions"><button class="btn btn-primary">Unlock</button></div></form>`); }
try { lastStored = localStorage.getItem(KEY); if (lastStored) { const raw = JSON.parse(lastStored); state = validateBackup(raw); if (state.settings.hiddenSections === undefined) state.settings.hiddenSections = ['journey']; if (raw.timer && typeof raw.timer.day === 'string' && typeof raw.timer.taskId === 'string' && typeof raw.timer.running === 'boolean' && Number.isFinite(raw.timer.remaining) && Number.isFinite(raw.timer.endAt)) state.timer = raw.timer; } } catch (e) { blocked = true; warn('Your saved records could not be read. They have not been overwritten. Open Backup & settings to export the stored file or restore a valid backup.'); }
try { if (!blocked && !localStorage.getItem('steady.journeyDefaultHidden')) { localStorage.setItem('steady.journeyDefaultHidden', '1'); state.settings.hiddenSections ||= []; if (!state.settings.hiddenSections.includes('journey') && Object.keys(state.journey || {}).length === 0) { state.settings.hiddenSections.push('journey'); if (lastStored) { const s = JSON.stringify(state); localStorage.setItem(KEY, s); lastStored = s; } } } } catch (e) { }
function warn(message) { $('#storage-warning').hidden = false; $('#storage-warning').textContent = message; }
const isWebHost = location.protocol === 'http:' || location.protocol === 'https:';
let syncUpdatedAt = Number(localStorage.getItem('steady.syncUpdatedAt') || 0), syncBusy = false, syncPushBusy = false, syncPushQueued = false, syncPushTimer = 0, hostQrUrl = '';
function parseSyncInput(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    const t = u.searchParams.get('t') || '';
    const pathname = u.pathname.replace(/\/(index\.html|api\/.*)$/i, '').replace(/\/+$/, '');
    const base = u.origin + pathname;
    return { base, qrToken: t };
  } catch {
    return { base: String(raw || '').trim().replace(/\/+$/, ''), qrToken: '' };
  }
}
function getSyncBase() { return isWebHost ? '' : parseSyncInput(localStorage.getItem('steady.syncUrl') || '').base; }
function syncHeaders(extra = {}) {
  const h = { ...extra };
  const pin = localStorage.getItem('steady.syncPin') || '';
  const qr = localStorage.getItem('steady.syncQrToken') || '';
  if (pin) h['X-Steady-Pin'] = pin;
  if (qr) h['X-Steady-Qr'] = qr;
  return h;
}
function isTypingInMain() {
  const el = document.activeElement;
  return !!(el && main.contains(el) && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio'].includes(el.type))));
}
function schedulePushSync() {
  clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(() => { pushSync(); }, 600);
}
async function pushSync(force = false) {
  const base = getSyncBase();
  if (base === null || (!isWebHost && !base) || blocked) return false;
  if (syncPushBusy) { syncPushQueued = true; return true; }
  syncPushBusy = true;
  try {
    const res = await fetch(base + '/api/sync', { method: 'POST', headers: syncHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ updatedAt: syncUpdatedAt, state, force }), signal: AbortSignal.timeout(10000) });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.updatedAt > syncUpdatedAt && data.state && !force) {
      const clean = validateBackup(data.state);
      const changed = JSON.stringify(clean) !== lastStored;
      state = clean; syncUpdatedAt = Number(data.updatedAt);
      localStorage.setItem('steady.syncUpdatedAt', String(syncUpdatedAt));
      save(true);
      if (changed && !isTypingInMain()) render();
    }
    return true;
  } catch { return false; }
  finally {
    syncPushBusy = false;
    if (syncPushQueued) { syncPushQueued = false; schedulePushSync(); }
  }
}
async function pullSync(silent = true) {
  const base = getSyncBase();
  if ((!isWebHost && !base) || blocked || syncBusy) return false;
  syncBusy = true;
  try {
    const res = await fetch(base + '/api/sync', { cache: 'no-store', headers: syncHeaders(), signal: AbortSignal.timeout(10000) });
    if (res.status === 401) throw Error('Invalid sync password.');
    if (!res.ok) throw Error('Could not reach host device.');
    const data = await res.json();
    if (data?.state && Number(data.updatedAt) > syncUpdatedAt) {
      const clean = validateBackup(data.state);
      const changed = JSON.stringify(clean) !== lastStored;
      state = clean; syncUpdatedAt = Number(data.updatedAt);
      localStorage.setItem('steady.syncUpdatedAt', String(syncUpdatedAt));
      save(true);
      if (changed && (!silent || !isTypingInMain())) render();
      if (!silent) notify('Synced latest records from linked device.');
      return true;
    }
    if (!silent) {
      const ok = await pushSync();
      if (!ok) throw Error('Could not push updates to linked device.');
      notify('Both devices are up to date.');
    }
    return true;
  } catch (e) { if (!silent) { const msg = e?.name === 'TypeError' ? 'Could not reach host device. Check Wi-Fi (avoid client-isolated networks) and ensure Steady is open on the host.' : (e.message || 'Could not sync with host device.'); notify(msg); } return false; }
  finally { syncBusy = false; }
}
function areTaskRemindersEnabled() { return localStorage.getItem('steady.taskRemindersDisabled') !== '1'; }
function syncDeviceTaskReminders(force = false) {
  if (areTaskRemindersEnabled()) syncTaskReminders(state, force);
  else refreshSalahSchedule();
}
function save(fromSync = false) { if (blocked) { warn('Saving is paused to protect existing records. Reload this page after exporting any unsaved work, or restore a valid backup in settings.'); return false; } try { const latest = localStorage.getItem(KEY); if (latest !== lastStored) { blocked = true; warn('Your records changed in another tab. Reload this page before making further changes to avoid overwriting them.'); return false; } const serialized = JSON.stringify(state); localStorage.setItem(KEY, serialized); lastStored = serialized; if (!fromSync) { syncUpdatedAt = Date.now(); localStorage.setItem('steady.syncUpdatedAt', String(syncUpdatedAt)); } $('#save-state').textContent = 'Saved on this device'; storageError = false; syncDeviceTaskReminders(); automaticBackup(serialized); if (!fromSync) schedulePushSync(); return true; } catch (e) { storageError = true; $('#save-state').textContent = 'Not saved — export a backup'; warn('Browser storage is unavailable or full. Your latest edits are in memory only. Export a backup from settings before closing this page.'); return false; } }
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue !== lastStored) { blocked = true; warn('Records changed in another tab. Reload to use the latest version. Saving here is paused.'); } });
function day(key = selectedDate) { return state.days[key] || (state.days[key] = emptyDay()); }
function notify(msg) { clearTimeout(toastTimer); $('#toast').textContent = msg; $('#toast').classList.add('visible'); toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4000); }
function heading(kicker, title, description, action = '') { return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div>${action}</div>`; }
function button(label, action, primary = false, extra = '') { return `<button class="btn ${primary ? 'btn-primary' : ''}" data-action="${action}" ${extra}>${label}</button>`; }
function modal(title, html, locked = false) { $('#dialog-body').innerHTML = `<div class="dialog-head"><h2>${esc(title)}</h2>${locked ? '' : `<button class="icon-btn" data-action="close" aria-label="Close dialog">${icon('x')}</button>`}</div>${html}`; if (locked) dialog.setAttribute('closedby', 'none'); else dialog.removeAttribute('closedby'); if (!dialog.open) dialog.showModal(); }
const eyeSvg = (open = false) => open
  ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
  : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
function pwField(attrs) { return `<div class="pw-wrap"><input class="input" type="password" ${attrs}><button type="button" class="pw-toggle" data-action="toggle-pw" aria-label="Show password" aria-pressed="false">${eyeSvg(false)}</button></div>`; }
let qrStream = null, qrTimer = 0, onboardingLocked = false;
function stopQrScanner() {
  clearTimeout(qrTimer); qrTimer = 0;
  if (qrStream) { qrStream.getTracks().forEach(t => t.stop()); qrStream = null; }
}
dialog?.addEventListener('cancel', e => { if (onboardingLocked) e.preventDefault(); });
dialog?.addEventListener('close', stopQrScanner);
function close() { if (onboardingLocked) return; stopQrScanner(); dialog.close(); }
function applyScannedSyncUrl(raw) {
  const { base, qrToken } = parseSyncInput(raw);
  if (!/^https?:\/\//i.test(base)) return false;
  localStorage.setItem('steady.syncUrl', base);
  if (qrToken) localStorage.setItem('steady.syncQrToken', qrToken);
  else localStorage.removeItem('steady.syncQrToken');
  const form = $('#sync-url-form');
  if (form) {
    if (form.elements.syncUrl) form.elements.syncUrl.value = base;
    if (form.elements.syncPin) form.elements.syncPin.required = !qrToken;
  }
  close();
  if (qrToken) {
    notify('QR code scanned — syncing without password…');
    pullSync(false);
  } else {
    $('#sync-url-form [name="syncPin"]')?.focus();
    notify('QR code scanned — enter sync password and tap Save & link.');
  }
  return true;
}
function showSyncQr(url) {
  const clean = String(url || '').trim();
  if (!/^https?:\/\//i.test(clean)) { notify('Connect this device to Wi-Fi to generate a sync QR code.'); return; }
  modal('Scan to link device', `<p class="tiny muted">Scan this QR code from another device’s <strong>Link multiple devices</strong> panel to link without a password.</p><div style="text-align:center"><div class="qr-box">${qrSvg(clean, 220)}</div></div><p class="tiny muted" style="word-break:break-all;text-align:center">${esc(clean.split('?')[0])}</p><div class="dialog-actions">${button('Done', 'close', true)}</div>`);
}
async function openQrScanner() {
  stopQrScanner();
  modal('Scan sync QR code', `<p class="tiny muted">Point your camera at the QR code shown in another device’s <strong>Link multiple devices</strong> panel.</p><video id="qr-video" class="qr-video" playsinline autoplay muted></video><p class="tiny muted" id="qr-status">Starting camera…</p><div class="admin-actions"><label class="btn" style="cursor:pointer">Scan from image<input type="file" id="qr-file" accept="image/*" hidden></label>${button('Cancel', 'close')}</div>`);
  const video = $('#qr-video'), status = $('#qr-status'), fileInput = $('#qr-file');
  const detector = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!detector) { if (status) status.textContent = 'QR decoding is not supported in this browser. Paste the sync URL manually.'; return; }
    try {
      const bmp = await createImageBitmap(file);
      const codes = await detector.detect(bmp);
      bmp.close?.();
      const hit = codes.find(c => /^https?:\/\//i.test(String(c.rawValue || '').trim()));
      if (hit && applyScannedSyncUrl(hit.rawValue)) return;
      if (status) status.textContent = 'No valid Steady sync URL found in that image.';
    } catch { if (status) status.textContent = 'Could not read that image.'; }
  });
  if (!navigator.mediaDevices?.getUserMedia) {
    if (status) status.textContent = 'Camera unavailable here — use "Scan from image" or paste the sync URL.';
    return;
  }
  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (!dialog.open || !video) { stopQrScanner(); return; }
    video.srcObject = qrStream;
    await video.play();
    if (!detector) {
      if (status) status.textContent = 'Camera ready, but automatic QR decoding is unavailable here. Paste the sync URL or scan with your phone.';
      return;
    }
    if (status) status.textContent = 'Looking for a Steady QR code…';
    const scanLoop = async () => {
      if (!dialog.open || !qrStream) return;
      try {
        if (video.readyState >= 2) {
          const codes = await detector.detect(video);
          const hit = codes.find(c => /^https?:\/\//i.test(String(c.rawValue || '').trim()));
          if (hit && applyScannedSyncUrl(hit.rawValue)) return;
        }
      } catch { }
      qrTimer = setTimeout(scanLoop, 180);
    };
    qrTimer = setTimeout(scanLoop, 200);
  } catch {
    if (status) status.textContent = 'Camera permission denied or unavailable — use "Scan from image" or paste the URL.';
  }
}
function newTask(title = '', category = 'Personal', start = '', end = '') { return { id: uid(), title, category, start, end, done: false, note: '' }; }
function stopSpeed() { speed.playing = false; clearTimeout(speed.timer); speed.timer = null; }
function isMuslimUser() { return state.settings.religion === 'Muslim'; }
function setView(next) { stopSpeed(); if (view === 'notebook' && next !== 'notebook') notebook.closeOpenNote?.(false); if (next === 'salah' && !isMuslimUser()) next = 'today'; if (next === 'journal' && state.settings.lockHash && !unlockedThisSession) { requireUnlock(() => setView(next)); return; } if (next === 'coach') aiUI.setDate(dayKey()); view = next; editing = false; activeCourse = null; activeRoadmap = null; activeCustomCourse = null; if (next === 'today') selectedDate = dayKey(); if (next === 'journal' || next === 'salah') selectedDate = dayKey(); if (next === 'typing') resetTyping(); render(); main.classList.remove('view-enter'); void main.offsetWidth; main.classList.add('view-enter'); main.focus({ preventScroll: true }); }
const accentHexMap = { sage: '#b7e4d1', ocean: '#9bd0ff', amber: '#f1c67f', violet: '#cbb8ff', rose: '#f3b8c8', slate: '#cfd9df', teal: '#6ee7b7', coral: '#fda488', indigo: '#a5b4fc', emerald: '#86efac', crimson: '#fca5a5', gold: '#fde047' };
function applyAccentTheme(accent) {
  const val = accent || 'sage';
  const hex = /^#[0-9a-f]{6}$/i.test(val) ? val : (accentHexMap[val] || '#b7e4d1');
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const ink = lum > 0.56 ? '#112220' : '#ffffff';
  const deepScale = lum > 0.65 ? 0.38 : lum > 0.4 ? 0.5 : 0.72;
  const dr = Math.round(r * deepScale), dg = Math.round(g * deepScale), db = Math.round(b * deepScale);
  const deep = `rgb(${dr},${dg},${db})`;
  const bgDark = `radial-gradient(circle at 20% 20%, rgb(${Math.round(24 + r * 0.16)},${Math.round(30 + g * 0.16)},${Math.round(36 + b * 0.16)}), rgb(${Math.round(14 + r * 0.1)},${Math.round(18 + g * 0.1)},${Math.round(22 + b * 0.1)}))`;
  const bgLight = `rgb(${Math.round(224 + r * 0.12)},${Math.round(228 + g * 0.12)},${Math.round(230 + b * 0.12)})`;
  const root = document.documentElement;
  root.dataset.accent = /^#[0-9a-f]{6}$/i.test(val) ? 'custom' : val;
  root.style.setProperty('--accent', hex);
  root.style.setProperty('--accent-rgb', `${r},${g},${b}`);
  root.style.setProperty('--mint', hex);
  root.style.setProperty('--accent-ink', ink);
  root.style.setProperty('--accent-deep', deep);
  root.style.setProperty('--accent-soft', `rgba(${r},${g},${b},0.18)`);
  root.style.setProperty('--accent-tint', `rgba(${r},${g},${b},0.11)`);
  root.style.setProperty('--accent-border', `rgba(${r},${g},${b},0.52)`);
  root.style.setProperty('--accent-bg-dark', bgDark);
  root.style.setProperty('--accent-bg-light', bgLight);
}
function render() { if (view === 'salah' && !isMuslimUser()) view = 'today'; if (view === 'journey' && (state.settings.hiddenSections || []).includes('journey')) view = 'today'; document.querySelectorAll('nav [data-nav], .top-actions [data-nav]').forEach(b => b.hidden = (state.settings.hiddenSections || []).includes(b.dataset.nav) || (b.dataset.nav === 'coach' && !hasConfiguredAI()) || (b.dataset.nav === 'salah' && !isMuslimUser())); document.body.classList.toggle('solid', state.settings.solid); applyAccentTheme(state.settings.accent); $('#profile-name').innerHTML = `${esc(state.settings.name || 'Your profile')}<small>Your personal space</small>`; const ini = initials(state.settings.name || 'Steady User'); $$('.profile-link .avatar, .top-avatar-btn .avatar').forEach(av => { av.textContent = ini; }); $$('[data-nav]').forEach(b => { const active = b.dataset.nav === (['academy', 'typing', 'writing'].includes(view) ? 'learn' : view); b.classList.toggle('active', active); if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); $('.bottom-dock button.active')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); if (view === 'today') { if (!day().planned || editing) renderPlanner(); else renderDashboard(); } else if (view === 'calendar') renderCalendar(); else if (view === 'academy') academy.draw(); else if (view === 'learn') activeCustomCourse ? renderCustomCourse(activeCustomCourse) : activeRoadmap ? renderRoadmap(activeRoadmap) : activeCourse ? renderLesson() : renderLearning(); else if (view === 'notebook') notebook.render(); else if (view === 'journal') { if (state.settings.lockHash && !unlockedThisSession) requireUnlock(() => setView('journal')); else renderJournal(); } else if (view === 'salah') renderSalah(); else if (view === 'progress') renderProgress(); else if (view === 'typing') renderTyping(); else if (view === 'speed') renderSpeedReader(); else if (view === 'projects') renderProjects(); else if (view === 'books') renderBooks(); else if (view === 'journey') renderJourney(); else if (view === 'profile') renderProfile(); else if (view === 'admin') renderAdmin(); else if (view === 'writing') aiUI.renderWriting(); else if (view === 'coach') aiUI.renderCoach(); tickTimer(); }
function openAppDrawer() {
  const hidden = new Set(state.settings.hiddenSections || []);
  const items = [
    ...(isMuslimUser() && !hidden.has('salah') ? [['salah', 'Salah', 'Prayer times & Azan', 'moon', 'tone-emerald']] : []),
    ...(!hidden.has('journal') ? [['journal', 'Journal', 'Private reflections', 'journal', 'tone-violet']] : []),
    ...(!hidden.has('notebook') ? [['notebook', 'Notes', 'Notes & handwriting', 'pen', 'tone-amber']] : []),
    ...(!hidden.has('learn') ? [['typing', 'Typing', '24-level row drills', 'sparkle', 'tone-cyan']] : []),
    ...(!hidden.has('speed') ? [['speed', 'Speed read', 'RSVP focal reader', 'play', 'tone-blue']] : []),
    ...(hasConfiguredAI() && !hidden.has('coach') ? [['coach', 'AI Coach', 'Smart study planner', 'sparkle', 'tone-indigo']] : []),
    ...(!hidden.has('projects') ? [['projects', 'Projects', 'Milestones & builds', 'folder', 'tone-orange']] : []),
    ...(!hidden.has('books') ? [['books', 'Books', 'Reading log', 'book', 'tone-rose']] : []),
    ...(!hidden.has('journey') ? [['journey', 'Germany', '2027 roadmap', 'compass', 'tone-teal']] : []),
    ['profile', 'Profile', 'Skills & bio', 'sun', 'tone-slate'],
    ['admin', 'Administrator', 'Sync, backup & preferences', 'gear', 'tone-blue']
  ];
  modal('All sections', `<div class="app-drawer-grid">${items.map(([id, title, sub, ic, tone]) => `<button type="button" class="app-tile" data-action="drawer-nav" data-target="${id}"><span class="app-tile-icon ${tone}">${icon(ic)}</span><span class="app-tile-copy"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span></button>`).join('')}</div>`);
}
function loadDraft() { if (editing || day().planned) return day().tasks.map(t => ({ ...t })); try { const saved = JSON.parse(localStorage.getItem('steady.draft.' + selectedDate)); if (Array.isArray(saved) && saved.every(t => t && typeof t.id === 'string' && typeof t.title === 'string' && typeof t.start === 'string' && typeof t.end === 'string' && categories.includes(t.category))) return saved; } catch { } return [newTask()]; }
function saveDraft() { if (blocked) return; try { localStorage.setItem('steady.draft.' + selectedDate, JSON.stringify(draft)); } catch { notify('Draft could not be saved. Keep this page open until you export a backup.'); } }
function baserenderPlanner() {
  if (selectedDate < dayKey()) {
    main.innerHTML = heading(`${dateLabel(selectedDate)} · Past date`, 'No tasks were performed on that day.', 'Past days are read-only. You can view completed tasks here or return to today.') + `<div class="view-tools">${dateControl()}<small>Past day · read-only</small></div>` + `<section class="panel empty"><h2>No tasks were performed on that day.</h2><p>Plans cannot be created for dates that have already passed.</p><div class="dialog-actions" style="justify-content:center">${button('Back to calendar', 'open-calendar')}${button('Go to today’s plan', 'plan-today', true)}</div></section>`;
    return;
  }
  draft = loadDraft(); if (!draft.length) draft = [newTask()]; const firstName = String(state.settings.name || '').trim().split(/\s+/)[0]; main.innerHTML = heading(`${dateLabel(selectedDate)} · ${editing ? 'Your daily plan' : 'Morning check-in'}`, 'Make time for what matters.', 'A few clear commitments. A day that feels like yours.') + `<div class="view-tools">${dateControl()}<small>${selectedDate === dayKey() ? 'Today’s plan' : 'Future plan'}</small></div>` + `<section class="panel planner" aria-labelledby="planner-title"><div class="section-head"><h2 id="planner-title">${editing ? 'Make your plan work for you.' : (firstName ? `Plan your day, ${esc(firstName)}.` : 'Plan your day.')}</h2><div class="admin-actions"><button type="button" class="btn planner-last-btn" data-action="copy-previous">Use my last plan</button>${editing ? '<button type="button" class="btn danger-btn" data-action="delete-entire-plan">Delete entire plan</button>' : ''}</div></div><p class="panel-lead">Enter each task and its times, for example 09:00–09:45 or 2:00 PM–2:30 PM.</p><div class="planner-grid table-head" aria-hidden="true"><span>What will you do?</span><span>Start</span><span>End</span><span></span></div><div id="task-rows"></div><div class="planner-secondary-actions"><button class="btn planner-action add-task" data-action="add-task">${icon('plus')} Add another task</button>${hasConfiguredAI() ? `<button class="btn planner-action ai-plan-btn" data-nav="coach">${icon('compass')} Help me plan with ${isWebHost ? 'local AI' : 'AI'}</button>` : ''}<button class="btn planner-action" data-action="chatgpt-plan">${icon('compass')} Ask ChatGPT for plan</button></div><div class="planner-bottom"><div class="planner-total"><span id="plan-total"></span><small>${isMuslimUser() ? 'Leave room for Salah, meals, and rest.' : 'Leave room for meals, breaks, and rest.'}</small></div>${button(`${editing ? 'Save my changes' : 'This is my plan'} ${icon('arrow')}`, 'commit', true)}</div><div class="error" id="plan-error" role="alert"></div></section><div class="planner-note"><span>You’re making a commitment, not a perfect timetable.</span></div>${editing ? '<button class="text-btn" data-action="cancel-plan">Back to my dashboard</button>' : ''}`; renderRows();
}
function taskRow(t) { return `<div class="planner-grid task-row" data-task="${t.id}"><div class="task-name"><input class="input" data-field="title" aria-label="Task name" maxlength="120" value="${esc(t.title)}" placeholder="e.g. Practise IELTS writing"><div class="task-subline"><span data-duration></span>${t.done ? '<span>Completed ✓</span>' : ''}</div></div><label class="task-start"><span class="mobile-label">Start</span><input class="input" type="text" placeholder="HH:MM" maxlength="14" autocomplete="off" data-field="start" aria-label="Start time" value="${esc(t.start)}" required></label><label class="task-end"><span class="mobile-label">End</span><input class="input" type="text" placeholder="HH:MM" maxlength="14" autocomplete="off" data-field="end" aria-label="End time" value="${esc(t.end)}" required></label><button class="row-remove" data-action="remove-task" data-id="${t.id}" aria-label="Remove ${esc(t.title || 'task')}">${icon('x')}</button></div>`; }
function renderRows() { $('#task-rows').innerHTML = draft.map(taskRow).join(''); updatePlanSummary(); }
function readPlannerRows() {
  const byId = new Map(draft.map(task => [task.id, task]));
  for (const row of $$('#task-rows [data-task]')) {
    const task = byId.get(row.dataset.task);
    for (const input of row.querySelectorAll('[data-field]')) task[input.dataset.field] = input.value;
  }
}
function plannerTime(raw) {
  const match = raw.trim().match(/^(\d{1,2})(?::([0-5]\d))?(?::00(?:\.0+)?)?\s*(am|pm)?$/i);
  if (!match) return raw.trim();
  let hour = Number(match[1]);
  if (match[3]) {
    if (hour < 1 || hour > 12) return raw.trim();
    hour = hour % 12 + (match[3].toLowerCase() === 'pm' ? 12 : 0);
  }
  if (hour > 23) return raw.trim();
  return String(hour).padStart(2, '0') + ':' + (match[2] || '00');
}
function plannerEntries() { return draft.map(t => ({ ...t, start: plannerTime(t.start), end: plannerTime(t.end) })); }
function updatePlanSummary() { const normalized = plannerEntries(), entered = normalized.filter(t => t.title.trim()), total = entered.reduce((sum, t) => sum + (duration(t) > 0 ? duration(t) : 0), 0); $('#plan-total').textContent = entered.length ? `${entered.length} ${entered.length === 1 ? 'commitment' : 'commitments'}${total ? ' · ' + humanMinutes(total) + ' planned' : ''}` : 'Your day starts with one task.'; $$('[data-task]').forEach(row => { const t = normalized.find(t => t.id === row.dataset.task); row.querySelector('[data-duration]').textContent = duration(t) > 0 ? humanMinutes(duration(t)) + ' set aside' : ''; }); $('#plan-error').textContent = ''; routineUI.updateCapacity(); }
function addTask(title = '', category = 'Personal') {
  readPlannerRows();
  let task = title && draft.find(t => !t.title.trim());
  let row;
  if (task) {
    task.title = title; task.category = category;
    row = $(`[data-task="${task.id}"]`);
    row.querySelector('[data-field=title]').value = title;
    row.querySelector('[data-field=category]').value = category;
  } else {
    task = newTask(title, category); draft.push(task);
    $('#task-rows').insertAdjacentHTML('beforeend', taskRow(task)); row = $('#task-rows').lastElementChild;
  }
  saveDraft(); updatePlanSummary(); row.querySelector(title ? '[data-field=start]' : '[data-field=title]').focus();
}
function commit() {
  if (selectedDate < dayKey()) { notify('Cannot create a plan for a past date.'); return; }
  readPlannerRows();
  clearFormErrors($('#main .planner'));
  const entries = plannerEntries().filter(t => t.title.trim() || t.start || t.end);
  if (editing && !entries.length) {
    day().tasks = [];
    day().planned = false;
    if (save()) {
      try { localStorage.removeItem('steady.draft.' + selectedDate); } catch { }
      editing = false;
      render();
      notify('Plan cleared.');
    }
    return;
  }
  const active = entries.filter(t => !t.skipped);
  const error = entries.length ? (active.length ? validatePlan(active) : '') : 'Add at least one task to make your plan.';
  if (error) {
    const rows = $$('#task-rows [data-task]');
    for (const row of rows) {
      const titleIn = row.querySelector('[data-field="title"]'), startIn = row.querySelector('[data-field="start"]'), endIn = row.querySelector('[data-field="end"]');
      const hasAny = titleIn?.value.trim() || startIn?.value.trim() || endIn?.value.trim();
      if (!entries.length && row === rows[0]) { setFieldError(row, titleIn, error); break; }
      if (hasAny) {
        if (!titleIn?.value.trim()) { setFieldError(row, titleIn, 'Please enter a task title.'); break; }
        if (!Number.isFinite(minutes(plannerTime(startIn?.value || '')))) { setFieldError(row, startIn, 'Enter start time (e.g. 09:00).'); break; }
        if (!Number.isFinite(minutes(plannerTime(endIn?.value || '')))) { setFieldError(row, endIn, 'Enter end time (e.g. 09:45).'); break; }
        if (minutes(plannerTime(endIn.value)) <= minutes(plannerTime(startIn.value))) { setFieldError(row, endIn, 'End time must be after start time.'); break; }
      }
    }
    const pe = $('#plan-error');
    if (pe) { pe.textContent = error; pe.scrollIntoView({ block: 'nearest' }); }
    return;
  } const budget = state.routine?.days[selectedDate]; if (budget && capacity(entries, budget.hours, budget.buffer).over && !confirm('This plan exceeds your available study time after breaks. Save it anyway?')) return; day().tasks = sortedTasks(entries.map(t => ({ ...t, title: t.title.trim() }))); day().planned = true; if (save()) { try { localStorage.removeItem('steady.draft.' + selectedDate); } catch { } editing = false; renderDashboard(); notify('Your plan is set. One commitment at a time.'); }
}
function showRepeatPlan() {
  const first = shiftDate(selectedDate, 1);
  modal('Repeat tasks', `<form id="repeat-plan-form">${day().tasks.map(t => `<label class="answer-option"><input type="checkbox" name="task" value="${esc(t.id)}" ${t.skipped ? '' : 'checked'}> ${esc(t.title)} · ${esc(t.start)}–${esc(t.end)}</label>`).join('')}<label class="field">Repeat daily from<input class="input" type="date" name="first" min="${first}" value="${first}" required></label><label class="field">Through (inclusive)<input class="input" type="date" name="last" min="${first}" value="${first}" required></label><p class="tiny">Both dates set to tomorrow repeats the tasks once. Existing tasks keep their times.</p><p class="error" role="alert" id="repeat-error"></p><button class="btn btn-primary">Save repeated tasks</button></form>`);
}
function repeatPlan(fields) {
  const first = fields.get('first'), last = fields.get('last');
  const selected = new Set(fields.getAll('task')), tasks = day().tasks.filter(t => selected.has(t.id));
  const error = $('#repeat-error');
  if (!tasks.length || first <= selectedDate || last < first || !/^\d{4}-\d{2}-\d{2}$/.test(first) || !/^\d{4}-\d{2}-\d{2}$/.test(last)) { error.textContent = 'Select tasks and a valid future date range.'; return; }
  const updates = {}, original = state.days;
  for (let date = first; date <= last; date = shiftDate(date, 1)) {
    const existing = original[date] || emptyDay();
    if (!existing.planned && localStorage.getItem('steady.draft.' + date)) { error.textContent = 'Save the unfinished plan for ' + date + ' before repeating into that day.'; return; }
    const copies = tasks.filter(t => !existing.tasks.some(other => other.title === t.title && other.category === t.category && other.start === t.start && other.end === t.end)).map(t => {
      const copy = newTask(t.title, t.category, t.start, t.end);
      if (t.mathTopic) copy.mathTopic = t.mathTopic;
      return copy;
    });
    if (copies.length) {
      const combined = [...existing.tasks, ...copies];
      const conflict = validatePlan(combined.filter(t => !t.skipped));
      if (conflict) { error.textContent = date + ' · ' + conflict; return; }
      updates[date] = { ...existing, planned: true, tasks: sortedTasks(combined) };
    }
    if (date === last) break;
  }
  state.days = { ...original, ...updates };
  if (!save()) { state.days = original; error.textContent = 'Could not save the repeated tasks.'; return; }
  close(); notify(Object.keys(updates).length ? 'Tasks scheduled through ' + last + '.' : 'These tasks are already scheduled.');
}
function dateControl() { return `<input class="input" type="date" id="record-date" aria-label="View date" value="${selectedDate}">`; }
function openTaskEditor(id) {
  const task = day().tasks.find(t => t.id === id);
  if (!task) return;
  const status = task.skipped ? 'Skipped' : task.done ? 'Completed' : 'Planned';
  const options = (values, current) => values.map(value => `<option ${value === current ? 'selected' : ''}>${esc(value)}</option>`).join('');
  modal('Edit task', `<form id="edit-task-form" data-id="${esc(id)}" data-date="${esc(selectedDate)}">
 <label class="field">Task name<input class="input" name="title" maxlength="120" required value="${esc(task.title)}"></label>
 <label class="field">Category<select class="input" name="category">${options(categories, task.category)}</select></label>
 <label class="field">Date<input class="input" type="date" name="date" required value="${esc(selectedDate)}"></label>
 <div class="task-edit-times"><label class="field">Start<input class="input" type="time" name="start" required value="${esc(task.start)}"></label><label class="field">End<input class="input" type="time" name="end" required value="${esc(task.end)}"></label></div>
 <label class="field">Status<select class="input" name="status">${options(['Planned', 'Completed', 'Skipped'], status)}</select></label>
 <div data-skip-field><label class="field">Reason for skipping<textarea class="input" name="reason" maxlength="1000">${esc(task.skipReason)}</textarea></label></div>
 <label class="field">Reflection<textarea class="input" name="note" maxlength="10000">${esc(task.note)}</textarea></label>
 <p data-error role="alert"></p><button class="btn btn-primary">Save changes</button> <button type="button" class="btn" data-action="close">Cancel</button></form>`);
  const form = $('#edit-task-form');
  function showReason() { const skipped = form.elements.status.value === 'Skipped'; form.querySelector('[data-skip-field]').hidden = !skipped; form.elements.reason.required = skipped; }
  form.elements.status.onchange = showReason;
  showReason();
  form.elements.namedItem('title').focus();
}
function saveTaskEditor(form, fd) {
  const sourceDate = form.dataset.date, id = form.dataset.id, targetDate = fd.get('date');
  const source = state.days[sourceDate], original = source?.tasks.find(t => t.id === id);
  if (!original) return;
  const error = message => { form.querySelector('[data-error]').textContent = message; };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || dayKey(new Date(targetDate + 'T12:00:00')) !== targetDate) return error('Choose a valid date.');
  const skipped = fd.get('status') === 'Skipped';
  const updated = { ...original, title: fd.get('title').trim(), start: fd.get('start'), end: fd.get('end'), category: fd.get('category'), note: fd.get('note'), done: fd.get('status') === 'Completed', skipped, skipReason: skipped ? fd.get('reason').trim() : '' };
  if (skipped && !updated.skipReason) return error('Enter a reason for skipping.');
  const destination = state.days[targetDate] || emptyDay();
  const moved = targetDate !== sourceDate;
  if (moved && destination.tasks.some(t => t.id === id)) return error('This task already exists on that date.');
  const others = destination.tasks.filter(t => t.id !== id);
  const invalid = validatePlan([updated]) || (!skipped && validatePlan([...others.filter(t => !t.skipped), updated]));
  if (invalid) return error(invalid);
  const previous = state.days;
  state.days = { ...previous, [targetDate]: { ...destination, planned: true, tasks: sortedTasks([...others, updated]) } };
  if (moved) state.days[sourceDate] = { ...source, tasks: source.tasks.filter(t => t.id !== id) };
  const timer = state.timer;
  if (moved && timer?.day === sourceDate && timer.taskId === id) state.timer = { ...timer, day: targetDate };
  if (!save()) { state.days = previous; state.timer = timer; return error('Could not save these changes.'); }
  close(); renderDashboard();
  if (moved) notify('Task moved to ' + dateLabel(targetDate));
}
function baserenderDashboard() {
  const d = day(), isPast = selectedDate < dayKey(), visibleTasks = isPast ? d.tasks.filter(t => t.done) : d.tasks, done = d.tasks.filter(t => t.done).length, now = new Date(), next = isPast ? null : nextTask(d.tasks.filter(t => !t.skipped), now.getHours() * 60 + now.getMinutes());
  main.innerHTML = heading(dateLabel(selectedDate), isPast ? 'Completed record.' : 'A plan you can follow through.', isPast ? 'Past days are read-only and show the tasks you completed.' : 'You chose these commitments. Take them one at a time.', '<div class="routine-toolbar">' + (isPast ? button('Back to today', 'plan-today', true) : button('Edit plan', 'edit-plan')) + button('Repeat tasks', 'repeat-plan') + '</div>') +
    `<div class="view-tools">${dateControl()}<small>${selectedDate === dayKey() ? 'Today’s commitments' : isPast ? 'Past day · read-only completed tasks' : 'Future plan'}</small></div>` +
    `<section class="panel hero"><div class="eyebrow">${isPast ? 'Completed on this day' : next ? 'Your next unfinished commitment' : 'No pending commitments'}</div><h2>${isPast ? `${done} task${done === 1 ? '' : 's'} completed` : esc(next?.title || 'Your plan is accounted for.')}</h2><p class="muted tiny">${isPast ? 'Your completed work is preserved here as a read-only record.' : next ? 'You made room for this. Ready to give it your attention?' : 'Take a moment to recognise your effort, then make room to rest.'}</p><div class="hero-bottom"><span class="meta">${icon('clock')}${isPast ? `${done} of ${d.tasks.length} planned completed` : next ? `${next.start} – ${next.end} · ${humanMinutes(duration(next))}` : `${done} commitments completed`}</span>${isPast ? button('Back to today', 'plan-today', true) : next ? button(`${icon('play')} Start this task`, 'focus', true, `data-id="${next.id}"`) : button('Reflect on my day', 'journal', true)}</div></section>` +
    `<div class="split"><section class="panel"><div class="section-head"><h3>${isPast ? 'Completed tasks' : 'Your day, at your pace'}</h3><small>${done} of ${d.tasks.length} complete</small></div>${visibleTasks.length ? visibleTasks.map(t => `<div class="task-card"><input class="task-check" type="checkbox" id="done-${t.id}" ${isPast ? 'disabled' : `data-complete="${t.id}"`} ${t.done ? 'checked' : ''} aria-label="${isPast ? 'Completed ' : 'Complete '}${esc(t.title)}"><label for="done-${t.id}" class="${t.done && !isPast ? 'done' : ''}">${esc(t.title)}<span class="task-meta">${t.start} – ${t.end} · ${esc(t.category)}</span></label><div class="task-actions">${t.mathTopic ? `<button class="text-btn" data-math="topic" data-value="${esc(t.mathTopic)}">Open lesson</button>` : ""}${isPast ? '' : `<button class="icon-btn" data-action="task-note" data-id="${t.id}" aria-label="Reflect on ${esc(t.title)}">${icon('journal')}</button>`}</div></div>`).join('') : `<div class="empty">${isPast ? 'No tasks were performed on that day.' : 'No tasks yet.'}</div>`}<div class="progress-track" role="progressbar" aria-label="Completed tasks" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${d.tasks.length}"><div class="progress-fill" style="width:${d.tasks.length ? done / d.tasks.length * 100 : 0}%"></div></div></section><div class="stack">${isMuslimUser() ? `<section class="panel"><div class="section-head"><h3>A moment for Salah</h3>${icon('moon')}</div><small>${esc(state.settings.salahCity || 'Vadodara')} · ${state.settings.salahSchool === '0' ? 'Shafi' : 'Hanafi'}</small><div class="prayer-mini">${prayerNames.map(p => `<button class="prayer-toggle" data-action="prayer-toggle" data-prayer="${p}" data-status="${d.prayers[p] || 'unrecorded'}" aria-label="${p}: ${d.prayers[p] || 'unrecorded'}. Toggle prayed."><span>${d.prayers[p] === 'prayed' ? '✓' : '·'}</span>${p}</button>`).join('')}</div><button class="text-btn" data-nav="salah">Prayer records & timings ${icon('arrow')}</button></section>` : ''}<section class="panel"><h3>Make room to reflect.</h3><p class="muted tiny">What stayed with you today? A thought, a lesson, or something to let go of.</p><button class="text-btn" data-action="journal">Open your journal ${icon('arrow')}</button></section></div></div>`;
}
function baserenderJournal() { const d = day(); main.innerHTML = heading('Your evening check-in', 'Leave a little lighter.', 'A place for honest thoughts. No perfect answers needed.') + `<div class="view-tools">${dateControl()}${button('Download PDF', 'journal-pdf')}<small>Private on this browser · saved as you write</small></div><section class="panel"><h2>What did today teach you?</h2><div class="two-fields"><label class="field">Something I learned<textarea class="input" rows="3" data-journal="learned" placeholder="A concept, a useful mistake, a small discovery…">${esc(d.learned)}</textarea></label><label class="field">What I missed, and why<textarea class="input" rows="3" data-journal="missed" placeholder="What got in the way? What could help tomorrow?">${esc(d.missed)}</textarea></label></div><label class="field">Anything on your mind?<textarea class="input journal-area" data-journal="journal" placeholder="You don’t have to solve everything here. Just give your thoughts somewhere to land.">${esc(d.journal)}</textarea></label><small>Your journal is excluded from your profile and resume.</small></section>`; }
function exportJournalPdf() {
  const d = day();
  if (!String(d.learned || '').trim() && !String(d.missed || '').trim() && !String(d.journal || '').trim()) {
    notify('Write something in your journal before downloading.');
    return;
  }
  const W = 1240, H = 1754, M = 96, maxW = W - M * 2, pages = [];
  const newPage = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'); ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H); pages.push({ c, ctx }); return ctx; };
  let ctx = newPage(), y = 110;
  ctx.fillStyle = '#20312b'; ctx.font = '600 40px -apple-system, system-ui, sans-serif';
  ctx.fillText(`Steady Journal · ${dateLabel(selectedDate)}`, M, y); y += 36;
  ctx.strokeStyle = '#c8d6d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(W - M, y); ctx.stroke(); y += 52;
  const writeSection = (title, body) => {
    if (y > H - 180) { ctx = newPage(); y = 110; }
    ctx.fillStyle = '#2a5a4b'; ctx.font = '600 24px -apple-system, system-ui, sans-serif';
    ctx.fillText(title, M, y); y += 36;
    ctx.fillStyle = '#222c30'; ctx.font = '22px -apple-system, system-ui, sans-serif';
    const text = String(body || '').trim() || '—';
    for (const para of text.split('\n')) {
      const words = para.split(/\s+/); let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) {
          if (y > H - 100) { ctx = newPage(); y = 110; ctx.fillStyle = '#222c30'; ctx.font = '22px -apple-system, system-ui, sans-serif'; }
          ctx.fillText(line, M, y); y += 34; line = w;
        } else line = test;
      }
      if (y > H - 100) { ctx = newPage(); y = 110; ctx.fillStyle = '#222c30'; ctx.font = '22px -apple-system, system-ui, sans-serif'; }
      ctx.fillText(line, M, y); y += 34;
    }
    y += 28;
  };
  writeSection('Something I learned', d.learned);
  writeSection('What I missed, and why', d.missed);
  writeSection('Anything on your mind?', d.journal);
  savePdfCanvases(`steady-journal-${selectedDate}.pdf`, pages.map(p => p.c), notify);
}
function baserenderLearning() { const completed = Object.keys(state.lessons).length, hidden = new Set([...(state.settings.hiddenLearning || []), ...(state.settings.deletedLearning || [])]), custom = state.customCourses || []; main.innerHTML = heading('Learn · Practise · Remember', 'One lesson at a time.', 'Short starting lessons, your own subjects, and sources for deeper learning.', `<div class="page-heading-actions page-heading-stack">${button(`${icon('plus')} Add subject`, 'new-custom-course', true)}<span class="pill">${completed} practice checks · ${custom.length} custom subjects</span></div>`) + `<div class="view-tools">${button('Ask ChatGPT for subject', 'chatgpt-subject')}${button('Manage default subjects', 'manage-learning')}</div><div class="course-grid">${custom.map(c => { const done = c.topics.filter(t => t.done).length; return `<section class="panel course-card"><span class="pill">${done}/${c.topics.length} topics done</span><h2>${esc(c.name)}</h2><p>${esc(c.description || 'Your custom learning pathway.')}</p><button class="text-btn" data-action="custom-course" data-id="${c.id}">Open subject ${icon('arrow')}</button><button class="text-btn" data-action="edit-custom-course" data-id="${c.id}">Edit subject details</button><small>${c.topics.length ? done === c.topics.length ? 'All topics completed.' : 'Next: ' + esc(c.topics.find(t => !t.done).title) : 'Add your first topic inside.'}</small></section>`; }).join('')}${hidden.has('academy') ? '' : `<section class="panel course-card"><h2>Mathematics Academy</h2><p>Study a concept, practise it, and return when it is due for revision.</p>${academy.entry()}</section>`}${hidden.has('writing') ? '' : `<section class="panel course-card"><span class="pill">Write · Review · Revise</span><h2>IELTS writing studio</h2><p>Study academic paragraphs, practise typing and write your own answers with local AI feedback.</p><button class="text-btn" data-nav="writing">Open writing studio →</button><button class="text-btn" data-action="roadmap" data-id="ielts">View IELTS roadmap →</button><small>Saved practice works offline.</small></section>`}${courses.filter(c => !hidden.has(c.id)).map(c => { const count = c.lessons.filter(l => state.lessons[c.id + '/' + l.id]).length; return `<section class="panel course-card"><span class="pill">${count}/${c.lessons.length} checks complete</span><h2>${esc(c.name)}</h2><p>${esc(c.description)}</p><button class="text-btn" data-action="course" data-id="${c.id}">${count === c.lessons.length ? 'Review pathway' : 'Continue learning'} ${icon('arrow')}</button><button class="text-btn" data-action="roadmap" data-id="${c.id}">View roadmap →</button><small>${count < c.lessons.length ? 'Next: ' + esc(c.lessons.find(l => !state.lessons[c.id + '/' + l.id]).name) : 'Revisit these lessons to check retention.'}</small></section>`; }).join('')}${hidden.has('typing') ? '' : `<section class="panel course-card"><span class="pill">Practice tool</span><h2>Typing accuracy</h2><p>Begin with characters. Build towards words and full sentences.</p><button class="text-btn" data-nav="typing">Start practising ${icon('arrow')}</button><button class="text-btn" data-action="roadmap" data-id="typing">View typing roadmap →</button><small>Speed and accuracy are tracked separately.</small></section>`}${hidden.has('speed') ? '' : `<section class="panel course-card"><span class="pill">RSVP · ${(state.speedLibrary || []).length} saved</span><h2>Speed reading</h2><p>Train away subvocalization and regression with a focal-spot RSVP reader. Paste text or fetch from ChatGPT.</p><button class="text-btn" data-nav="speed">Open speed reader ${icon('arrow')}</button><small>${(state.speedStats || []).length ? `Latest: ${state.speedStats.at(-1).wpm} WPM · ${state.speedStats.at(-1).words} words` : '300 WPM default · customizable chunks'}</small></section>`}</div>`; }
function renderCustomCourse(id) { const c = (state.customCourses || []).find(x => x.id === id); if (!c) { activeCustomCourse = null; renderLearning(); return; } const done = c.topics.filter(t => t.done).length; main.innerHTML = heading('Your subject', c.name, c.description || 'Track topics, notes, and resources for this subject.', button('All subjects', 'all-courses')) + `<div class="view-tools"><span class="pill">${done}/${c.topics.length} topics completed</span>${safeHttpUrl(c.resourceUrl) ? `<a class="text-btn" href="${esc(safeHttpUrl(c.resourceUrl))}" target="_blank" rel="noopener noreferrer">Open resource ↗</a>` : ''}${button('Edit subject', 'edit-custom-course', false, `data-id="${c.id}"`)}${button('Delete subject', 'delete-custom-course', false, `data-id="${c.id}"`)}</div><section class="panel"><h2>Add a topic or chapter</h2><form id="custom-topic-form" data-id="${c.id}"><label class="field">Topic name<input class="input" name="title" maxlength="180" required placeholder="e.g. Chapter 1: Core concepts"></label><label class="field">Notes (optional)<textarea class="input" name="notes" rows="3" maxlength="10000" placeholder="Key takeaways, formulas, or questions…"></textarea></label><button class="btn btn-primary">Add topic</button></form></section>${c.topics.length ? c.topics.map(t => `<section class="panel project-card"><div class="section-head"><label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input type="checkbox" data-custom-topic="${c.id}/${t.id}" ${t.done ? 'checked' : ''}><h2 style="margin:0;${t.done ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(t.title)}</h2></label><span class="pill">${t.done ? 'Completed' : 'In progress'}</span></div><p>${esc(t.notes || 'No notes yet.')}</p><div class="project-actions"><button class="text-btn" data-action="delete-custom-topic" data-course="${c.id}" data-topic="${t.id}">Remove topic</button></div></section>`).join('') : '<section class="panel empty"><h2>No topics yet.</h2><p>Add your first chapter, module, or study goal above.</p></section>'}`; }
function customCourseModal(id) { const c = (state.customCourses || []).find(x => x.id === id); modal(c ? 'Edit subject' : 'Add your own subject', `<form id="custom-course-form" data-id="${c?.id || ''}"><label class="field">Subject name<input class="input" name="name" maxlength="140" value="${esc(c?.name || '')}" required placeholder="e.g. Constitutional Law, Anatomy, Economics"></label><label class="field">Description<textarea class="input" name="description" rows="3" maxlength="1000" placeholder="What are you studying in this subject?">${esc(c?.description || '')}</textarea></label><label class="field">Resource link (optional)<input class="input" name="resourceUrl" maxlength="500" value="${esc(c?.resourceUrl || '')}" placeholder="https://…"></label><div class="dialog-actions"><button class="btn btn-primary">Save subject</button></div></form>`); }
function decodeHtmlEntities(str) {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}
function extractJsonBlock(raw) {
  let s = decodeHtmlEntities(String(raw || ''))
    .replace(/\\\r?\n/g, '\n')
    .replace(/\\([\[\]{}])/g, '$1')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();
  const clean = txt => txt.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1').trim();
  const tryParse = txt => { try { return JSON.parse(clean(txt)); } catch { return undefined; } };
  const direct = tryParse(s);
  if (direct !== undefined) return direct;
  if (/^["']?tasks["']?\s*:/i.test(s)) {
    const wrapped = tryParse(`{${s}}`);
    if (wrapped !== undefined) return wrapped;
  }
  for (const m of s.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
    const p = tryParse(m[1]);
    if (p !== undefined) return p;
  }
  for (let startIdx = 0; startIdx < s.length; startIdx++) {
    const openCh = s[startIdx];
    if (openCh !== '{' && openCh !== '[') continue;
    const closeCh = openCh === '{' ? '}' : ']';
    let depth = 0, inStr = false, escNext = false;
    for (let i = startIdx; i < s.length; i++) {
      const ch = s[i];
      if (escNext) { escNext = false; continue; }
      if (ch === '\\' && inStr) { escNext = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (ch === openCh) depth++;
      else if (ch === closeCh && --depth === 0) {
        const parsed = tryParse(s.slice(startIdx, i + 1));
        if (parsed !== undefined) return parsed;
        break;
      }
    }
  }
  throw Error('Could not find valid JSON in the pasted reply. Please paste the JSON block from ChatGPT.');
}
function openChatGPTPlanModal() { modal('Plan your day with ChatGPT', `<p class="tiny muted">1. Enter your hours and priorities, then tap <b>Copy prompt & open ChatGPT</b>.<br>2. Paste in ChatGPT, copy its JSON reply, and paste it below.</p><div class="two-fields"><label class="field">Start time<input class="input" id="cgpt-start" type="time" value="09:00"></label><label class="field">End time<input class="input" id="cgpt-end" type="time" value="21:00"></label></div><label class="field">What do you want to work on today?<textarea class="input" id="cgpt-priorities" rows="2" placeholder="e.g. DSA practice, university assignment, 30m reading"></textarea></label><div class="dialog-actions" style="justify-content:flex-start;margin-top:10px">${hasConfiguredAI() ? button('Generate with AI', 'ai-gen-plan', true) : ''}${button('Copy prompt & open ChatGPT', 'copy-chatgpt-plan', !hasConfiguredAI())}</div><form id="chatgpt-plan-form" style="margin-top:18px"><label class="field">Paste ChatGPT reply here<textarea class="input" name="reply" rows="4" required placeholder='{"tasks":[{"title":"...","start":"09:00","end":"09:45"}]}'></textarea></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions"><button class="btn btn-primary">Import tasks into Today</button></div></form>`); }
function openChatGPTSubjectModal() { modal('Create a subject with ChatGPT', `<p class="tiny muted">1. Enter your subject or discipline, then tap <b>Copy prompt & open ChatGPT</b>.<br>2. Paste in ChatGPT, copy its JSON reply, and paste it below.</p><label class="field">Subject or discipline<input class="input" id="cgpt-subject" placeholder="e.g. Organic Chemistry, Constitutional Law, Economics"></label><div class="dialog-actions" style="justify-content:flex-start;margin-top:10px">${hasConfiguredAI() ? button('Generate with AI', 'ai-gen-subject', true) : ''}${button('Copy prompt & open ChatGPT', 'copy-chatgpt-subject', !hasConfiguredAI())}</div><form id="chatgpt-subject-form" style="margin-top:18px"><label class="field">Paste ChatGPT reply here<textarea class="input" name="reply" rows="4" required placeholder='{"name":"...","description":"...","resourceUrl":"https://...","topics":[{"title":"...","notes":"..."}]}'></textarea></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions"><button class="btn btn-primary">Add subject to Learning</button></div></form>`); }
function manageLearningModal() { const hidden = new Set(state.settings.hiddenLearning || []), deleted = new Set(state.settings.deletedLearning || []); const items = [['academy', 'Mathematics Academy'], ['writing', 'IELTS writing studio'], ...courses.map(c => [c.id, c.name]), ['typing', 'Typing accuracy'], ['speed', 'Speed reading (RSVP)']].filter(([id]) => !deleted.has(id)); modal('Manage default subjects', `<p class="tiny muted">Hide or permanently delete default subjects from other disciplines.</p><div style="display:grid;gap:10px;margin:16px 0">${items.length ? items.map(([id, name]) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid #fff2"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" data-learning-toggle="${id}" ${hidden.has(id) ? '' : 'checked'}> <span>${esc(name)}</span></label><button type="button" class="text-btn" style="color:#ffb4a8" data-action="delete-default-subject" data-id="${id}" data-name="${esc(name)}">Delete</button></div>`).join('') : '<p class="tiny muted">All default subjects have been deleted.</p>'}</div><div class="dialog-actions">${deleted.size ? button('Restore defaults', 'restore-default-subjects') : ''}${button('Done', 'close', true)}</div>`); }
function renderRoadmap(track) {
  const stages = roadmaps[track], course = courses.find(c => c.id === track), records = state.roadmaps || {}, next = stages.findIndex(s => !records[track + '/' + s.id]), count = stages.filter(s => records[track + '/' + s.id]).length;
  main.innerHTML = heading('Your learning roadmap', (course?.name || 'Typing') + ' roadmap', 'Move forward when you can demonstrate the outcome. These are suggested stages, not a fixed deadline.', button('All pathways', 'all-courses')) + `<div class="view-tools"><span class="pill">${count} of ${stages.length} stages recorded</span><small>Evidence is self-reported; it does not certify mastery.</small></div>${track === "maths" ? academy.entry("Arithmetic") + academy.entry("Algebra") : ""}<div class="roadmap-list">${stages.map((s, i) => { const record = records[track + '/' + s.id], current = i === next; return `<details class="panel roadmap-stage" ${current ? 'open' : ''}><summary><span class="roadmap-number">${record ? '✓' : i + 1}</span><span>${esc(s.title)}</span><small>${record ? 'Recorded' : current ? 'Your next step' : 'Ahead'}</small></summary><p><strong>Learn:</strong> ${esc(s.learn)}</p><p><strong>Practise:</strong> ${esc(s.practice)}</p><p><strong>Ready to move on:</strong> ${esc(s.proof)}</p>${s.source || course?.source ? `<p><a href="${s.source || course.source}" target="_blank" rel="noopener noreferrer">Learning resource ↗</a></p>` : ''}${course ? button('Open starting lessons', 'course', false, `data-id="${track}"`) : '<button class="btn" data-nav="typing">Open typing practice</button>'}${record ? `<div class="example">${esc(record.evidence)}</div><small>Recorded ${esc(record.date)}</small>` : current ? `<form class="roadmap-form" data-track="${track}" data-stage="${s.id}"><label class="field">What can you do now? Add your evidence.<textarea class="input" name="evidence" minlength="15" maxlength="10000" rows="3" required placeholder="Explain what you practised, what worked, and what still needs work."></textarea></label><button class="btn btn-primary">Record this stage & continue</button></form>` : '<p class="tiny muted">Preview this stage now. Record the earlier stages before continuing here.</p>'}</details>`; }).join('')}</div>`;
}
function renderLesson() { const c = courses.find(c => c.id === activeCourse), l = c.lessons[lessonIndex], id = c.id + '/' + l.id, record = state.lessons[id]; main.innerHTML = heading(`${c.name} · Lesson ${lessonIndex + 1} of ${c.lessons.length}`, l.name, record ? 'Completed practice check · revisit whenever you need.' : 'Read, try the exercise, and explain it in your own words.', `<div class="page-heading-actions">${button('All pathways', 'all-courses')}${button('View roadmap', 'roadmap', false, `data-id="${c.id}"`)}</div>`) + `<section class="panel"><div class="lesson-copy"><p>${esc(l.body)}</p><div class="example">${esc(l.example)}</div><a href="${c.source}" target="_blank" rel="noopener noreferrer">${esc(c.sourceName)} ↗</a>${l.speech ? `<div><button class="text-btn" data-action="speak-german">Listen to the introduction ${icon('play')}</button><small>Uses an available German voice on your device.</small></div>` : ''}</div><form id="lesson-form" class="lesson-check"><h3>Check your understanding</h3><p class="tiny">${esc(l.question)}</p>${l.choices.map((choice, i) => `<label class="answer-option"><input type="radio" name="answer" value="${i}" required>${esc(choice)}</label>`).join('')}<label class="field">${esc(l.practice)}<textarea class="input" id="lesson-evidence" minlength="15" maxlength="10000" rows="4" required placeholder="Write your attempt or the evidence from your practice…">${esc(record?.evidence || '')}</textarea></label><button class="btn btn-primary" type="submit">Check & save my practice</button><div id="lesson-feedback" class="tiny" role="status" style="margin-top:15px"></div></form></section><div class="planner-note"><button class="text-btn" data-action="lesson-prev" ${lessonIndex === 0 ? 'disabled' : ''}>← Previous lesson</button><button class="text-btn" data-action="lesson-next" ${!record || lessonIndex >= c.lessons.length - 1 ? 'disabled' : ''}>Next lesson →</button></div>`; }
const salahLocations = [
  { state: 'Gujarat, India', country: 'India', cities: ['Vadodara', 'Ahmedabad', 'Surat', 'Rajkot', 'Bhavnagar', 'Jamnagar'] },
  { state: 'Jammu & Kashmir, India', country: 'India', cities: ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Pulwama', 'Sopore'] },
  { state: 'Delhi NCR, India', country: 'India', cities: ['New Delhi', 'Noida', 'Gurugram', 'Faridabad'] },
  { state: 'Maharashtra, India', country: 'India', cities: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Aurangabad'] },
  { state: 'Uttar Pradesh, India', country: 'India', cities: ['Lucknow', 'Aligarh', 'Agra', 'Kanpur', 'Varanasi', 'Prayagraj'] },
  { state: 'Telangana, India', country: 'India', cities: ['Hyderabad', 'Warangal', 'Nizamabad'] },
  { state: 'Karnataka, India', country: 'India', cities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'] },
  { state: 'Tamil Nadu, India', country: 'India', cities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli'] },
  { state: 'West Bengal, India', country: 'India', cities: ['Kolkata', 'Howrah', 'Siliguri', 'Asansol'] },
  { state: 'Kerala, India', country: 'India', cities: ['Kochi', 'Kozhikode', 'Thiruvananthapuram', 'Malappuram'] },
  { state: 'Rajasthan, India', country: 'India', cities: ['Jaipur', 'Jodhpur', 'Udaipur', 'Ajmer'] },
  { state: 'Madhya Pradesh, India', country: 'India', cities: ['Bhopal', 'Indore', 'Ujjain', 'Jabalpur'] },
  { state: 'Bihar, India', country: 'India', cities: ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur'] },
  { state: 'Punjab & Chandigarh, India', country: 'India', cities: ['Chandigarh', 'Amritsar', 'Ludhiana', 'Jalandhar'] },
  { state: 'United Kingdom', country: 'United Kingdom', cities: ['London', 'Birmingham', 'Manchester', 'Leeds', 'Edinburgh'] },
  { state: 'Germany', country: 'Germany', cities: ['Berlin', 'Munich', 'Hamburg', 'Frankfurt', 'Cologne'] },
  { state: 'UAE & Saudi Arabia', country: 'United Arab Emirates', cities: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Makkah', 'Madinah', 'Riyadh'] },
  { state: 'United States & Canada', country: 'United States', cities: ['New York', 'Chicago', 'Houston', 'Los Angeles', 'Toronto', 'Montreal'] },
  { state: 'Other International', country: 'Turkey', cities: ['Istanbul', 'Kuala Lumpur', 'Jakarta', 'Doha', 'Cairo'] }
];
const cityCountryOverrides = { Makkah: 'Saudi Arabia', Madinah: 'Saudi Arabia', Riyadh: 'Saudi Arabia', Toronto: 'Canada', Montreal: 'Canada', 'Kuala Lumpur': 'Malaysia', Jakarta: 'Indonesia', Doha: 'Qatar', Cairo: 'Egypt' };
function currentSalahStateEntry() {
  const savedState = state.settings.salahState, savedCity = state.settings.salahCity || 'Vadodara';
  return salahLocations.find(s => s.state === savedState) || salahLocations.find(s => s.cities.includes(savedCity)) || salahLocations[0];
}
function salahLocationKey() {
  const city = (state.settings.salahCity || 'Vadodara').trim() || 'Vadodara', country = (state.settings.salahCountry || 'India').trim() || 'India', school = state.settings.salahSchool === '0' ? '0' : '1';
  return `${city.toLowerCase()}|${country.toLowerCase()}|${school}|${state.settings.method}`;
}
let salahAutoFetching = false, salahLastFailKey = '';
function renderSalah() {
  const d = day(), stEntry = currentSalahStateEntry();
  const city = stEntry.cities.includes(state.settings.salahCity) ? state.settings.salahCity : stEntry.cities[0];
  const locKey = salahLocationKey();
  const needFetch = !d.prayerTimes || d.prayerTimes.locationKey !== locKey;
  main.innerHTML = heading('A moment to pause', 'Your Salah, your record.', 'Five prayers, recorded with care. Your records stay separate from learning scores.') +
    `<div class="view-tools">${dateControl()}<select class="input" id="salah-quick-state" aria-label="State or region">${salahLocations.map(s => `<option value="${esc(s.state)}" ${s.state === stEntry.state ? 'selected' : ''}>${esc(s.state)}</option>`).join('')}</select><select class="input" id="salah-quick-city" aria-label="City">${stEntry.cities.map(c => `<option value="${esc(c)}" ${c === city ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><select class="input" id="salah-quick-school" aria-label="Prayer timing school (Hanafi or Shafi)"><option value="1" ${state.settings.salahSchool !== '0' ? 'selected' : ''}>Hanafi</option><option value="0" ${state.settings.salahSchool === '0' ? 'selected' : ''}>Shafi</option></select></div>` +
    `<section class="panel"><div class="section-head"><h2>Daily prayers</h2>${button('Timing settings', 'prayer-settings')}</div><p class="panel-lead">${d.prayerTimes ? 'Prayer start times. Congregation times may differ; compare with your usual mosque or prayer app.' : 'Loading prayer timings for your selected city…'}</p><div class="prayer-list">${prayerNames.map(p => `<div class="prayer-line"><div><h3>${p}</h3><small>${d.prayerTimes?.[p] || (salahAutoFetching ? 'Loading…' : 'Time not set')}</small></div><select class="input" data-prayer-record="${p}" aria-label="${p} record">${['unrecorded', 'prayed', 'missed'].map(s => `<option value="${s}" ${(d.prayers[p] || 'unrecorded') === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></div>`).join('')}</div><div class="planner-note"><small>${d.prayerTimes ? esc(d.prayerTimes.source || 'Manual times for this date') : 'Fetching automatic namaz times…'}</small><button class="text-btn" data-action="refresh-prayers">Refresh times</button></div><div id="prayer-result" class="tiny" role="status"></div></section><section class="panel"><h2>Salah notifications</h2><p>${state.settings.salahNotifications ? 'Enabled · ' + salahReminders(state).length + ' upcoming prayers scheduled' : 'Enable reminders at each prayer start time.'}</p><div class="dialog-actions">${button(state.settings.salahNotifications ? 'Turn off reminders' : 'Enable Salah reminders', 'salah-notifications', true)}${button('Preview / stop azan', 'preview-azan')}</div><label class="field"><input type="checkbox" id="salah-sound" ${state.settings.salahSound !== false ? 'checked' : ''}> Play azan ringtone</label><small>Azan alert fires at each prayer start time. Online timings refresh automatically for the next five days. Manual times apply to their saved dates.</small></section>`;
  if (!salahAutoFetching && needFetch && salahLastFailKey !== `${selectedDate}|${locKey}`) {
    salahAutoFetching = true;
    state.settings.prayersOnline = true;
    fetchPrayers(true);
  }
}
function parseAladhanTimings(timings, methodName, city, country, school, method, locKey) {
  const data = { source: `AlAdhan (${city}, ${country}) · ${methodName || 'Selected method'} · ${school === '0' ? 'Shafi' : 'Hanafi'}`, method, locationKey: locKey };
  for (const name of prayerNames) {
    const value = String(timings?.[name] || '').slice(0, 5);
    if (!Number.isFinite(minutes(value))) return null;
    data[name] = value;
  }
  return data;
}
async function loadPrayerMonth(targetKey) {
  const method = state.settings.method, city = (state.settings.salahCity || 'Vadodara').trim() || 'Vadodara', country = (state.settings.salahCountry || 'India').trim() || 'India', school = state.settings.salahSchool === '0' ? '0' : '1';
  const locKey = salahLocationKey();
  const [y, m] = targetKey.split('-');
  const url = `https://api.aladhan.com/v1/calendarByCity/${y}/${Number(m)}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&school=${school}&method=${method}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!response.ok) throw Error('Could not load prayer times.');
  const json = await response.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  if (!list.length) throw Error('Invalid prayer times.');
  const neededDates = new Set([targetKey]);
  for (let i = 0; i < 5; i++) neededDates.add(shiftDate(dayKey(), i));
  let updated = false;
  for (const entry of list) {
    const gDate = entry?.date?.gregorian?.date;
    if (!gDate) continue;
    const [dd, mm, yyyy] = gDate.split('-');
    const key = `${yyyy}-${mm}-${dd}`;
    if (!neededDates.has(key)) continue;
    const parsed = parseAladhanTimings(entry.timings, entry?.meta?.method?.name, city, country, school, method, locKey);
    if (parsed) { day(key).prayerTimes = parsed; updated = true; }
  }
  if (!updated) throw Error('Invalid prayer times.');
  if (method !== state.settings.method || school !== (state.settings.salahSchool === '0' ? '0' : '1') || !state.settings.prayersOnline) return;
  save();
}
async function loadPrayerDate(key) {
  const method = state.settings.method, city = (state.settings.salahCity || 'Vadodara').trim() || 'Vadodara', country = (state.settings.salahCountry || 'India').trim() || 'India', school = state.settings.salahSchool === '0' ? '0' : '1';
  const [y, m, d] = key.split('-');
  const url = `https://api.aladhan.com/v1/timingsByCity/${d}-${m}-${y}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&school=${school}&method=${method}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw Error('Could not load prayer times.');
  const json = await response.json();
  const data = parseAladhanTimings(json?.data?.timings, json?.data?.meta?.method?.name, city, country, school, method, salahLocationKey());
  if (!data) throw Error('Invalid prayer times.');
  if (method !== state.settings.method || school !== (state.settings.salahSchool === '0' ? '0' : '1') || !state.settings.prayersOnline) return;
  day(key).prayerTimes = data;
  save();
}
async function fetchPrayers(silent = false, btn = null) {
  if (!state.settings.prayersOnline) { prayerSettings(); return; }
  const locKey = salahLocationKey();
  const prevLabel = btn?.textContent || '';
  if (btn) { btn.disabled = true; btn.textContent = 'Refreshing…'; }
  if (!silent && $('#prayer-result')) $('#prayer-result').textContent = 'Refreshing prayer times…';
  let message = '';
  try {
    await loadPrayerDate(selectedDate);
    salahLastFailKey = '';
    refreshSalahSchedule(true);
    if (!silent) message = 'Prayer times updated.';
  } catch {
    try {
      await loadPrayerMonth(selectedDate);
      salahLastFailKey = '';
      if (!silent) message = 'Prayer times updated.';
    } catch {
      salahLastFailKey = `${selectedDate}|${locKey}`;
      if (!silent) message = 'Could not load prayer times. Check internet connection or enter times manually.';
    }
  } finally {
    salahAutoFetching = false;
    if (view === 'salah') renderSalah();
    if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = prevLabel; }
    if (message) {
      if ($('#prayer-result')) $('#prayer-result').textContent = message;
      notify(message);
    }
  }
}
let refreshingSalah = false;
async function refreshSalahSchedule(forceLocation = false) {
  if (blocked || refreshingSalah || !state.settings.prayersOnline || !isMuslimUser()) return;
  if (!forceLocation && !state.settings.salahNotifications) return;
  const locKey = salahLocationKey();
  const missing = [0, 1, 2, 3, 4].some(i => {
    const times = day(shiftDate(dayKey(), i)).prayerTimes;
    return !times || (times.method && (times.locationKey !== locKey || times.method !== state.settings.method));
  });
  if (!missing) return;
  refreshingSalah = true;
  try { await loadPrayerMonth(dayKey()); }
  catch { }
  finally { refreshingSalah = false; if (view === 'salah') renderSalah(); }
}
let azanCtx = null, firedAzanKeys = new Set();
function playAzanChime() {
  try {
    if (azanCtx) { azanCtx.close().catch(() => { }); azanCtx = null; return false; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx(); azanCtx = ctx;
    const notes = [392, 440, 493.88, 587.33, 493.88, 440];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.45;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(start); osc.stop(start + 0.44);
    });
    setTimeout(() => { if (azanCtx === ctx) { ctx.close().catch(() => { }); azanCtx = null; } }, 3200);
    return true;
  } catch { return false; }
}
function checkSalahAzan() {
  if (!state.settings.salahNotifications || !isMuslimUser() || window.webkit?.messageHandlers?.enableSalah) return;
  const now = new Date(), today = dayKey(now), hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const times = state.days[today]?.prayerTimes;
  if (!times) return;
  for (const p of prayerNames) {
    if (times[p] !== hhmm) continue;
    const key = `${today}/${p}/${hhmm}`;
    if (firedAzanKeys.has(key)) continue;
    firedAzanKeys.add(key);
    const city = state.settings.salahCity || 'Vadodara';
    notify(`Time for ${p} (${times[p]} · ${city})`);
    if (state.settings.salahSound !== false) playAzanChime();
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const n = new Notification(`Time for ${p}`, { body: `${times[p]} · ${city} — It is time for ${p}. Click to update prayer status.`, tag: `salah-${today}-${p}` });
        n.onclick = () => { window.focus(); window.steadyOpenReminder?.(`salah/${today}/${p}`); n.close?.(); };
      } catch { }
    }
  }
}
window.steadySalahPermission = allowed => {
  if (!allowed) { notify('Allow Steady notifications in macOS System Settings to enable Salah reminders.'); return; }
  state.settings.salahNotifications = true;
  save(); refreshSalahSchedule(); if (view === 'salah') renderSalah();
};
function prayerSettings() {
  const stEntry = currentSalahStateEntry();
  const curCity = stEntry.cities.includes(state.settings.salahCity) ? state.settings.salahCity : stEntry.cities[0];
  modal('Prayer timing preferences', `<p class="muted tiny">Select your state/region, city, and calculation method for automatic namaz times.</p><div class="two-fields"><label class="field">State / Region<select class="input" id="prayer-state">${salahLocations.map(s => `<option value="${esc(s.state)}" ${s.state === stEntry.state ? 'selected' : ''}>${esc(s.state)}</option>`).join('')}</select></label><label class="field">City<select class="input" id="prayer-city">${stEntry.cities.map(c => `<option value="${esc(c)}" ${c === curCity ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div><label class="field">Asr calculation<select class="input" id="prayer-school"><option value="1" ${state.settings.salahSchool !== '0' ? 'selected' : ''}>Hanafi</option><option value="0" ${state.settings.salahSchool === '0' ? 'selected' : ''}>Shafi / Standard</option></select></label><label class="field">Calculation method<select class="input" id="prayer-method">${[['1', 'University of Islamic Sciences, Karachi'], ['3', 'Muslim World League'], ['2', 'Islamic Society of North America'], ['4', 'Umm al-Qura, Makkah'], ['5', 'Egyptian General Authority']].map(([id, name]) => `<option value="${id}" ${state.settings.method === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label><label class="field"><input type="checkbox" id="prayer-online" ${state.settings.prayersOnline !== false ? 'checked' : ''}> Automatically fetch online timings from AlAdhan</label><small>Only city, country, date, and calculation settings are sent. Your prayer records stay here.</small><div class="dialog-actions">${button('Enter times manually', 'manual-prayers')}${button('Save & load times', 'save-prayer-settings', true)}</div>`);
}
function manualPrayers() { modal('Enter prayer start times', `<p class="muted tiny">${dateLabel(selectedDate)} · Use your trusted local timetable.</p><form id="manual-prayers"><div class="two-fields">${prayerNames.map(p => `<label class="field">${p}<input class="input" name="${p}" type="time" value="${day().prayerTimes?.[p] || ''}" required></label>`).join('')}</div><button class="btn btn-primary">Save this date’s times</button></form>`); }
function range() { const end = new Date(currentDate + 'T12:00:00'), start = new Date(end); if (progressPeriod === 'week') start.setDate(start.getDate() - 6); if (progressPeriod === 'month') start.setDate(start.getDate() - 29); if (progressPeriod === 'year') start.setFullYear(start.getFullYear() - 1); return [dayKey(start), dayKey(end)]; }
function baserenderProgress() { const [from, to] = range(), data = progress(state, from, to, progressCategory); let bars = []; if (progressPeriod === 'year') { const map = new Map(); for (const r of data.rows) { const key = r.date.slice(0, 7); map.set(key, (map.get(key) || 0) + r.completed); } bars = [...map].map(([date, value]) => ({ label: new Date(date + '-01T12:00:00').toLocaleDateString('en', { month: 'short' }), value })); } else { bars = data.rows.map(r => ({ label: new Date(r.date + 'T12:00:00').toLocaleDateString('en', { day: 'numeric', month: progressPeriod === 'month' ? 'short' : undefined }), value: r.completed })); } const max = Math.max(1, ...bars.map(b => b.value)); main.innerHTML = heading('Your progress', 'Notice the patterns.', 'Completed commitments show consistency. Practice checks show what you’ve understood.') + `<div class="view-tools"><select class="input" id="progress-period" aria-label="Progress period">${[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']].map(([id, label]) => `<option value="${id}" ${progressPeriod === id ? 'selected' : ''}>${label}</option>`).join('')}</select><select class="input" id="progress-category" aria-label="Task category"><option>All</option>${categories.map(c => `<option ${progressCategory === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><small>${from} → ${to}</small></div><div class="stats-row"><div class="panel stat"><small>Completed tasks</small><strong>${data.completed}<small> / ${data.planned}</small></strong></div><div class="panel stat"><small>Scheduled time completed</small><strong>${humanMinutes(data.minutes)}</strong></div><div class="panel stat"><small>All-time practice checks</small><strong>${Object.keys(state.lessons).length}</strong></div></div><section class="panel"><h2>Following through</h2><p class="tiny muted">Completed tasks ${progressPeriod === 'year' ? 'by month' : 'by recorded day'}</p>${bars.length ? `<div class="chart" role="img" aria-label="Completed tasks: ${bars.map(b => `${b.label}: ${b.value}`).join(', ')}">${bars.map(b => `<div class="bar-group"><span>${b.value}</span><div class="bar" style="height:${Math.max(2, b.value / max * 120)}px"></div><span>${b.label}</span></div>`).join('')}</div><p class="chart-caption">Unrecorded days are omitted. These counts measure activity, not ability.</p>` : '<div class="empty">Your graph begins with your first saved day.<br>No invented scores, and no penalty for missing data.</div>'}</section><div class="split"><section class="panel"><h3>Typing accuracy</h3>${state.typing.length ? `<p class="tiny muted">Latest practice: ${state.typing.at(-1).wpm} WPM · ${state.typing.at(-1).accuracy}% accuracy · ${esc(state.typing.at(-1).level)}</p>` : '<p class="tiny muted">Finish a typing practice to establish your starting point.</p>'}<button class="text-btn" data-nav="typing">Practise typing →</button></section><section class="panel"><h3>What needs attention?</h3><p class="tiny muted">Use your journal to understand missed commitments. Adjusting an unrealistic plan is useful progress.</p><button class="text-btn" data-nav="journal">Review your day →</button></section></div>`; }
function formatTypingClock(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function getTypingLevel(ref) { return typingLevels.find(l => l.id === ref || typingLevelLabel(l) === ref) || null; }
function resetTyping(levelRef, passageIndex = 0) {
  const lvl = (levelRef ? getTypingLevel(levelRef) : null) || nextRecommendedLevel(state.typing || []);
  const idx = ((passageIndex % lvl.passages.length) + lvl.passages.length) % lvl.passages.length;
  typingUnit = lvl.unit;
  typing = { levelId: lvl.id, level: typingLevelLabel(lvl), index: idx, target: lvl.passages[idx], started: null, input: '', finished: false };
}
function typingKeyboardHTML(targetChar, focusKeys = []) {
  const info = describeTargetKey(targetChar);
  const focusSet = new Set((focusKeys || []).map(k => String(k).toLowerCase()));
  return `<div class="typing-kbd" aria-hidden="true">${keyboardRows.map(row => `<div class="typing-kbd-row">${row.map(k => {
    const isTarget = info && (info.code === k.code || info.shiftCode === k.code);
    const isFocus = focusSet.has(k.code);
    const cls = ['typing-kbd-key', k.wide || '', k.bump ? 'is-bump' : '', isFocus ? 'is-focus' : '', isTarget ? 'is-target' : ''].filter(Boolean).join(' ');
    return `<span class="${cls}">${k.shift ? `<small>${esc(k.shift)}</small>` : ''}<span>${esc(k.label)}</span></span>`;
  }).join('')}</div>`).join('')}</div>`;
}
function typingLevelMapHTML() {
  const entries = state.typing || [];
  const rec = nextRecommendedLevel(entries);
  const completedCount = typingLevels.filter(l => typingLevelStats(entries, l).completed).length;
  const totalStars = typingLevels.reduce((sum, l) => sum + typingLevelStats(entries, l).stars, 0);
  const unitLevels = typingLevels.filter(l => l.unit === typingUnit);
  const activeUnit = typingUnits.find(u => u.id === typingUnit) || typingUnits[0];
  return `<section class="panel typing-map-panel"><div class="section-head"><div><h2>Row-by-row curriculum</h2><p class="small">${esc(activeUnit.subtitle)}</p></div><span class="pill">${completedCount}/${typingLevels.length} levels · ★ ${totalStars}/${typingLevels.length * 3}</span></div><div class="typing-unit-tabs" role="tablist" aria-label="Keyboard rows">${typingUnits.map(u => `<button type="button" role="tab" aria-selected="${u.id === typingUnit}" class="chip${u.id === typingUnit ? ' selected' : ''}" data-action="select-typing-unit" data-unit="${u.id}">${esc(u.title)}</button>`).join('')}</div><div class="typing-level-grid">${unitLevels.map(l => {
    const ls = typingLevelStats(entries, l);
    const isCurrent = typing?.levelId === l.id;
    const isRec = rec.id === l.id && !ls.completed;
    const stars = '★'.repeat(ls.stars) + '☆'.repeat(3 - ls.stars);
    return `<button type="button" class="typing-level-card${isCurrent ? ' active' : ''}${ls.completed ? ' completed' : ''}${isRec ? ' recommended' : ''}" data-action="select-typing-level" data-level-id="${l.id}"><div class="typing-level-top"><strong>${l.number}. ${esc(l.title)}</strong><span class="typing-stars" aria-label="${ls.stars} of 3 stars">${stars}</span></div><div class="typing-level-meta"><span>Keys: ${esc(l.keys.join(' '))}</span><span>${ls.attempts ? `${ls.bestWpm} WPM · ${ls.bestAccuracy}%` : `Goal ${l.targetWpm}+ WPM`}</span></div></button>`;
  }).join('')}</div></section>`;
}
function renderTyping() {
  if (!typing) resetTyping();
  const stats = typingStats(state.typing || []);
  const activeLvl = getTypingLevel(typing.levelId || typing.level);
  const nextLvl = activeLvl ? typingLevels.find(l => l.number === activeLvl.number + 1) : null;
  const saved = (state.typingLessons || []).slice().reverse().slice(0, 4);
  const nextChar = typing.target[typing.input.length] || '';
  const keyInfo = describeTargetKey(nextChar);
  main.innerHTML = heading('Accuracy before speed', 'One key at a time.', 'Master every row from home keys to numbers and symbols. Accuracy first; speed will follow.') +
    `<div class="view-tools"><select class="input" id="typing-level" aria-label="Typing level">${typingUnits.map(u => `<optgroup label="${esc(u.title)}">${typingLevels.filter(l => l.unit === u.id).map(l => `<option value="${l.id}" ${typing.levelId === l.id ? 'selected' : ''}>${l.number}. ${esc(l.title)}</option>`).join('')}</optgroup>`).join('')}${typing.level === 'IELTS paragraphs' ? '<option value="IELTS paragraphs" selected>IELTS paragraphs</option>' : ''}${typing.level === 'AI lesson' ? '<option value="AI lesson" selected>AI lesson</option>' : ''}</select>${activeLvl ? `<span class="pill">Drill ${typing.index + 1} of ${activeLvl.passages.length} · Goal ${activeLvl.targetWpm}+ WPM · ${activeLvl.minAccuracy}%+ acc</span>` : ''}<button type="button" class="btn" data-action="toggle-typing-keyboard">${showTypingKeyboard ? 'Hide keyboard' : 'Show keyboard'}</button></div>` +
    typingLevelMapHTML() +
    `<section class="panel"><div class="section-head"><div><h2>${esc(typing.level)}</h2>${activeLvl ? `<p class="tiny muted">${esc(activeLvl.hint)}</p>` : typing.lessonTitle ? `<p class="tiny muted">${esc(typing.lessonTitle)}</p>` : ''}</div><span class="pill" id="typing-live">Ready · 0:00</span></div><div class="typing-finger-bar" id="typing-finger-bar">${typing.finished ? 'Drill complete!' : keyInfo ? `Next key: <strong>${esc(keyInfo.finger)}</strong>` : 'Complete'}</div><div class="typing-passage" id="typing-passage"></div><label class="field">Type here<textarea class="input typing-input" id="typing-input" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Begin typing…" ${typing.finished ? 'disabled' : ''}>${esc(typing.input)}</textarea></label>${showTypingKeyboard ? `<div id="typing-kbd-wrap">${typingKeyboardHTML(nextChar, activeLvl?.keys)}</div>` : ''}<div class="planner-bottom"><small id="typing-result">Accuracy counts correct characters in their original positions.</small><div class="admin-actions">${typing.level === 'IELTS paragraphs' ? '<button class="btn" data-nav="writing">Back to writing studio</button>' : typing.level === 'AI lesson' ? '<button class="btn" data-action="builtin-typing">Back to levels</button>' : `${button('Repeat drill', 'repeat-typing-drill')}${button('Next drill', 'next-passage')}${nextLvl ? `<button type="button" class="btn btn-primary" data-action="next-typing-level" data-level-id="${nextLvl.id}">Next level →</button>` : ''}`}</div></div></section>` +
    typingStatsPanelHTML(stats) + typingAIPanelHTML(stats, saved) +
    `<p class="tiny muted">Home Row → Top Row → Bottom Row → Shift & Punctuation → Numbers & Symbols → Speed & Fluency. <button class="text-btn" data-nav="writing">Practise IELTS paragraphs</button> Results are saved after each completed drill.</p>`;
  drawTyping(); $('#typing-input').addEventListener('paste', e => { e.preventDefault(); notify('Type the passage yourself to measure practice.'); });
}
function typingStatsPanelHTML(stats) {
  const recent = (state.typing || []).slice(-6).reverse();
  const weak = stats.weakKeys;
  return `<section class="panel typing-stats-panel"><div class="section-head"><h2>Typing statistics</h2><span class="pill">${stats.sessions} session${stats.sessions === 1 ? '' : 's'}</span></div><div class="typing-stat-grid"><div class="typing-stat"><small>Average accuracy</small><strong>${stats.sessions ? stats.avgAccuracy + '%' : '—'}</strong></div><div class="typing-stat"><small>Average speed</small><strong>${stats.sessions ? stats.avgWpm + ' WPM' : '—'}</strong></div><div class="typing-stat"><small>Best speed</small><strong>${stats.sessions ? stats.bestWpm + ' WPM' : '—'}</strong></div><div class="typing-stat"><small>Measured practice</small><strong>${stats.totalMinutes ? stats.totalMinutes + ' min' : '—'}</strong></div></div>${weak.length ? `<div class="typing-weak"><div class="tiny muted">Weakest keys from your recorded mistakes</div><div class="typing-key-list">${weak.map(k => `<span class="typing-key" title="${esc(k.key)}: ${k.errors} errors in ${k.attempts} attempts"><strong>${esc(k.key)}</strong><small>${k.errorRate}% error</small></span>`).join('')}</div><p class="tiny">Prioritised by observed error rate, not by a model's opinion. A weak key is not a fixed trait.</p></div>` : `<p class="tiny muted">No key-level data yet. Complete a practice passage to start identifying weak keys.</p>`}${recent.length ? `<details class="typing-recent"><summary>Recent sessions</summary>${recent.map(r => `<div class="typing-history-row"><span>${esc(r.date)} · ${esc(r.level)}</span><span>${r.wpm} WPM · ${r.accuracy}%</span></div>`).join('')}</details>` : ''}<p class="tiny muted">WPM, accuracy and key errors are local measurements. They do not assess writing quality or prove mastery.</p></section>`;
}
function typingAIPanelHTML(stats, saved) {
  let body = '';
  if (typingAI.busy) { body = `<div class="ai-runner"><span class="spinner"></span><span>Building a lesson from your recorded keys and accuracy…</span></div><div class="typing-ai-actions"><button class="btn btn-sm" data-action="cancel-typing-ai">Cancel generation</button></div>`; }
  else if (typingAI.preview) { const p = typingAI.preview; body = `<div class="typing-ai-preview"><div class="section-head"><div><h3>${esc(p.title)}</h3><p class="small">${esc(p.explanation)}</p></div><span class="pill">local AI proposal</span></div><div class="typing-key-list">${(p.focusKeys || []).map(k => `<span class="typing-key"><strong>${esc(k)}</strong><small>focus</small></span>`).join('')}</div><label class="field">Practice text — edit if you want to correct the model<textarea class="input typing-preview-edit" id="typing-preview-edit" rows="5" spellcheck="false">${esc(p.text)}</textarea></label><p class="tiny muted">You can correct punctuation, wording or capitalisation before using the lesson.</p><ol class="typing-tips">${(p.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}</ol><div class="typing-ai-actions"><button class="btn btn-primary" data-action="use-typing-preview">Use this lesson</button><button class="btn" data-action="discard-typing-preview">Discard</button></div></div>`; }
  else { body = `<p class="small">Generate a short drill targeted at your weakest keys using only your local typing statistics. You will see the full lesson before it is used.</p><button class="btn btn-primary" data-action="ai-typing-lesson" ${stats.sessions ? '' : 'disabled'}>${stats.sessions ? 'Generate lesson from my weak keys' : 'Complete one typing session first'}</button>`; }
  if (typingAI.error) body += `<div class="error typing-ai-error" role="alert">${esc(typingAI.error)}</div>`;
  return `<section class="panel typing-ai-panel"><div class="section-head"><div><h2>Optimised AI lesson</h2><p class="small">Local Ollama only. Model advice is not an official assessment; check its tips, because a small model can be wrong.</p></div><span class="pill">${typingAI.preview ? 'preview' : 'not saved automatically'}</span></div>${body}${saved.length ? `<details class="typing-saved-lessons"><summary>Saved AI lessons (${(state.typingLessons || []).length})</summary>${saved.map(l => `<div class="typing-saved-row"><span>${esc(l.title)} <small>${(l.focusKeys || []).map(esc).join(' ')}</small></span><button class="text-btn" data-action="use-saved-typing-lesson" data-id="${esc(l.id)}">Use</button></div>`).join('')}</details>` : ''}</section>`;
}
async function requestTypingLesson() {
  if (typingAI.busy) return;
  const stats = typingStats(state.typing || []);
  if (!stats.sessions) { notify('Complete at least one typing session first.'); return; }
  typingAI.busy = true; typingAI.error = ''; typingAI.preview = null; typingAI.controller = new AbortController(); renderTyping();
  try {
    const input = { sessions: (state.typing || []).slice(-12).map(r => ({ date: r.date, level: r.level, wpm: r.wpm, accuracy: r.accuracy, elapsedMs: r.elapsedMs || 0 })), weakKeys: stats.weakKeys.map(k => k.key), avgAccuracy: stats.avgAccuracy, avgWpm: stats.avgWpm, totalMinutes: stats.totalMinutes };
    const result = await localAI('typingLesson', input, typingAI.controller.signal);
    typingAI.preview = result; typingAI.busy = false; typingAI.controller = null; renderTyping(); notify('Local AI lesson ready for review. Nothing has been saved as a session yet.');
  } catch (e) { typingAI.busy = false; typingAI.error = e.name === 'AbortError' ? 'Generation cancelled.' : (e.message || 'Local AI could not build a lesson.'); typingAI.controller = null; renderTyping(); notify(typingAI.error); }
}
function useTypingPreview() {
  if (!typingAI.preview) return;
  const p = typingAI.preview; const edited = (document.getElementById('typing-preview-edit')?.value || p.text).trim(); if (!edited) { notify('The lesson text is empty.'); return; } const id = uid(); const lesson = { ...p, text: edited, id, createdAt: new Date().toISOString(), source: 'local-ai' };
  state.typingLessons = Array.isArray(state.typingLessons) ? state.typingLessons : []; state.typingLessons.push(lesson);
  typing = { level: 'AI lesson', index: 0, target: edited, started: null, input: '', finished: false, lessonId: id, lessonTitle: p.title };
  typingAI = { busy: false, error: '', preview: null, controller: null }; save(); renderTyping(); $('#typing-input')?.focus();
}
function useSavedTypingLesson(id) {
  const lesson = (state.typingLessons || []).find(l => l.id === id); if (!lesson) return;
  typing = { level: 'AI lesson', index: 0, target: lesson.text, started: null, input: '', finished: false, lessonId: lesson.id, lessonTitle: lesson.title }; renderTyping(); $('#typing-input')?.focus();
}
function discardTypingPreview() { typingAI.preview = null; typingAI.error = ''; renderTyping(); }
function cancelTypingAI() { if (typingAI.controller) typingAI.controller.abort(); }
function drawTyping() {
  const value = typing.input;
  $('#typing-passage').innerHTML = [...typing.target].map((c, i) => `<span class="${i < value.length ? (value[i] === c ? 'correct' : 'incorrect') : i === value.length ? 'next' : ''}">${esc(c)}</span>`).join('');
  const nextChar = typing.target[value.length] || '';
  const info = describeTargetKey(nextChar);
  const fb = $('#typing-finger-bar');
  if (fb) fb.innerHTML = typing.finished ? 'Drill complete!' : info ? `Next key: <strong>${esc(info.finger)}</strong>` : 'Complete';
  if (showTypingKeyboard) {
    const kbdWrap = $('#typing-kbd-wrap');
    const activeLvl = getTypingLevel(typing.levelId || typing.level);
    if (kbdWrap) kbdWrap.innerHTML = typingKeyboardHTML(nextChar, activeLvl?.keys);
  }
  if (typing.started) {
    const elapsed = (typing.finished && typing.elapsedMs) ? typing.elapsedMs : (Date.now() - typing.started);
    const score = typingScore(typing.target, value, elapsed);
    $('#typing-live').textContent = `${score.wpm} WPM · ${score.accuracy}% · ${formatTypingClock(elapsed)}`;
  }
}
function renderProjects() { main.innerHTML = heading('Build something you can show', 'Your projects, moving forward.', 'Keep internship deliverables, experiments, and what you learned together.', button(`${icon('plus')} Add project`, 'new-project', true)) + `${state.projects.length ? state.projects.map(p => `<section class="panel project-card"><div class="section-head"><h2>${esc(p.title)}</h2><span class="pill">${esc(p.status)}</span></div><small>${p.due ? 'Due ' + dateLabel(p.due) : 'No deadline set'}</small><p>${esc(p.note || 'Add an objective, result, or next step.')}</p><div class="project-actions"><select class="input" data-project-status="${p.id}" aria-label="Project status">${['Planned', 'In progress', 'Done'].map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="text-btn" data-action="edit-project" data-id="${p.id}">Edit details</button></div></section>`).join('') : '<section class="panel empty"><h2>Start with your internship.</h2><p>Add your first Vulance training objective or project.<br>Record what you built, how you tested it, and what you learned.</p></section>'}`; }
function projectModal(id) { const p = state.projects.find(p => p.id === id); modal(p ? 'Edit project' : 'A new project', `<form id="project-form" data-id="${p?.id || ''}"><label class="field">Project name<input class="input" name="title" maxlength="150" value="${esc(p?.title || '')}" required placeholder="Vulance — first ML project"></label><label class="field">Due date<input class="input" type="date" name="due" value="${p?.due || ''}"></label><label class="field">Objective, evidence & next step<textarea class="input" name="note" rows="5" maxlength="10000" placeholder="What will you build? How will you know it works?">${esc(p?.note || '')}</textarea></label><div class="dialog-actions"><button class="btn btn-primary">Save project</button></div></form>`); }
function renderCalendar() {
  const [yr, mo] = calendarMonth.split('-').map(Number);
  const first = new Date(yr, mo - 1, 1), monthName = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const startOffset = (first.getDay() + 6) % 7, daysInMonth = new Date(yr, mo, 0).getDate();
  const prevDays = new Date(yr, mo - 1, 0).getDate(), cells = [];
  for (let i = startOffset - 1; i >= 0; i--) { const d = new Date(yr, mo - 2, prevDays - i); cells.push({ key: dayKey(d), num: prevDays - i, outside: true }); }
  for (let d = 1; d <= daysInMonth; d++) { const dt = new Date(yr, mo - 1, d); cells.push({ key: dayKey(dt), num: d, outside: false }); }
  while (cells.length % 7 !== 0) { const idx = cells.length - startOffset - daysInMonth + 1; const dt = new Date(yr, mo, idx); cells.push({ key: dayKey(dt), num: dt.getDate(), outside: true }); }
  const events = state.events || [], dayEvents = events.filter(e => e.date === selectedDate).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  const dayTasks = (state.days[selectedDate]?.planned ? state.days[selectedDate].tasks : []) || [];
  const isPastCal = selectedDate < currentDate;
  const shownCalTasks = isPastCal ? dayTasks.filter(t => t.done) : dayTasks;
  main.innerHTML = heading('Calendar', monthName, 'View your monthly schedule, add events or deadlines, and jump to any day.') + `<div class="view-tools">${button('← Prev', 'cal-prev')}${button('Today', 'cal-today')}${button('Next →', 'cal-next')}<small>Gold = events · Green = tasks · Blue = books</small></div><section class="panel"><div class="cal-head"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div><div class="cal-grid">${cells.map(c => { const hasTask = !!state.days[c.key]?.tasks?.length, evCount = events.filter(e => e.date === c.key).length, hasBook = (state.books || []).some(b => b.completedDate === c.key); return `<button type="button" class="cal-cell${c.outside ? ' outside' : ''}${c.key === currentDate ? ' today' : ''}${c.key === selectedDate ? ' selected' : ''}" data-action="cal-select" data-date="${c.key}"><span>${c.num}</span><span class="cal-dots">${evCount ? '<i class="cal-dot ev"></i>'.repeat(Math.min(3, evCount)) : ''}${hasTask ? '<i class="cal-dot"></i>' : ''}${hasBook ? '<i class="cal-dot bk"></i>' : ''}</span></button>`; }).join('')}</div></section><div class="split"><section class="panel"><div class="section-head"><h3>${esc(dateLabel(selectedDate))}</h3>${button(isPastCal ? 'View day plan' : 'Open day plan', 'open-day-plan')}</div>${dayEvents.length ? dayEvents.map(ev => `<div class="skill-row"><div><strong>${esc(ev.title)}</strong><div class="tiny muted">${ev.time ? esc(ev.time) + ' · ' : ''}${esc(ev.category || 'Event')}${ev.notes ? ' — ' + esc(ev.notes) : ''}</div></div><button class="text-btn" data-action="delete-calendar-event" data-id="${ev.id}">Remove</button></div>`).join('') : '<p class="tiny muted">No events on this date yet.</p>'}${shownCalTasks.length ? `<h4 style="margin-top:18px">${isPastCal ? 'Completed tasks' : 'Planned tasks'}</h4>` + shownCalTasks.map(t => `<div class="skill-row"><span>${t.done ? '✓ ' : ''}${esc(t.title)}</span><small>${esc(t.start)}–${esc(t.end)}</small></div>`).join('') : isPastCal ? '<p class="tiny muted" style="margin-top:14px">No completed tasks recorded on this day.</p>' : ''}</section><section class="panel"><h3>Add event or deadline</h3><form id="calendar-event-form"><label class="field">Event title<input class="input" name="title" maxlength="180" required placeholder="e.g. Exam, Doctor, Assignment due"></label><div class="two-fields"><label class="field">Date<input class="input" type="date" name="date" required value="${selectedDate}"></label><label class="field">Time (optional)<input class="input" type="time" name="time"></label></div><label class="field">Type<select class="input" name="category"><option>Event</option><option>Deadline</option><option>Exam</option><option>Appointment</option><option>Personal</option></select></label><label class="field">Notes (optional)<textarea class="input" name="notes" rows="2" maxlength="5000" placeholder="Location, link, or reminder…"></textarea></label><button class="btn btn-primary">Save event</button></form></section></div>`;
}
function speedOrpHtml(chunkText) {
  const parts = chunkText.split(/\s+/).filter(Boolean);
  if (parts.length !== 1) return esc(chunkText);
  const w = parts[0], idx = w.length <= 1 ? 0 : w.length <= 5 ? 1 : w.length <= 9 ? 2 : 3;
  return `${esc(w.slice(0, idx))}<span class="rsvp-orp">${esc(w[idx] || '')}</span>${esc(w.slice(idx + 1))}`;
}
function speedDraw() {
  const box = $('#rsvp-word'), prog = $('#rsvp-progress'), meta = $('#rsvp-meta'), playBtn = $('#rsvp-play-btn');
  if (!box) return;
  const words = speed.words, total = words.length;
  const slice = words.slice(speed.index, speed.index + speed.chunk).join(' ') || 'Done';
  box.className = `rsvp-word${speed.font === 'lg' ? ' lg' : speed.font === 'xl' ? ' xl' : ''}`;
  box.innerHTML = speedOrpHtml(slice);
  const pct = total ? Math.min(100, Math.round(speed.index / total * 100)) : 0;
  if (prog) prog.style.width = pct + '%';
  const remainWords = Math.max(0, total - speed.index), secs = Math.ceil(remainWords / (speed.wpm / 60));
  if (meta) meta.textContent = `${Math.min(speed.index + 1, total)} / ${total} words · ${speed.wpm} WPM · ~${secs >= 60 ? Math.floor(secs / 60) + 'm ' + (secs % 60) + 's' : secs + 's'} left`;
  if (playBtn) playBtn.innerHTML = speed.playing ? `${icon('pause')} Pause` : `${icon('play')} Play`;
}
function speedTick() {
  if (!speed.playing) return;
  const current = speed.words.slice(speed.index, speed.index + speed.chunk).join(' ');
  const baseMs = (60000 / speed.wpm) * speed.chunk;
  const pauseMul = speed.smartPause && /[.!?]["')\]]*$/.test(current) ? 1.6 : speed.smartPause && /[,;:]["')\]]*$/.test(current) ? 1.25 : 1;
  speed.timer = setTimeout(() => {
    if (!speed.playing) return;
    if (speed.index + speed.chunk >= speed.words.length) {
      stopSpeed(); speed.index = 0;
      state.speedStats ||= []; state.speedStats.push({ date: dayKey(), words: speed.words.length, wpm: speed.wpm });
      if (speed.activeId) { const item = (state.speedLibrary || []).find(x => x.id === speed.activeId); if (item) item.pos = 0; }
      save(); speedDraw(); notify(`Finished ${speed.words.length} words at ${speed.wpm} WPM!`); return;
    }
    speed.index += speed.chunk;
    if (speed.activeId) { const item = (state.speedLibrary || []).find(x => x.id === speed.activeId); if (item) item.pos = speed.index; }
    speedDraw(); speedTick();
  }, Math.max(40, Math.round(baseMs * pauseMul)));
}
function speedToggle() {
  if (!speed.words.length) { notify('Paste or load text first.'); return; }
  if (speed.playing) { stopSpeed(); if (speed.activeId) { const item = (state.speedLibrary || []).find(x => x.id === speed.activeId); if (item) { item.pos = speed.index; save(); } } speedDraw(); return; }
  if (speed.index >= speed.words.length) speed.index = 0;
  speed.playing = true; speedDraw(); speedTick();
}
function openChatGPTSpeedModal() {
  modal('Get a passage from ChatGPT', `<p class="tiny muted">1. Enter a topic, book summary, or article idea and tap <b>Copy prompt & open ChatGPT</b>.<br>2. Paste ChatGPT’s reply below to load it into the Speed Reader.</p><div class="two-fields"><label class="field">Topic or book<input class="input" id="cgpt-speed-topic" placeholder="e.g. Stoicism, Deep Work summary, Quantum basics"></label><label class="field">Word count<input class="input" id="cgpt-speed-words" type="number" min="50" max="2000" value="300"></label></div><div class="dialog-actions" style="justify-content:flex-start;margin-top:10px">${hasConfiguredAI() ? button('Generate with AI', 'ai-gen-speed', true) : ''}${button('Copy prompt & open ChatGPT', 'copy-chatgpt-speed', !hasConfiguredAI())}</div><form id="chatgpt-speed-form" style="margin-top:18px"><label class="field">Paste ChatGPT passage here<textarea class="input" name="text" rows="5" required placeholder="Paste the generated text here…"></textarea></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions"><button class="btn btn-primary">Load into Speed Reader</button></div></form>`);
}
function renderSpeedReader() {
  const lib = state.speedLibrary || [], stats = state.speedStats || [];
  main.innerHTML = heading('Learn · Focus · Absorb', 'Speed reading', 'Train away subvocalization and re-reading with a single focal-spot RSVP reader.') + `<div class="view-tools"><span class="pill">${stats.length} sessions completed</span>${button('Ask ChatGPT for passage', 'chatgpt-speed', true)}<small>Space: Play/Pause · R: Restart · ←/→: Step</small></div><section class="panel"><div class="rsvp-stage" data-action="speed-toggle"><div class="rsvp-word" id="rsvp-word"></div></div><div class="progress-track"><div class="progress-fill" id="rsvp-progress" style="width:0%"></div></div><p class="tiny muted" id="rsvp-meta" style="text-align:center;margin-top:10px"></p><div class="rsvp-controls">${button('← Back 5', 'speed-back')}<button class="btn btn-primary" id="rsvp-play-btn" data-action="speed-toggle">${icon('play')} Play</button>${button('Forward 5 →', 'speed-fwd')}${button('Restart', 'speed-restart')}</div><div class="rsvp-speed-bar"><div class="rsvp-speed-btns">${button('-100', 'speed-wpm', false, 'data-delta="-100"')}${button('-10', 'speed-wpm', false, 'data-delta="-10"')}<strong id="rsvp-wpm-val">${speed.wpm} WPM</strong>${button('+10', 'speed-wpm', false, 'data-delta="10"')}${button('+100', 'speed-wpm', false, 'data-delta="100"')}</div><input type="range" id="rsvp-wpm-slider" min="100" max="1000" step="10" value="${speed.wpm}" aria-label="Reading speed WPM" style="flex:1;min-width:140px"></div><div class="view-tools" style="margin-top:14px;margin-bottom:0"><label class="tiny">Words/flash <select class="input" id="rsvp-chunk">${[1, 2, 3].map(n => `<option value="${n}" ${speed.chunk === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="tiny">Size <select class="input" id="rsvp-font">${[['normal', 'Normal'], ['lg', 'Large'], ['xl', 'XL']].map(([v, l]) => `<option value="${v}" ${speed.font === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="tiny"><input type="checkbox" id="rsvp-smart-pause" ${speed.smartPause ? 'checked' : ''}> Pause on punctuation</label></div></section><div class="split"><section class="panel"><h3>Paste or edit text</h3><form id="speed-text-form"><label class="field">Your reading text<textarea class="input" name="text" rows="5" maxlength="100000" placeholder="Paste any article, book excerpt, or notes here…">${esc(speed.text)}</textarea></label><div style="margin:-8px 0 12px">${button('Clear', 'speed-clear')}</div><div class="two-fields"><label class="field">Title (to save in library)<input class="input" name="title" maxlength="160" placeholder="e.g. Atomic Habits Ch. 1"></label></div><div class="admin-actions"><button class="btn btn-primary" type="submit">Load text</button>${button('Save to library', 'speed-save')}</div></form></section><section class="panel"><h3>Saved reading library</h3>${lib.length ? lib.map(item => `<div class="skill-row"><div><strong>${esc(item.title)}</strong><div class="tiny muted">${item.text.trim().split(/\s+/).length} words${item.pos ? ` · saved at word ${item.pos + 1}` : ''}</div></div><div class="admin-actions"><button class="text-btn" data-action="speed-load" data-id="${item.id}">Read</button><button class="text-btn" data-action="speed-del" data-id="${item.id}">Remove</button></div></div>`).join('') : '<p class="tiny muted">Save pasted passages or ChatGPT summaries here to resume across devices.</p>'}</section></div>`;
  speedDraw();
}
function renderBooks() { const books = state.books || []; main.innerHTML = heading('Your reading log', 'Books you have completed.', 'Record each book you finish and keep a short summary in your own words.') + `<section class="panel"><h2>Add a completed book</h2><form id="book-form"><label class="field">Book title<input class="input" name="title" maxlength="180" required placeholder="e.g. Deep Work"></label><div class="two-fields"><label class="field">Author (optional)<input class="input" name="author" maxlength="120" placeholder="e.g. Cal Newport"></label><label class="field">Date completed<input class="input" type="date" name="completedDate" value="${dayKey()}"></label></div><label class="field">Summary<textarea class="input" name="summary" rows="4" maxlength="20000" placeholder="What stood out? Key ideas, takeaways, or why it mattered…"></textarea></label><button class="btn btn-primary">Save completed book</button></form></section>${books.length ? books.map(b => `<section class="panel project-card"><div class="section-head"><h2>${esc(b.title)}</h2><span class="pill">Completed${b.completedDate ? ' · ' + dateLabel(b.completedDate) : ''}</span></div>${b.author ? `<small>${esc(b.author)}</small>` : ''}<p>${esc(b.summary || 'No summary added yet.')}</p><div class="project-actions"><button class="text-btn" data-action="edit-book" data-id="${b.id}">Edit summary & details</button><button class="text-btn" data-action="delete-book" data-id="${b.id}">Remove</button></div></section>`).join('') : '<section class="panel empty"><h2>Your bookshelf is ready.</h2><p>Add the first book you finished above, along with a short summary to remember it by.</p></section>'}`; }
function bookModal(id) { const b = (state.books || []).find(b => b.id === id); if (!b) return; modal('Edit completed book', `<form id="edit-book-form" data-id="${b.id}"><label class="field">Book title<input class="input" name="title" maxlength="180" value="${esc(b.title)}" required></label><div class="two-fields"><label class="field">Author (optional)<input class="input" name="author" maxlength="120" value="${esc(b.author || '')}"></label><label class="field">Date completed<input class="input" type="date" name="completedDate" value="${esc(b.completedDate || '')}"></label></div><label class="field">Summary<textarea class="input" name="summary" rows="5" maxlength="20000" placeholder="Key ideas, takeaways, or reflections…">${esc(b.summary || '')}</textarea></label><div class="dialog-actions"><button class="btn btn-primary">Save changes</button></div></form>`); }
function renderJourney() { main.innerHTML = heading('Your longer-term direction', 'Make room for Germany.', 'Target arrival: September 2027. Verify each programme’s own requirements and deadlines.') + `<section class="panel"><h2>From preparation to application</h2><p class="panel-lead">A planning checklist, not a verified university shortlist. Official sources help you make the next decision.</p><div class="steps">${milestones.map(m => `<div class="step"><input type="checkbox" data-milestone="${m.id}" id="milestone-${m.id}" ${state.journey[m.id] ? 'checked' : ''}><div><label for="milestone-${m.id}"><h3>${esc(m.title)}</h3></label><p>${esc(m.detail)}</p><small>${esc(m.timing)} · <a href="${m.url}" target="_blank" rel="noopener noreferrer">Official source ↗</a></small></div></div>`).join('')}</div></section>`; }
function demonstrated() { return courses.flatMap(c => c.lessons.filter(l => state.lessons[c.id + '/' + l.id]).map(l => ({ skill: l.skill, evidence: state.lessons[c.id + '/' + l.id].evidence, date: state.lessons[c.id + '/' + l.id].date }))); }
function baserenderProfile() { const skills = demonstrated(); main.innerHTML = heading('Your personal profile', 'Let your work speak.', 'Practice checks and project evidence are recorded separately. Review claims before sharing.') + `<section class="panel"><div class="profile-heading"><div class="avatar">${esc(initials(state.settings.name || 'Steady User'))}</div><div><h2>${esc(state.settings.name || 'Your profile')}</h2><small>${esc(state.settings.bio || 'Personal learning & daily commitments')}</small></div></div><div class="view-tools">${button('Download resume draft', 'resume')}${button('Draft a learning post', 'linkedin')}${hasConfiguredAI() ? `<button class="btn" data-nav="coach">${isWebHost ? 'Local AI coach' : 'AI coach'}</button>` : ''}</div><h3>Practice checks with explanations</h3>${skills.length ? skills.map(s => `<div class="skill-row"><span>${esc(s.skill)}</span><small>${s.date}</small></div>`).join('') : '<p class="tiny muted">Your first completed lesson check will appear here. These are practice records, not certifications.</p>'}<h3 style="margin-top:28px">Completed projects</h3>${state.projects.filter(p => p.status === 'Done').map(p => `<div class="skill-row"><span>${esc(p.title)}</span><span class="pill">Project completed</span></div>`).join('') || '<p class="tiny muted">Finish a project and record its evidence to build your portfolio.</p>'}</section>`; }
function baserenderAdmin() {
  const native = !!window.webkit?.messageHandlers?.enableReminders, hidden = state.settings.hiddenSections || [];
  const aiCfg = getAIConfig(), aiProv = aiCfg.provider || (isWebHost ? 'ollama-local' : 'none');
  const religionOpts = [['', 'Select'], ['Muslim', 'Muslim'], ['Hindu', 'Hindu'], ['Christian', 'Christian'], ['Sikh', 'Sikh'], ['Buddhist', 'Buddhist'], ['Jewish', 'Jewish'], ['Other', 'Other'], ['Prefer not to say', 'Prefer not to say']].map(([v, label]) => `<option value="${v}" ${(state.settings.religion || '') === v ? 'selected' : ''}>${label}</option>`).join('');
  const accentPresets = [['sage', '#b7e4d1'], ['ocean', '#9bd0ff'], ['amber', '#f1c67f'], ['violet', '#cbb8ff'], ['rose', '#f3b8c8'], ['slate', '#cfd9df'], ['teal', '#6ee7b7'], ['coral', '#fda488'], ['indigo', '#a5b4fc'], ['emerald', '#86efac'], ['crimson', '#fca5a5'], ['gold', '#fde047']];
  const curAccent = state.settings.accent || 'sage';
  const customHex = /^#[0-9a-f]{6}$/i.test(curAccent) ? curAccent : '#b7e4d1';
  const appearanceFields = `<div class="field"><span>UI color</span><div class="swatch-row">${accentPresets.map(([v, hex]) => `<button type="button" class="color-block" data-action="pick-accent" data-accent="${v}" aria-label="${v}" aria-pressed="${curAccent === v}" style="background:${hex}"></button>`).join('')}<button type="button" class="color-picker-chip" data-action="open-custom-color" aria-label="Pick custom UI color"><span class="color-picker-dot" style="background:${customHex}"></span><span>Custom</span></button></div></div><div class="field"><span>App icon</span><div class="swatch-row">${[['default', 'linear-gradient(135deg,#2c4c48,#3d695e)'], ['ocean', 'linear-gradient(135deg,#1d3d5c,#2e6896)'], ['amber', 'linear-gradient(135deg,#4f3b1e,#8b6327)'], ['minimal', 'linear-gradient(135deg,#1f2428,#363e45)']].map(([v, bg]) => `<button type="button" class="icon-choice" data-action="pick-icon" data-icon="${v}" aria-label="${v} icon" aria-pressed="${(state.settings.appIcon || 'default') === v}" style="background:${bg}"><span class="stones"><i></i><i></i></span></button>`).join('')}</div></div><label class="field"><span><input type="checkbox" id="solid-toggle" name="solid" ${state.settings.solid ? 'checked' : ''}> Reduce transparency</span></label>`;
  const viewProfileRows = [['Name', state.settings.name || 'Not set'], ['Gender', state.settings.gender || 'Not set'], ['Religion', state.settings.religion || 'Not set'], ['Date of birth', formatDobDisplay(state.settings.dob) || 'Not set'], ['Phone', state.settings.phone || 'Not set'], ['Bio', state.settings.bio || 'Not set']].map(([k, v]) => `<div class="profile-view-row"><span>${k}</span><strong>${esc(v)}</strong></div>`).join('');
  const profileBody = adminProfileMode === 'edit'
    ? `<form id="admin-preferences"><label class="field">Your name<input class="input" name="name" maxlength="80" required value="${esc(state.settings.name)}"></label><div class="two-fields"><label class="field">Gender<select class="input" name="gender">${[['', 'Select'], ['Prefer not to say', 'Prefer not to say'], ['Female', 'Female'], ['Male', 'Male'], ['Non-binary', 'Non-binary']].map(([v, lbl]) => `<option value="${v}" ${(state.settings.gender || '') === v ? 'selected' : ''}>${lbl}</option>`).join('')}</select></label><label class="field">Religion<select class="input" name="religion">${religionOpts}</select></label></div><div class="two-fields"><label class="field">Date of birth (DD/MM/YYYY)<input class="input" type="text" inputmode="numeric" name="dob" maxlength="10" placeholder="DD/MM/YYYY" value="${esc(formatDobDisplay(state.settings.dob || ''))}"></label><label class="field">Phone number<input class="input" type="tel" name="phone" maxlength="40" value="${esc(state.settings.phone || '')}" placeholder="e.g. +91 98765 43210"></label></div><label class="field">Profile bio (optional)<input class="input" name="bio" maxlength="160" value="${esc(state.settings.bio || '')}" placeholder="e.g. Computer Science · Semester 4"></label>${appearanceFields}<div class="admin-actions"><button type="button" class="btn" data-action="profile-mode" data-mode="view">Cancel</button><button class="btn btn-primary">Save preferences</button></div></form>`
    : `<div class="profile-view-list">${viewProfileRows}</div>${appearanceFields}`;
  const openCard = (id, forceOpen = false) => (forceOpen || openAdminCards.has(id)) ? ' open' : '';
  const profilePanel = `<details class="panel admin-collapse" data-admin-card="profile"${openCard('profile', adminProfileMode === 'edit')}><summary>Profile & appearance</summary><div class="admin-collapse-body">${adminProfileMode === 'view' ? `<div style="margin-bottom:12px"><button type="button" class="btn" data-action="profile-mode" data-mode="edit">Edit profile</button></div>` : ''}${profileBody}</div></details>`;
  const remindersOn = areTaskRemindersEnabled();
  const remindersPanel = `<details class="panel admin-collapse" data-admin-card="reminders"${openCard('reminders')}><summary>Task-start reminders</summary><div class="admin-collapse-body"><p class="tiny muted">Reminders follow saved task times. Editing or completing a task updates its reminder. Your device’s notification settings and Focus mode control how alerts appear.</p>${native ? `<div class="admin-actions"><button class="btn ${remindersOn ? '' : 'btn-primary'}" data-action="toggle-reminders">${remindersOn ? 'Disable notifications' : 'Enable notifications'}</button><button class="btn" data-action="test-reminders">Send test alert</button>${window.webkit?.messageHandlers?.batterySettings ? `<button class="btn" data-action="battery-settings">Disable battery restrictions (HyperOS)</button>` : ''}</div>` : '<p class="tiny muted">Open the installed Steady Mac or Android app to enable system notifications.</p>'}<p class="tiny muted">The next 60 future tasks are scheduled. Save plans on this device to keep notifications current.</p></div></details>`;
  const lockPanel = `<details class="panel admin-collapse" data-admin-card="lock"${openCard('lock')}><summary>Privacy lock</summary><div class="admin-collapse-body"><p class="tiny muted">${state.settings.lockHash ? 'Passcode lock is active for Journal and Backup & settings.' : 'Protect Journal and Backup & settings with a passcode on this device.'}</p>${state.settings.lockHash ? `<div class="admin-actions"><button type="button" class="btn btn-primary" data-action="open-update-lock">Update password</button>${button('Remove lock', 'remove-lock')}</div>` : `<form id="privacy-lock-form"><label class="field">Set passcode${pwField('name="passcode" minlength="4" maxlength="80" required placeholder="At least 4 characters"')}</label><div class="error" id="privacy-lock-error" role="alert"></div><div class="admin-actions"><button class="btn btn-primary">Enable lock</button></div></form>`}</div></details>`;
  const aiPanel = `<details class="panel admin-collapse" data-admin-card="ai"${openCard('ai')}><summary>AI Integration (Optional)</summary><div class="admin-collapse-body"><p class="tiny muted">Connect Ollama (e.g. Qwen on your computer) or your own Gemini / OpenAI / Groq API key to generate plans, subjects, and reading passages directly inside Steady. Keys stay only on this device.</p><form id="ai-config-form"><label class="field">AI provider<select class="input" name="provider">${isWebHost ? `<option value="ollama-local" ${aiProv === 'ollama-local' ? 'selected' : ''}>Local Ollama (this computer)</option>` : `<option value="none" ${aiProv === 'none' ? 'selected' : ''}>Off (use free ChatGPT copy/paste)</option><option value="ollama-lan" ${aiProv === 'ollama-lan' ? 'selected' : ''}>Linked computer Ollama (over Wi-Fi)</option>`}<option value="gemini" ${aiProv === 'gemini' ? 'selected' : ''}>Google Gemini API</option><option value="openai" ${aiProv === 'openai' ? 'selected' : ''}>OpenAI / Groq / Compatible API</option></select></label><label class="field">Model name (optional)<input class="input" name="model" value="${esc(aiCfg.model || '')}" placeholder="e.g. qwen3:4b-instruct-2507-q4_K_M or gemini-2.5-flash"></label><label class="field">API base URL (OpenAI/Groq only)<input class="input" name="baseUrl" value="${esc(aiCfg.baseUrl || '')}" placeholder="https://api.openai.com/v1 or https://api.groq.com/openai/v1"></label><label class="field">API key (Gemini / OpenAI / Groq)<input class="input" type="password" name="apiKey" value="${esc(aiCfg.apiKey || '')}" placeholder="Stored locally on this device only" ${aiProv === 'gemini' || aiProv === 'openai' ? 'required' : ''}></label><div class="error" id="ai-config-error" role="alert"></div><button class="btn btn-primary">Save AI settings</button></form></div></details>`;
  const sectionsPanel = `<details class="panel admin-collapse" data-admin-card="sections"${openCard('sections')}><summary>Manage sidebar sections</summary><div class="admin-collapse-body"><p class="tiny muted">Hide sections you are not using. Your saved records remain available when you show them again.</p><div class="admin-sections">${managedSections.filter(([id]) => id !== 'salah' || isMuslimUser()).map(([id, name]) => `<label><input type="checkbox" data-section="${id}" ${hidden.includes(id) ? '' : 'checked'}> ${name}</label>`).join('')}</div><button class="text-btn" data-action="show-all-sections">Show every section</button></div></details>`;
  const syncPanel = `<details class="panel admin-collapse" data-admin-card="sync"${openCard('sync')}><summary>Link multiple devices</summary><div class="admin-collapse-body">${isWebHost ? `<p class="tiny muted">Keep Steady open on this computer and connect your other devices to the same Wi-Fi. Tap the QR code button to link without a password, or share this URL with the sync password:</p><p><strong id="mac-sync-url">Checking Wi-Fi address…</strong></p><p class="tiny muted" id="mac-sync-status">Checking sync password…</p><form id="host-sync-pin-form"><label class="field">Sync password (for manual URL entry)${pwField('name="pin" minlength="4" maxlength="80" required placeholder="At least 4 characters"')}</label><div class="error" id="host-pin-error" role="alert"></div><div class="admin-actions"><button class="btn btn-primary">Save sync password</button>${button('Sync now', 'sync-now')}${button('New unique link', 'rotate-sync-link')}<button type="button" class="btn icon-only-btn" data-action="show-sync-qr" aria-label="Generate QR code" title="Generate QR code"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM17 17h4v4M14 20h3M20 14v3"/></svg></button><button type="button" class="btn icon-only-btn" data-action="scan-sync-qr" aria-label="Scan QR code" title="Scan QR code"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="4" y1="12" x2="20" y2="12"/></svg></button></div></form>` : `<p class="tiny muted">Scan a QR code to link without a password, or enter your host device’s Steady URL and sync password:</p><form id="sync-url-form"><label class="field">Host Steady URL<input class="input" name="syncUrl" required placeholder="http://192.168.1.x:4173/s/..." value="${esc(localStorage.getItem('steady.syncUrl') || '')}"></label><label class="field">Sync password (required only for manual link)${pwField(`name="syncPin" ${localStorage.getItem('steady.syncQrToken') ? '' : 'required'} placeholder="Enter sync password" value="${esc(localStorage.getItem('steady.syncPin') || '')}"`)}</label><div class="error" id="sync-url-error" role="alert"></div><div class="admin-actions"><button class="btn btn-primary">Save & link</button><button type="button" class="btn icon-only-btn" data-action="scan-sync-qr" aria-label="Scan QR code" title="Scan QR code"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="4" y1="12" x2="20" y2="12"/></svg></button><button type="button" class="btn icon-only-btn" data-action="show-sync-qr" aria-label="Generate QR code" title="Generate QR code"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM17 17h4v4M14 20h3M20 14v3"/></svg></button>${button('Sync now', 'sync-now')}</div></form>`}</div></details>`;
  const backupPanel = `<details class="panel admin-collapse" data-admin-card="backups"${openCard('backups')}><summary>Records & backups</summary><div class="admin-collapse-body"><p class="tiny muted">${Object.keys(state.days).length} saved days · ${Object.keys(state.lessons).length} lesson checks · ${Object.keys(state.roadmaps || {}).length} roadmap stages · ${state.projects.length} projects · ${(state.books || []).length} books</p><div class="admin-actions">${button('Export backup', 'export')}${button('Export encrypted backup', 'export-encrypted')}${button('Restore backup', 'import')}<button type="button" class="btn" data-routine="backups">Manage / delete backups</button>${blocked ? button('Export original stored data', 'export-original') : ''}</div><p class="tiny muted">Importing replaces this app’s records after a review. Keep regular backups of your learning and journal.</p></div></details>`;
  main.innerHTML = heading('Administrator', 'Your app, your preferences.', 'Manage your personal setup, reminders and visible sections. Changes stay on this device.') + `<div class="admin-grid"><div class="admin-col">${profilePanel}${remindersPanel}${lockPanel}${aiPanel}</div><div class="admin-col">${sectionsPanel}${syncPanel}${backupPanel}</div></div>`;
}
function openSettings() { if (state.settings.lockHash && !unlockedThisSession) { requireUnlock(openSettings); return; } modal('Your space, your settings', `<label class="field">Your name<input class="input" id="setting-name" maxlength="80" value="${esc(state.settings.name)}"></label><label class="field"><input type="checkbox" id="setting-solid" ${state.settings.solid ? 'checked' : ''}> Reduce transparency for clearer contrast</label>${button('Save preferences', 'save-settings', true)}<div style="border-top:1px solid #fff3;margin-top:25px;padding-top:20px">${window.webkit?.messageHandlers?.enableReminders ? '<h3>Task reminders</h3><p class="tiny muted">Notify me when a saved task starts. Allow Steady notifications in macOS. Updated plans replace old reminders.</p><button class="btn" type="button" onclick="window.webkit.messageHandlers.enableReminders.postMessage({})">Enable task reminders</button><hr>' : ''}<h3>Keep a copy of your records</h3><p class="tiny muted">Records are saved in this browser, not synced or encrypted by Steady. Clearing browser data removes them. Export regularly and keep journal backups private.</p><div class="dialog-actions" style="justify-content:flex-start">${button('Export backup', 'export')}${button('Export encrypted', 'export-encrypted')}${button('Restore backup', 'import')}</div>${blocked ? button('Export original stored data', 'export-original') : ''}</div><p class="tiny muted" style="margin-top:22px">Open Steady Focus 0.2.app for a floating timer above your other Mac apps. It syncs with this page while the local Steady server is running.</p>`); }
function download(name, content, type) { if (window.webkit?.messageHandlers?.saveFile) { window.webkit.messageHandlers.saveFile.postMessage({ name, content: String(content) }); return; } const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
const taskClock = window.webkit?.messageHandlers?.taskClock;
let displayedSession;
function publishTaskClock() {
  const session = JSON.stringify(state.timer || null);
  if (taskClock && displayedSession !== session) { taskClock.postMessage(state.timer || {}); displayedSession = session; }
}
window.steadyClockAction = action => {
  const timer = state.timer;
  if (!timer) return;
  if (action === 'toggle') { pauseFocus(); return; }
  if (action === 'finish') { finishFocus(); tickTimer(); return; }
  if (action === 'reset') { timer.remaining = timer.total ?? timer.remaining; timer.running = false; timer.endAt = 0; }
  else if (action === 'end') state.timer = null;
  else return;
  save(); tickTimer();
};
function openFocus(id) {
  let timer = state.timer; const task = day().tasks.find(t => t.id === id); if (id && task && (!timer || timer.taskId !== id || timer.day !== selectedDate)) { if (timer && !(taskClock && timer.taskId.startsWith('native-'))) { notify('Finish the current focus session before starting another.'); if (!taskClock) showFocus(); return; } timer = state.timer = { taskId: id, day: selectedDate, title: task.title, total: duration(task) * 60000, remaining: duration(task) * 60000, endAt: 0, running: false }; save(); } if (!state.timer) return;
  if (taskClock) {
    if (!timer.running && timer.remaining > 0) { timer.endAt = Date.now() + timer.remaining; timer.running = true; save(); }
    tickTimer(); return;
  }
  showFocus();
}
function timerRemaining() { const t = state.timer; return t ? Math.max(0, t.running ? t.endAt - Date.now() : t.remaining) : 0; }
function showFocus() { const t = state.timer; if (!t) return; modal(t.title, `<p class="focus-message">One task. Your attention. A little progress.</p><div class="focus-time" id="modal-time"></div><p class="focus-message" id="timer-status"></p><div class="dialog-actions" style="justify-content:center">${button(t.running ? 'Pause' : 'Start focus', 'pause-focus', true)}${button('Finish & reflect', 'finish-focus')}</div><button class="text-btn" data-action="discard-focus">End without completing task</button>`); tickTimer(); }
function pauseFocus() { const t = state.timer; if (!t) return; if (t.running) { t.remaining = timerRemaining(); t.running = false; } else if (t.remaining > 0) { t.endAt = Date.now() + t.remaining; t.running = true; } save(); if (dialog.open && $('#modal-time')) showFocus(); tickTimer(); }
function tickTimer() { const t = state.timer; publishTaskClock(); $('#focus-dock').hidden = !!taskClock || !t; if (!t) return; const remain = timerRemaining(); if (t.running && remain === 0) { t.running = false; t.remaining = 0; save(); notify('Your focus time is complete. Record what you learned.'); } const seconds = Math.ceil(remain / 1000), text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; $('#dock-title').textContent = t.title; $('#dock-time').textContent = text; if ($('#modal-time')) { $('#modal-time').textContent = text; $('#timer-status').textContent = remain === 0 ? 'Time to reflect.' : t.running ? 'Your focus session is running.' : 'Ready when you are.'; } $('#focus-dock [data-action=pause-focus]').setAttribute('aria-label', t.running ? 'Pause focus' : 'Resume focus'); }
function finishFocus() { const t = state.timer; if (!t) return; t.remaining = timerRemaining(); t.running = false; save(); modal('What did you learn or finish?', `<p class="tiny muted">${esc(t.title)}</p><form id="focus-reflection"><label class="field">A short reflection<textarea class="input" name="note" rows="4" maxlength="10000" required placeholder="What can you explain or do better now?"></textarea></label>${day(t.day).tasks.some(task => task.id === t.taskId) ? '<label class="field"><input type="checkbox" name="complete" checked> Mark this task complete</label>' : '<p class="tiny muted">This free focus session will be saved to your daily learning log.</p>'}<button class="btn btn-primary">Save & return to my day</button></form>`); }
const actions = {
  'pick-accent': b => { state.settings.accent = b.dataset.accent || 'sage'; applyAccentTheme(state.settings.accent); if (save()) { render(); notify('UI color updated.'); } }, 'open-custom-color': () => openCustomColorModal(), 'profile-mode': b => { adminProfileMode = b.dataset.mode === 'edit' ? 'edit' : 'view'; renderAdmin(); }, 'pick-icon': b => { const ic = b.dataset.icon || 'default'; state.settings.appIcon = ic; if (save()) { window.webkit?.messageHandlers?.appIcon?.postMessage(ic); render(); notify('App icon updated.'); } }, 'toggle-theme': () => $('#theme-toggle')?.click(), 'cal-prev': () => { const [y, m] = calendarMonth.split('-').map(Number); const d = new Date(y, m - 2, 1); calendarMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; renderCalendar(); }, 'cal-next': () => { const [y, m] = calendarMonth.split('-').map(Number); const d = new Date(y, m, 1); calendarMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; renderCalendar(); }, 'cal-today': () => { selectedDate = currentDate; calendarMonth = currentDate.slice(0, 7); renderCalendar(); }, 'cal-select': b => { selectedDate = b.dataset.date; calendarMonth = selectedDate.slice(0, 7); renderCalendar(); }, 'open-day-plan': () => { view = 'today'; editing = false; render(); }, 'delete-calendar-event': b => { state.events = (state.events || []).filter(e => e.id !== b.dataset.id); if (save()) { renderCalendar(); notify('Event removed.'); } }, 'toggle-reminders': () => {
    if (areTaskRemindersEnabled()) {
      localStorage.setItem('steady.taskRemindersDisabled', '1');
      window.webkit?.messageHandlers?.disableReminders?.postMessage({});
      renderAdmin();
      notify('Task notifications disabled on this device.');
    } else {
      localStorage.removeItem('steady.taskRemindersDisabled');
      window.webkit?.messageHandlers?.enableReminders?.postMessage({});
      syncDeviceTaskReminders(true);
      renderAdmin();
      if (!window.SteadyAndroid) notify('Task notifications enabled.');
    }
  }, 'enable-reminders': () => { localStorage.removeItem('steady.taskRemindersDisabled'); window.webkit?.messageHandlers?.enableReminders?.postMessage({}); syncDeviceTaskReminders(true); if (view === 'admin') renderAdmin(); if (!window.SteadyAndroid) notify('Notifications enabled.'); }, 'battery-settings': () => window.webkit?.messageHandlers?.batterySettings?.postMessage({}), 'chatgpt-plan': () => openChatGPTPlanModal(), 'ai-gen-plan': async b => { const f = $('#chatgpt-plan-form'); setFormError(f, ''); b.disabled = true; const prev = b.textContent; b.textContent = 'Generating…'; try { const start = $('#cgpt-start')?.value || '09:00', end = $('#cgpt-end')?.value || '21:00', priorities = ($('#cgpt-priorities')?.value || '').trim() || 'Study, reading, and personal goals'; const prompt = `Create a realistic daily schedule between ${start} and ${end} for these priorities: ${priorities}.\nLeave 5-15 minute breaks between tasks. Return ONLY valid JSON (no extra text) in this exact format:\n{"tasks":[{"title":"Short task name","start":"09:00","end":"09:45"}]}`; const reply = await callConfiguredAI(prompt); const ta = $('#chatgpt-plan-form [name="reply"]'); if (ta) ta.value = reply; notify('Generated! Tap Import tasks into Today.'); } catch (e) { setFormError(f, e.message || 'AI generation failed.'); } finally { b.disabled = false; b.textContent = prev; } }, 'ai-gen-subject': async b => { const f = $('#chatgpt-subject-form'); setFormError(f, ''); b.disabled = true; const prev = b.textContent; b.textContent = 'Generating…'; try { const subj = ($('#cgpt-subject')?.value || '').trim() || 'General Study'; const prompt = `Create a structured learning pathway for "${subj}". Return ONLY valid JSON (no extra text) in this exact format:\n{"name":"${subj}","description":"2-sentence overview of what this covers","resourceUrl":"https://... (a real, well-known free learning resource URL)","topics":[{"title":"Topic 1","notes":"Key concepts and what to practise"},{"title":"Topic 2","notes":"Key concepts and what to practise"}]}\nInclude 5-8 progressive topics.`; const reply = await callConfiguredAI(prompt); const ta = $('#chatgpt-subject-form [name="reply"]'); if (ta) ta.value = reply; notify('Generated! Tap Add subject to Learning.'); } catch (e) { setFormError(f, e.message || 'AI generation failed.'); } finally { b.disabled = false; b.textContent = prev; } }, 'ai-gen-speed': async b => { const f = $('#chatgpt-speed-form'); setFormError(f, ''); b.disabled = true; const prev = b.textContent; b.textContent = 'Generating…'; try { const topic = ($('#cgpt-speed-topic')?.value || '').trim() || 'a focused study topic', wc = Number($('#cgpt-speed-words')?.value || 300); const prompt = `Write a clear, engaging ${wc}-word summary/lesson on "${topic}" with no bullet lists or markdown formatting—just smooth paragraphs suitable for speed reading.`; const reply = await callConfiguredAI(prompt); const ta = $('#chatgpt-speed-form [name="text"]'); if (ta) ta.value = reply; notify('Generated! Tap Load into Speed Reader.'); } catch (e) { setFormError(f, e.message || 'AI generation failed.'); } finally { b.disabled = false; b.textContent = prev; } }, 'copy-chatgpt-plan': () => { const start = $('#cgpt-start')?.value || '09:00', end = $('#cgpt-end')?.value || '21:00', priorities = ($('#cgpt-priorities')?.value || '').trim() || 'Study, reading, and personal goals'; const prompt = `Create a realistic daily schedule between ${start} and ${end} for these priorities: ${priorities}.\nLeave 5-15 minute breaks between tasks. Return ONLY valid JSON (no extra text) in this exact format:\n{"tasks":[{"title":"Short task name","start":"09:00","end":"09:45"}]}`; navigator.clipboard?.writeText(prompt).catch(() => { }); window.open('https://chatgpt.com/', '_blank', 'noopener'); notify('Prompt copied! Paste it in ChatGPT, then paste the reply below.'); }, 'chatgpt-subject': () => openChatGPTSubjectModal(), 'copy-chatgpt-subject': () => { const subj = ($('#cgpt-subject')?.value || '').trim() || 'General Study'; const prompt = `Create a structured learning pathway for "${subj}". Return ONLY valid JSON (no extra text) in this exact format:\n{"name":"${subj}","description":"2-sentence overview of what this covers","resourceUrl":"https://... (a real, well-known free learning resource URL)","topics":[{"title":"Topic 1","notes":"Key concepts and what to practise"},{"title":"Topic 2","notes":"Key concepts and what to practise"}]}\nInclude 5-8 progressive topics.`; navigator.clipboard?.writeText(prompt).catch(() => { }); window.open('https://chatgpt.com/', '_blank', 'noopener'); notify('Prompt copied! Paste it in ChatGPT, then paste the reply below.'); }, 'close': close, 'test-reminders': () => window.webkit?.messageHandlers?.testReminders?.postMessage({}), 'disable-reminders': () => window.webkit?.messageHandlers?.disableReminders?.postMessage({}), 'show-all-sections': () => { state.settings.hiddenSections = []; if (save()) render(); }, 'settings': openSettings, 'open-app-drawer': () => openAppDrawer(), 'drawer-nav': b => { close(); setView(b.dataset.target); }, 'open-calendar': () => { view = 'calendar'; render(); }, 'plan-today': () => { selectedDate = dayKey(); editing = false; render(); }, 'add-task': () => addTask(), 'suggest': b => addTask(b.dataset.title, b.dataset.category), 'commit': commit, 'edit-plan': () => { if (selectedDate < dayKey()) { notify('Past plans cannot be edited.'); return; } editing = true; renderPlanner(); }, 'repeat-plan': showRepeatPlan, 'cancel-plan': () => { editing = false; renderDashboard(); }, 'delete-entire-plan': () => { modal('Delete entire plan?', `<p class="tiny muted">Remove all planned tasks for ${esc(dateLabel(selectedDate))}?</p><div class="dialog-actions">${button('Cancel', 'close')}<button type="button" class="btn danger-btn" data-action="confirm-delete-entire-plan">Delete plan</button></div>`); }, 'confirm-delete-entire-plan': () => { day().tasks = []; day().planned = false; if (save()) { try { localStorage.removeItem('steady.draft.' + selectedDate); } catch { } editing = false; close(); render(); notify('Plan deleted.'); } },
  'remove-task': b => { readPlannerRows(); const t = draft.find(t => t.id === b.dataset.id); if (t?.done && !confirm('Remove this completed task from this day? Its completion will no longer count in progress.')) return; draft = draft.filter(t => t.id !== b.dataset.id); if (!draft.length) draft = [newTask()]; saveDraft(); renderRows(); },
  'copy-previous': () => { const prior = Object.keys(state.days).filter(k => k < selectedDate && state.days[k].planned).sort().at(-1); if (!prior) { notify('No earlier saved plan yet. Start with a few tasks today.'); return; } if (draft.some(t => t.title.trim()) && !confirm('Replace this draft with your last saved plan?')) return; draft = state.days[prior].tasks.map(t => ({ ...t, id: uid(), done: false, note: '' })); saveDraft(); renderRows(); notify('Previous plan copied. Adjust it for today.'); },
  'journal': () => setView('journal'), 'journal-pdf': () => exportJournalPdf(), 'notification-start': b => { close(); openFocus(b.dataset.id); }, 'focus': b => openFocus(b.dataset.id), 'open-focus': () => openFocus(), 'pause-focus': pauseFocus, 'finish-focus': finishFocus, 'discard-focus': () => { state.timer = null; save(); close(); tickTimer(); notify('Focus ended. Your task remains unchanged.'); },
  'salah-notifications': async () => {
    if (state.settings.salahNotifications) { state.settings.salahNotifications = false; save(); renderSalah(); notify('Salah reminders turned off.'); return; }
    const bridge = window.webkit?.messageHandlers?.enableSalah;
    if (bridge) { bridge.postMessage({}); return; }
    if ('Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { }
    }
    state.settings.salahNotifications = true;
    save(); refreshSalahSchedule(); renderSalah();
    notify('Salah reminders enabled. You will be alerted when each prayer time starts.');
  },
  'preview-azan': () => { const bridge = window.webkit?.messageHandlers?.previewAzan; if (bridge) bridge.postMessage({}); else { const started = playAzanChime(); notify(started ? 'Playing azan alert chime…' : 'Azan preview stopped.'); } },
  'prayer-toggle': b => { const p = b.dataset.prayer; day().prayers[p] = day().prayers[p] === 'prayed' ? 'unrecorded' : 'prayed'; save(); renderDashboard(); }, 'refresh-prayers': b => fetchPrayers(false, b), 'prayer-settings': prayerSettings, 'manual-prayers': manualPrayers,
  'save-prayer-settings': () => { const stName = $('#prayer-state')?.value || 'Gujarat, India'; const stEntry = salahLocations.find(s => s.state === stName) || salahLocations[0]; const city = $('#prayer-city')?.value || stEntry.cities[0]; state.settings.salahState = stEntry.state; state.settings.salahCity = city; state.settings.salahCountry = cityCountryOverrides[city] || stEntry.country; state.settings.salahSchool = $('#prayer-school')?.value === '0' ? '0' : '1'; state.settings.method = $('#prayer-method').value; state.settings.prayersOnline = $('#prayer-online').checked; salahLastFailKey = ''; salahAutoFetching = false; save(); close(); if (state.settings.prayersOnline) { fetchPrayers(); } else { if (view === 'salah') renderSalah(); notify('Prayer settings saved.'); } },
  'all-courses': () => { activeCourse = null; activeRoadmap = null; activeCustomCourse = null; renderLearning(); }, 'new-custom-course': () => customCourseModal(), 'edit-custom-course': b => customCourseModal(b.dataset.id), 'custom-course': b => { activeRoadmap = null; activeCourse = null; activeCustomCourse = b.dataset.id; renderCustomCourse(activeCustomCourse); }, 'delete-custom-course': b => { const c = (state.customCourses || []).find(x => x.id === b.dataset.id); if (!c || !confirm(`Delete “${c.name}” and its topics?`)) return; state.customCourses = state.customCourses.filter(x => x.id !== b.dataset.id); activeCustomCourse = null; if (save()) { renderLearning(); notify('Subject deleted.'); } }, 'delete-custom-topic': b => { const c = (state.customCourses || []).find(x => x.id === b.dataset.course); if (!c) return; c.topics = c.topics.filter(t => t.id !== b.dataset.topic); if (save()) renderCustomCourse(c.id); }, 'speed-toggle': () => speedToggle(), 'speed-restart': () => { stopSpeed(); speed.index = 0; speedDraw(); }, 'speed-back': () => { stopSpeed(); speed.index = Math.max(0, speed.index - 5); speedDraw(); }, 'speed-fwd': () => { stopSpeed(); speed.index = Math.min(Math.max(0, speed.words.length - 1), speed.index + 5); speedDraw(); }, 'speed-wpm': b => { speed.wpm = Math.max(100, Math.min(1000, speed.wpm + Number(b.dataset.delta || 0))); const sl = $('#rsvp-wpm-slider'), vl = $('#rsvp-wpm-val'); if (sl) sl.value = speed.wpm; if (vl) vl.textContent = speed.wpm + ' WPM'; speedDraw(); }, 'chatgpt-speed': () => openChatGPTSpeedModal(), 'copy-chatgpt-speed': () => { const topic = ($('#cgpt-speed-topic')?.value || '').trim() || 'a focused study topic', wc = Number($('#cgpt-speed-words')?.value || 300); const prompt = `Write a clear, engaging ${wc}-word summary/lesson on "${topic}" with no bullet lists or markdown formatting—just smooth paragraphs suitable for speed reading.`; navigator.clipboard?.writeText(prompt).catch(() => { }); window.open('https://chatgpt.com/', '_blank', 'noopener'); notify('Prompt copied! Paste ChatGPT’s reply below.'); }, 'speed-clear': () => { const f = $('#speed-text-form'); if (!f) return; f.elements.text.value = ''; f.elements.text.focus(); }, 'speed-save': () => { const f = $('#speed-text-form'); if (!f) return; const text = f.elements.text.value.trim(), title = f.elements.title.value.trim() || text.split(/\s+/).slice(0, 5).join(' '); if (!text) { notify('Enter some text first.'); return; } state.speedLibrary ||= []; state.speedLibrary.unshift({ id: uid(), title: title.slice(0, 160), text: text.slice(0, 100000), pos: 0 }); speed.text = text; speed.words = text.split(/\s+/); speed.index = 0; speed.activeId = state.speedLibrary[0].id; if (save()) { renderSpeedReader(); notify('Saved to reading library.'); } }, 'speed-load': b => { const item = (state.speedLibrary || []).find(x => x.id === b.dataset.id); if (!item) return; stopSpeed(); speed.text = item.text; speed.words = item.text.trim().split(/\s+/); speed.index = Math.min(item.pos || 0, Math.max(0, speed.words.length - 1)); speed.activeId = item.id; renderSpeedReader(); notify(`Loaded "${item.title}".`); }, 'speed-del': b => { state.speedLibrary = (state.speedLibrary || []).filter(x => x.id !== b.dataset.id); if (speed.activeId === b.dataset.id) speed.activeId = null; if (save()) { renderSpeedReader(); notify('Removed from library.'); } }, 'manage-learning': () => manageLearningModal(), 'delete-default-subject': b => { const id = b.dataset.id, name = b.dataset.name || id; modal('Delete default subject?', `<p class="tiny muted">Are you sure you want to delete <b>${esc(name)}</b> from Learning? Any saved practice checks or roadmap progress for this subject will be removed.</p><div class="dialog-actions">${button('Cancel', 'manage-learning')}<button class="btn danger-btn" data-action="confirm-delete-default-subject" data-id="${esc(id)}" data-name="${esc(name)}">Delete subject</button></div>`); }, 'confirm-delete-default-subject': b => { const id = b.dataset.id, name = b.dataset.name || id; const del = new Set(state.settings.deletedLearning || []); del.add(id); state.settings.deletedLearning = [...del]; state.settings.hiddenLearning = (state.settings.hiddenLearning || []).filter(x => x !== id); for (const k of Object.keys(state.lessons || {})) if (k.startsWith(id + '/')) delete state.lessons[k]; for (const k of Object.keys(state.roadmaps || {})) if (k.startsWith(id + '/')) delete state.roadmaps[k]; if (save()) { if (view === 'learn' && !activeCourse && !activeRoadmap && !activeCustomCourse) renderLearning(); manageLearningModal(); notify(`Deleted "${name}".`); } }, 'restore-default-subjects': () => { delete state.settings.deletedLearning; if (save()) { if (view === 'learn' && !activeCourse && !activeRoadmap && !activeCustomCourse) renderLearning(); manageLearningModal(); notify('Default subjects restored.'); } }, 'roadmap': b => { activeCustomCourse = null; activeRoadmap = b.dataset.id; renderRoadmap(activeRoadmap); }, 'course': b => { activeRoadmap = null; activeCourse = b.dataset.id; const c = courses.find(c => c.id === activeCourse); lessonIndex = Math.max(0, c.lessons.findIndex(l => !state.lessons[c.id + '/' + l.id])); renderLesson(); }, 'lesson-prev': () => { lessonIndex = Math.max(0, lessonIndex - 1); renderLesson(); }, 'lesson-next': () => { const c = courses.find(c => c.id === activeCourse); if (state.lessons[c.id + '/' + c.lessons[lessonIndex].id]) lessonIndex = Math.min(lessonIndex + 1, c.lessons.length - 1); renderLesson(); },
  'speak-german': () => { if (!('speechSynthesis' in window)) { notify('Speech playback is unavailable. Use the Goethe pronunciation resource.'); return; } const l = courses.find(c => c.id === activeCourse).lessons[lessonIndex], voice = speechSynthesis.getVoices().find(v => v.lang.startsWith('de')); if (!voice) { notify('No German voice is available on this device. Use the Goethe pronunciation resource.'); return; } speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(l.speech); u.lang = 'de-DE'; u.voice = voice; u.rate = .8; speechSynthesis.speak(u); },
  'next-passage': () => { const lvl = getTypingLevel(typing.levelId || typing.level); if (!lvl) { resetTyping(); renderTyping(); $('#typing-input')?.focus(); return; } resetTyping(lvl.id, typing.index + 1); renderTyping(); $('#typing-input')?.focus(); },
  'repeat-typing-drill': () => { const lvl = getTypingLevel(typing.levelId || typing.level); resetTyping(lvl?.id, typing.index || 0); renderTyping(); $('#typing-input')?.focus(); },
  'select-typing-unit': b => { typingUnit = b.dataset.unit || 'home'; renderTyping(); },
  'select-typing-level': b => { resetTyping(b.dataset.levelId, 0); renderTyping(); $('#typing-input')?.focus(); },
  'next-typing-level': b => { resetTyping(b.dataset.levelId, 0); renderTyping(); $('#typing-input')?.focus(); },
  'toggle-typing-keyboard': () => { showTypingKeyboard = !showTypingKeyboard; renderTyping(); $('#typing-input')?.focus(); },
  'builtin-typing': () => { resetTyping(); renderTyping(); $('#typing-input')?.focus(); },
  'ai-typing-lesson': () => requestTypingLesson(),
  'cancel-typing-ai': () => cancelTypingAI(),
  'use-typing-preview': () => useTypingPreview(),
  'discard-typing-preview': () => discardTypingPreview(),
  'use-saved-typing-lesson': b => useSavedTypingLesson(b.dataset.id),
  'new-project': () => projectModal(), 'edit-project': b => projectModal(b.dataset.id), 'edit-book': b => bookModal(b.dataset.id), 'delete-book': b => { const book = (state.books || []).find(x => x.id === b.dataset.id); if (!book || !confirm(`Remove “${book.title}” from your completed books?`)) return; state.books = state.books.filter(x => x.id !== b.dataset.id); if (save()) { renderBooks(); notify('Book removed.'); } },
  'save-settings': () => { const name = $('#setting-name').value.trim(); if (!name) { notify('Enter your name.'); return; } state.settings.name = name; state.settings.solid = $('#setting-solid').checked; save(); close(); render(); notify('Preferences saved.'); },
  'toggle-pw': b => { const inp = b.closest('.pw-wrap')?.querySelector('input'); if (!inp) return; const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.innerHTML = eyeSvg(show); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.setAttribute('aria-pressed', show ? 'true' : 'false'); },
  'export': () => requireUnlock(() => download(`steady-backup-${dayKey()}.json`, JSON.stringify(state, null, 2), 'application/json')), 'export-encrypted': () => requireUnlock(() => modal('Export encrypted backup', `<p class="tiny muted">Your backup will be encrypted locally using AES-GCM. Keep this password safe — it cannot be recovered.</p><form id="encrypt-backup-form"><label class="field">Backup password<input class="input" type="password" name="password" minlength="4" maxlength="120" required placeholder="At least 4 characters"></label><div class="dialog-actions"><button class="btn btn-primary">Encrypt & download</button></div></form>`)), 'open-update-lock': () => { modal('Update password', `<p class="tiny muted">Enter your current passcode first, then choose a new passcode.</p><form id="privacy-lock-form"><label class="field">Current passcode${pwField('name="currentPasscode" required autofocus placeholder="Enter current passcode"')}</label><label class="field">New passcode${pwField('name="passcode" minlength="4" maxlength="80" required placeholder="At least 4 characters"')}</label><div class="error" data-form-error role="alert"></div><div class="dialog-actions">${button('Cancel', 'close')}<button class="btn btn-primary">Save changes</button></div></form>`); }, 'remove-lock': () => { if (!state.settings.lockHash) return; modal('Remove privacy lock', `<p class="tiny muted">Enter your current passcode to remove the privacy lock.</p><form id="remove-lock-form"><label class="field">Current passcode${pwField('name="currentPasscode" required autofocus placeholder="Enter current passcode"')}</label><div class="error" data-form-error role="alert"></div><div class="dialog-actions">${button('Cancel', 'close')}<button class="btn danger-btn">Remove lock</button></div></form>`); }, 'export-original': () => download('steady-original-data.json', localStorage.getItem(KEY) || '{}', 'application/json'), 'import': () => requireUnlock(() => $('#restore-file').click()),
  'rotate-sync-link': () => { fetch('/api/sync-rotate', { method: 'POST' }).then(r => r.json()).then(d => { if (d.ok) { const el = $('#mac-sync-url'), pinEl = $('#host-sync-pin-form [name="pin"]'), st = $('#mac-sync-status'); if (el && d.url) el.textContent = d.url; if (pinEl && d.pin) pinEl.value = d.pin; if (st) st.textContent = 'New unique link and sync password generated. Tap the QR code button to link without a password.'; hostQrUrl = d.qrUrl || d.url || ''; notify('Generated new unique sync URL and password.'); } }).catch(() => notify('Could not rotate sync URL.')); }, 'show-sync-qr': async () => { if (isWebHost) { const pinEl = $('#host-sync-pin-form [name="pin"]'); if (pinEl && !pinEl.value.trim()) { try { const pRes = await fetch('/api/sync-pin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ generate: true }) }).then(r => r.json()); if (pRes.ok && pRes.pin) { pinEl.value = pRes.pin; const st = $('#mac-sync-status'); if (st) st.textContent = 'New sync password generated (for manual URL entry). Tap the QR code button to link without a password.'; } } catch { } } if (!hostQrUrl) { try { const d = await fetch('/api/sync-info').then(r => r.json()); hostQrUrl = d.qrUrl || d.url || ''; } catch { } } showSyncQr(hostQrUrl || $('#mac-sync-url')?.textContent); return; } const rawUrl = $('#sync-url-form [name="syncUrl"]')?.value || localStorage.getItem('steady.syncUrl') || ''; const { base, qrToken } = parseSyncInput(rawUrl); const tok = qrToken || localStorage.getItem('steady.syncQrToken') || ''; showSyncQr(base && tok ? `${base}?t=${encodeURIComponent(tok)}` : base); }, 'scan-sync-qr': () => openQrScanner(), 'sync-now': () => pullSync(false), 'reset-all-data': () => requireUnlock(() => { modal('Reset all app data?', `<p class="tiny muted">This permanently clears all tasks, plans, completed books, journal entries, learning progress, notebook pages, settings, timers, and scheduled reminders on this device.</p><div class="dialog-actions">${button('Cancel', 'close')}<button class="btn danger-btn" data-action="confirm-reset-all-data">Reset everything</button></div>`); }), 'confirm-reset-all-data': () => { localStorage.removeItem(KEY); localStorage.removeItem('steady.snapshots'); localStorage.removeItem('steady.session'); for (const key of Object.keys(localStorage)) if (key.startsWith('steady.draft.')) localStorage.removeItem(key); state = emptyState(); lastStored = null; blocked = false; storageError = false; typing = null; typingAI = { busy: false, error: '', preview: null, controller: null }; draft = []; activeCourse = null; activeRoadmap = null; selectedDate = currentDate = dayKey(); view = 'today'; onboardDraft = { step: 1, name: '', gender: '', religion: '', dob: '', phone: '', bio: '' }; close(); if (save()) { pushSync(true); render(); showOnboardingModal(); notify('All Steady tasks and data have been reset.'); } },
  'confirm-import': () => { if (!pendingImport) return; automaticBackup(lastStored, true); state = pendingImport; pendingImport = null; blocked = false; lastStored = localStorage.getItem(KEY); if (save()) { close(); selectedDate = dayKey(); view = 'today'; editing = false; draft = []; render(); notify('Backup restored.'); } },
  'resume': () => { const skills = demonstrated(), projects = state.projects.filter(p => p.status === 'Done'); const text = `${state.settings.name}\n${state.settings.bio ? state.settings.bio + '\n' : ''}\nRESUME DRAFT — REVIEW BEFORE SHARING\n\nPRACTISED SKILLS\n${skills.map(s => '- ' + s.skill + ' (practice check, ' + s.date + ')').join('\n') || 'No completed practice checks yet.'}\n\nCOMPLETED PROJECTS\n${projects.map(p => p.title + '\n' + p.note).join('\n\n') || 'Add completed project evidence before sharing.'}\n\nThis draft contains self-recorded learning evidence, not verified professional qualifications.\n`; download('steady-resume-draft.txt', text, 'text/plain'); notify('Resume draft downloaded. Review every claim before sharing.'); },
  'linkedin': () => { const skills = demonstrated(), s = skills.at(-1); modal('A post you can make your own', `<p class="tiny muted">Based only on your recorded learning. Nothing is published automatically.</p><textarea class="input journal-area" id="post-draft">${esc(s ? `Today I practised ${s.skill.toLowerCase()}.\n\n${s.evidence}\n\nMy next step is to apply this in a small project and check what I can do independently.` : 'Today I’m setting a clearer learning routine: choose a small commitment, practise it, and reflect on what I understand.\n\nNext, I’ll share a concrete example from my work.')}</textarea>${button('Download draft', 'download-post', true)}`); }, 'download-post': () => download('learning-post-draft.txt', $('#post-draft').value, 'text/plain'),
  'edit-task': b => { const note = b.form?.elements.note?.value; openTaskEditor(b.dataset.id); if (note !== undefined) $('#edit-task-form').elements.note.value = note; },
  'onboard-back': () => { onboardDraft.step = 1; showOnboardingModal(); },
  'onboard-skip': () => { finishOnboarding(''); },
  'play-birthday-tune': () => { playBirthdayTune(); },
  'task-note': b => { const t = day().tasks.find(t => t.id === b.dataset.id); modal('A small record of your work', `<p class="tiny muted">${esc(t.title)}</p><form id="task-note-form" data-id="${t.id}"><label class="field">What did you learn, or what got in the way?<textarea class="input" name="note" rows="5" maxlength="10000">${esc(t.note)}</textarea></label><button class="btn btn-primary">Save reflection</button> <button type="button" class="text-btn" data-action="edit-task" data-id="${esc(t.id)}">More task details</button></form>`); }
};
document.addEventListener('touchstart', () => { }, { passive: true });
document.addEventListener('pointerdown', e => { const btn = e.target.closest('button'); if (!btn || btn.disabled) return; btn.classList.add('is-pressed'); const clear = () => { btn.classList.remove('is-pressed'); btn.removeEventListener('pointerup', clear); btn.removeEventListener('pointercancel', clear); }; btn.addEventListener('pointerup', clear); btn.addEventListener('pointercancel', clear); setTimeout(() => btn.classList.remove('is-pressed'), 180); });
document.addEventListener('click', e => { const nav = e.target.closest('[data-nav]'); if (nav) { setView(nav.dataset.nav); return; } const b = e.target.closest('[data-action]'); if (b && !b.disabled) actions[b.dataset.action]?.(b); const home = e.target.closest('.brand'); if (home) { e.preventDefault(); setView('today'); } });
document.addEventListener('input', e => { const el = e.target; clearFieldError(el); if (el.name === 'dob' && el.type === 'text') { const digits = el.value.replace(/\D/g, '').slice(0, 8); if (e.inputType && !e.inputType.startsWith('delete')) { el.value = digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits; } return; } if (el.id === 'rsvp-wpm-slider') { speed.wpm = Number(el.value); const vl = $('#rsvp-wpm-val'); if (vl) vl.textContent = speed.wpm + ' WPM'; speedDraw(); return; } if (el.dataset.field) { const t = draft.find(t => t.id === el.closest('[data-task]').dataset.task); t[el.dataset.field] = el.value; saveDraft(); updatePlanSummary(); } if (el.dataset.journal) { day()[el.dataset.journal] = el.value; save(); } if (el.id === 'typing-input' && !typing.finished) { if (!typing.started) typing.started = Date.now(); typing.input = el.value; drawTyping(); if (el.value.length >= typing.target.length) { typing.finished = true; el.disabled = true; const elapsed = Math.max(1000, Date.now() - typing.started); typing.elapsedMs = elapsed; const score = typingScore(typing.target, el.value, elapsed); const keyStats = typingKeyStats(typing.target, el.value); state.typing.push({ ...score, date: dayKey(), level: typing.level, levelId: typing.levelId || null, elapsedMs: elapsed, targetLength: typing.target.length, keyStats, lessonId: typing.lessonId || null }); save(); const activeLvl = getTypingLevel(typing.levelId || typing.level); const passed = activeLvl ? score.accuracy >= activeLvl.minAccuracy : score.accuracy >= 95; const message = `Saved: ${score.wpm} WPM · ${score.accuracy}% accuracy · ${formatTypingClock(elapsed)}. ${activeLvl ? (passed ? (score.wpm >= activeLvl.targetWpm ? 'Level target met! Ready for the next level.' : `Passed accuracy (${activeLvl.minAccuracy}%+). Repeat to hit ${activeLvl.targetWpm}+ WPM.`) : `Aim for ${activeLvl.minAccuracy}%+ accuracy before advancing.`) : (passed ? 'Keep this accuracy as you build speed.' : 'Slow down and repeat for accuracy.')}`; renderTyping(); const result = $('#typing-result'); if (result) result.textContent = message; } } });
document.addEventListener('change', e => { const el = e.target; clearFieldError(el); if (el.id === 'solid-toggle' && !el.form) { state.settings.solid = el.checked; if (save()) render(); return; } if (el.id === 'salah-sound') { state.settings.salahSound = el.checked; save(); return; } if (el.id === 'prayer-state') { const stEntry = salahLocations.find(s => s.state === el.value) || salahLocations[0]; const citySel = $('#prayer-city'); if (citySel) citySel.innerHTML = stEntry.cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join(''); return; } if (el.id === 'salah-quick-state') { const stEntry = salahLocations.find(s => s.state === el.value) || salahLocations[0]; const city = stEntry.cities[0]; state.settings.salahState = stEntry.state; state.settings.salahCity = city; state.settings.salahCountry = cityCountryOverrides[city] || stEntry.country; state.settings.prayersOnline = true; salahLastFailKey = ''; salahAutoFetching = false; save(); renderSalah(); return; } if (el.id === 'salah-quick-city') { const stEntry = currentSalahStateEntry(); const city = el.value; state.settings.salahState = stEntry.state; state.settings.salahCity = city; state.settings.salahCountry = cityCountryOverrides[city] || stEntry.country; state.settings.prayersOnline = true; salahLastFailKey = ''; salahAutoFetching = false; save(); renderSalah(); return; } if (el.id === 'salah-quick-school') { state.settings.salahSchool = el.value === '0' ? '0' : '1'; state.settings.prayersOnline = true; salahLastFailKey = ''; salahAutoFetching = false; save(); renderSalah(); notify(`Switched to ${state.settings.salahSchool === '0' ? 'Shafi' : 'Hanafi'} prayer times.`); return; } if (el.form?.id === 'ai-config-form' && el.name === 'provider') { const needKey = el.value === 'gemini' || el.value === 'openai'; el.form.elements.apiKey.required = needKey; setFormError(el.form, ''); return; } if (el.id === 'rsvp-chunk') { speed.chunk = Number(el.value); speedDraw(); return; } if (el.id === 'rsvp-font') { speed.font = el.value; speedDraw(); return; } if (el.id === 'rsvp-smart-pause') { speed.smartPause = el.checked; return; } if (el.dataset.learningToggle) { const hidden = new Set(state.settings.hiddenLearning || []); if (el.checked) hidden.delete(el.dataset.learningToggle); else hidden.add(el.dataset.learningToggle); state.settings.hiddenLearning = [...hidden]; if (save() && view === 'learn' && !activeCourse && !activeRoadmap && !activeCustomCourse) renderLearning(); return; } if (el.dataset.customTopic) { const [cid, tid] = el.dataset.customTopic.split('/'); const c = (state.customCourses || []).find(x => x.id === cid), tp = c?.topics.find(t => t.id === tid); if (tp) { tp.done = el.checked; if (save()) renderCustomCourse(cid); } return; } if (el.dataset.section) { const hidden = new Set(state.settings.hiddenSections || []); if (el.checked) hidden.delete(el.dataset.section); else hidden.add(el.dataset.section); state.settings.hiddenSections = [...hidden]; if (save()) render(); return; } if (el.dataset.complete) { if (selectedDate < dayKey()) { el.checked = !el.checked; notify('Past tasks cannot be changed.'); return; } const t = day().tasks.find(t => t.id === el.dataset.complete); t.done = el.checked; if (t.done) t.skipped = false; save(); renderDashboard(); } if (el.id === 'record-date' && el.value) { selectedDate = el.value; editing = false; render(); } if (el.dataset.prayerRecord) { day().prayers[el.dataset.prayerRecord] = el.value; save(); } if (el.id === 'progress-period') { progressPeriod = el.value; renderProgress(); } if (el.id === 'progress-category') { progressCategory = el.value; renderProgress(); } if (el.id === 'typing-level') { resetTyping(el.value); renderTyping(); } if (el.dataset.projectStatus) { state.projects.find(p => p.id === el.dataset.projectStatus).status = el.value; save(); renderProjects(); } if (el.dataset.milestone) { state.journey[el.dataset.milestone] = el.checked; save(); } });
document.addEventListener('submit', e => {
  e.preventDefault(); const form = e.target, fd = new FormData(form); clearFormErrors(form); if (form.id === 'edit-task-form') { saveTaskEditor(form, fd); return; } if (form.id === 'repeat-plan-form') { repeatPlan(fd); return; } if (form.id === 'onboarding-form') {
    if (onboardDraft.step === 1) {
      const name = String(fd.get('name') || '').trim(), gender = String(fd.get('gender') || '').trim().slice(0, 32), religion = String(fd.get('religion') || '').trim().slice(0, 40), rawDob = String(fd.get('dob') || '').trim(), dob = parseDobInput(rawDob), phone = String(fd.get('phone') || '').trim().slice(0, 40), bio = String(fd.get('bio') || '').trim().slice(0, 160);
      if (!name || name.length < 2) { setFieldError(form, 'name', 'Please enter your name (at least 2 characters).'); return; }
      if (!gender) { setFieldError(form, 'gender', 'Please select your gender.'); return; }
      if (!religion) { setFieldError(form, 'religion', 'Please select your religion.'); return; }
      if (!rawDob) { setFieldError(form, 'dob', 'Please enter your date of birth (DD/MM/YYYY).'); return; }
      if (dob === null) { setFieldError(form, 'dob', 'Please enter a valid date in DD/MM/YYYY format.'); return; }
      if (phone && !/^\+?[\d\s()-]{7,20}$/.test(phone)) { setFieldError(form, 'phone', 'Please enter a valid phone number.'); return; }
      onboardDraft = { step: 2, name, gender, religion, dob, phone, bio };
      showOnboardingModal();
      return;
    }
    const code = String(fd.get('passcode') || '').trim();
    if (code && code.length < 4) { setFieldError(form, 'passcode', 'Passcode must be at least 4 characters, or tap Skip.'); return; }
    finishOnboarding(code);
    return;
  } if (form.id === 'ai-config-form') { const provider = String(fd.get('provider') || 'none'), model = String(fd.get('model') || '').trim(), baseUrl = String(fd.get('baseUrl') || '').trim(), apiKey = String(fd.get('apiKey') || '').trim(); if ((provider === 'gemini' || provider === 'openai') && !apiKey) { setFieldError(form, 'apiKey', 'Please enter your API key for this provider.'); return; } if (provider === 'openai' && baseUrl && !/^https?:\/\//i.test(baseUrl)) { setFieldError(form, 'baseUrl', 'API base URL must start with https:// or http://.'); return; } if (provider === 'ollama-lan' && !getSyncBase()) { setFieldError(form, 'provider', 'Link your host computer under Link multiple devices first.'); return; } if (model && !/^[A-Za-z0-9._:/-]{2,80}$/.test(model)) { setFieldError(form, 'model', 'Model name contains invalid characters.'); return; } localStorage.setItem('steady.aiConfig', JSON.stringify({ provider, model, baseUrl, apiKey })); render(); notify(hasConfiguredAI() ? 'AI settings saved — AI planning & Coach are now enabled!' : 'AI settings saved on this device.'); return; } if (form.id === 'speed-text-form') { const text = String(fd.get('text') || '').trim(); if (!text) { setFieldError(form, 'text', 'Please paste or enter text to read.'); return; } stopSpeed(); speed.text = text; speed.words = text.split(/\s+/); speed.index = 0; speed.activeId = null; renderSpeedReader(); notify(`Loaded ${speed.words.length} words.`); return; } if (form.id === 'chatgpt-speed-form') { const text = String(fd.get('text') || '').trim(); if (!text) { setFieldError(form, 'text', 'Please paste ChatGPT’s text here.'); return; } stopSpeed(); speed.text = text; speed.words = text.split(/\s+/); speed.index = 0; speed.activeId = null; close(); renderSpeedReader(); notify(`Loaded ${speed.words.length} words from ChatGPT.`); return; } if (form.id === 'calendar-event-form') { const title = String(fd.get('title')).trim(), date = String(fd.get('date') || ''); if (!title) { setFieldError(form, 'title', 'Please enter an event title.'); return; } if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setFieldError(form, 'date', 'Please choose a valid date.'); return; } state.events ||= []; state.events.push({ id: uid(), title, date, time: String(fd.get('time') || ''), category: String(fd.get('category') || 'Event'), notes: String(fd.get('notes') || '').trim() }); selectedDate = date; calendarMonth = date.slice(0, 7); if (save()) { renderCalendar(); notify('Event saved.'); } return; } if (form.id === 'chatgpt-plan-form') { try { const parsed = extractJsonBlock(fd.get('reply')); const items = Array.isArray(parsed) ? parsed : (parsed?.tasks || parsed?.schedule || parsed?.plan || parsed?.items || Object.values(parsed || {}).find(v => Array.isArray(v))); if (!Array.isArray(items) || !items.length) throw Error('No tasks found in JSON. Make sure it contains a "tasks" list.'); const next = items.slice(0, 12).map(t => newTask(String(t.title || t.task || 'Untitled').trim().slice(0, 120), categories.includes(t.category) ? t.category : 'Personal', plannerTime(String(t.start || '')).slice(0, 5), plannerTime(String(t.end || '')).slice(0, 5))); draft = next; saveDraft(); close(); renderRows(); notify(`Imported ${next.length} tasks from ChatGPT. Review and save your plan.`); } catch (err) { setFieldError(form, 'reply', err.message || 'Could not read ChatGPT JSON.'); } return; } if (form.id === 'chatgpt-subject-form') { try { const parsed = extractJsonBlock(fd.get('reply')); const name = String(parsed?.name || '').trim().slice(0, 140); if (!name) throw Error('Missing subject name in JSON.'); const topics = Array.isArray(parsed.topics) ? parsed.topics.slice(0, 25).map(tp => ({ id: uid(), title: String(tp?.title || 'Topic').trim().slice(0, 180), notes: String(tp?.notes || '').trim().slice(0, 10000), done: false })).filter(tp => tp.title) : []; const course = { id: uid(), name, description: String(parsed?.description || '').trim().slice(0, 1000), resourceUrl: safeHttpUrl(String(parsed?.resourceUrl || '').slice(0, 500)), topics }; state.customCourses ||= []; state.customCourses.unshift(course); if (save()) { close(); activeCustomCourse = course.id; renderCustomCourse(course.id); notify(`Added "${name}" with ${topics.length} topics.`); } } catch (err) { setFieldError(form, 'reply', err.message || 'Could not read ChatGPT JSON.'); } return; } if (form.id === 'unlock-form') { if (Date.now() < unlockBlockedUntil) { setFieldError(form, 'passcode', 'Too many wrong passcodes. Wait 30 seconds and try again.'); return; } const code = String(fd.get('passcode') || ''); if (!code) { setFieldError(form, 'passcode', 'Please enter your passcode.'); return; } hashPasscode(code).then(h => { if (h !== state.settings.lockHash) { unlockFailures++; if (unlockFailures >= 5) { unlockBlockedUntil = Date.now() + 30000; unlockFailures = 0; } setFieldError(form, 'passcode', 'Incorrect passcode. Please try again.'); return; } unlockFailures = 0; unlockBlockedUntil = 0; unlockedThisSession = true; const fn = pendingUnlockAction; pendingUnlockAction = null; close(); if (fn) fn(); }); return; } if (form.id === 'privacy-lock-form') { const code = String(fd.get('passcode') || '').trim(), current = String(fd.get('currentPasscode') || ''); if (code.length < 4) { setFieldError(form, 'passcode', 'Passcode must be at least 4 characters.'); return; } (async () => { if (state.settings.lockHash) { const curHash = await hashPasscode(current); if (curHash !== state.settings.lockHash) { setFieldError(form, 'currentPasscode', 'Current passcode is incorrect.'); return; } } const h = await hashPasscode(code); state.settings.lockHash = h; unlockedThisSession = true; if (save()) { close(); render(); notify(current ? 'Passcode updated.' : 'Privacy lock enabled.'); } })(); return; } if (form.id === 'remove-lock-form') { const current = String(fd.get('currentPasscode') || ''); if (!current) { setFieldError(form, 'currentPasscode', 'Please enter your current passcode.'); return; } (async () => { if (state.settings.lockHash) { const curHash = await hashPasscode(current); if (curHash !== state.settings.lockHash) { setFieldError(form, 'currentPasscode', 'Current passcode is incorrect.'); return; } } delete state.settings.lockHash; unlockedThisSession = false; if (save()) { close(); render(); notify('Privacy lock removed.'); } })(); return; } if (form.id === 'encrypt-backup-form') { const pw = String(fd.get('password') || ''); if (pw.length < 4) { setFieldError(form, 'password', 'Password must be at least 4 characters.'); return; } encryptBackupText(JSON.stringify(state, null, 2), pw).then(out => { close(); download(`steady-encrypted-backup-${dayKey()}.json`, out, 'application/json'); notify('Encrypted backup downloaded.'); }).catch(() => setFieldError(form, 'password', 'Could not encrypt backup.')); return; } if (form.id === 'decrypt-backup-form') { const pw = String(fd.get('password') || ''); if (!pendingEncryptedBackup) return; if (!pw) { setFieldError(form, 'password', 'Please enter your backup password.'); return; } decryptBackupText(pendingEncryptedBackup, pw).then(plain => { pendingEncryptedBackup = null; pendingImport = validateBackup(JSON.parse(plain)); modal('Restore this backup?', `<p class="tiny muted">This will replace this browser’s records with ${Object.keys(pendingImport.days).length} saved days and ${pendingImport.projects.length} projects. Export your current records first if you want to keep them.</p><div class="dialog-actions">${button('Export current records', 'export')}${button('Replace with backup', 'confirm-import', true)}</div>`); }).catch(() => setFieldError(form, 'password', 'Incorrect password or corrupted encrypted backup.')); return; } if (form.id === 'host-sync-pin-form') { const pin = String(fd.get('pin') || '').trim(); if (pin.length < 4) { setFieldError(form, 'pin', 'Password must be at least 4 characters.'); return; } fetch('/api/sync-pin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) }).then(r => r.json()).then(d => { if (d.ok) { const st = $('#mac-sync-status'); if (st) st.textContent = 'Sync password is saved. Enter it on your phone if linking manually, or scan the QR code.'; notify('Sync password saved.'); } else setFieldError(form, 'pin', d.error || 'Could not save password.'); }).catch(() => setFieldError(form, 'pin', 'Could not save sync password.')); return; } if (form.id === 'custom-course-form') { const name = String(fd.get('name')).trim(); if (!name) { setFieldError(form, 'name', 'Please enter a subject name.'); return; } state.customCourses ||= []; let c = state.customCourses.find(x => x.id === form.dataset.id); if (!c) { c = { id: uid(), topics: [] }; state.customCourses.unshift(c); } Object.assign(c, { name, description: String(fd.get('description')).trim(), resourceUrl: safeHttpUrl(fd.get('resourceUrl')) }); if (save()) { close(); if (activeCustomCourse === c.id) renderCustomCourse(c.id); else renderLearning(); notify('Subject saved.'); } return; } if (form.id === 'custom-topic-form') { const c = (state.customCourses || []).find(x => x.id === form.dataset.id), title = String(fd.get('title')).trim(); if (!c || !title) { setFieldError(form, 'title', 'Please enter a topic title.'); return; } c.topics.push({ id: uid(), title, notes: String(fd.get('notes')).trim(), done: false }); if (save()) { renderCustomCourse(c.id); notify('Topic added.'); } return; } if (form.id === 'sync-url-form') { const { base: url, qrToken: parsedQr } = parseSyncInput(fd.get('syncUrl')), pin = String(fd.get('syncPin') || '').trim(); if (!url || !/^https?:\/\//i.test(url)) { setFieldError(form, 'syncUrl', 'Enter a valid Host Steady URL (e.g. http://192.168.1.5:4173).'); return; } const storedBase = parseSyncInput(localStorage.getItem('steady.syncUrl') || '').base; const activeQr = parsedQr || (url === storedBase ? (localStorage.getItem('steady.syncQrToken') || '') : ''); if (!pin && !activeQr) { setFieldError(form, 'syncPin', 'Enter the sync password for manual link, or scan the QR code.'); return; } localStorage.setItem('steady.syncUrl', url); if (activeQr) localStorage.setItem('steady.syncQrToken', activeQr); else localStorage.removeItem('steady.syncQrToken'); if (pin) localStorage.setItem('steady.syncPin', pin); pullSync(false).then(ok => { if (!ok) setFieldError(form, 'syncUrl', 'Could not sync. Check URL, password/QR, and Wi-Fi.'); }); return; } if (form.id === 'admin-preferences') { const name = String(fd.get('name')).trim(), gender = String(fd.get('gender') || '').slice(0, 32), religion = String(fd.get('religion') || '').trim().slice(0, 40), rawDob = String(fd.get('dob') || '').trim(), dob = parseDobInput(rawDob), phone = String(fd.get('phone') || '').trim().slice(0, 40), bio = String(fd.get('bio') || '').trim().slice(0, 160); if (!name || name.length < 2) { setFieldError(form, 'name', 'Please enter your name (at least 2 characters).'); return; } if (rawDob && dob === null) { setFieldError(form, 'dob', 'Please enter a valid date in DD/MM/YYYY format.'); return; } if (phone && !/^\+?[\d\s()-]{7,20}$/.test(phone)) { setFieldError(form, 'phone', 'Please enter a valid phone number.'); return; } Object.assign(state.settings, { name, gender, religion, dob, phone, bio, solid: fd.has('solid') }); ensureBirthdayEvent(dob, name); if (save()) { adminProfileMode = 'view'; render(); notify('Preferences saved.'); checkBirthdayWish(); } return; } if (form.classList.contains('roadmap-form')) { const track = form.dataset.track, stages = roadmaps[track], next = stages.find(s => !state.roadmaps?.[track + '/' + s.id]), evidence = String(fd.get('evidence')).trim(); if (next?.id !== form.dataset.stage || evidence.length < 15) return; state.roadmaps ||= {}; state.roadmaps[track + '/' + next.id] = { date: dayKey(), evidence }; if (save()) { renderRoadmap(track); notify('Stage recorded. Your next step is ready.'); } return; } if (form.id === 'lesson-form') { const c = courses.find(c => c.id === activeCourse), l = c.lessons[lessonIndex], feedback = $('#lesson-feedback'); if (Number(fd.get('answer')) !== l.answer) { feedback.textContent = 'Try again. ' + l.why; return; } const evidence = $('#lesson-evidence').value.trim(); if (evidence.length < 15) { feedback.textContent = 'Add a short explanation or practice attempt before saving.'; return; } state.lessons[c.id + '/' + l.id] = { date: dayKey(), evidence }; routineUI.addLessonCard(c.id + '/' + l.id, ({ python: 'Python & ML', maths: 'Maths', dsa: 'DSA', german: 'German', research: 'Research', ielts: 'IELTS' })[c.id] || 'Personal', l.name, l.body + ' ' + l.example); save(); renderLesson(); $('#lesson-feedback').textContent = 'Correct. ' + l.why + ' Your practice has been saved to your profile.'; } if (form.id === 'manual-prayers') { const data = { source: 'Manually entered from your timetable' }; for (const p of prayerNames) { const value = fd.get(p); if (!Number.isFinite(minutes(value))) return; data[p] = value; } day().prayerTimes = data; save(); close(); renderSalah(); } if (form.id === 'project-form') { const title = String(fd.get('title')).trim(); if (!title) return; let p = state.projects.find(p => p.id === form.dataset.id); if (!p) { p = { id: uid(), status: 'Planned' }; state.projects.push(p); } Object.assign(p, { title, due: String(fd.get('due')), note: String(fd.get('note')) }); save(); close(); renderProjects(); } if (form.id === 'book-form') { const title = String(fd.get('title')).trim(); if (!title) return; state.books ||= []; state.books.unshift({ id: uid(), title, author: String(fd.get('author')).trim(), completedDate: String(fd.get('completedDate')), summary: String(fd.get('summary')).trim() }); if (save()) { renderBooks(); notify('Book saved to your completed list.'); } } if (form.id === 'edit-book-form') { const title = String(fd.get('title')).trim(), b = (state.books || []).find(x => x.id === form.dataset.id); if (!title || !b) return; Object.assign(b, { title, author: String(fd.get('author')).trim(), completedDate: String(fd.get('completedDate')), summary: String(fd.get('summary')).trim() }); if (save()) { close(); renderBooks(); notify('Book updated.'); } } if (form.id === 'task-note-form') { const t = day().tasks.find(t => t.id === form.dataset.id); t.note = String(fd.get('note')); save(); close(); notify('Reflection saved.'); } if (form.id === 'focus-reflection') { const timer = state.timer; if (!timer) return; const t = day(timer.day).tasks.find(t => t.id === timer.taskId); if (t) { t.note = String(fd.get('note')); if (fd.has('complete')) t.done = true; } else { const d = day(timer.day), entry = timer.title + ': ' + String(fd.get('note')); if ((d.learned + '\n\n' + entry).length > 20000) { notify('Your daily learning log is full. Copy this reflection before ending the session.'); return; } d.learned = [d.learned, entry].filter(Boolean).join('\n\n'); } selectedDate = timer.day; state.timer = null; save(); close(); view = 'today'; editing = false; render(); notify('Your work and reflection are saved.'); }
});
$('#restore-file').onchange = async e => { const file = e.target.files[0]; if (!file) return; try { if (file.size > 10 * 1024 * 1024) throw Error('This backup is too large. Maximum size is 10 MB.'); const parsed = JSON.parse(await file.text()); if (parsed?.steadyEncrypted === 1) { pendingEncryptedBackup = parsed; modal('Decrypt backup', `<p class="tiny muted">This backup is encrypted. Enter its password to review and restore.</p><form id="decrypt-backup-form"><label class="field">Backup password<input class="input" type="password" name="password" required autofocus></label><div class="dialog-actions"><button class="btn btn-primary">Decrypt</button></div></form>`); } else { pendingImport = validateBackup(parsed); modal('Restore this backup?', `<p class="tiny muted">This will replace this browser’s records with ${Object.keys(pendingImport.days).length} saved days and ${pendingImport.projects.length} projects. Export your current records first if you want to keep them.</p><div class="dialog-actions">${button('Export current records', 'export')}${button('Replace with backup', 'confirm-import', true)}</div>`); } } catch (err) { notify(err.message || 'Could not read this backup.'); } e.target.value = ''; };
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0');
  return `#${f(0)}${f(8)}${f(4)}`;
}
function openCustomColorModal() {
  const prevAccent = state.settings.accent || 'sage';
  let curHex = /^#[0-9a-f]{6}$/i.test(prevAccent) ? prevAccent : (accentHexMap[prevAccent] || '#b7e4d1');
  const palette = ['#b7e4d1', '#6ee7b7', '#86efac', '#9bd0ff', '#7dd3fc', '#a5b4fc', '#cbb8ff', '#e9d5ff', '#f3b8c8', '#fda488', '#fca5a5', '#f1c67f', '#fde047', '#cfd9df', '#34d399', '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fb7185', '#fb923c', '#facc15', '#2dd4bf', '#94a3b8'];
  modal('Custom UI color', `<div class="accent-picker-modal"><div class="accent-preview-bar"><div style="display:flex;align-items:center;gap:10px"><span class="accent-preview-swatch" id="accent-prev-box" style="background:${curHex}"></span><div><strong id="accent-prev-hex">${curHex}</strong><div class="tiny muted">Live preview across the app</div></div></div><span class="pill">Preview</span></div><div class="accent-grid">${palette.map(c => `<button type="button" class="accent-grid-btn" data-grid-color="${c}" aria-pressed="${curHex.toLowerCase() === c}" style="background:${c}"></button>`).join('')}</div><div class="accent-slider-row"><label>Hue <input type="range" class="accent-hue-slider" id="accent-hue" min="0" max="360" value="155"></label><label>Saturation <input type="range" id="accent-sat" min="20" max="100" value="65"></label><label>Lightness <input type="range" id="accent-lit" min="35" max="85" value="75"></label></div><label class="field">Hex color<input class="input" id="accent-hex-input" maxlength="7" value="${curHex}" placeholder="#b7e4d1"></label><div class="dialog-actions"><button type="button" class="btn" id="accent-cancel">Cancel</button><button type="button" class="btn btn-primary" id="accent-apply">Apply color</button></div></div>`);
  const prevBox = $('#accent-prev-box'), prevHex = $('#accent-prev-hex'), hexIn = $('#accent-hex-input'), hueEl = $('#accent-hue'), satEl = $('#accent-sat'), litEl = $('#accent-lit');
  function preview(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    curHex = hex.toLowerCase();
    applyAccentTheme(curHex);
    if (prevBox) prevBox.style.background = curHex;
    if (prevHex) prevHex.textContent = curHex;
    if (hexIn && hexIn.value.toLowerCase() !== curHex) hexIn.value = curHex;
    $$('.accent-grid-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.gridColor === curHex));
  }
  $$('.accent-grid-btn').forEach(b => { b.onclick = () => preview(b.dataset.gridColor); });
  [hueEl, satEl, litEl].forEach(el => { if (el) el.oninput = () => preview(hslToHex(Number(hueEl.value), Number(satEl.value), Number(litEl.value))); });
  if (hexIn) hexIn.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(hexIn.value.trim())) preview(hexIn.value.trim()); };
  $('#accent-cancel').onclick = () => { applyAccentTheme(prevAccent); close(); };
  $('#accent-apply').onclick = () => { state.settings.accent = curHex; if (save()) { close(); render(); notify('Custom UI color applied.'); } };
}
function checkDate() { const now = dayKey(); if (now !== currentDate) { currentDate = now; selectedDate = now; editing = false; view = 'today'; render(); notify('A new day. Make a plan that works for you.'); } }
setInterval(() => { tickTimer(); checkDate(); checkSalahAzan(); if (view === 'typing' && typing?.started && !typing.finished && $('#typing-live')) { const elapsed = Date.now() - typing.started; const score = typingScore(typing.target, typing.input, elapsed); $('#typing-live').textContent = `${score.wpm} WPM · ${score.accuracy}% · ${formatTypingClock(elapsed)}`; } }, 1000); setInterval(() => pullSync(true), 15000); window.addEventListener('focus', () => { checkDate(); pullSync(true); }); pullSync(true);
document.addEventListener('keydown', e => { if (view !== 'speed' || dialog.open) return; const tag = document.activeElement?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return; if (e.code === 'Space') { e.preventDefault(); speedToggle(); } else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); stopSpeed(); speed.index = 0; speedDraw(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); stopSpeed(); speed.index = Math.max(0, speed.index - 5); speedDraw(); } else if (e.key === 'ArrowRight') { e.preventDefault(); stopSpeed(); speed.index = Math.min(Math.max(0, speed.words.length - 1), speed.index + 5); speedDraw(); } });
if ('speechSynthesis' in window) speechSynthesis.getVoices();
const notebook = createNotebook({ main, state: () => state, save, esc, heading, notify });
const academy = createMathAcademy({
  main, esc, modal, close, notify, save, dayKey, setView, heading, state: () => state, isView: () => view === 'academy', schedule: (date, start, end, topic, kind) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Choose a valid date.');
    if (!state.days[date]?.planned && localStorage.getItem('steady.draft.' + date)) throw Error('Finish saving your morning plan for this date, then add the lesson.');
    const target = day(date), task = newTask(kind + ' · ' + topic.name, 'Maths', start, end);
    const error = validatePlan([...target.tasks.filter(t => !t.skipped), task]);
    if (error) throw Error(error);
    task.mathTopic = topic.id;
    target.tasks = sortedTasks([...target.tasks, task]); target.planned = true;
  }
});
const routineUI = createRoutineUI({ getState: () => state, replaceState: value => { state = value; }, getDate: () => selectedDate, getDraft: () => plannerEntries(), esc, modal, notify, save, render, close, snapshots: readSnapshots, scheduleRevision: (date, start, end) => { const target = day(date), task = newTask('Revision: recall due cards', 'Personal', start, end); const error = validatePlan([...target.tasks.filter(t => !t.skipped), task]); if (error) throw Error(error); target.tasks.push(task); target.tasks = sortedTasks(target.tasks); target.planned = true; } });
const aiUI = createAIUI({ getState: () => state, save, esc, heading, button, notify, setView, dayKey, main, isView: v => view === v, applyPlan: (date, tasks) => { if (state.days[date]?.planned) { notify('A plan already exists for this date. Edit it from Today.'); return; } const existing = localStorage.getItem('steady.draft.' + date); if (existing && !confirm('Replace your unsaved morning draft with this suggestion?')) return; selectedDate = date; draft = tasks.map(t => newTask(t.title, t.category, t.start, t.end)); saveDraft(); editing = false; view = 'today'; render(); notify('Review the times, then choose This is my plan to save.'); }, startTyping: e => { typing = { level: 'IELTS paragraphs', index: 0, target: e.passage, started: null, input: '', finished: false }; view = 'typing'; render(); } });
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { });

if (!taskClock) connectDesktopFocus({ read: () => state.timer || null, enabled: () => !blocked, apply: timer => { if (JSON.stringify(state.timer || null) === JSON.stringify(timer)) return; state.timer = timer; save(); tickTimer(); if (dialog.open && $('#modal-time')) { if (timer) showFocus(); else close(); } }, status: notify });
window.steadyRestoreText = raw => { try { pendingImport = validateBackup(JSON.parse(raw)); modal('Import saved records?', `<p class="tiny muted">This backup contains ${Object.keys(pendingImport.days).length} saved days. Importing replaces the records in this app. Your browser copy stays intact.</p><div class="dialog-actions">${button('Export current records', 'export')}${button('Import backup', 'confirm-import', true)}</div>`); } catch (e) { notify(e.message || 'Could not read the backup.'); } };

window.steadySyncReminders = () => syncDeviceTaskReminders();
window.steadyReminderStatus = message => notify(message);
if (!blocked) syncDeviceTaskReminders();

function renderPlanner() { baserenderPlanner(); routineUI.mount("planner"); }

function renderDashboard() { baserenderDashboard(); routineUI.mount("dashboard"); }

function renderJournal() { baserenderJournal(); routineUI.mount("journal"); main.insertAdjacentHTML("beforeend", academy.journal(selectedDate)); }

function renderLearning() { baserenderLearning(); routineUI.mount("learn"); }

function renderProgress() { baserenderProgress(); routineUI.mount("progress"); if (["All", "Maths"].includes(progressCategory)) main.insertAdjacentHTML("beforeend", academy.analytics(...range())); }

function renderProfile() { baserenderProfile(); routineUI.mount("profile"); }

function renderAdmin() { baserenderAdmin(); (main.querySelector('.admin-grid .admin-col:first-child') || main.querySelector('.admin-grid'))?.insertAdjacentHTML('beforeend', `<section class="panel admin-reset-card"><h2>Reset all app data</h2><p class="tiny muted">Export a backup first if there is anything you may want to keep. Reset clears plans, journal entries, learning progress, notebook pages, settings, timers, and local browser snapshots.</p><button class="btn danger-btn" data-action="reset-all-data">Reset all data</button></section>`); routineUI.mount("admin"); if (isWebHost) { fetch('/api/sync-info').then(r => r.json()).then(d => { const el = $('#mac-sync-url'), st = $('#mac-sync-status'), pinEl = $('#host-sync-pin-form [name="pin"]'); hostQrUrl = d.qrUrl || d.url || ''; if (el) el.textContent = d.url || 'Connect this device to Wi-Fi to get a link URL'; if (pinEl && d.pin && !pinEl.value) pinEl.value = d.pin; if (st) st.textContent = d.pinConfigured ? 'Sync password is ready (for manual URL entry). Tap the QR code button to link without a password.' : 'Tap the QR code button to link without a password.'; }).catch(() => { }); } }

window.steadyBackupError = message => notify(message);
window.steadyRefreshReminders = () => { syncDeviceTaskReminders(true); };
window.addEventListener('focus', () => { if (!blocked) syncDeviceTaskReminders(true); });
setInterval(() => { if (!blocked) syncDeviceTaskReminders(true); }, 60000);

/* Light/dark appearance switch. Stored separately from study records. */
(function () {
  const KEY = 'steady.theme';
  const root = document.documentElement;
  const button = document.getElementById('theme-toggle');
  function updateButton(light) {
    if (!button) return;
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', light ? '#moon' : '#sun');
    const label = document.getElementById('theme-toggle-label');
    if (label) label.textContent = light ? 'Dark' : 'Light';
    button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    button.setAttribute('title', light ? 'Switch to dark mode' : 'Switch to light mode');
    button.setAttribute('aria-pressed', light ? 'true' : 'false');
  }
  function applyTheme(theme, persist) {
    const light = theme === 'light';
    root.classList.toggle('theme-light', light);
    root.style.colorScheme = light ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#e9e4d9' : '#343e45');
    if (persist) { try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (e) { } }
    updateButton(light);
  }
  let saved = 'dark';
  try { saved = localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch (e) { }
  applyTheme(saved, false);
  if (button) {
    button.addEventListener('click', () => {
      const next = root.classList.contains('theme-light') ? 'dark' : 'light';
      applyTheme(next, true);
      if (typeof notify === 'function') notify(next === 'light' ? 'Light mode on.' : 'Dark mode on.');
    });
  }
})();


// Notification identifiers retain their date so historical tasks open correctly.
window.steadyOpenReminder = id => {
  if (typeof id !== 'string') return;
  document.getElementById('app-splash')?.remove();
  if (id === 'salah') {
    if (editing) saveDraft(); if (dialog.open) close();
    selectedDate = dayKey(); setView('salah'); return;
  }
  const prayer = /^salah\/(\d{4}-\d{2}-\d{2})\/(Fajr|Dhuhr|Asr|Maghrib|Isha)$/.exec(id);
  if (prayer) {
    if (editing) saveDraft(); if (dialog.open) close();
    selectedDate = prayer[1]; view = 'salah'; editing = false; render();
    const select = document.querySelector(`[data-prayer-record="${prayer[2]}"]`);
    const row = select?.closest('.prayer-line');
    if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.animate?.([{ outline: '2px solid var(--mint)', backgroundColor: 'rgba(183, 217, 197, 0.22)' }, { outline: '2px solid transparent', backgroundColor: 'transparent' }], { duration: 3500 }); }
    select?.focus(); return;
  }
  const match = /^(\d{4}-\d{2}-\d{2})\/([A-Za-z0-9_-]+)$/.exec(id);
  if (!match) {
    if (['today', 'calendar', 'coach', 'learn', 'speed', 'progress', 'salah', 'journal', 'notebook', 'projects', 'books', 'journey', 'profile', 'admin'].includes(id)) setView(id);
    return;
  }
  const [, date, taskId] = match;
  if (editing) saveDraft();
  if (dialog.open) close();
  selectedDate = date; view = 'today'; editing = false; render();
  const task = state.days[date]?.tasks.find(item => item.id === taskId);
  if (!task) { notify('This task was removed or moved. Your saved plan is shown.'); return; }
  const checkbox = document.getElementById('done-' + taskId);
  const card = checkbox?.closest('.task-card');
  if (card) { card.tabIndex = -1; card.focus({ preventScroll: true }); card.scrollIntoView({ block: 'center', behavior: 'smooth' }); card.animate([{ outline: '2px solid #b7d9c5' }, { outline: '2px solid transparent' }], { duration: 3500 }); }
  modal(task.title, `<p>${esc(dateLabel(date))} · ${esc(task.start)} – ${esc(task.end)}</p><p>${esc(task.category)} · ${task.skipped ? 'Skipped' : task.done ? 'Completed' : 'Planned'}</p>${task.skipped ? `<p>${esc(task.skipReason)}</p>` : ''}${task.done || task.skipped ? '' : button('Start this task', 'notification-start', true, `data-id="${esc(task.id)}"`)} <button type="button" class="btn" data-action="close">View day plan</button>`);
};
const splashGreeting = document.getElementById('splash-greeting');
if (splashGreeting && (lastStored || state.settings.onboarded) && state.settings.name) splashGreeting.textContent = `Welcome back, ${state.settings.name}`;
setTimeout(() => document.getElementById('app-splash')?.classList.add('splash-hide'), 950);
setTimeout(() => document.getElementById('app-splash')?.remove(), 1500);
const previewView = new URLSearchParams(location.search).get('preview');
let onboardDraft = { step: 1, name: '', gender: '', religion: '', dob: '', phone: '', bio: '' };
function ensureBirthdayEvent(dob, name) {
  state.events = (state.events || []).filter(e => e.id !== 'steady-birthday-event');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return;
  const today = dayKey(), yr = Number(today.slice(0, 4)), md = dob.slice(4);
  let nextDate = `${yr}${md}`;
  if (nextDate < today) nextDate = `${yr + 1}${md}`;
  const first = String(name || 'Your').trim().split(/\s+/)[0] || 'Your';
  state.events.push({ id: 'steady-birthday-event', title: `${first}’s Birthday 🎂`, date: nextDate, time: '', category: 'Birthday', notes: 'Wishing you a year of peace, clarity, and steady growth.' });
}
let bdayCtx = null;
function playBirthdayTune() {
  try {
    if (bdayCtx) { bdayCtx.close().catch(() => { }); bdayCtx = null; }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx(); bdayCtx = ctx;
    const melody = [
      [392.00, 0.3], [392.00, 0.25], [440.00, 0.55], [392.00, 0.55], [523.25, 0.55], [493.88, 1.0],
      [392.00, 0.3], [392.00, 0.25], [440.00, 0.55], [392.00, 0.55], [587.33, 0.55], [523.25, 1.0],
      [392.00, 0.3], [392.00, 0.25], [783.99, 0.55], [659.25, 0.55], [523.25, 0.55], [493.88, 0.55], [440.00, 0.9],
      [698.46, 0.3], [698.46, 0.25], [659.25, 0.55], [523.25, 0.55], [587.33, 0.55], [523.25, 1.1]
    ];
    let t = ctx.currentTime + 0.05;
    for (const [freq, dur] of melody) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.9);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + dur * 0.92);
      t += dur;
    }
    setTimeout(() => { if (bdayCtx === ctx) { ctx.close().catch(() => { }); bdayCtx = null; } }, (t - ctx.currentTime + 0.5) * 1000);
  } catch { }
}
function checkBirthdayWish() {
  const dob = state.settings.dob;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return;
  const today = dayKey(), thisYear = today.slice(0, 4);
  if (dob.slice(5) !== today.slice(5)) return;
  if (state.settings.birthdayWishedYear === thisYear) return;
  state.settings.birthdayWishedYear = thisYear;
  ensureBirthdayEvent(dob, state.settings.name);
  save();
  const first = String(state.settings.name || 'Friend').trim().split(/\s+/)[0];
  playBirthdayTune();
  notify(`Happy Birthday, ${first}! 🎂`);
  if ('Notification' in window && Notification.permission === 'granted') {
    try { const n = new Notification(`Happy Birthday, ${first}! 🎂`, { body: 'May this year bring you calm strength, deep joy, and every good thing you are working toward.' }); n.onclick = () => { window.focus(); n.close?.(); }; } catch { }
  }
  if (!dialog.open) {
    modal(`Happy Birthday, ${first}! 🎂`, `<div class="onboard-card"><p>Today is all about celebrating <b>you</b>—every quiet step you’ve taken, every challenge you’ve carried with grace, and the bright chapters still ahead.</p><p class="tiny muted">May this new year of your life be filled with warmth, health, deep peace, and dreams that unfold gently into reality. We’re cheering for you, always.</p><div class="dialog-actions">${button('Replay birthday tune', 'play-birthday-tune')}${button('Thank you ♥', 'close', true)}</div></div>`);
  }
}
function showOnboardingModal() {
  onboardingLocked = true;
  document.body.classList.add('onboarding-lock');
  document.getElementById('app-splash')?.remove();
  const s = onboardDraft.step;
  const dots = `<div class="onboard-steps"><span class="pill">Step ${s} of 2</span><div class="onboard-dots"><i class="${s === 1 ? 'active' : ''}"></i><i class="${s === 2 ? 'active' : ''}"></i></div></div>`;
  const body = s === 1
    ? `<div class="onboard-card">${dots}<p class="tiny muted">Set up your personal space. Your data stays private on this device.</p><form id="onboarding-form" novalidate><label class="field">Your name<input class="input" name="name" maxlength="80" required autofocus value="${esc(onboardDraft.name)}" placeholder="Sam"></label><div class="two-fields"><label class="field">Gender<select class="input" name="gender" required>${[['', 'Select'], ['Prefer not to say', 'Prefer not to say'], ['Female', 'Female'], ['Male', 'Male'], ['Non-binary', 'Non-binary']].map(([v, label]) => `<option value="${v}" ${(onboardDraft.gender || '') === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="field">Religion<select class="input" name="religion" required>${[['', 'Select'], ['Muslim', 'Muslim'], ['Hindu', 'Hindu'], ['Christian', 'Christian'], ['Sikh', 'Sikh'], ['Buddhist', 'Buddhist'], ['Jewish', 'Jewish'], ['Other', 'Other'], ['Prefer not to say', 'Prefer not to say']].map(([v, label]) => `<option value="${v}" ${(onboardDraft.religion || '') === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div><div class="two-fields"><label class="field">Date of birth (DD/MM/YYYY)<input class="input" type="text" inputmode="numeric" name="dob" maxlength="10" required placeholder="DD/MM/YYYY" value="${esc(formatDobDisplay(onboardDraft.dob))}"></label><label class="field">Phone number<input class="input" type="tel" name="phone" maxlength="40" value="${esc(onboardDraft.phone)}" placeholder="e.g. +91 98765 43210"></label></div><label class="field">About your studies or work<input class="input" name="bio" maxlength="160" value="${esc(onboardDraft.bio)}" placeholder="e.g. Computer Science · Semester 4"></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions"><button class="btn btn-primary">Next →</button></div></form></div>`
    : `<div class="onboard-card">${dots}<p class="tiny muted">Optional: protect your Journal and Backup & settings with a passcode on this device. You can skip this and set it later.</p><form id="onboarding-form"><label class="field">Journal passcode (optional)<input class="input" type="password" name="passcode" minlength="4" maxlength="80" placeholder="At least 4 characters" autofocus></label><div class="error" data-form-error role="alert"></div><div class="dialog-actions">${button('← Back', 'onboard-back')}${button('Skip for now', 'onboard-skip')}<button class="btn btn-primary">Finish setup</button></div></form></div>`;
  modal(s === 1 ? 'Welcome to Steady' : 'Protect your Journal', body, true);
}
async function finishOnboarding(passcode) {
  const { name, gender, religion, dob, phone, bio } = onboardDraft;
  if (!name) return;
  Object.assign(state.settings, { name, gender, religion, dob, phone, bio, onboarded: true });
  ensureBirthdayEvent(dob, name);
  if (passcode) {
    state.settings.lockHash = await hashPasscode(passcode);
    unlockedThisSession = true;
  }
  onboardingLocked = false;
  document.body.classList.remove('onboarding-lock');
  if (save()) {
    render();
    modal(`Welcome, ${name}!`, `<div class="onboard-card"><p>Your personal Steady space is ready${bio ? ` for <b>${esc(bio)}</b>` : ''}.</p><p class="tiny muted">${dob ? 'Your birthday has been added to the Calendar. ' : ''}${passcode ? 'Journal privacy lock is enabled. ' : ''}Small steps. Kept promises.</p><div class="dialog-actions">${button('Start using Steady', 'close', true)}</div></div>`);
    notify(`Welcome to Steady, ${name}!`);
    setTimeout(checkBirthdayWish, 600);
  }
}
function flushAllPendingState() {
  try {
    if ($('#task-rows') && view === 'today' && (!day().planned || editing)) {
      readPlannerRows();
      saveDraft();
    }
    if (!state.settings.onboarded && $('#onboarding-form')) {
      const f = $('#onboarding-form');
      if (onboardDraft.step === 1) {
        onboardDraft.name = String(f.elements.name?.value ?? onboardDraft.name);
        onboardDraft.gender = String(f.elements.gender?.value ?? onboardDraft.gender);
        onboardDraft.religion = String(f.elements.religion?.value ?? onboardDraft.religion);
        const parsedDob = parseDobInput(f.elements.dob?.value || '');
        if (parsedDob) onboardDraft.dob = parsedDob;
        onboardDraft.phone = String(f.elements.phone?.value ?? onboardDraft.phone);
        onboardDraft.bio = String(f.elements.bio?.value ?? onboardDraft.bio);
      }
    }
    if (!blocked && lastStored !== null) {
      const cur = JSON.stringify(state);
      if (cur !== lastStored) save();
    }
    localStorage.setItem('steady.session', JSON.stringify({
      selectedDate,
      editing,
      onboardDraft: state.settings.onboarded ? null : onboardDraft
    }));
  } catch { }
}
window.steadyFlushBeforeBackground = flushAllPendingState;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAllPendingState(); });
window.addEventListener('pagehide', flushAllPendingState);
window.addEventListener('beforeunload', flushAllPendingState);
window.addEventListener('blur', flushAllPendingState);

try {
  const sess = JSON.parse(localStorage.getItem('steady.session') || 'null');
  if (sess && typeof sess === 'object') {
    if (typeof sess.selectedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sess.selectedDate)) selectedDate = sess.selectedDate;
    if (typeof sess.editing === 'boolean') editing = sess.editing;
    if (!state.settings.onboarded && sess.onboardDraft && typeof sess.onboardDraft === 'object') {
      Object.assign(onboardDraft, sess.onboardDraft);
    }
  }
} catch { }

if (previewView) { document.getElementById('app-splash')?.remove(); view = previewView; render(); }
else if (!state.settings.onboarded && (!lastStored || !state.settings.name?.trim()) && !blocked) { showOnboardingModal(); }
else {
  render();
  setTimeout(checkBirthdayWish, 1300);
}
window.steadyNotificationStatus = ok => notify(ok ? 'Notifications enabled!' : 'Please allow notifications in phone settings.');
window.steadyNotificationDetail = msg => modal('Notifications', `<p>${esc(msg)}</p><div class="dialog-actions">${button('OK', 'close', true)}</div>`);
window.webkit?.messageHandlers?.pageReady?.postMessage({});

refreshSalahSchedule();
setInterval(refreshSalahSchedule, 3600000);

let activeSelectMenu = null;
function closeSteadySelectMenu() {
  if (!activeSelectMenu) return;
  activeSelectMenu.menu.remove();
  activeSelectMenu.trigger.setAttribute('aria-expanded', 'false');
  activeSelectMenu = null;
}
function syncSteadySelectLabel(select, trigger) {
  const opt = select.options[select.selectedIndex] || select.options[0];
  const lbl = trigger.querySelector('.steady-select-label');
  if (lbl) lbl.textContent = opt ? opt.textContent : 'Select';
  trigger.classList.toggle('is-placeholder', !select.value);
  trigger.disabled = select.disabled;
}
function openSteadySelectMenu(select, trigger) {
  if (activeSelectMenu?.select === select) { closeSteadySelectMenu(); return; }
  closeSteadySelectMenu();
  const host = select.closest('dialog') || document.body;
  const menu = document.createElement('div');
  menu.className = 'panel steady-select-menu';
  menu.setAttribute('role', 'listbox');
  const opts = [...select.options];
  menu.innerHTML = opts.map((opt, idx) => `<button type="button" class="steady-select-option" role="option" data-idx="${idx}" aria-selected="${opt.selected}" ${opt.disabled ? 'disabled' : ''}><span>${esc(opt.textContent)}</span>${opt.selected ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' : ''}</button>`).join('');
  host.append(menu);
  const rect = trigger.getBoundingClientRect();
  const width = Math.max(rect.width, 160);
  menu.style.width = `${width}px`;
  menu.style.left = '0px';
  menu.style.top = '0px';
  const origin = menu.getBoundingClientRect();
  const targetLeft = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  let maxH, targetTop;
  if (spaceBelow >= 180 || spaceBelow >= spaceAbove) {
    maxH = Math.max(120, Math.min(260, spaceBelow));
    menu.style.maxHeight = `${maxH}px`;
    targetTop = rect.bottom + 6;
  } else {
    maxH = Math.max(120, Math.min(260, spaceAbove));
    menu.style.maxHeight = `${maxH}px`;
    const actualH = Math.min(maxH, menu.scrollHeight);
    targetTop = rect.top - 6 - actualH;
  }
  menu.style.left = `${targetLeft - origin.left}px`;
  menu.style.top = `${targetTop - origin.top}px`;
  trigger.setAttribute('aria-expanded', 'true');
  activeSelectMenu = { select, trigger, menu };
  menu.addEventListener('click', e => {
    const btn = e.target.closest('.steady-select-option');
    if (!btn || btn.disabled) return;
    const idx = Number(btn.dataset.idx);
    if (select.selectedIndex !== idx) {
      select.selectedIndex = idx;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    syncSteadySelectLabel(select, trigger);
    closeSteadySelectMenu();
    trigger.focus();
  });
  menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}
function enhanceSelects(root = document) {
  root.querySelectorAll('select:not([multiple]):not([data-steady-select])').forEach(select => {
    select.dataset.steadySelect = '1';
    if (select.required) select.required = false;
    const wrap = document.createElement('div');
    wrap.className = 'steady-select';
    if (select.classList.contains('input')) wrap.classList.add('steady-select-block');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `${select.className || 'input'} steady-select-trigger`;
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `<span class="steady-select-label"></span><svg class="steady-select-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
    select.parentNode.insertBefore(wrap, select);
    wrap.append(select, trigger);
    select.classList.add('steady-select-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    syncSteadySelectLabel(select, trigger);
    trigger.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openSteadySelectMenu(select, trigger);
    });
    select.addEventListener('change', () => syncSteadySelectLabel(select, trigger));
    new MutationObserver(() => syncSteadySelectLabel(select, trigger)).observe(select, { childList: true, attributes: true, attributeFilter: ['disabled'] });
  });
}
document.addEventListener('click', e => {
  if (activeSelectMenu && !activeSelectMenu.menu.contains(e.target) && !activeSelectMenu.trigger.contains(e.target)) closeSteadySelectMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeSelectMenu) {
    e.stopPropagation();
    const t = activeSelectMenu.trigger;
    closeSteadySelectMenu();
    t.focus();
  }
});
window.addEventListener('resize', closeSteadySelectMenu);
new MutationObserver(() => { enhanceSelects(document); enhanceDateInputs(document); enhanceTimeInputs(document); document.querySelectorAll('form:not([novalidate])').forEach(f => { f.noValidate = true; }); }).observe(document.body, { childList: true, subtree: true });
enhanceSelects(document);
enhanceTimeInputs(document);
document.querySelectorAll('form:not([novalidate])').forEach(f => { f.noValidate = true; });

function parse12hTime(raw) {
  const s = String(raw || '').trim();
  if (!s) return { hm: '', ampm: 'AM' };
  const m = s.match(/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i);
  if (!m) return { hm: s, ampm: /pm/i.test(s) ? 'PM' : 'AM' };
  let h = Number(m[1]);
  const min = m[2] ?? '00';
  let ampm = m[3] ? m[3].toUpperCase() : '';
  if (!ampm) {
    if (h >= 12) { ampm = 'PM'; if (h > 12) h -= 12; }
    else { ampm = 'AM'; if (h === 0) h = 12; }
  } else if (h === 0) {
    h = 12;
  } else if (h > 12) {
    h -= 12;
    ampm = 'PM';
  }
  return { hm: `${String(h).padStart(2, '0')}:${min}`, ampm };
}
function to24hTime(hm, ampm) {
  const m = String(hm || '').trim().match(/^(\d{1,2})(?::([0-5]\d))?$/);
  if (!m) return '';
  let h = Number(m[1]);
  const min = m[2] ?? '00';
  if (h < 1 || h > 12) return '';
  if (ampm === 'AM' && h === 12) h = 0;
  else if (ampm === 'PM' && h < 12) h += 12;
  return `${String(h).padStart(2, '0')}:${min}`;
}
let activeClockMenu = null;
function closeSteadyClockMenu() {
  if (!activeClockMenu) return;
  activeClockMenu.menu.remove();
  activeClockMenu.trigger.setAttribute('aria-expanded', 'false');
  activeClockMenu = null;
}
function openSteadyClockMenu(input, trigger, { allowClear = false, onSync } = {}) {
  if (activeClockMenu?.input === input) { closeSteadyClockMenu(); return; }
  closeSteadySelectMenu();
  closeSteadyDateMenu();
  closeSteadyClockMenu();
  const host = input.closest('dialog') || document.body;
  const menu = document.createElement('div');
  menu.className = 'panel steady-clock-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Choose time');
  const parsed = parse12hTime(input.value);
  const hmParts = (parsed.hm || '12:00').split(':');
  let selH = Math.min(12, Math.max(1, Number(hmParts[0]) || 12));
  let selM = Math.min(59, Math.max(0, Number(hmParts[1]) || 0));
  let selAmpm = parsed.ampm || 'AM';
  let mode = 'hours';
  function positionMenu() {
    const rect = trigger.getBoundingClientRect();
    const width = 272;
    menu.style.width = `${width}px`;
    menu.style.left = '0px';
    menu.style.top = '0px';
    const origin = menu.getBoundingClientRect();
    const targetLeft = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const targetTop = (spaceBelow >= 310 || spaceBelow >= spaceAbove)
      ? rect.bottom + 6
      : Math.max(8, rect.top - 6 - menu.offsetHeight);
    menu.style.left = `${targetLeft - origin.left}px`;
    menu.style.top = `${targetTop - origin.top}px`;
  }
  function commitTime() {
    const v24 = to24hTime(`${String(selH).padStart(2, '0')}:${String(selM).padStart(2, '0')}`, selAmpm);
    if (input.value !== v24) {
      input.value = v24;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    onSync?.();
  }
  function drawMenu() {
    const hStr = String(selH).padStart(2, '0');
    const mStr = String(selM).padStart(2, '0');
    const head = `<div class="steady-clock-head"><div class="steady-clock-readout"><button type="button" class="steady-clock-part ${mode === 'hours' ? 'active' : ''}" data-clock-mode="hours">${hStr}</button><span>:</span><button type="button" class="steady-clock-part ${mode === 'minutes' ? 'active' : ''}" data-clock-mode="minutes">${mStr}</button></div><div class="steady-clock-ampm"><button type="button" class="${selAmpm === 'AM' ? 'active' : ''}" data-clock-ampm="AM">AM</button><button type="button" class="${selAmpm === 'PM' ? 'active' : ''}" data-clock-ampm="PM">PM</button></div></div>`;
    const deg = mode === 'hours' ? (selH % 12) * 30 : selM * 6;
    const items = mode === 'hours'
      ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n, i) => ({ val: n, label: String(n), idx: i, active: selH === n }))
      : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((n, i) => ({ val: n, label: String(n).padStart(2, '0'), idx: i, active: selM === n }));
    const r = 80, cx = 102, cy = 102;
    const dialNums = items.map(it => {
      const ang = (it.idx * 30 - 90) * Math.PI / 180;
      const x = cx + r * Math.cos(ang), y = cy + r * Math.sin(ang);
      return `<button type="button" class="steady-clock-num ${it.active ? 'active' : ''}" data-clock-val="${it.val}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${it.label}</button>`;
    }).join('');
    const dial = `<div class="steady-clock-dial"><div class="steady-clock-hand" style="transform:translate(-50%,-100%) rotate(${deg}deg)"></div><div class="steady-clock-center"></div>${dialNums}</div>`;
    const fine = mode === 'minutes' ? `<div class="steady-clock-fine"><button type="button" data-clock-step="-1">-1 min</button><span>:${mStr}</span><button type="button" data-clock-step="1">+1 min</button></div>` : '';
    const foot = `<div class="steady-date-foot">${allowClear ? '<button type="button" class="text-btn" data-clock-clear>Clear</button>' : '<span></span>'}<button type="button" class="text-btn" data-clock-done>Done</button></div>`;
    menu.innerHTML = head + dial + fine + foot;
  }
  host.append(menu);
  drawMenu();
  positionMenu();
  trigger.setAttribute('aria-expanded', 'true');
  activeClockMenu = { input, trigger, menu };
  menu.addEventListener('click', e => {
    e.stopPropagation();
    const modeBtn = e.target.closest('[data-clock-mode]');
    if (modeBtn) { mode = modeBtn.dataset.clockMode; drawMenu(); return; }
    const ampmBtn = e.target.closest('[data-clock-ampm]');
    if (ampmBtn) { selAmpm = ampmBtn.dataset.clockAmpm; commitTime(); drawMenu(); return; }
    const valBtn = e.target.closest('[data-clock-val]');
    if (valBtn) {
      const v = Number(valBtn.dataset.clockVal);
      if (mode === 'hours') { selH = v; commitTime(); mode = 'minutes'; drawMenu(); }
      else { selM = v; commitTime(); drawMenu(); }
      return;
    }
    const stepBtn = e.target.closest('[data-clock-step]');
    if (stepBtn) { selM = (selM + Number(stepBtn.dataset.clockStep) + 60) % 60; commitTime(); drawMenu(); return; }
    if (e.target.closest('[data-clock-clear]')) {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      onSync?.();
      closeSteadyClockMenu();
      return;
    }
    if (e.target.closest('[data-clock-done]')) { commitTime(); closeSteadyClockMenu(); trigger.focus(); }
  });
}
function enhanceTimeInputs(root = document) {
  root.querySelectorAll('input[type="time"]:not([data-steady-time]), input[data-field="start"]:not([data-steady-time]), input[data-field="end"]:not([data-steady-time])').forEach(input => {
    const isNativeTime = input.type === 'time';
    const isOptional = isNativeTime ? !input.required : true;
    input.dataset.steadyTime = '1';
    if (input.required) input.required = false;
    const wrap = document.createElement('div');
    wrap.className = 'steady-time-wrap';
    const box = document.createElement('div');
    box.className = `${input.className || 'input'} steady-time-box`;
    const hhIn = document.createElement('input');
    hhIn.type = 'text';
    hhIn.inputMode = 'numeric';
    hhIn.pattern = '[0-9]*';
    hhIn.maxLength = 2;
    hhIn.placeholder = 'hh';
    hhIn.className = 'steady-time-seg';
    hhIn.setAttribute('aria-label', `${input.getAttribute('aria-label') || 'Time'} hour`);
    const colon = document.createElement('span');
    colon.className = 'steady-time-colon';
    colon.textContent = ':';
    const mmIn = document.createElement('input');
    mmIn.type = 'text';
    mmIn.inputMode = 'numeric';
    mmIn.pattern = '[0-9]*';
    mmIn.maxLength = 2;
    mmIn.placeholder = 'mm';
    mmIn.className = 'steady-time-seg';
    mmIn.setAttribute('aria-label', `${input.getAttribute('aria-label') || 'Time'} minute`);
    const clockBtn = document.createElement('button');
    clockBtn.type = 'button';
    clockBtn.className = 'steady-clock-btn';
    clockBtn.setAttribute('aria-label', 'Open clock picker');
    clockBtn.setAttribute('aria-haspopup', 'dialog');
    clockBtn.setAttribute('aria-expanded', 'false');
    clockBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#clock"/></svg>';
    const ampmBtn = document.createElement('button');
    ampmBtn.type = 'button';
    ampmBtn.className = 'btn steady-ampm-btn';
    const syncFromInput = () => {
      const p = parse12hTime(input.value);
      if (p.hm && /^\d{1,2}:[0-5]\d$/.test(p.hm)) {
        const [h, m] = p.hm.split(':');
        hhIn.value = h.padStart(2, '0');
        mmIn.value = m;
        ampmBtn.textContent = p.ampm;
      } else {
        hhIn.value = '';
        mmIn.value = '';
        ampmBtn.textContent = p.ampm || 'AM';
      }
    };
    syncFromInput();
    box.append(hhIn, colon, mmIn, clockBtn);
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input, box, ampmBtn);
    input.classList.add('steady-select-native');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    const syncNative = () => {
      const hRaw = hhIn.value.replace(/\D/g, '');
      const mRaw = mmIn.value.replace(/\D/g, '');
      if (!hRaw) {
        if (input.value !== '') {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      let hNum = Number(hRaw);
      if (hNum === 0) { hNum = 12; ampmBtn.textContent = 'AM'; }
      else if (hNum > 12 && hNum <= 23) { hNum -= 12; ampmBtn.textContent = 'PM'; }
      else if (hNum > 12) hNum = 12;
      let mNum = mRaw ? Number(mRaw) : 0;
      if (mNum > 59) mNum = 59;
      const v24 = to24hTime(`${String(hNum).padStart(2, '0')}:${String(mNum).padStart(2, '0')}`, ampmBtn.textContent);
      if (input.value !== v24) {
        input.value = v24;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    [hhIn, mmIn].forEach(seg => {
      seg.addEventListener('focus', () => seg.select());
    });
    hhIn.addEventListener('input', () => {
      clearFieldError(input);
      let d = hhIn.value.replace(/\D/g, '').slice(0, 2);
      if (d.length === 2) {
        let n = Number(d);
        if (n === 0) { n = 12; ampmBtn.textContent = 'AM'; }
        else if (n >= 13 && n <= 23) { n -= 12; ampmBtn.textContent = 'PM'; }
        else if (n > 12) n = 12;
        d = String(n).padStart(2, '0');
        hhIn.value = d;
        if (!mmIn.value) mmIn.value = '00';
        syncNative();
        mmIn.focus();
        mmIn.select();
        return;
      }
      hhIn.value = d;
      if (d.length === 1 && Number(d) >= 2) {
        hhIn.value = '0' + d;
        if (!mmIn.value) mmIn.value = '00';
        syncNative();
        mmIn.focus();
        mmIn.select();
        return;
      }
      if (d && !mmIn.value) mmIn.value = '00';
      syncNative();
    });
    hhIn.addEventListener('keydown', e => {
      if (e.key === ':' || e.key === 'ArrowRight') { e.preventDefault(); mmIn.focus(); mmIn.select(); }
    });
    hhIn.addEventListener('blur', () => {
      if (!hhIn.value && mmIn.value) hhIn.value = '12';
      else if (hhIn.value.length === 1) {
        const n = Number(hhIn.value);
        hhIn.value = n === 0 ? '12' : String(n).padStart(2, '0');
      }
      if (hhIn.value && !mmIn.value) mmIn.value = '00';
      syncNative();
    });
    mmIn.addEventListener('input', () => {
      clearFieldError(input);
      let d = mmIn.value.replace(/\D/g, '').slice(0, 2);
      if (d.length === 2) {
        const n = Math.min(59, Number(d));
        d = String(n).padStart(2, '0');
      }
      mmIn.value = d;
      if (d && !hhIn.value) hhIn.value = '12';
      syncNative();
    });
    mmIn.addEventListener('keydown', e => {
      if ((e.key === 'Backspace' && !mmIn.value) || e.key === 'ArrowLeft') { e.preventDefault(); hhIn.focus(); hhIn.select(); }
    });
    mmIn.addEventListener('blur', () => {
      if (hhIn.value) {
        if (!mmIn.value) mmIn.value = '00';
        else if (mmIn.value.length === 1) mmIn.value = String(Math.min(59, Number(mmIn.value))).padStart(2, '0');
      }
      syncNative();
    });
    ampmBtn.addEventListener('click', () => {
      ampmBtn.textContent = ampmBtn.textContent === 'AM' ? 'PM' : 'AM';
      syncNative();
    });
    clockBtn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openSteadyClockMenu(input, clockBtn, { allowClear: isOptional, onSync: syncFromInput });
    });
    box.addEventListener('click', e => {
      if (e.target === box || e.target === colon) { hhIn.focus(); hhIn.select(); }
    });
    input.addEventListener('change', syncFromInput);
  });
}

let activeDateMenu = null;
function closeSteadyDateMenu() {
  if (!activeDateMenu) return;
  activeDateMenu.menu.remove();
  activeDateMenu.trigger.setAttribute('aria-expanded', 'false');
  activeDateMenu = null;
}
function formatDateTrigger(val) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val || '')) return 'Select date';
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function syncSteadyDateLabel(input, trigger) {
  const lbl = trigger.querySelector('.steady-select-label');
  if (lbl) lbl.textContent = formatDateTrigger(input.value);
  trigger.classList.toggle('is-placeholder', !input.value);
  trigger.disabled = input.disabled;
}
function openSteadyDateMenu(input, trigger) {
  if (activeDateMenu?.input === input) { closeSteadyDateMenu(); return; }
  closeSteadySelectMenu();
  closeSteadyDateMenu();
  closeSteadyClockMenu();
  const host = input.closest('dialog') || document.body;
  const menu = document.createElement('div');
  menu.className = 'panel steady-date-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Choose date');
  const today = dayKey();
  const initVal = /^\d{4}-\d{2}-\d{2}$/.test(input.value) ? input.value : today;
  let [viewY, viewM] = initVal.split('-').map(Number);
  viewM -= 1;
  let mode = 'days';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fullMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function positionMenu() {
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(310, Math.max(270, rect.width));
    menu.style.width = `${width}px`;
    menu.style.left = '0px';
    menu.style.top = '0px';
    const origin = menu.getBoundingClientRect();
    const targetLeft = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const targetTop = (spaceBelow >= 280 || spaceBelow >= spaceAbove)
      ? rect.bottom + 6
      : Math.max(8, rect.top - 6 - menu.offsetHeight);
    menu.style.left = `${targetLeft - origin.left}px`;
    menu.style.top = `${targetTop - origin.top}px`;
  }
  function commitDate(val) {
    input.value = val;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    syncSteadyDateLabel(input, trigger);
    closeSteadyDateMenu();
    trigger.focus();
  }
  function drawMenu() {
    const head = `<div class="steady-date-head"><button type="button" class="icon-btn" data-date-nav="-1" aria-label="Previous month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><div class="steady-date-ym"><button type="button" class="chip" data-date-mode="months">${fullMonths[viewM]}</button><button type="button" class="chip" data-date-mode="years">${viewY}</button></div><button type="button" class="icon-btn" data-date-nav="1" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button></div>`;
    let body = '';
    if (mode === 'months') {
      body = `<div class="steady-date-months">${months.map((m, i) => `<button type="button" class="steady-date-cell ${i === viewM ? 'active' : ''}" data-pick-month="${i}">${m}</button>`).join('')}</div>`;
    } else if (mode === 'years') {
      const maxY = new Date().getFullYear() + 5;
      const years = [];
      for (let y = maxY; y >= 1935; y--) years.push(y);
      body = `<div class="steady-date-years">${years.map(y => `<button type="button" class="steady-date-cell ${y === viewY ? 'active' : ''}" data-pick-year="${y}">${y}</button>`).join('')}</div>`;
    } else {
      const firstDow = new Date(viewY, viewM, 1).getDay();
      const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < firstDow; i++) cells.push('<span></span>');
      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${viewY}-${String(viewM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cls = ['steady-date-cell', input.value === key ? 'active' : '', today === key ? 'today' : ''].filter(Boolean).join(' ');
        cells.push(`<button type="button" class="${cls}" data-pick-day="${key}">${d}</button>`);
      }
      body = `<div class="steady-date-weekdays"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div><div class="steady-date-grid">${cells.join('')}</div>`;
    }
    const foot = `<div class="steady-date-foot"><button type="button" class="text-btn" data-date-clear>Clear</button><button type="button" class="text-btn" data-date-today>Today</button></div>`;
    menu.innerHTML = head + body + foot;
    if (mode === 'years') menu.querySelector('.steady-date-years .active')?.scrollIntoView({ block: 'center' });
  }
  host.append(menu);
  drawMenu();
  positionMenu();
  trigger.setAttribute('aria-expanded', 'true');
  activeDateMenu = { input, trigger, menu };
  menu.addEventListener('click', e => {
    e.stopPropagation();
    const nav = e.target.closest('[data-date-nav]');
    if (nav) {
      viewM += Number(nav.dataset.dateNav);
      if (viewM < 0) { viewM = 11; viewY--; } else if (viewM > 11) { viewM = 0; viewY++; }
      mode = 'days';
      drawMenu();
      return;
    }
    const modeBtn = e.target.closest('[data-date-mode]');
    if (modeBtn) {
      const nextMode = modeBtn.dataset.dateMode;
      mode = mode === nextMode ? 'days' : nextMode;
      drawMenu();
      return;
    }
    const mBtn = e.target.closest('[data-pick-month]');
    if (mBtn) { viewM = Number(mBtn.dataset.pickMonth); mode = 'days'; drawMenu(); return; }
    const yBtn = e.target.closest('[data-pick-year]');
    if (yBtn) { viewY = Number(yBtn.dataset.pickYear); mode = 'days'; drawMenu(); return; }
    const dBtn = e.target.closest('[data-pick-day]');
    if (dBtn) { commitDate(dBtn.dataset.pickDay); return; }
    if (e.target.closest('[data-date-today]')) { commitDate(today); return; }
    if (e.target.closest('[data-date-clear]')) { commitDate(''); return; }
  });
}
function enhanceDateInputs(root = document) {
  root.querySelectorAll('input[type="date"]:not([data-steady-date])').forEach(input => {
    input.dataset.steadyDate = '1';
    if (input.required) input.required = false;
    const wrap = document.createElement('div');
    wrap.className = 'steady-select steady-select-block';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = `${input.className || 'input'} steady-select-trigger`;
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `<span class="steady-select-label"></span><svg class="steady-select-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#calendar"/></svg>`;
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input, trigger);
    input.classList.add('steady-select-native');
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    syncSteadyDateLabel(input, trigger);
    trigger.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      openSteadyDateMenu(input, trigger);
    });
    input.addEventListener('change', () => syncSteadyDateLabel(input, trigger));
  });
}
document.addEventListener('click', e => {
  if (activeDateMenu && !activeDateMenu.menu.contains(e.target) && !activeDateMenu.trigger.contains(e.target)) closeSteadyDateMenu();
  if (activeClockMenu && !activeClockMenu.menu.contains(e.target) && !activeClockMenu.trigger.contains(e.target)) closeSteadyClockMenu();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeDateMenu) {
    e.stopPropagation();
    const t = activeDateMenu.trigger;
    closeSteadyDateMenu();
    t.focus();
  }
  if (e.key === 'Escape' && activeClockMenu) {
    e.stopPropagation();
    const t = activeClockMenu.trigger;
    closeSteadyClockMenu();
    t.focus();
  }
});
window.addEventListener('resize', () => { closeSteadyDateMenu(); closeSteadyClockMenu(); });
enhanceDateInputs(document);
