'use strict';

// Keep the room in reach while editing one of its linked assets.
let lastRoomId;
function studioRoom() {
  const rooms = project.assets.filter(a => a.kind === 'map');
  if (doc.kind === 'map') return doc;
  const linked = rooms.filter(r => r.tilesetId === doc.id || r.objects?.some(o => o.src === doc.id));
  const choices = linked.length ? linked : rooms;
  return choices.find(r => r.id === lastRoomId) || choices[0];
}
function studioJump(asset, tool) {
  closeSheet();
  if (live) commitLive();
  switchAsset(asset.id);
  if (tool) setTool(tool);
  if (asset.frames.length > 1 && !S.showTimeline) {
    S.showTimeline = true; saveS(); buildTimeline(); fit();
  }
}
function openStudio() {
  openSheet('studio', 'Game studio', studioSheet);
}
function studioSheet(b) {
  const room = studioRoom();
  const row = (...kids) => h('div', {class:'studioRow'}, ...kids);
  const title = text => h('h4', {}, text);
  const hint = text => h('p', {class:'studioHint'}, text);
  const run = () => {
    studioJump(room);
    commitFloat();
    openPlay();
  };
  if (!room) b.append(row(btn('Build a street',newStreet,'pri'),btn('Scene tools',()=>openScene())));
  if (doc.kind==='sprite' && room) b.append(row(btn('Scene tools',()=>openScene())));
  if (room) {
    b.append(title(room.name), row(btn('Play game', run, 'pri', 'play'), btn('Edit room', () => studioJump(room,'objects'))));
    const strip = h('div', {class:'studioStrip'});
    const ids = new Set([room.tilesetId, ...(room.objects || []).map(o => o.src)]);
    for (const a of project.assets) {
      if (!ids.has(a.id)) continue;
      const thumb = arrToCanvas(composite(0, {float:false}, a), a.w, a.h);
      strip.append(h('button', {class:'studioAsset' + (doc === a ? ' selected' : ''), onclick:() => studioJump(a)}, thumb, h('span',{},a.name)));
    }
    b.append(title('Edit linked art'), strip, hint('Changes appear in every copy. Tap the gamepad to return and play.'));
    b.append(row(btn('Tiles', () => { S.tileMode = 'paint'; studioJump(room,'tiles'); }), btn('Objects', () => studioJump(room,'objects')),
      btn('Collision', () => { S.tileMode = 'collide'; studioJump(room,'tiles'); })));
  } else {
    b.append(title('Start with a playable scene'));
  }
  const starter = h('button', {class:'streetCard', onclick: async () => {
    if (starter.disabled) return;
    starter.disabled = true;
    try {
      if (!await saveBeforeSwitch()) return;
      const next = createStreetProject();
      closeSheet(); stopPlay();
      doc = hydrate(next);
      S.tileIdx = 0; S.tileMode = 'paint'; S.showTimeline = false;
      S.objSrc = null; S.moveBackdrop = false;
      setupDoc(); setTool('objects'); fit();
      openStudio();
    } finally { starter.disabled = false; }
  }}, h('img',{src:'street.png',alt:''}), h('span',{},h('strong',{},'Lantern Lane'), 'New editable game  +'));
  if (!room) b.append(starter, hint('Creates a separate project. Your work stays in Files.'));
  if (doc.kind==='sprite' && !room) b.append(row(btn('Make playable room', makeStage)));
  b.append(title('Create'), row(btn('Light', () => {closeSheet(); openLight();}), btn('Animate', () => {closeSheet(); openAnimation();}), btn('Assets', openProjectSheet)),
    row(btn('+ Sprite', () => newAssetDialog('sprite')), btn('+ Tileset', () => newAssetDialog('tileset')), btn('+ Room', newRoomDialog)));
  if (!room) b.append(hint('Build your own game with a sprite, a tileset and a room. Place your sprite with Objects to set the starting point.'));
  if (room) b.append(title('Start another project'), starter);
  b.append(row(btn('Back to drawing',closeSheet),btn('Save project file',exportProject)));
}
