// External images/source tabs are intercepted with explicit fixtures: never contact Wayback/Facebook.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright-core');
const {data,archiveUrl}=require('../scripts/college-archive.cjs');
const BASE='http://127.0.0.1:8765/';
const urls=data.gallery.filter(p=>p.kind==='archive-remote').map(p=>archiveUrl(p,true));
const fixture=fs.readFileSync('site/assets/college-campus.webp');
let audits=0;
async function audit(page,label) {
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const violations=await page.evaluate(async()=>{
    const r=await axe.run(document,{rules:{'target-size':{enabled:true}}});
    return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
  });
  assert.deepEqual(violations,[],label);audits++;
}
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
async function setup(browser,{width=320,mode='normal',javaScriptEnabled=true}={}) {
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce',javaScriptEnabled});
  const images=[],unknown=[],errors=[],pending=[];
  await context.route('**/*',route=>{
    const request=route.request(),url=request.url();
    if(url.startsWith(BASE)) {
      if(mode==='missing-script'&&url.includes('/assets/college-gallery.js'))return route.abort();
      return route.continue();
    }
    if(urls.includes(url)) {
      if(request.isNavigationRequest())return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Archive source fixture</title><p>External source navigation test only.</p>'});
      images.push(url);
      if(mode==='error')return route.abort();
      if(mode==='timeout'){pending.push(route);return;}
      return route.fulfill({status:200,contentType:'image/webp',body:fixture});
    }
    unknown.push(url);return route.abort();
  });
  if(javaScriptEnabled)await context.addInitScript(blocked=>{
    if(blocked){Object.defineProperty(window,'localStorage',{get(){throw Error('storage unavailable');}});return;}
    localStorage.setItem('hsc2027:ict:1','1');localStorage.setItem('unrelated:archive-test','keep');
    window.archiveStoredBefore=JSON.stringify(Object.entries(localStorage).sort());
  },mode==='blocked-storage');
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  return {context,page,images,unknown,errors,pending};
}
async function load(page,index=0) {
  const figure=page.locator('#photo-gallery [data-archive-src]').nth(index);
  await figure.locator('.archive-load').focus();await page.keyboard.press('Space');
  await figure.locator('.archive-photo-frame img').waitFor({state:'visible'});
  assert.match(await figure.locator('.archive-photo-status').textContent(),/লোড হয়েছে/);
  assert.ok(await figure.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));
  return figure;
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    for(const width of [320,1440])for(const theme of ['light','dark']) {
      const {context,page,images,unknown,errors}=await setup(browser,{width});
      await page.goto(BASE+'index.html');
      if(theme==='dark')await page.locator('.theme-toggle').click();
      const before=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
      await page.locator('a[href="college-info.html#photo-gallery"]').click();
      await page.waitForURL(BASE+'college-info.html#photo-gallery',{waitUntil:'load'});
      await page.locator('.archive-load').first().waitFor({state:'visible'});
      await page.evaluate(()=>document.fonts.ready);
      assert.deepEqual(images,[],'even scrolling to the gallery cannot start an archival request');
      assert.equal(await page.locator('#photo-gallery .archive-photo').count(),3);
      assert.equal(await page.locator('[data-archive-src] img').count(),0);
      const first=await load(page);
      assert.deepEqual(images,[urls[0]]);
      assert.equal(await first.locator('button').evaluate(el=>el===document.activeElement),true,'load does not steal keyboard focus');
      await first.locator('button').click();assert.equal(await first.locator('img').isVisible(),false);
      await first.locator('button').click();assert.equal(await first.locator('img').isVisible(),true);
      assert.equal(images.length,1,'hide/show reuses the decoded image, not another download');
      await load(page,1);assert.deepEqual(images,urls);
      assert.equal(await fits(page),true,`${width}px ${theme}`);
      await audit(page,`loaded gallery ${width}px ${theme}`);
      assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before);
      const source=first.locator('a[target="_blank"]');
      const popupPromise=context.waitForEvent('page');await source.focus();await page.keyboard.press('Enter');
      const popup=await popupPromise;await popup.waitForURL(urls[0],{waitUntil:'domcontentloaded'});
      assert.equal(await popup.title(),'Archive source fixture');assert.equal(await popup.evaluate(()=>window.opener),null);await popup.close();
      await page.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
      assert.equal(await fits(page),true,'gallery text-spacing reflow');
      assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);await context.close();
    }
    for(const theme of ['light','dark']) {
      const {context,page,images,unknown,errors}=await setup(browser,{mode:'error'});
      await page.goto(BASE+'college-info.html#photo-gallery');
      if(theme==='dark')await page.locator('.theme-toggle').click();
      const first=page.locator('[data-archive-src]').first();await first.locator('button').click();
      await page.waitForFunction(()=>document.querySelector('.archive-photo-status').textContent.includes('লোড করা যায়নি'));
      assert.equal(await first.locator('img').count(),0);
      assert.equal(await first.locator('button').getAttribute('aria-disabled'),'false');
      assert.equal(await first.locator('a[target="_blank"]').isVisible(),true);
      assert.equal(images.length,1);assert.equal(await fits(page),true);
      await audit(page,`failed gallery ${theme}`);
      await page.goto(BASE+'teachers.html#teacher-sources');
      assert.match(await page.locator('#teacher-sources').textContent(),/যাচাইকৃত Facebook\/profile link এখনো যোগ করা হয়নি/);
      assert.equal(await page.locator('.teacher-card').count(),14);
      assert.equal(await page.locator('.teacher-card[open]').count(),0);
      assert.equal(await fits(page),true);
      await audit(page,`teacher archive sources ${theme}`);
      assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);await context.close();
    }
    for(const mode of ['no-js','missing-script','blocked-storage']) {
      const {context,page,images,unknown,errors}=await setup(browser,{mode,javaScriptEnabled:mode!=='no-js'});
      await page.goto(BASE+'college-info.html#photo-gallery');
      assert.equal(await page.locator('#photo-gallery .archive-photo').count(),3);
      assert.equal(await page.locator('[data-archive-src] a[target="_blank"]').count(),2);
      if(mode==='blocked-storage')await load(page);
      else {assert.equal(await page.locator('.archive-load:visible').count(),0);assert.deepEqual(images,[]);}
      await page.locator('.archive-contact>summary').click();
      assert.match(await page.locator('.archive-contact').textContent(),/\+880832556059/);
      assert.equal(await fits(page),true,mode);
      assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);await context.close();
    }
    {
      const {context,page,images,pending,unknown,errors}=await setup(browser,{mode:'timeout'});
      await page.clock.install();await page.goto(BASE+'college-info.html#photo-gallery');
      await page.locator('.archive-load').first().click();
      await page.waitForFunction(()=>document.querySelector('.archive-load').getAttribute('aria-disabled')==='true');
      await page.clock.fastForward(15100);
      assert.match(await page.locator('.archive-photo-status').first().textContent(),/লোড করা যায়নি/);
      assert.equal(await page.locator('.archive-load').first().getAttribute('aria-disabled'),'false');
      await page.clock.fastForward(30000);assert.equal(images.length,1,'timeout cannot start an automatic retry');
      for(const route of pending)await route.abort().catch(()=>{});
      assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);await context.close();
    }
    console.log(`College archive browser checks passed: zero automatic third-party requests, explicit image fixtures, per-photo failures/15s timeout, stable keyboard focus, no-JS/missing-script/blocked-storage, safe isolated source tabs, unchanged teacher cards/storage and both themes/320px/1440px; ${audits} default axe + target-size audits. No real archive media, Facebook, feedback or student data request sent.`);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
