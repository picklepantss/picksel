'use strict';
/* Picksel — Keep: work that stays, and an app that always starts.
   Everything lives on this device. A backup is one zip with a .picksel for every project; it can be opened here, on another
   phone, or taken apart on a computer. The app itself starts from its own saved copy and updates in the background. */

Object.assign(ICONS, { save: '<path d="M12 4v10M8 10.500l4 4 4-4M5 16v3.500h14V16"/>', home: '<path d="M4 11.500L12 4.500l8 7M6.500 9.500V20h11V9.500M10 20v-5.500h4V20"/>' });
const inSafariTab = () => 'standalone' in navigator && !installed(); // iPhone and iPad, not on the Home Screen
const daysAgo = t => { const d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? 'today' : d < 2 ? 'yesterday' : d + ' days ago'; };

/* ---------- everything in one file ---------- */
async function backupAll() {
  commitFloat(); if (!await saveNow()) return toast('Could not save first. Free some space and try again.');
  const list = (await DB.allMeta()).sort((a, b) => b.updated - a.updated), files = [], used = new Set(); if (!list.length) return toast('Nothing to back up yet');
  for (const [i, m] of list.entries()) {
    if (list.length > 1) toast(`Packing ${i + 1} of ${list.length}…`); const d = await DB.get(m.id); if (!d) continue;
    const base = safeName(d.name || 'Untitled'); let name = base, k = 2; while (used.has(name.toLowerCase())) name = base + '_' + k++; used.add(name.toLowerCase());
    files.push({ name: name + '.picksel', data: await blobBytes(await packProject(d, m.updated)) });
  }
  files.push({ name: 'settings.json', data: new TextEncoder().encode(JSON.stringify({ brushes: S.brushes || [] })) });
  const day = new Date(), two = n => String(n).padStart(2, '0');
  if (await deliver(Formats.zip(files), `Picksel_backup_${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.zip`)) { S.lastBackup = Date.now(); flushSettings(); if (sheetName === 'file') renderSheet(); }
}
// Puts back what is missing. What exists here is never overwritten: a different version comes in as a copy.
async function restoreBackup(files) {
  const names = Object.keys(files).filter(n => /\.picksel$/i.test(n)); if (!names.length) throw Error('There is nothing from Picksel in this file'); if (!await saveBeforeSwitch()) return;
  const have = new Map((await DB.allMeta()).map(m => [m.id, m])); let back = 0, same = 0, bad = 0, first = null;
  for (const [i, n] of names.entries()) {
    toast(`Bringing back ${i + 1} of ${names.length}…`);
    try {
      const u8 = files[n], d = await readPicksel(await Formats.unzip(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)), n.replace(/^.*\/|\.picksel$/gi, '')), old = have.get(d.id), when = d.updated || Date.now(), print = d.print; delete d.updated; delete d.print;
      if (old && printOf(await DB.get(d.id)) === print) { same++; continue; } if (old) { d.id = nid(); d.name += ' (backup)'; }
      await DB.put(d, asProject(structuredClone(d), a => thumbURL(a)), when); back++; if (!first || when > first.when) first = { id: d.id, when };
    } catch (e) { console.error(n, e); bad++; }
  }
  try { const s = files['settings.json'] && JSON.parse(new TextDecoder().decode(files['settings.json'])), ids = new Set((S.brushes || []).map(b => b.id)); if (s && Array.isArray(s.brushes)) { S.brushes = [...(S.brushes || []), ...s.brushes.filter(b => b && b.id && Array.isArray(b.px) && !ids.has(b.id))].slice(-16); saveS(); } } catch {}
  const text = [back ? `${back} project${back > 1 ? 's' : ''} brought back` : '', same ? `${same} already here` : '', bad ? `${bad} could not be read` : ''].filter(Boolean).join(' · ') || 'Nothing new in it';
  const blank = project.assets.length === 1 && !canUndo(); if (first && blank) await openProject(first.id); toast(text); if (sheetName !== 'file' || !sheetBuild) { closeSheet(); openSheet('file', 'Picksel', fileSheet); } else renderSheet();
}
// Runs fn as if d were the open project, then puts everything back.
function asProject(d, fn) { const was = [project, doc]; try { return fn(hydrate(d)); } finally { [project, doc] = was; moodVer++; compDirty = true; } }

