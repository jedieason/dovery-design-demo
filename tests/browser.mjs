import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {extname} from 'node:path';
import {chromium} from 'playwright-core';

const types = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html',
  '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.woff2':'font/woff2','.jpg':'image/jpeg'};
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
      [820,990],[960,720],[980,720],[1024,768],[1280,720],[1440,900],[1920,1080],[2560,1080]]) {
      await page.setViewportSize({width,height});
      const result = await page.evaluate(() => {
        const rect = el => el.getBoundingClientRect();
        const caption = document.querySelector('#caption');
        const initial = caption.textContent;
        const titles = [...document.querySelectorAll('.descriptions p')].map(desc => {
          caption.textContent = desc.dataset.title;
          return rect(caption);
        });
        caption.textContent = initial;
        const clash = titles.some(box => box.right>innerWidth+1 || box.left<-1);
        const overflow = document.documentElement.scrollWidth>innerWidth;
        const menu = document.querySelector('nav');
        const navClash = menu.offsetWidth && (rect(menu).right > rect(document.querySelector('.tools')).left ||
          rect(menu).left < rect(document.querySelector('.brand')).right);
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
    assert.equal(await page.locator('.hero button,#playback').count(),0);
    assert.equal(await page.locator('.brand').innerText(),'');
    assert.match(await page.locator('.brand img').getAttribute('src'), /assets\/dovery\.svg$/);
    await page.locator('.brand img').evaluate(image=>image.decode());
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
    for (const i of [1,0]) {
      await page.locator('.chapters summary').nth(i).click();
      await page.locator('.tech-photo img').nth(i).evaluate(el=>el.decode());
      await page.locator('.tech-photo img:not([aria-hidden])').and(page.locator('.tech-photo img').nth(i)).waitFor();
      await page.click('#inspect');
      assert.equal(await page.getAttribute('#inspect','aria-pressed'),'true');
      await page.keyboard.press('Escape');
      assert.equal(await page.getAttribute('#inspect','aria-pressed'),'false');
    }
    for (const i of [1,2,0]) {
      await page.locator('.choices button').nth(i).click();
      assert.equal(await page.locator('.choices button').nth(i).getAttribute('aria-pressed'),'true');
      await page.locator('.gallery img').nth(i).evaluate(el=>el.decode());
    }
    assert.equal(await page.locator('#perceptone :is(button,input),.colour-launch,dialog').count(),0);
    assert.ok(await page.isHidden('.tone canvas'));
    assert.ok(await page.isVisible('#tone-title img'));
    assert.ok(await page.isVisible('.tone-photo'));
    for (const image of await page.locator('.tone img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(el=>el.decode());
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
  const hero = fx.locator('.hero-mark');
  assert.equal(await fx.locator("footer .wordmark").count(), 0);
  assert.equal(await hero.locator('path').count(),6);
  assert.ok(await hero.evaluate(el=>el.getAnimations({subtree:true}).length===6));
  const button = fx.locator('.primary');
  await fx.evaluate(()=>document.fonts.ready);
  const top = (await button.boundingBox()).y;
  // Check the paint itself to avoid rounding errors on translucent edges.
  const trackInk = canvas => {
    const blue = getComputedStyle(canvas).getPropertyValue('--blue').trim().toLowerCase();
    const ctx = canvas.getContext('2d'), fill = ctx.fill;
    const check = canvas.inkCheck = {count:0, mismatch:null};
    ctx.fill = function() {
      check.count++;
      if (this.fillStyle !== blue) check.mismatch = this.fillStyle;
      return fill.call(this);
    };
  };
  const onlyBrandBlue = canvas => {
    const {count, mismatch} = canvas.inkCheck;
    return count>0 && mismatch===null;
  };
  await ink.evaluate(trackInk);
  await fx.waitForFunction(()=>performance.now()>1300);
  assert.ok(await ink.evaluate(onlyBrandBlue),'The opening uses only the theme blue');
  const dust = await ink.evaluate(canvas=>canvas.toDataURL());
  await fx.waitForTimeout(300);
  assert.ok(dust!==await ink.evaluate(canvas=>canvas.toDataURL()),'Pigments assemble automatically');
  await fx.waitForSelector('#caption.typing',{timeout:8000});
  await fx.waitForFunction(()=>document.querySelector('#caption').textContent.trim()==='');
  assert.equal((await button.boundingBox()).y,top);
  await fx.waitForFunction(()=>document.querySelector('#caption').textContent.trim()==='Colour in natural light.');
  assert.equal((await button.boundingBox()).y,top);
  await fx.waitForFunction(()=>performance.now()>9400);
  assert.ok(await ink.evaluate(onlyBrandBlue),'The settled print uses the theme blue');
  const resting = await ink.evaluate(canvas=>canvas.toDataURL());
  await fx.mouse.move(100,500);
  await fx.waitForTimeout(350);
  assert.ok(resting===await ink.evaluate(canvas=>canvas.toDataURL()),'Hover leaves the print untouched');
  assert.equal(await fx.locator('.hero button,#playback').count(),0);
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
  const seekTone = async progress => {
    await fx.evaluate(progress=>{
      const section=document.querySelector('#perceptone');
      const box=section.getBoundingClientRect();
      const travel=box.height-section.firstElementChild.offsetHeight;
      scrollTo({top:scrollY+box.top+travel*progress,behavior:'instant'});
    },progress);
    await fx.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
  };
  const tone=fx.locator('.tone canvas');
  const signature=()=>tone.evaluate(c=>c.toDataURL());
  await seekTone(0);
  await fx.waitForFunction(()=>document.querySelector('#tone-title').style.opacity==='1');
  await seekTone(.4);
  assert.equal(await tone.evaluate(el=>el.style.opacity),'1');
  const midway=await signature();
  await seekTone(.79);
  assert.ok(await signature()!==midway);
  await seekTone(1);
  assert.equal(await fx.locator('.tone-photo').evaluate(el=>el.style.opacity),'1');
  await seekTone(.4);
  assert.ok(await signature()===midway,'The same scroll position yields the same print in reverse');
  await seekTone(0);
  assert.equal(await fx.locator('#tone-title').evaluate(el=>el.style.opacity),'1');
  assert.equal(await tone.evaluate(el=>el.style.opacity),'0');
  await fx.emulateMedia({reducedMotion:'reduce'});
  await fx.waitForSelector('.tone:not(.moving)');
  assert.ok(await fx.isVisible('.tone-photo'));
  console.log('Checked reversible PercepTone scroll, wordmark, typing, estimates and reduced motion in local preview');
  await fx.close();
  const phone = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  checkPage(phone);
  await phone.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await phone.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
  await phone.goto(home);
  // Wait for visibility and final font metrics before advancing virtual time.
  await phone.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(document.querySelector('#caption'));
    });
  });
  const phoneInk = phone.locator('.pigments');
  await phoneInk.evaluate(trackInk);
  const snapshot = () => phoneInk.evaluate(canvas=>canvas.toDataURL());
  const activeScene = () => phone.locator('.descriptions p').evaluateAll(
    labels=>labels.findIndex(label=>!label.hasAttribute('aria-hidden')));
  await phone.clock.runFor(1200);
  const forming = await snapshot();
  await phone.clock.runFor(3200);
  const forest = await snapshot();
  assert.equal(await activeScene(),0);
  assert.ok(forming!==forest,'The forest assembles automatically');
  await phone.touchscreen.tap(55,756);
  await phone.clock.runFor(300);
  assert.ok(forest===await snapshot(),'Touch leaves the print intact');
  await phone.clock.runFor(1900);
  assert.equal(await activeScene(),1);
  const moving = await snapshot();
  await phone.locator('#caption').evaluate(el=>el.click());
  await phone.clock.runFor(750);
  assert.ok(await phoneInk.evaluate(onlyBrandBlue),'The moving dots stay blue');
  assert.notEqual(await snapshot(),moving,'The caption does not interrupt the transition');
  await phone.clock.runFor(2400);
  const sun = await snapshot();
  assert.equal(await activeScene(),1);
  assert.ok(sun!==moving && sun!==forest,'Natural light gets a new print');
  await phone.clock.runFor(2900);
  assert.ok(await phoneInk.evaluate(onlyBrandBlue),'The mountain transition stays blue');
  await phone.clock.runFor(3300);
  const mountains = await snapshot();
  assert.equal(await activeScene(),2);
  assert.ok(mountains!==forest && mountains!==sun,'Still images gets a new print');
  await phone.clock.runFor(4400);
  assert.ok(await phoneInk.evaluate(onlyBrandBlue),'Returning to forest keeps the same ink');
  await phone.clock.runFor(4400);
  assert.equal(await activeScene(),0);
  assert.ok(await snapshot()===forest,'The cycle returns to the first composition');
  console.log('Checked the three caption-linked prints, touch and replay');
  await phone.close();
  const basic = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  checkPage(basic);
  await basic.goto(home);
  assert.ok(await basic.isVisible('nav a'));
  assert.ok(await basic.isVisible('h1'));
  assert.ok(await basic.isVisible('.hero-mark svg'));
  assert.ok(await basic.isVisible('#tone-title img'));
  assert.ok(await basic.isVisible('.tone-photo'));
  await basic.click('.goal summary');
  assert.ok(await basic.isVisible('.goal details p'));
  await basic.close();
  assert.deepEqual(problems,[]);
  console.log('Accessibility and responsive layout checks passed');
} finally {
  await browser?.close();
  server.close();
}
