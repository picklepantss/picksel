'use strict';
/* Picksel — Share: the game leaves the phone as a link that plays, a zip for itch.io, or one file for a computer.
   A link holds the whole game after the #. Nothing is uploaded and there is no account. */
const playerPage = () => new URL('play.html', location.href.split(/[?#]/)[0]).href;
const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Packing takes about a second for every full-screen picture, so it happens beside the app.
let packer = null, packJob = 0;
function packText(p) {
  const id = ++packJob, here = () => Codec.toText(Codec.encode(p)); if (packer === 0) return Promise.resolve(here());
  return new Promise((res, rej) => {
    try {
      if (!packer) packer = new Worker(URL.createObjectURL(new Blob([`const C=(${pickselCodec})();onmessage=e=>{let t,x;try{t=C.toText(C.encode(e.data.p))}catch(q){x=String(q&&q.message||q)}postMessage({id:e.data.id,t,x})}`], { type: 'text/javascript' })));
      const got = e => { if (e.data.id !== id) return; packer.removeEventListener('message', got); if (e.data.x) rej(Error(e.data.x)); else res(e.data.t); }; packer.addEventListener('message', got); packer.onerror = () => { packer = 0; try { res(here()); } catch (e) { rej(e); } }; packer.postMessage({ id, p });
    } catch { packer = 0; try { res(here()); } catch (e) { rej(e); } }
  });
}
function gamePack() { if (!roomsOf().length) { toast('Make a room first'); return null; } try { return slimPack(buildPack({})); } catch (e) { console.error(e); toast(e.message || 'Could not pack the game'); return null; } }
// One page with everything in it: engine, sound chip, unpacker and the game.
function gameHtml(p, text) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>${escHtml(p.title || p.name || 'Game')}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:${p.ui.bg}}</style></head><body><script>
'use strict';
const pickselSynth=${pickselSynth};
const PK=(${pickselEngine})();
const C=(${pickselCodec})();
PK.mount(C.decode(C.fromText('${text}')),{synth:pickselSynth,title:true,save:true});
</script></body></html>
`;
}
const linkSize = n => n < 1000 ? n + ' letters' : (n / 1000).toFixed(n < 10000 ? 1 : 0) + ' thousand letters';
const linkText = n => `The game is ${linkSize(n)} long. ${linkAdvice(n)}`;
const linkAdvice = n => n <= 2000 ? 'Short enough for practically any app.' : n <= 12000 ? 'Fine to send in most messengers and by mail. Some apps cut long links, so try it on yourself first.' : n <= 60000 ? 'That is long. Many apps will cut it: try it on yourself first, or use a page on itch.io.' : 'Too long for most apps. Better put it on itch.io, below, and send that link.';
function openShare() { if (roomsOf().length) pushSheet('share', 'Share', shareSheet); else toast('Make a room first'); }
function shareSheet(b) {
  const p = gamePack(); if (!p) return; const name = p.title || p.name, state = h('p', { class: 'gHint' }, 'Folding the whole game into a link…'), send = btn('Send the link', () => sendLink(name), 'pri full', 'link'), copy = btn('Copy it', async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { toast('Copying was not allowed'); } }), look = btn('Open it myself', () => { const w = open(link, '_blank'); if (!w) toast('The browser blocked the new page'); }); let link = '', text = '';
  const wait = on => { for (const x of [send, copy, look]) { x.disabled = on; x.style.opacity = on ? .45 : ''; } }; wait(true);
  const sendLink = async title => { if (navigator.share) { try { await navigator.share({ title, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(link); toast('Link copied. Paste it anywhere.'); } catch { toast('Could not share from here'); } };
  const job = packText(p).then(t => { text = t; link = playerPage() + '#' + t; state.textContent = linkText(link.length); wait(false); return t; }).catch(e => { state.textContent = 'Could not make a link: ' + e.message; throw e; }); job.catch(() => {});
  const need = async () => { if (!text) toast('Packing…'); try { return await job; } catch { return null; } };
  b.append(h('h4', {}, 'A link that plays'), h('p', { class: 'gHint' }, 'Opens on any phone or computer. No app, no account, nothing is uploaded: the game itself is in the link.'), send, h('div', { class: 'gRow' }, copy, look), h('div', { class: 'gSame' }, state, h('p', { class: 'gHint', 'aria-hidden': 'true' }, linkText(12000)))); // as high as it will be, so nothing below jumps when the link is ready
  b.append(h('h4', {}, 'A page of its own'), h('div', { class: 'gList' }, navRow('goal', 'Zip for itch.io', 'Free page, short link, works on phones and computers', async () => { if (!await need()) return; deliver(Formats.zip([{ name: 'index.html', data: new TextEncoder().encode(gameHtml(p, text)) }, ...await coverFile()]), safeName(name) + '_itch.zip').then(itchSteps); }),
    navRow('share', 'One file for a computer', 'Double-click to play. An iPhone cannot open it from Messages or Files', async () => { if (!await need()) return; deliver(new Blob([gameHtml(p, text)], { type: 'text/html' }), safeName(name) + '.html'); })));
  b.append(h('h4', {}, 'To keep working on it'), h('div', { class: 'gList' }, navRow('layers', 'The project itself', 'A .picksel file with every layer, room, rule and tune', madeFile(exportProject)), navRow('more', 'Pictures, Aseprite, Godot…', 'Export what is on the canvas', () => pushSheet('export', 'Export ' + doc.name, exportSheet))));
}
function itchSteps() {
  return dialog((box, close) => { box.append(h('h3', {}, 'Putting it on itch.io'), h('ol', { class: 'gSteps_' }, ['On itch.io choose “Upload new project”.', 'Kind of project: HTML.', 'Upload the zip and tick “This file will be played in the browser”.', 'Embed options: “Click to launch in fullscreen”, and tick “Mobile friendly”.', 'cover.png in the zip is the picture for the page.', 'Set it to Public and save. The address of that page is your short link.'].map(t => h('li', {}, t))), h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: () => close() }, 'Got it'))); });
}
// The picture itch.io asks for: 630 × 500, whole pixels only.
async function coverFile() {
  try {
    const r = startRoom(), a = roomArr(r), z = r.w >= 315 && r.h >= 250 ? 2 : r.w >= 210 && r.h >= 167 ? 3 : 4, w = Math.ceil(630 / z), hh = Math.ceil(500 / z), hero = (r.objects || []).find(o => paramsOf(assetById(o.src) || {}, o).k === 'player');
    const cx = clamp(Math.round((hero ? hero.x : 0) - w / 3), 0, Math.max(0, r.w - w)), cy = clamp(Math.round((hero ? hero.y : 0) - hh / 2), 0, Math.max(0, r.h - hh)), px = new Uint32Array(630 * 500).fill(fromHex(roomSky(r)));
    for (let y = 0; y < 500; y++) for (let x = 0; x < 630; x++) { const X = cx + Math.floor(x / z), Y = cy + Math.floor(y / z); if (X < r.w && Y < r.h) blendPx(px, y * 630 + x, a[Y * r.w + X], 255); }
    return [{ name: 'cover.png', data: await Formats.png(px, 630, 500) }];
  } catch (e) { console.warn(e); return []; }
}