/* ---------- where it lives ---------- */
function keepRows() {
  const last = S.lastBackup ? 'Last one: ' + daysAgo(S.lastBackup) : 'One file for iCloud Drive or a computer. None made yet';
  return [navRow('save', 'Back up everything', last, madeFile(backupAll)), inSafariTab() ? navRow('home', 'Keep it safe: use it as an app', 'Safari deletes the work of sites you do not visit', keepSafe) : null];
}
async function keepSafe() {
  S.toldSafe = 1; saveS(); const worth = canUndo() || (await DB.allMeta().catch(() => [])).length > 1;
  return dialog((box, close) => {
    box.append(h('h3', {}, 'Picksel on your Home Screen'), h('p', {}, 'Full screen, no address bar, and it starts without a network. It is also safer: Safari deletes what a site has stored after 7 days of browsing without a visit to it.'),
      h('ol', { class: 'gSteps_' }, [worth ? 'Back up everything first. The app keeps its own storage and starts empty.' : null, 'Tap Share in Safari, then “Add to Home Screen”.', worth ? 'Open Picksel from there, tap ☰, “Open a file”, and pick the backup.' : 'Open Picksel from there and start.'].filter(Boolean).map(t => h('li', {}, t))),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Later'), worth ? h('button', { class: 'btn pri', onclick: () => { close(); backupAll(); } }, 'Back up now') : h('button', { class: 'btn pri', onclick: () => close() }, 'Got it')));
  });
}
// Ask the browser to keep our storage, and say it once when work is at risk: at the start, never in the middle of drawing.
function guardStorage() {
  try { if (navigator.storage && navigator.storage.persist && !/firefox/i.test(navigator.userAgent)) navigator.storage.persist().catch(() => {}); } catch {}
  if (inSafariTab() && S.lastProject && !S.toldSafe && H.nodes.size > 40) setTimeout(() => { if (!stroke && !run && !sheetBuild && !$('dlg').classList.contains('show')) keepSafe(); }, 1200);
}

/* ---------- starting and updating ----------
   The service worker answers from its saved copy at once. A new version is fetched whole beside it; when it is complete,
   a button offers it, and otherwise it is there the next time the app is opened. */
const verNum = v => String(v).split('.').map(n => +n || 0).reduce((a, n) => a * 1000 + n, 0);
const workerOk = 'serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search));
let worker = null, swapping = false, lastLook = 0, askedByHand = false;
async function startWorker() {
  if (!workerOk) return;
  try {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (swapping) location.reload(); });
    worker = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const watch = w => { if (!w) return; const ready = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); else if (w.state === 'redundant' && askedByHand && !swapping) toast('The new version did not arrive whole. This one keeps working.'); }; ready(); w.addEventListener('statechange', ready); };
    watch(worker.waiting || worker.installing); worker.addEventListener('updatefound', () => watch(worker.installing));
  } catch (e) { console.warn(e); }
}
function offerUpdate(w) {
  const c = new MessageChannel(); c.port1.onmessage = e => {
    if (verNum(e.data) <= verNum(VERSION)) return w.postMessage('now'); // this page is already the new one
    const b = $('updPill'); b.textContent = `Version ${e.data} is ready. Tap to switch`; b.style.display = 'block';
    b.onclick = async () => { if (!await saveBeforeSwitch()) return; b.textContent = 'Switching…'; swapping = true; w.postMessage('now'); setTimeout(() => location.reload(), 4000); };
    if (askedByHand) b.click();
  }; w.postMessage('version', [c.port2]);
}
async function checkForUpdate(manual) {
  if (!/^https?:/.test(location.protocol) || (!manual && Date.now() - lastLook < 6e5)) return; lastLook = Date.now(); askedByHand = !!manual;
  try {
    const stop = new AbortController(); setTimeout(() => stop.abort(), 8000); const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store', signal: stop.signal }); if (!r.ok) throw 0;
    const live = (await r.json()).version; if (verNum(live) <= verNum(VERSION)) { if (manual) toast(`You have the latest version (${VERSION})`); return; }
    if (worker) { if (manual) toast(`Getting version ${live}…`); if (worker.waiting) offerUpdate(worker.waiting); else await worker.update(); }
    else { const b = $('updPill'); b.textContent = `Version ${live} is out. Tap to load it`; b.style.display = 'block'; b.onclick = async () => { if (await saveBeforeSwitch()) location.reload(); }; }
  } catch { if (manual) toast('Could not look. Are you online?'); }
}
