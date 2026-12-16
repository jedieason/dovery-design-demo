import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {extname} from 'node:path';
import {chromium} from 'playwright-core';

const types = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2','.jpg':'image/jpeg'};
const server = createServer(async (req, res) => {
  let path = new URL(req.url, 'http://localhost').pathname;
  if (path.endsWith('/')) path += 'index.html';
  if (!/^\/((?:zh|fr|es)\/index\.html|index\.html|site\.(css|js)|assets\/[\w./-]+)$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile('.'+path);
    res.writeHead(200, {'content-type':types[extname(path)]}).end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const home = 'http://127.0.0.1:'+server.address().port+'/';
let browser;
const problems = [];
const checkPage = page => {
  page.on('pageerror', error => problems.push(error.message));
  page.on('response', response => {
    if (!response.ok()) problems.push(response.url()+ ' ' +response.status());
  });
  page.setDefaultTimeout(5000);
};
async function accessibility(page) {
  await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});
  const issues = await page.evaluate(async () => {
    const results = await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return results.violations.map(v=>[v.id,...v.nodes.map(n=>n.target.join(' '))]);
  });
  if (issues.length) problems.push({url:page.url(),issues});
}
try {
  browser = await chromium.launch(process.env.CHROME_PATH ?
    {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
  for (const locale of ['', 'zh/', 'fr/', 'es/']) {
    const page = await browser.newPage({reducedMotion:'reduce'});
    checkPage(page);
    await page.goto(home+locale);
    await page.evaluate(()=>document.fonts.ready);
    await accessibility(page);
    for (const [width,height] of [[320,568],[667,375],[844,390],[360,800],[390,844],[430,932],[768,1024],
      [820,990],[960,720],[980,720],[1024,768],[1280,720],[1440,900],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const result = await page.evaluate(() => {
        const rect = el => el.getBoundingClientRect();
        const titles = [...document.querySelectorAll('#caption')].map(rect);
        const clash = titles.some(box => box.right>innerWidth+1 || box.left<-1);
        const overflow = document.documentElement.scrollWidth>innerWidth;
        const menu = document.querySelector('nav');
        const navClash = menu.offsetWidth && rect(menu).right > rect(document.querySelector('.tools')).left;
        const mark = rect(document.querySelector('.hero-mark'));
        const copy = rect(document.querySelector('.statements'));
        const overlap = mark.bottom > copy.top || Math.abs(mark.x + mark.width/2 - innerWidth/2)>1;
        const outside = mark.left < 0 || mark.right > innerWidth;
        const button = rect(document.querySelector('#copy'));
        const shape = document.querySelector('#copy svg');
        const bounds = shape.getBBox();
        const centre = new DOMPoint(bounds.x+bounds.width/2, bounds.y+bounds.height/2)
          .matrixTransform(shape.getScreenCTM());
        const offCentre = Math.abs(centre.x-button.x-button.width/2) > .5 ||
          Math.abs(centre.y-button.y-button.height/2) > .5;
        return {clash,overflow,navClash,overlap,outside,offCentre};
      });
      if (Object.values(result).some(Boolean)) problems.push({locale,width,result});
    }
    await page.setViewportSize({width:390,height:844});
    await accessibility(page);
    assert.ok(await page.isDisabled('#caption'));
    const field = page.locator('.pigments');
    // ResizeObserver must have repainted at the new device dimensions.
    await page.waitForFunction(() => {
      const field = document.querySelector('.pigments');
      return field.width===field.clientWidth && field.height===field.clientHeight;
    });
    const still = await field.evaluate(canvas=>canvas.toDataURL());
    await page.mouse.move(40,720);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.ok(still===await field.evaluate(canvas=>canvas.toDataURL()),'Reduced motion keeps ink static');
    assert.equal(await page.locator('.hero-mark path').first().evaluate(el => el.getAnimations().length),0);
    assert.equal(await page.locator('.controls,.progress,.scroll').count(),0);
    assert.equal(await page.getAttribute('.primary','href'),'#about');
    await page.click('.menu-toggle');
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('.menu-toggle','aria-expanded'),'false');
    await page.click('.menu-toggle');
    await page.click('#menu [href="#sustainability"]');
    assert.ok(page.url().endsWith('#sustainability'));
    await page.locator('.canopy img').evaluate(img=>img.decode());
    await page.click('.goal summary');
    assert.match(await page.innerText('.goal details p'), /20[, ]800/);
    await page.click('.goal summary');
    await page.focus('#changes');
    await page.locator('.tide img').evaluate(img=>img.decode());
    await page.keyboard.press('End');
    assert.equal(await page.textContent('#paper-kwh'),['fr/','es/'].includes(locale)?'15,8':'15.8');
    assert.equal(await page.textContent('#saving'),'91%');
    await page.click('.model summary');
    assert.ok(await page.isVisible('.model details p'));
    for (const i of [1,2,0]) {
      await page.locator('.chapters summary').nth(i).click();
      await page.locator('.tech-photo img').nth(i).evaluate(el=>el.decode());
      await page.locator('.tech-photo img:not([aria-hidden])').and(page.locator('.tech-photo img').nth(i)).waitFor();
      await page.click('#inspect');
      assert.equal(await page.getAttribute('#inspect','aria-pressed'),'true');
      await page.keyboard.press('Escape');
      assert.equal(await page.getAttribute('#inspect','aria-pressed'),'false');
      await page.locator('.choices button').nth(i).click();
      assert.equal(await page.locator('.choices button').nth(i).getAttribute('aria-pressed'),'true');
      await page.locator('.gallery img').nth(i).evaluate(el=>el.decode());
    }
    await page.click('.end a');
    await page.waitForFunction(()=>scrollY===0);
    await page.click('.lang summary');
    assert.equal(await page.locator('.lang-options a').count(),4);
    const activeLanguage = page.locator('.lang-options [aria-current]');
    assert.equal(await activeLanguage.getAttribute('lang'),await page.getAttribute('html','lang'));
    assert.ok(await activeLanguage.evaluate(el=>getComputedStyle(el).color===getComputedStyle(document.querySelector('.header')).color));
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('.lang summary').evaluate(el=>el===document.activeElement));
    await page.click('.lang summary');
    await page.click(locale ? '.lang a[lang="en"]' : '.lang a[lang="zh-Hant"]');
    assert.equal(await page.locator('html').getAttribute('lang'),locale?'en':'zh-Hant');
    await page.close();
    console.log('Checked both navigation modes, scenes, energy, photos and language switch', locale||'en');
  }
  const fx = await browser.newPage();
  checkPage(fx);
  await fx.goto(home);
  const ink = fx.locator('canvas.pigments[aria-hidden=true]');
  await ink.waitFor();
  // Capture the actual centres and radii before browser antialiasing.
  await ink.evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    const {arc,clearRect} = ctx;
    const frame = {geometry:[], palette:new Set()};
    canvas.frame = frame;
    ctx.clearRect = function(...args) {
      frame.geometry.length = 0;
      frame.palette.clear();
      clearRect.apply(this,args);
    };
    ctx.arc = function(x,y,r,start,end) {
      frame.geometry.push(x,y,r);
      frame.palette.add(this.fillStyle);
      arc.call(this,x,y,r,start,end);
    };
  });
  const hero = fx.locator('.hero-mark');
  assert.equal(await fx.locator("footer .wordmark").count(), 0);
  assert.equal(await hero.locator('path').count(),6);
  assert.ok(await hero.evaluate(el=>el.getAnimations({subtree:true}).length===6));
  const button = fx.locator('.primary');
  await fx.evaluate(()=>document.fonts.ready);
  const top = (await button.boundingBox()).y;
  await fx.waitForSelector('#caption.typing',{timeout:8000});
  await fx.waitForFunction(()=>document.querySelector('#caption').textContent.trim()==='');
  assert.equal((await button.boundingBox()).y,top);
  await fx.waitForFunction(()=>document.querySelector('#caption').textContent.trim()==='Colour in natural light.');
  assert.equal((await button.boundingBox()).y,top);
  const hasWarmInk = expected => {
    const canvas = document.querySelector('.pigments');
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0,400,300,300).data;
    for(let i=0;i<pixels.length;i+=4) {
      if(pixels[i+3]>90 && pixels[i]>pixels[i+2]) return expected;
    }
    return !expected;
  };
  assert.ok(await fx.evaluate(hasWarmInk,false));
  const baseInk = await ink.evaluate(canvas => {
    canvas.baseline = canvas.frame.geometry.slice();
    return {count:canvas.baseline.length, colours:[...canvas.frame.palette]};
  });
  assert.ok(baseInk.count>0);
  assert.deepEqual(baseInk.colours,['#264c7f']);
  const resting = await ink.evaluate(canvas=>canvas.toDataURL());
  await fx.mouse.move(640,360);
  await fx.waitForTimeout(100);
  assert.ok(resting===await ink.evaluate(canvas=>canvas.toDataURL()));
  await fx.mouse.move(100,500);
  await fx.waitForFunction(hasWarmInk,true);
  await fx.waitForTimeout(900);
  assert.ok(await fx.evaluate(hasWarmInk,true));
  const fixedDots = canvas => canvas.frame.geometry.length === canvas.baseline.length &&
    canvas.frame.geometry.every((v,i)=>v===canvas.baseline[i]);
  assert.ok(await ink.evaluate(fixedDots),'Hover preserves all centres and radii');
  assert.deepEqual(await ink.evaluate(c=>[...c.frame.palette].sort()),
    ['#108755','#235db1','#264c7f','#c93236','#ecb20b']);
  await fx.mouse.move(640,360);
  await fx.waitForFunction(hasWarmInk,false);
  await fx.waitForFunction(()=>document.querySelector('.pigments').frame.palette.size===1);
  assert.ok(await ink.evaluate(fixedDots),'Leaving the field preserves all centres and radii');
  await fx.click('#caption');
  assert.equal(await fx.getAttribute('#caption','aria-label'),'Resume captions');
  await fx.click('#caption');
  assert.equal(await fx.getAttribute('#caption','aria-label'),'Pause captions');
  await fx.evaluate(()=>document.querySelector('.model').scrollIntoView({behavior:'instant',block:'center'}));
  await fx.waitForFunction(()=> {
    const val = id=>parseFloat(document.getElementById(id).textContent);
    return val('saving')>0 && val('saving')<97 && val('lcd-kwh')>0 && val('lcd-kwh')<181.8 &&
      val('paper-kwh')>0 && val('paper-kwh')<4.9;
  });
  await fx.waitForFunction(()=>document.getElementById('saving').textContent==='97%' &&
    document.getElementById('lcd-kwh').textContent==='181.8' &&
    document.getElementById('paper-kwh').textContent==='4.9');
  await fx.focus('#changes');
  await fx.keyboard.press('End');
  await fx.waitForFunction(()=>document.getElementById('paper-kwh').textContent==='15.8');
  assert.equal(await fx.textContent('#saving'),'91%');
  await fx.goto(new URL('../index.html',import.meta.url).href);
  await fx.waitForSelector('.hero-mark svg');
  await fx.evaluate(()=>document.querySelector('.model').scrollIntoView({behavior:'instant',block:'center'}));
  await fx.waitForFunction(()=>parseInt(document.getElementById('saving').textContent)<97);
  await fx.focus('#changes');
  await fx.keyboard.press('End');
  await fx.waitForFunction(()=>document.getElementById('paper-kwh').textContent==='15.8');
  await fx.waitForTimeout(1600);
  assert.equal(await fx.textContent('#saving'),'91%');
  console.log('Checked pigment gestures, SVG drawing, caption typing, deletion, pause, resume, animated estimates and interruption in local preview');
  await fx.close();
  const phone = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  checkPage(phone);
  await phone.goto(home);
  await phone.waitForFunction(()=>performance.now()>3000);
  const phoneInk = await phone.evaluateHandle(()=>document.querySelector('.pigments'));
  const warmDots = canvas => {
    const pixels = canvas.getContext('2d').getImageData(0,680,150,164).data;
    for (let i=0;i<pixels.length;i+=4) {
      if (pixels[i+3]>40 && pixels[i]>pixels[i+2]) return true;
    }
    return false;
  };
  await phone.touchscreen.tap(55,756);
  await phone.waitForFunction(warmDots,phoneInk,{timeout:1000});
  await phone.waitForTimeout(1100);
  assert.equal(await phone.evaluate(warmDots,phoneInk),false);
  await phone.close();
  const basic = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  checkPage(basic);
  await basic.goto(home);
  assert.ok(await basic.isVisible('nav a'));
  assert.ok(await basic.isVisible('h1'));
  assert.ok(await basic.isVisible('.hero-mark svg'));
  await basic.click('.goal summary');
  assert.ok(await basic.isVisible('.goal details p'));
  await basic.close();
  assert.deepEqual(problems,[]);
  console.log('Accessibility and responsive layout checks passed');
} finally {
  await browser?.close();
  server.close();
}
