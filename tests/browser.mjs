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
  if (!/^\/(zh\/index\.html|index\.html|site\.(css|js)|ink\.js|assets\/[\w./-]+)$/.test(path)) {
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
        return {clash,overflow,navClash};
      });
      if (Object.values(result).some(Boolean)) problems.push({locale,width,result});
    }
    await page.setViewportSize({width:390,height:844});
    await accessibility(page);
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
  if (await fx.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
    await fx.waitForSelector('.art.live');
    await fx.click('#motion');
    await fx.waitForSelector('#motion.paused');
    await fx.click('#motion');
    await fx.click('#prev');
    await fx.waitForTimeout(1400);
    assert.equal(await fx.innerText('#current'),'03');
    await fx.evaluate(()=>document.querySelector('#ink').getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext());
    await fx.waitForSelector('.art.live',{state:'detached'});
    await fx.click('#next');
    assert.equal(await fx.innerText('#current'),'01');
    console.log('Checked WebGL animation, pause, transition and context loss');
  }
  await fx.goto(new URL('../index.html',import.meta.url).href);
  if (await fx.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))) {
    await fx.waitForSelector('.art.live');
    console.log('Checked direct local file preview');
  }
  await fx.close();
  const basic = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
  checkPage(basic);
  await basic.goto(home);
  assert.ok(await basic.isVisible('nav a'));
  assert.ok(await basic.isVisible('h1'));
  assert.ok(await basic.isVisible('.still'));
  await basic.close();
  assert.deepEqual(problems,[]);
  console.log('Accessibility and responsive layout checks passed');
} finally {
  await browser?.close();
  server.close();
}
