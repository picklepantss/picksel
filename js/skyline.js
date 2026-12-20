'use strict';
// Skyline coordinates use a 320 × 180 design grid. Snap both edges of
// each rectangle so adjacent shapes stay flush at other resolutions.
function paintSkyline(ctx, w, h, style, seed = 42) {
  const colors = {
    Night: '080e22 182951 705775 4d5377 bacdda fff1c5 41496a 303659 252844 1a1c33 101325 49405a e99861 ffdb92 534355 30283a 1e1e2f 775159',
    Dusk: '29235e 99507d ffad66 e87767 ffa267 fff4bc ab5362 874561 613652 3c2846 231d36 9b5159 ff9864 ffe497 935355 502b42 281c33 cc7254',
    Dawn: '394c85 e48d92 ffe2a1 ffbc99 ffdba8 fffddd c6848b a76980 835575 4c405f 292e4c b47580 ffbb88 ffe4a5 aa7180 684b64 393454 ec9b7d'
  };
  const [zenith,mid,horizon,cloud,edge,moon,far,haze,wall,shadow,ink,trim,amber,lit,curb,road,deep,glint] =
    (colors[style] || colors.Night).split(' ').map(c => '#' + c);
  const night = style !== 'Dusk' && style !== 'Dawn';
  const random = n => Math.floor((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) * n / 4294967296);
  const X = x => Math.floor(x*w/320), Y = y => Math.floor(y*h/180);
  function box(x,y,a,b,c) {
    ctx.fillStyle = c;
    ctx.fillRect(X(x), Y(y), X(x+a)-X(x), Y(y+b)-Y(y));
  }
  function disc(x,y,r,c) {
    for (let j=-r;j<=r;j++) {
      const d = Math.round(Math.sqrt(r*r-j*j));
      box(x-d,y+j,2*d+1,1,c);
    }
  }
  function ramp(a,b,t) {
    let result = '#';
    for (let i=1;i<7;i+=2) {
      const l = parseInt(a.slice(i,i+2),16), r = parseInt(b.slice(i,i+2),16);
      result += Math.round(l+(r-l)*Math.min(1,t)).toString(16).padStart(2,'0');
    }
    return result;
  }
  ctx.save();
  const sky = y => y<48 ? ramp(zenith,mid,Math.floor(y/3)/16) : ramp(mid,horizon,Math.floor((y-48)/3)/14);
  for (let y=0;y<144;y++) box(0,y,320,1,sky(y));
  for (let i=0;i<(night?100:25);i++) {
    const x=random(320), y=random(night?62:30);
    box(x,y,1,1,ramp(sky(y),moon,.12+random(6)/10));
    if (i%18===0) {
      box(x-1,y,3,1,cloud); box(x,y-1,1,3,cloud); box(x,y,1,1,moon);
    }
  }
  const mx=(random(2)?217:67)+random(37), my=(night?20:47)+random(10);
  for (let j=-22;j<=22;j++) for(let i=-22;i<=22;i++) {
    const d=Math.sqrt(j*j+i*i);
    if(d>22) continue;
    const y=my+j, eclipse=night && (i-4)**2+(j+3)**2<83;
    if(d<9.5 && !eclipse) box(mx+i,y,1,1,moon);
    else if(d>9 || eclipse) box(mx+i,y,1,1,ramp(sky(y),edge,(night ? .13 : .58)*Math.floor((22-d)/3)/7));
  }
  // Windswept banks with broken, sunlit lower rims.
  for (let i=0;i<13;i++) {
    const x=random(360)-30, y=32+random(44);
    const c=ramp(sky(y),cloud,night ? .24 : .68);
    for (let j=0;j<10;j++) {
      const start=x+random(45), len=6+random(21), high=1+random(5);
      box(start,y-high,len,high,c);
      box(start+3,y-high-1,len-6,1,c);
      if (!random(3)) box(start,y,Math.floor(len/2),1,ramp(c,edge,night ? .08 : .6));
    }
    box(x-8,y+2,random(38),1,c);
  }
  for (let x=-4;x<320;) {
    const a=4+random(11), y=75+random(17);
    box(x,y,a,40,far);
    if(random(3)) box(x+1,y-3,3,3,far);
    for(let t=0;t<4;t++) box(x+random(a),y+2+random(12),1,1,random(2)?haze:amber);
    x+=a;
  }
  // A lantern tower sits across the sky from the moon.
  const tx=(mx>160?37:250)+random(34);
  box(tx-4,53,9,55,haze); box(tx-4,53,3,55,far);
  box(tx-5,50,11,4,haze); box(tx-6,49,13,1,far);
  box(tx-3,42,7,7,haze);
  for(let i=-2;i<3;i+=2) box(tx+i,44,1,4,lit);
  disc(tx,42,4,haze); box(tx-5,42,11,1,wall);
  box(tx,32,1,8,haze); box(tx,32,1,1,lit);
  for (let x=-3;x<320;) {
    const a=11+random(17), y=83+random(17);
    box(x,y,a,61,haze); box(x,y,4,61,far);
    box(x+2,y-4,7,4,haze);
    for (let k=x+5;k<x+a-2;k+=5) for(let j=y+4;j<126;j+=9)
      box(k,j,2,3,random(6)?wall:amber);
    x+=a;
  }
  for(let x=-7;x<320;) {
    const a=26+random(34), y=91+random(24), side=5+random(8);
    box(x,y,a,144-y,wall); box(x,y,side,144-y,shadow);
    box(x-1,y,a+2,1,trim); box(x,y+1,a,2,shadow);
    box(x+side,y+2,1,142-y,trim);
    if(random(2)) {
      box(x+3,y-7,9,7,shadow); box(x+4,y-8,7,1,shadow);
      box(x+4,y-6,2,6,wall); box(x+3,y-4,9,1,wall);
    } else {
      box(x+8,y-14,1,14,shadow); box(x+3,y-11,12,1,shadow); box(x+5,y-9,8,1,shadow);
    }
    for(let j=y+7;j<134;j+=14) for(let k=x+side+4;k<x+a-5;k+=11) {
      const on=!random(5);
      box(k-1,j-1,7,8,shadow); box(k,j,5,6,on?amber:ink);
      if(on) box(k,j+2,5,4,lit);
      box(k+2,j,1,6,shadow); box(k,j+1,5,1,shadow); box(k-1,j+6,7,1,trim);
    }
    x+=a;
  }
  // Cables sag between poles. Keep the crossing in the lower sky.
  let last=-8;
  while(last<320) {
    const next=last+82+random(52);
    for(let x=last;x<next;x++) {
      const t=(x-last)/(next-last);
      box(x,80+Math.round(48*t*(1-t)),1,1,shadow);
      box(x,83+Math.round(43*t*(1-t)),1,1,shadow);
    }
    box(next-1,77,2,67,shadow); box(next-4,80,9,1,shadow);
    last=next;
  }
  box(0,137,320,7,shadow);
  // Sidewalk and asphalt start at floor(h * 0.8).
  box(0,144,320,36,road); box(0,144,320,2,curb); box(0,146,320,1,trim);
  for(let x=0;x<320;x+=16) box(x,145,1,4,deep);
  box(0,149,320,2,ink);
  for(let y=151;y<180;y++) box(0,y,320,1,ramp(road,deep,(y-151)/22));
  for(let i=0;i<310;i++) {
    const x=random(320),y=151+random(29);
    box(x,y,1+random(7),1,Math.abs(x-mx)<random(46) && !random(3)?glint:random(2)?deep:road);
  }
  for(let x=4;x<320;x+=58) {
    box(x,166,30,2,curb); box(x+1,166,27,1,trim);
    box(x+random(28),167,2,1,deep);
  }
  ctx.restore();
}
