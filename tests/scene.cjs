// From the repo root with Playwright installed: node tests/scene.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e));
    p.setDefaultTimeout(5000);
    await p.route('http://test/**', route => {
      const path = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      return fs.existsSync(path) ? route.fulfill({ path }) : route.abort();
    });
    await p.goto('http://test/');
    const tap = name => p.getByRole('button',{name,exact:true}).tap();
    await p.locator('.gNav').filter({ hasText: 'A street scene' }).tap();
    const canvas = p.locator('#scene canvas');
    await canvas.waitFor();
    const cd = await p.context().newCDPSession(p);
    async function draw(x,y,w,height) {
      const box = await canvas.boundingBox();
      const send = (type, t) => cd.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{
          x: box.x + box.width*(x+w*t)/320, y: box.y + box.height*(y+height*t)/180
        }]
      });
      await send('touchStart',0);
      for(let i=1;i<=8;i++) await send('touchMove',i/8);
      await send('touchEnd',1);
    }
    const layers = () => p.evaluate(()=>window.__picksel.doc.layers.map(l=>l.name));
    await draw(1,66,69,78);
    await tap('Gable'); await draw(76,31,93,110);
    await tap('Shop'); await draw(174,64,103,82);
    await tap('Lamp'); await draw(72,30,19,118);
    assert.deepEqual((await layers()).slice(-4),['Terrace','Gable','Shop','Lamp']);
    await p.locator('#scene').getByText('Undo').tap();
    assert.equal((await layers()).at(-1),'Shop');
    await tap('Dusk');
    assert.equal((await layers())[0],'Dusk');
    await p.setViewportSize({width:844,height:320});
    await p.waitForTimeout(350);
    await p.locator('#scene').getByText('Move').tap(); await draw(130,101,10,0);
    await tap('Make game');
    await tap('Add runner and 6 coins');
    await p.waitForSelector('#pkGame');
    assert.deepEqual(await p.evaluate(()=>[run.api.mode,run.api.world.total.reduce((a,b)=>a+b,0),!!run.api.world.hero]),['play',6,true]);
    await p.locator('.pkp').tap(); await p.locator('#pkEdit').getByRole('button',{name:'Edit',exact:true}).tap();
    assert(await p.evaluate(()=>window.__picksel.saveNow()));
    await p.reload();
    await p.waitForFunction(()=>window.__picksel?.doc.kind==='map');
    assert.equal(await p.evaluate(()=>window.__picksel.doc.objects.length),8);
    assert.deepEqual(errors,[]);
    console.log('Street creation, animation starter, rotation and reload passed');
  } finally {await browser.close();}
})();
