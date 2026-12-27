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
  closeSheet(); if (!asset) return;
  if (live) commitLive();
  const was = doc; switchAsset(asset.id);
  if (tool) setTool(tool);
  if (was && was.kind === 'sprite' && doc.kind === 'map' && S.tool === 'objects') backInRoom(was);
  if (asset.frames.length > 1 && !S.showTimeline) {
    S.showTimeline = true; saveS(); buildTimeline(); fit();
  }
}
