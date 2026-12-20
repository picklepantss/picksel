'use strict';

// Reuse linked objects and tile collision so the result stays editable and portable.
async function makeStage() {
  const source = doc, {w,h:height} = source;
  if (source.kind !== 'sprite') return toast('Open a background sprite first');
  if (![w,height].every(n => Number.isInteger(n) && n >= 16 && n <= 4096) || w*height > 4194304)
    return toast('Use a 16–4096 px sprite up to 4 megapixels');
  const floor = Math.floor(height*.8);
  const preset = await dialog((box,close)=>{
    box.append(h('h3',{},'Make playable room?'),
      h('p',{},'Link the first frame of “'+source.name+'” to a new '+w+' × '+height+' room. The solid floor starts at y = '+floor+'. Edit the art any time.'),
      h('div',{class:'list'},
        w>=160 && height>=80 && height<=480 ? btn('Add runner and 6 coins',()=>close('runner'),'pri full') : null,
        btn('Make room',()=>close('empty'),'full'),btn('Cancel',()=>close(null),'full')));
  });
  if(!preset || doc!==source)return;
  closeSheet();
  if (live) commitLive();
  commitFloat();

  // Let the final row and column clip to the original art. Align the ground exactly
  // even when this requires thinner collision strips than the nominal tile width.
  const tw = clamp(Math.round(Math.min(w/8,height/11)), Math.max(2,Math.ceil(w/256)), 256);
  let th = tw;
  while (floor % th) th--;
  const cols = Math.ceil(w/tw), rows = Math.ceil(height/th);
  const kit = mkAsset(tw*4, th, source.name + ' collision', 'tileset');
  kit.tile = {w:tw,h:th};
  kit.tileProps = {0:'solid'};
  const stage = mkAsset(w,height,source.name + ' room','map');
  const tiles = new Int16Array(cols*rows).fill(-1);
  tiles.fill(0,cols*(floor/th));
  Object.assign(stage, {
    tilesetId:kit.id, tile:{...kit.tile}, cols, rows, tiles,
    objects:[{id:nid(),src:source.id,x:0,y:0,back:true,flip:false}]
  });
  stage.layers[0].name = 'Details';
  S.tileIdx = 0; S.tileMode = 'paint'; S.objSrc = null; S.moveBackdrop = false;
  if(preset==='runner'){
    const {hero,coin}=createStreetProject(true);
    const place=(sprite,x,y)=>stage.objects.push({id:nid(),src:sprite.id,x,y,back:false,flip:false});
    place(hero,4,floor-hero.h);
    for(let i=0;i<6;i++){
      const rise=i%2 ? Math.min(tw*2, floor-coin.h-5) : 0;
      place(coin,Math.round((w-28)*(i+1)/6)+4,floor-coin.h-3-rise);
    }
    project.assets.push(hero,coin);
  }
  project.assets.push(kit);
  addAsset(stage);
  setTool('objects');
  fit();
  await openPlay();
}
