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
  if (!/^\/(zh\/index\.html|index\.html|site\.(css|js)|assets\/[\w./-]+)$/.test(path)) {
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
  for (const locale of ['', 'zh/']) {
    const page = await browser.newPage({reducedMotion:'reduce'});
    checkPage(page);
    await page.goto(home+locale);
    await page.evaluate(()=>document.fonts.ready);
    await accessibility(page);
    for (const [width,height] of [[320,568],[360,800],[390,844],[430,932],[768,1024],
      [820,990],[960,720],[980,720],[1024,768],[1280,720],[1440,900],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const result = await page.evaluate(() => {
        const rect = el => el.getBoundingClientRect();
        const titles = [...document.querySelectorAll('h1 em')].map(rect);
        const clash = titles.some(box => box.right>innerWidth+1 || box.left<-1);
        const overflow = document.documentElement.scrollWidth>innerWidth;
        const menu = document.querySelector('nav');
        const navClash = menu.offsetWidth && rect(menu).right > rect(document.querySelector('.tools')).left;
        const mark = rect(document.querySelector('.hero-mark'));
        const copy = rect(document.querySelector('.statements'));
        const overlap = mark.left < copy.right-1 && mark.top < copy.bottom-1;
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
    assert.equal(await page.isVisible('#motion'),false);
    assert.equal(await page.locator('.hero-mark path').first().evaluate(el => el.getAnimations().length),0);
    for (const index of ['02','03','01']) {
      await page.click('#next');
      assert.equal(await page.textContent('#current'),index);
      assert.equal(await page.locator('.statement:not([aria-hidden])').count(),1);
    }
    await page.click('#prev');
    assert.equal(await page.getAttribute('.statement:not([aria-hidden]) a','href'),'#sustainability');
    await page.click('.menu-toggle');
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('.menu-toggle','aria-expanded'),'false');
    await page.click('.menu-toggle');
    await page.click('#menu [href="#sustainability"]');
    assert.ok(page.url().endsWith('#sustainability'));
    await page.focus('#changes');
    await page.keyboard.press('End');
    assert.equal(await page.textContent('#paper-kwh'),'15.8');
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
    await page.click('.lang');
    assert.equal(await page.locator('html').getAttribute('lang'),locale?'en':'zh-Hant');
    await page.close();
    console.log('Checked both navigation modes, scenes, energy, photos and language switch', locale||'en');
  }
  const fx = await browser.newPage();
  checkPage(fx);
  await fx.goto(home);
  assert.equal(await fx.locator('canvas').count(),0);
  const hero = fx.locator('.hero-mark');
  const letterPaths = root => Array.from(root.querySelectorAll('path'), path => path.getAttribute('d'));
  assert.deepEqual(await hero.evaluate(letterPaths), await fx.locator('.signature').evaluate(letterPaths));
  assert.equal(await hero.locator('path').count(),6);
  const motionAction = () => fx.getAttribute('#motion','data-state');
  await fx.waitForFunction(() => {
    const path = document.querySelector('.hero-mark path');
    const offset = parseFloat(getComputedStyle(path).strokeDashoffset);
    return offset > 0 && offset < 1;
  });
  await fx.click('#motion');
  assert.equal(await motionAction(),'play');
  assert.ok(await hero.evaluate(el=>el.getAnimations({subtree:true}).every(a=>a.playState==='paused')));
  await fx.click('#motion');
  await fx.waitForSelector('#motion[data-state="replay"]');
  await fx.click('#motion');
  assert.equal(await motionAction(),'pause');
  assert.ok(await hero.evaluate(el=>el.getAnimations({subtree:true}).length===6));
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
  console.log('Checked SVG drawing, pause, resume, replay, animated estimates and interruption in local preview');
  await fx.close();
  const basic = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  checkPage(basic);
  await basic.goto(home);
  assert.ok(await basic.isVisible('nav a'));
  assert.ok(await basic.isVisible('h1'));
  assert.ok(await basic.isVisible('.hero-mark svg'));
  await basic.close();
  assert.deepEqual(problems,[]);
  console.log('Accessibility and responsive layout checks passed');
} finally {
  await browser?.close();
  server.close();
}
