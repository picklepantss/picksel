'use strict';

// Integer-only architecture stamp. The same seed yields the same details at commit.
function paintHouse(ctx, x, y, w, h, style, seed) {
  if (w < 1 || h < 1) return;
  let state = seed >>> 0;
  const rand = n => Math.floor(((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296) * n);
  const shop = style === 'Shop', peak = style === 'Gable';
  const min = Math.min, max = Math.max, floor = Math.floor;
  const ink = '#131323', dark = '#211e32', slate = '#333146', steel = '#534b5b';
  const glass = '#153044', teal = '#335367', beam = '#ffe6a1', gold = '#ffb456', ember = '#bd6839';
  const schemes = [
    ['#432e40','#644050','#895861','#ab7165','#de9973'],
    ['#2c293e','#48405a','#655672','#857185','#ce9886'],
    ['#25283d','#39405a','#525f78','#738797','#a9acac'],
    ['#452b37','#664043','#975a4a','#be805b','#efb779']
  ];
  const [shade,low,wall,high,rim] = schemes[rand(schemes.length)];
  const stripe = rand(2) ? ['#742f45','#b14848','#f17150'] : ['#184251','#267070','#4bb6a0'];
  // Clip locally so small stamps and roof details never escape the brush.
  function rect(u,v,a,b,c) {
    const right = min(u+a,w), bottom = min(v+b,h);
    u = max(0,u); v = max(0,v);
    if (u>=right || v>=bottom) return;
    ctx.fillStyle = c; ctx.fillRect(x+u,y+v,right-u,bottom-v);
  }
  function dot(u,v,c) { rect(u,v,1,1,c); }
  ctx.save();
  const top = peak ? min(floor(h*.36),floor(w*.39)) : min(20,floor(h*.21));
  const left = 2, right = w-3, mid = floor(w/2);
  const floors = max(1,Math.round((h-top)/32));
  const cols = max(2,floor((w-5)/22));
  const bay = floor((w-6)/cols);
  const center = i => 3+floor((w-6)*(i+.5)/cols);
  const entrance = shop ? floor(cols/2) : rand(cols);
  const litBay = (entrance + 1 + rand(cols-1)) % cols;
  rect(1,top,w-2,h-top,ink);
  rect(left,top,w-4,h-top-1,wall);
  rect(left,top,2,h-top-1,high);
  rect(right-4,top,5,h-top-1,low);
  for (let i=0;i<w*(h-top)/40;i++) {
    rect(3+rand(w-9),top+rand(h-top-2),1+rand(3),1,rand(3)?low:high);
  }
  rect(left,h-5,w-4,4,low);
  rect(left,h-5,w-4,1,high);
  rect(left,h-2,w-4,1,shade);
  for(let u=3;u<right;u+=9) dot(u,h-4,shade);

  function cornice(v) {
    rect(0,v,w,4,ink); rect(1,v,w-2,1,rim);
    rect(1,v+1,w-2,2,high); rect(1,v+2,w-2,1,low);
    rect(2,v+4,w-4,2,shade);
  }
  if (peak) {
    // Tiled roof with a short stack, exposed rafters and an attic vent.
    const chimney = floor(w*.75);
    rect(chimney,2,7,top,shade); rect(chimney,2,4,top,wall);
    rect(chimney-1,1,9,3,dark); rect(chimney,1,7,1,high);
    for(let u=0;u<w;u++) {
      const v = floor((top-3)*Math.abs(u-mid)/max(1,mid));
      rect(u,v,1,top-v+1,shade);
      for(let k=v+3;k<top;k++) {
        const tile = (u+floor(k/4)*3)%6;
        dot(u,k,k%4===0||tile===0?dark:k%4===1?steel:slate);
      }
      dot(u,v,rim); dot(u,v+1,wall); dot(u,v+2,dark);
    }
    if(top>=14) {
      rect(mid-5,top-9,11,9,dark); rect(mid-4,top-8,9,8,wall);
      for(let k=0;k<3;k++) rect(mid-3,top-7+2*k,7,1,shade);
    }
    cornice(top);
  } else {
    // Water tank and antenna.
    const tank = floor(w*.18), tw = min(23,floor(w*.28));
    rect(tank+1,2,tw-2,top-1,dark);
    rect(tank,3,tw,top-4,slate); rect(tank+2,3,3,top-4,steel);
    for(let v=3;v<top;v+=5) {
      rect(tank,v,tw,1,dark); rect(tank+1,v,4,1,high);
    }
    const mast = floor(w*.78);
    rect(mast,0,1,top,slate); rect(mast-5,2,11,1,steel); rect(mast-3,5,7,1,slate);
    if (w>85) {
      rect(mid-11,top-9,22,10,dark); rect(mid-10,top-8,19,8,steel);
      for(let k=0;k<3;k++) rect(mid-8,top-7+k*2,15,1,slate);
    }
    cornice(top);
  }

  function pane(cx,v,a,b,lit) {
    const u=cx-floor(a/2);
    rect(u-2,v-2,a+4,b+5,low);
    rect(u-1,v-1,a+2,b+2,ink);
    rect(u,v,a,b,lit?gold:glass);
    rect(u,v,a,2,lit?ember:dark);
    rect(u+1,v+2,1,b-2,lit?beam:teal);
    rect(u+a-3,v+1,3,b-1,lit?ember:dark);
    if (lit) {
      rect(u+1,v+3,a-4,b-4,beam);
      for(let k=0;k<a;k+=3) rect(u+k,v+b-1-rand(3),2,2,ember);
    }
    rect(cx,v,1,b,shade);
    rect(u,v+floor(b*.32),a,1,shade);
    rect(u-2,v+b+1,a+4,1,lit?gold:high);
    rect(u-2,v+b+2,a+4,1,shade);
  }
  for(let row=0;row<floors;row++) {
    const v=top+floor((h-top)*row/floors);
    const b=top+floor((h-top)*(row+1)/floors);
    const ground=row===floors-1, start=v+(ground&&shop?12:8);
    if(row) {
      rect(1,v,w-2,1,high); rect(2,v+1,w-4,2,shade);
      rect(2,v+3,w-4,1,low);
    }
    for(let i=0;i<cols;i++) {
      const cx=center(i);
      if(ground && i===entrance) {
        const width=min(16,bay-6), u=cx-floor(width/2);
        rect(u-2,start-2,width+4,b-start+2,shade);
        rect(u-1,start-1,width+2,b-start,ink);
        rect(u,start,width,b-start-2,glass);
        for(let j=0;j<width;j+=4) rect(u+j,start,1,b-start-2,teal);
        rect(u,start,width,5,ember); rect(u+1,start+1,width-2,3,gold);
        rect(cx,start,1,b-start-2,ink);
        rect(u,start+5,width,1,dark); rect(u,b-6,width,1,dark);
        dot(cx+2,b-10,beam);
        rect(u-2,b-2,width+4,1,high); rect(u-3,b-1,width+6,1,slate);
      } else {
        const wide=shop&&ground;
        pane(cx,start,wide?bay-5:min(13,bay-8),wide?b-start-6:min(17,b-start-8),wide||(row===0&&i===litBay)||rand(3)===0);
      }
    }
    if(ground && shop) {
      rect(1,v+5,w-2,7,shade);
      for(let u=1;u<w-2;u+=5) {
        const colors = u%10===1 ? stripe : [low,'#e0aa79','#ffe1a5'];
        const size=min(5,w-u-1);
        rect(u,v+4,size,7,colors[0]); rect(u,v+4,size,4,colors[1]);
        rect(u,v+4,size,1,colors[2]); rect(u,v+8,size,1,colors[2]);
        rect(u+1,v+11,size-2,1,colors[0]);
      }
    }
  }
  // Drain pipe, brackets and warm edge reflections.
  rect(right-2,top+3,3,h-top-5,ink);
  rect(right-2,top+3,1,h-top-5,high);
  rect(right-1,top+3,1,h-top-5,shade);
  for(let v=top+8;v<h-3;v+=18) {
    rect(right-3,v,5,2,dark); rect(right-3,v,2,1,steel);
  }
  ctx.restore();
}
