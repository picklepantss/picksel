'use strict';

// Scene gestures produce ordinary layers. Each completed gesture is saved and
// appears in project history even if the phone suspends before Done.
function openScene(fresh = false) {
  if (stroke || $('scene')) return;
  if (doc.kind !== 'sprite' || doc.w < 32 || doc.h < 32 || doc.w*doc.h > 524288)
    return toast('Choose a sprite from 32px to 512K pixels');
  closeSheet(); stopPlay(); commitFloat();
  const W = doc.w, Ht = doc.h, street = Math.floor(Ht*.8), frame = cur.frame;
  const root = h('section',{id:'scene',role:'dialog','aria-label':'Scene builder'});
  const cv = arrToCanvas(null,W,Ht), ctx = cv.getContext('2d');
  const sheet = arrToCanvas(null,W,Ht), pen = sheet.getContext('2d');
  const hint = h('div',{class:'sceneHint'});
  const bar = (...items) => h('div',{class:'sceneBar'},...items);
  // A browser can suppress the compatibility click immediately after a drag.
  // Accept a stationary release directly, keeping keyboard activation intact.
  function button(name,fn) {
    let down;
    return h('button',{
      onpointerdown:e=>{if(e.isPrimary)down=e;},
      onpointerup:e=>{
        if(!gesture && down?.pointerId===e.pointerId &&
          Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<10) fn();
        down=null;
      },
      onpointercancel:()=>{down=null;},
      onclick:e=>{if(!e.detail && !gesture)fn();}
    },name);
  }
  let mode='Terrace', seed=341, skyId, gesture, base, motif, chosen=null;
  const start = H.cur;
  if (sel) {
    const {x0,y0,x1,y1,mask}=sel, pixels=composite(frame);
    for(let i=0;i<pixels.length;i++) if(!mask[i]) pixels[i]=0;
    if (!isEmpty(pixels)) {
      motif=arrToCanvas(null,x1-x0+1,y1-y0+1);
      motif.getContext('2d').drawImage(arrToCanvas(pixels,W,Ht),-x0,-y0);
      mode='Repeat';
    }
  }
  const tools=bar(), skies=bar();
  const instructions = () => mode==='Move' ? 'Drag to move a building, tap it to change it' :
    mode==='Repeat' ? 'Drag a box to repeat your selection at its original size' :
    mode==='Lamp' ? 'Tap to light the street or drag from bulb to ground' :
    'Drag a box or tap to build along the curb';
  const undoBtn=button('Undo',()=>{if(H.cur!==start){ undo(); refresh(); }});
  function refresh() {
    base=arrToCanvas(composite(frame),W,Ht,base);
    ctx.clearRect(0,0,W,Ht);ctx.drawImage(base,0,0);
    undoBtn.disabled=H.cur===start;
    if(mode!=='Move'||!doc.layers.includes(chosen))chosen=null;
    if(chosen)choices(); else hint.textContent=instructions();
    for(const el of tools.children) el.classList.toggle('chosen',el.textContent===mode);
    for(const el of skies.children) el.classList.toggle('chosen',doc.layers.some(l=>l.id===skyId && l.name===el.textContent));
  }
  // One building by itself: it is a layer of its own, so its neighbors stay as they are.
  const boxOf=l=>l.cels[frame]?opaqueBox(l.cels[frame],W,Ht):[0,0,1,1];
  function choices() {
    const l=chosen, [x,y,w,hh]=boxOf(l), z=cv.width/Math.max(1,cv.clientWidth);
    ctx.save();ctx.strokeStyle='#9bd35a';ctx.lineWidth=Math.max(1,Math.round(1.5*z));ctx.strokeRect(x-.5,y-.5,w+1,hh+1);ctx.restore();
    const change=(label,fn)=>()=>{structural(fn,label+' '+l.name);refresh();};
    hint.replaceChildren(
      button('Paint on it',()=>{
        done();cur.layer=doc.layers.indexOf(l);setTool('pencil');compDirty=true;
        zoomBox(x,y,w,hh);toast('You paint on “'+l.name+'” only');
      }),
      ...(['Terrace','Gable','Shop'].includes(l.name)?[button('Other look',change('Other look for',()=>{
        pen.clearRect(0,0,W,Ht);paintHouse(pen,x,y,w,hh,l.name,seed+=1019);l.cels[frame]=canvasToArr(sheet);
      }))]:[]),
      button('Copy',change('Copy',()=>{
        const c=mkLayer(l.name,doc.frames.length), px=l.cels[frame], o=new Uint32Array(px.length);
        const step=x+2*w+2<=W?w+2:x-w-2>=0?-w-2:Math.min(8,W-x-w);
        for(let j=0;j<Ht;j++)for(let i=0;i<W;i++){const p=px[j*W+i];if(p>>>24&&i+step>=0&&i+step<W)o[j*W+i+step]=p;}
        c.cels[frame]=o;doc.layers.splice(doc.layers.indexOf(l)+1,0,c);cur.layer=doc.layers.indexOf(c);chosen=c;
      })),
      button('Delete',change('Delete',()=>{
        doc.layers.splice(doc.layers.indexOf(l),1);cur.layer=Math.min(cur.layer,doc.layers.length-1);chosen=null;
      })));
  }
  function add(name,background=false) {
    const pixels=canvasToArr(sheet);
    if(isEmpty(pixels)) return refresh();
    structural(()=>{
      const layer=mkLayer(name,doc.frames.length);
      layer.cels[frame]=pixels;
      if(background){
        const i=doc.layers.findIndex(l=>l.id===skyId);
        if(i>=0) doc.layers.splice(i,1);
        // Only replace a sky created in this session. Never erase hand edits.
        layer.id=skyId || nid(); skyId=layer.id;
        let index=0;
        while(index<doc.layers.length && ['Night','Dawn','Dusk'].includes(doc.layers[index].name))index++;
        doc.layers.splice(index,0,layer);cur.layer=index;
      } else cur.layer=doc.layers.push(layer)-1;
    },'Scene · '+name);
    refresh();
  }
  function sky(name) {
    pen.clearRect(0,0,W,Ht);
    paintSkyline(pen,W,Ht,name,seed++);
    add(name,true);
  }
  function point(e){
    const r=cv.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX-r.left)*W/r.width),0,W-1),
      clamp(Math.floor((e.clientY-r.top)*Ht/r.height),0,Ht-1)];
  }
  function preview(e) {
    const [x,y]=point(e), {a,b}=gesture;
    const dx=x-a,dy=y-b,tap=Math.abs(dx)+Math.abs(dy)<5;
    pen.clearRect(0,0,W,Ht);
    if(mode==='Move'){
      pen.drawImage(gesture.source,dx,dy);
      const l=gesture.layer,old=l.cels[frame];
      try { l.cels[frame]=canvasToArr(sheet); arrToCanvas(composite(frame),W,Ht,cv); }
      finally { l.cels[frame]=old; }
      hint.textContent=l.name+' · '+dx+', '+dy+' px';return;
    }
    if(mode==='Lamp'){
      const pixels=new Uint32Array(W*Ht);
      lightPixels(pixels,W,Ht,{mode:'Lamp',x:a,y:b,angle:tap?0:Math.atan2(-dx,dy)*180/Math.PI,
        size:Math.max(8,tap?street-b:Math.hypot(dx,dy)),width:42,power:85,color:fromHex('ffb452'),finish:'Dither'});
      arrToCanvas(pixels,W,Ht,sheet);
      // Keep the fixture on the same layer as its pool of light.
      const side=a<W/2?-1:1;
      const pole=clamp(a+side*Math.round(Ht*.095),2,W-3);
      const foot=Math.max(street,b+4);
      pen.fillStyle='#171726';pen.fillRect(pole-2,b,4,foot-b);
      pen.fillRect(pole-4,foot-3,8,4);
      pen.fillStyle='#60505a';pen.fillRect(pole-1,b,2,foot-b-1);
      pen.fillStyle='#bf865d';pen.fillRect(pole-side,b,1,foot-b-3);
      for(let i=0;i<Math.abs(pole-a);i++){
        pen.fillStyle='#332c38';pen.fillRect(a+i*side,b-2+Math.floor(i/4),1,2);
      }
      pen.fillStyle='#271f2c';pen.fillRect(a-4,b-2,9,3);
      pen.fillStyle='#fff5cc';pen.fillRect(a-3,b,7,2);
    } else if(mode==='Repeat'){
      const left=Math.min(a,x),top=Math.min(b,y);
      for(let j=top;j<=Math.max(y,b);j+=motif.height+2)
        for(let i=left;i<=Math.max(x,a);i+=motif.width+2) pen.drawImage(motif,i,j);
    } else {
      const w=tap?Math.round(W*.29):Math.max(Math.min(24,W),Math.abs(dx)+1);
      const left=clamp(tap?a-Math.floor(w/2):Math.min(a,x),0,W-w);
      const foot=tap||Math.abs(Math.max(b,y)-street)<Ht*.09?street:Math.max(b,y)+1;
      const height=clamp(foot-Math.min(b,y),Math.min(26,foot),foot);
      paintHouse(pen,left,foot-height,w,height,mode,seed);
      hint.textContent=mode+' · '+w+' × '+height+(foot===street?' · curb':'');
    }
    ctx.clearRect(0,0,W,Ht);ctx.drawImage(base,0,0);ctx.drawImage(sheet,0,0);
  }
  ownTouch(cv);
  cv.onpointerdown=e=>{
    if(gesture || !e.isPrimary)return;
    const [a,b]=point(e);
    gesture={a,b,id:e.pointerId};
    if(mode==='Move'){
      const layer=doc.layers.slice().reverse().find(l=>l.visible&&!l.locked&&l.id!==skyId&&(l.cels[frame]?.[b*W+a]>>>24));
      if(!layer){gesture=null;chosen=null;refresh();return;}
      gesture.layer=layer;gesture.source=arrToCanvas(layer.cels[frame],W,Ht);
    }
    cv.setPointerCapture(e.pointerId);preview(e);
  };
  cv.onpointermove=e=>{if(gesture?.id===e.pointerId)preview(e);};
  cv.onpointercancel=e=>{if(gesture?.id===e.pointerId){gesture=null;refresh();}};
  cv.onpointerup=e=>{
    if(gesture?.id!==e.pointerId)return;
    preview(e);
    const {layer}=gesture;gesture=null;
    if(layer){
      const pixels=canvasToArr(sheet);
      if(!isEmpty(pixels)&&!eqArr(pixels,layer.cels[frame]))
        structural(()=>{layer.cels[frame]=pixels;},'Move '+layer.name);
      chosen=doc.layers.find(l=>l.id===layer.id)||null;refresh();
    } else {add(mode);seed+=1019;}
  };
  for(const name of ['Night','Dusk','Dawn']) skies.append(button(name,()=>sky(name)));
  for(const name of ['Terrace','Gable','Shop','Lamp','Move',...(motif?['Repeat']:[])])
    tools.append(button(name,()=>{mode=name;refresh();}));
  function done(){observer.disconnect();root.remove();refreshAll();}
  root.leave=done;
  const finish=h('button',{onclick:done},'Done');finish.className='chosen';
  const play=h('button',{onclick:()=>{done();makeStage();}},'Make game');
  root.append(bar(undoBtn, h('strong',{},'Scene'),frame===0?play:null,finish),
    h('div',{class:'sceneView'},cv),hint,skies,tools);
  root.addEventListener('click',e=>{if(gesture)e.stopPropagation();},true);
  document.body.append(root);
  function resize(){
    const box=cv.parentElement;
    const z=Math.min(box.clientWidth/W,box.clientHeight/Ht);
    cv.style.width=W*z+'px';cv.style.height=Ht*z+'px';
  }
  const observer=new ResizeObserver(resize);
  observer.observe(cv.parentElement);

  resize();refresh();
  if(fresh)sky('Night');
}
async function newStreet() {
  if(!await saveBeforeSwitch())return;
  closeSheet();stopPlay();
  doc=newDoc(320,180,'My street');
  setupDoc();setTool('pencil');openScene(true);
}
