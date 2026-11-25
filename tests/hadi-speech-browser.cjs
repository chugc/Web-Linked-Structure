// Test the actual local MP4; external fallback is intercepted, never sent to GitHub.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const BASE='http://127.0.0.1:8765/';
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    for (const width of [320,1440]) {
      const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
      const remote=[],media=[],errors=[];
      await context.route('**/*',route=>{
        const url=route.request().url();
        if(!url.startsWith(BASE)){remote.push(url);return route.abort();}return route.continue();
      });
      const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
      page.on('request',request=>{if(request.url().endsWith('.mp4'))media.push(request.url());});
      await page.goto(BASE+'index.html');assert.deepEqual(media,[],'home teaser does not request the video');
      await page.locator('#latest-resources a[href="hadi-speech.html"]').click();
      await page.evaluate(()=>document.fonts.ready);
      const video=page.locator('video');
      assert.deepEqual(await video.evaluate(v=>({paused:v.paused,readyState:v.readyState,preload:v.preload})),{paused:true,readyState:0,preload:'none'});
      assert.deepEqual(media,[],'speech page does not fetch MP4 before explicit playback');
      assert.equal(await page.locator('.speech-video').evaluate(e=>e.getBoundingClientRect().width<=innerWidth),true);
      for (const theme of ['light','dark']) {
        if(theme==='dark')await page.locator('.theme-toggle').click();
        assert.equal(await fits(page),true,`${width}px ${theme}`);
      }
      await video.evaluate(async v=>{v.muted=true;await v.play();});
      await page.waitForFunction(()=>document.querySelector('video').currentTime>0.1);
      const actual=await video.evaluate(v=>({width:v.videoWidth,height:v.videoHeight,duration:v.duration,error:v.error&&v.error.code}));
      assert.equal(actual.width,720);assert.equal(actual.height,720);assert.ok(Math.abs(actual.duration-115.193)<0.1);assert.equal(actual.error,null);
      await video.evaluate(v=>v.pause());assert.equal(await page.locator('#speech-status').isVisible(),false);
      const fallback=page.locator('.speech-actions a[target="_blank"]'),url=await fallback.getAttribute('href');
      await context.route(url,route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Source video fixture</title><p>External video link test only.</p>'}));
      const popupPromise=context.waitForEvent('page');await fallback.focus();await page.keyboard.press('Enter');
      const popup=await popupPromise;
      // A noopener tab may emit `page` while its initial empty document is ready;
      // that document's DOMContentLoaded does not prove the link has navigated.
      await popup.waitForURL(url,{waitUntil:'domcontentloaded'});
      assert.equal(popup.url(),url);assert.equal(await popup.title(),'Source video fixture');
      assert.equal(await popup.evaluate(()=>window.opener),null);await popup.close();
      assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);await context.close();
    }
    for (const mode of ['no-js','offline-media']) {
      const context=await browser.newContext({viewport:{width:320,height:960},reducedMotion:'reduce',javaScriptEnabled:mode!=='no-js'});
      await context.route('**/*',route=>{
        const url=route.request().url();return !url.startsWith(BASE)||mode==='offline-media'&&url.endsWith('.mp4')?route.abort():route.continue();
      });
      const page=await context.newPage();await page.goto(BASE+'hadi-speech.html');
      assert.equal(await page.locator('video[controls]').isVisible(),true);
      assert.equal(await page.locator('.speech-actions a').count(),2);
      assert.equal(await fits(page),true);
      if(mode==='offline-media') {
        await page.locator('video').evaluate(v=>v.load());
        await page.locator('#speech-status').waitFor({state:'visible'});
        assert.match(await page.locator('#speech-status').textContent(),/মূল ভিডিও \(GitHub\)/);
      }
      await context.close();
    }
    console.log('Speech browser checks passed: zero eager MP4 requests, real 720×720 / 115-second video playback after explicit start, pause, light/dark 320px/1440px reflow, safe external fallback, no-JS and offline-media failure. No external media request sent. Captions/full transcript remain unavailable, explicitly disclosed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
