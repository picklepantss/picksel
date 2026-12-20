'use strict';
// A self-contained, editable example. Palette indices stay local to this factory.
function createStreetProject(actorsOnly = false) {
  const palette = hexList([
    '0b0c1d 10152c 17203d 1e2c50 293963 42547b 8092ab d2e0db',
    '211a2c 332538 473142 5f3f48 80544f a86c50 d6955a f8bd6c',
    '261d30 453448 644854 8c6462 b58572 d8ab86 ffe1a5 fff8df',
    '6e2639 ad3539 f75e40 ff9938 ffda42 183942 207572 60d8ae',
    '18274a 2252a2 278ac9 71cfe4'
  ].join(' '));
  const room = mkAsset(320, 176, 'Lantern Lane', 'map');
  const hero = mkAsset(16, 24, 'Hero'), coin = mkAsset(12, 12, 'Coin');
  const truck = mkAsset(128, 48, 'Pickup'), city = mkAsset(320, 176, 'Old town');
  const road = mkAsset(96, 16, 'Street kit', 'tileset');
  Object.assign(room, { cols: 20, rows: 11, tilesetId: road.id, tiles: new Int16Array(220).fill(-1), objects: [] });
  room.layers[0].name = 'Foreground';
  function place(asset, x, y, back = false) {
    room.objects.push({ id: nid(), src: asset.id, x, y, back, flip: false });
  }
  let seed = 18;
  const rnd = n => Math.floor(((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296) * n);
  let w, height, data;
  function draw(a, name, frame = 0) {
    let layer = a.layers.find(l => l.name === name);
    if (!layer) {
      if (!a.layers[0].cels[0]) layer = a.layers[0];
      else a.layers.push(layer = mkLayer(name, a.frames.length));
      layer.name = name;
    }
    w = a.w; height = a.h;
    data = layer.cels[frame] = new Uint32Array(w * height);
  }
  function dot(x, y, c) {
    if (x >= 0 && x < w && y >= 0 && y < height) data[x + w*y] = palette[c];
  }
  function box(x, y, width, h, c) {
    for (let v = y; v < y+h; v++) for (let u = x; u < x+width; u++) dot(u,v,c);
  }
  function line(x, y, dx, dy, c) {
    const n = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= n; i++) dot(x + Math.round(dx*i/n), y + Math.round(dy*i/n), c);
  }
  function disk(x,y,r,c) {
    for (let i = -r; i <= r; i++) {
      const d = Math.floor(Math.sqrt((r+.4)**2-i*i));
      box(x-d,y+i,2*d+1,1,c);
    }
  }

  hero.frames=[110,90,110,90].map(dur=>({dur}));
  hero.tags=[{name:'Run',from:0,to:3}];
  for(let f=0;f<4;f++) {
    draw(hero,'Runner',f);
    const y=f%2, stride=[2,0,-2,0][f];
    for(let side of [-1,1]) {
      const foot=7+(2+stride)*side, lift=(f===1&&side===1 || f===3&&side===-1)?3:0;
      for(let i=0;i<4;i++) line(5+i,16,foot-7,5-lift,i===0?0:32);
      box(foot-2,21-lift,6,3,0); box(foot-1,21-lift,4,1,26); box(foot-1,22-lift,5,1,23);
    }
    box(3,10+y,10,8,0); box(4,10+y,8,6,34); box(4,12+y,2,4,33);
    box(8,12+y,3,1,23); line(10,13+y,-1,2,23);
    box(2-stride,12+y,3,4,0); box(3-stride,14+y,2,2,14);
    box(12+stride,12+y,2,3,14);
    disk(8,6+y,5,0); box(6,5+y,7,5,14); box(8,5+y,5,4,21);
    box(11,6+y,1,2,0); dot(13,8+y,14); box(4,7+y,2,2,14);
    disk(5,4+y,3,0); disk(10,3+y,2,0); box(5,2+y,4,1,10);
    box(4,10+y,7,2,26); line(4,10+y,-4,-1,25);
  }
  draw(coin,'Gold');
  disk(5,5,5,0); disk(5,5,4,27); disk(5,4,3,28);
  box(5,3,1,4,14); box(3,2,1,3,23); box(2,3,3,1,23);
  if(actorsOnly) return {hero,coin};

  draw(city,'Stars');
  for (let y=0; y<176; y++) {
    for (let x=0; x<320; x++) dot(x,y,1 + Math.min(3, Math.floor((y+rnd(6))/21)));
  }
  for (let i=0; i<96; i++) dot(rnd(320),rnd(60),4+rnd(4));
  disk(258,19,7,22); disk(261,16,7,1);
  draw(city,'Skyline');
  for (let x=0; x<320; x+=17) {
    const y=49+rnd(20);
    box(x,y,18,40,3); box(x+4,y-4,8,4,3);
    for (let k=0;k<4;k++) box(x+2+k*4,y+4,2,3,rnd(5)?2:14);
  }
  // Lantern tower and palm silhouette.
  box(291,32,9,40,17); box(291,32,3,40,19);
  box(289,30,13,3,10); box(292,24,7,6,1);
  for (let x=293;x<=297;x+=2) box(x,25,1,4,31);
  line(295,15,0,7,17); disk(295,24,4,29); box(290,24,11,1,1); dot(295,15,22);
  line(224,51,-4,36,1); line(225,51,-4,36,1);
  for (const sign of [-1,1]) for (let k=0;k<3;k++) {
    for (let d=0;d<=21-k*4;d++) {
      const y=50+Math.round(d*d*.05-d*(.78+k*.58));
      box(224+sign*d,y,1,2+rnd(4),1);
    }
  }
  draw(city,'Rooftops');
  function facade(x,y,width) {
    box(x,y,width,100-y,17); box(x,y,6,100-y,10);
    box(x-1,y,width+2,2,19); box(x,y+2,width,2,9);
    for (let u=x+11;u<x+width-10;u+=21) {
      box(u,y+11,11,12,9); box(u+1,y+12,9,9,rnd(4)?1:15);
      box(u+5,y+11,1,10,10); box(u,y+14,10,1,10);
      box(u-1,y+22,13,1,19);
    }
    box(x+6,y-9,12,9,9); box(x+7,y-8,10,8,18);
    for (let i=0;i<3;i++) box(x+7,y-7+i*3,10,1,10);
    line(x+22,y,-1,-16,9); line(x+16,y-13,11,-2,9);
  }
  facade(-9,35,57); facade(51,64,37); facade(124,43,73); facade(238,49,88);
  box(156,55,9,9,15); box(157,56,7,7,22); box(160,55,1,9,12); box(156,58,9,1,12);
  draw(city,'Courtyard');
  box(0,84,320,60,18); box(0,84,320,2,20); box(0,86,320,2,11);
  for (let i=0;i<720;i++) box(rnd(320),88+rnd(55),1+rnd(3),1,rnd(2)?17:19);
  for (let x of [2,44,94,168,230,281]) {
    box(x,82,7,62,17); box(x,82,5,62,19); box(x-1,81,8,2,20);
  }
  for (let x of [13,104,198,248,291]) {
    box(x-2,94,30,50,11); box(x,95,26,49,1);
    for (let u=1;u<=23;u+=4) box(x+u,98,3,46,29);
    for (let v of [98,108,136]) box(x, v, 26, 2, 2);
    box(x+12,97,2,47,1); dot(x+15,120,15);
  }
  box(53,91,16,12,1); box(54,92,14,10,22); box(55,93,12,8,3);
  box(58,95,1,5,22); box(61,95,4,5,22); dot(62,96,3); dot(63,96,3); dot(62,98,3); dot(63,98,3);
  box(0,140,320,4,9);
  for(let i=0;i<100;i++) box(rnd(320),138+rnd(6),rnd(9),1,10);
  draw(city,'Asphalt');
  box(0,144,320,32,8);
  for(let i=0;i<650;i++) box(rnd(320),144+rnd(32),rnd(8),1,rnd(2)?9:0);
  draw(city,'Streetlight');
  box(69,15,5,129,0); box(70,15,2,129,11); box(73,15,1,129,15);
  box(67,138,9,6,9); box(68,138,6,1,14);
  line(71,22,23,-12,0); line(71,23,23,-12,13);
  // A palette-limited cone of light, with dithered falloff.
  const light = [9,9,10,11,12,13,14,15,9,10,11,12,13,14,15,22,17,18,19,20,21,22,23,23];
  for(let y=0;y<176;y++) for(let x=0;x<220;x++) {
    const d=Math.hypot(x-96,y-13);
    const cone=y>=13 ? Math.max(0,Math.min(1,1.3-Math.abs(x-96)/(5+(y-13)*.64))) : 0;
    const strength=Math.max(7-d*.22,cone*(y>143 ? Math.max(0,4-(y-144)*.13):3.5));
    if(strength<=0) continue;
    const i=y*w+x;
    let c=palette.indexOf(city.layers.reduce((p,l)=>l.cels[0][i] || p,0));
    for(let n=Math.floor(strength+rnd(10)*.07);n>0;n--) c=light[c] ?? c;
    data[i]=palette[c];
  }
  line(89,12,12,-5,10); line(90,13,12,-5,14); line(92,14,9,-4,23); line(92,15,9,-4,22);
  place(city,0,0,true);

  draw(truck,'Cab and bed');
  box(3,18,122,22,0); box(8,15,115,4,0);
  box(30,0,33,18,0);
  for(let y=1;y<=16;y++) {
    box(30-y,y,32+y,1,0);
    box(32-y,y,29+y,1,22);
    if(y>=4) box(33-y,y,25+y,1,0);
    if(y>=6) box(34-y,y,22+y,1,3);
    if(y>=7) box(48,y,2,1,1);
  }
  line(35,6,-10,10,5); line(36,6,-10,10,5);
  box(5,19,118,17,21); box(4,20,120,3,22);
  box(9,16,17,4,22); box(26,17,35,3,22);
  box(65,16,58,2,23); box(65,18,58,2,19);
  box(6,28,117,5,24); box(6,28,117,2,25);
  for(let y=0;y<5;y++) box(32-y*3,28+y,14,1,27);
  box(6,34,117,2,19); box(62,16,2,21,10); box(24,18,1,18,10);
  box(51,21,7,2,9); box(25,14,6,4,1); box(26,14,5,1,6);
  box(2,24,6,6,0); box(3,25,4,4,23); box(120,23,5,8,24); box(121,24,3,3,26);
  for(let x of [0,120]) {box(x,34,8,6,0); box(x+1,35,6,3,6);}
  draw(truck,'Wheels');
  for(let x of [18,102]) {
    disk(x,37,11,9); disk(x,38,9,0); disk(x,38,6,18); disk(x,38,5,1);
    disk(x,38,2,6);
    for(let side of [-1,1]) {dot(x+4*side,38,20); dot(x,38+4*side,20);}
  }
  place(truck,80,96);

  draw(road,'Curb • crate • awning • roof • bed • asphalt');
  box(0,0,16,16,8); box(0,0,16,4,19); box(0,0,15,1,21); box(15,1,1,3,10);
  for(let x of [0,80]) for(let i=0;i<16;i++) box(x+rnd(11),6+rnd(10),rnd(5),1,9);
  box(16,0,16,16,0); box(17,1,14,14,14); box(18,2,12,12,11);
  for(let x of [18,22,26]) box(x,3,3,10,12);
  for(let i=0;i<3;i++) line(18+i,13,9,-11,14);
  box(32,0,16,6,0);
  for(let x=32;x<48;x+=4) {
    box(x,0,4,4,x%8?25:21); box(x+1,4,2,1,x%8?24:19);
    box(x,0,4,1,x%8?26:22);
  }
  // Narrow ledges align with the truck's roof and bed.
  box(48,0,16,1,22); box(64,0,12,1,23);
  road.tileProps={0:'solid',1:'solid',2:'oneway',3:'oneway',4:'oneway'};
  room.tiles.fill(0,180,200);
  room.tiles.fill(2,100,104); room.tiles.fill(2,115,120);
  room.tiles.fill(3,127,129); room.tiles.fill(4,149,153);
  for(let i of [164,173,174,154]) room.tiles[i]=1;

  for(const [x,y] of [[24,60],[72,108],[128,76],[184,92],[272,60],[302,124]]) place(coin,x-6,y);
  place(hero,24,120);
  return { id:nid(), name:room.name, palette, rampStarts:[0,8,16,24,29,32].map(i=>rgbKey(palette[i])),
    moods:[], activeMood:null, assets:[room,hero,coin,truck,city,road], active:room.id, created:Date.now() };
}
