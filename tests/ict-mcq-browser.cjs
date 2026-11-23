// Real local-only practice: no Supabase/Sheets requests or production submissions.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const BASE='http://127.0.0.1:8765/';
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
let auditCount=0;
async function audit(page,label) {
  if (!await page.evaluate(()=>!!window.axe)) await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const result=await page.evaluate(async()=>{
    const result=await axe.run(document,{rules:{'target-size':{enabled:true}}});
    return result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));
  });
  assert.deepEqual(result,[],label);auditCount++;
}
async function setup(browser,{width=390,javaScriptEnabled=true,blockedBank=false,blockedStorage=false}={}) {
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce',javaScriptEnabled});
  const remote=[];await context.route('**/*',route=>{
    const url=route.request().url();
    if (!url.startsWith(BASE)) {remote.push(url);return route.abort();}
    return blockedBank&&url.includes('/assets/ict-mcq-bank.js')?route.abort():route.continue();
  });
  if (javaScriptEnabled) await context.addInitScript(blocked=>{
    localStorage.setItem('hsc2027:ict:1','1');localStorage.setItem('hsc2027:physics:0','1');localStorage.setItem('unrelated:keep','yes');
    window.savedTestState=()=>JSON.stringify(Object.entries(localStorage).sort());
    window.beforeTestState=window.savedTestState();
    if (blocked) Object.defineProperty(window,'localStorage',{get(){throw Error('storage unavailable');}});
  },blockedStorage);
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  return {context,page,errors,remote};
}
async function begin(page,count,timed=false) {
  await page.locator('#ict-test-count').selectOption(String(count));
  await page.locator('#ict-test-timed').setChecked(timed);
  await page.locator('#ict-test-start').click();
  assert.equal(await page.locator('.ict-test-question').count(),count);
  assert.equal(await page.locator('#ict-test-title').evaluate(el=>el===document.activeElement),true);
}
async function setAnswer(page,index,right=true) {
  const value=await page.locator('.ict-test-question').nth(index).evaluate((li,right)=>{
    const id=li.querySelector('.ict-question-id').textContent;
    const q=HSC_ICT_MCQ_BANK.questions.find(q=>q.id===id);
    return Array.from(li.querySelectorAll('.ict-test-option')).findIndex(label=>label.querySelector('span').textContent.slice(3)===q.options[q.answer]) + (right?0:1);
  },right);
  await page.locator('.ict-test-question').nth(index).locator('input').nth(value%4).check();
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    for (const width of [320,1440]) for (const theme of ['light','dark']) {
      const {context,page,errors,remote}=await setup(browser,{width});
      await page.goto(BASE+'ict.html');
      if (theme==='dark') await page.locator('.theme-toggle').click();
      const before=await page.evaluate(()=>window.savedTestState());
      await page.locator('a.btn-p[href="ict-mcq-test.html"]').click();
      await page.waitForURL(BASE+'ict-mcq-test.html',{waitUntil:'load'});
      await page.locator('#ict-test-setup').waitFor({state:'visible'});
      assert.equal(await page.locator('#ict-test-setup').isVisible(),true);
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      assert.equal(await fits(page),true);
      await begin(page,10);
      await audit(page,`active ICT test, ${width}px ${theme}`);
      const first=page.locator('.ict-test-question').first(),radios=first.locator('input');
      await radios.nth(0).focus();await page.keyboard.press('Space');
      assert.match(await first.locator('.ict-test-picks').textContent(),/আর ২ বার/);
      await page.keyboard.press('ArrowDown');
      assert.match(await first.locator('.ict-test-picks').textContent(),/পরের বাছাইয়ে লক/);
      await page.keyboard.press('ArrowDown');
      assert.match(await first.locator('.ict-test-picks').textContent(),/লক হয়ে গেছে/);
      assert.equal(await first.locator('input:disabled').count(),4);
      assert.equal(await first.locator('.ict-test-picks').evaluate(el=>el===document.activeElement),true,'locking keeps meaningful keyboard focus');
      await setAnswer(page,1,true);await setAnswer(page,2,false);
      await page.locator('#ict-test-submit').click();
      assert.equal(await page.locator('#ict-test-confirm-yes').evaluate(el=>el===document.activeElement),true);
      assert.match(await page.locator('#ict-test-confirm-text').textContent(),/৭টি প্রশ্নের উত্তর দাওনি/);
      await page.keyboard.press('Escape');assert.equal(await page.locator('#ict-test-confirm').isVisible(),false);
      await page.locator('#ict-test-submit').click();await page.locator('#ict-test-confirm-yes').click();
      assert.equal(await page.locator('#ict-test-score').isVisible(),true);
      assert.equal(await page.locator('#ict-test-score').evaluate(el=>el===document.activeElement),true);
      assert.equal(await page.locator('.ict-test-explanation').count(),10);
      assert.equal(await page.locator('.ict-test-option.is-right').count(),10);
      assert.equal(await page.locator('.ict-test-question input:enabled').count(),0);
      const summary=await page.locator('#ict-test-score').textContent();assert.match(summary,/উত্তর দাওনি ৭টি/);
      assert.equal(await page.evaluate(()=>window.savedTestState()),before,'grading never changes existing tracker/theme/unrelated data');
      await audit(page,`graded ICT test, ${width}px ${theme}`);
      assert.equal(await fits(page),true);
      await page.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
      assert.equal(await fits(page),true,'graded test text-spacing reflow');
      await page.locator('#ict-test-again').click();assert.equal(await page.locator('#ict-test-count').evaluate(el=>el===document.activeElement),true);
      await begin(page,24);for(let i=0;i<24;i++) await setAnswer(page,i,true);
      await page.locator('#ict-test-submit').click();await page.locator('#ict-test-confirm-yes').click();
      assert.match(await page.locator('#ict-test-score').textContent(),/২৪ \/ ২৪ \(১০০%\)/);
      assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await context.close();
    }
    // Actual absolute deadline: frozen wall clock with real browser timers, no 6-minute wait.
    {
      const {context,page,errors}=await setup(browser);
      await context.addInitScript(()=>{let now=Date.now();Date.now=()=>now;window.advanceIctClock=ms=>{now+=ms;};});
      await page.goto(BASE+'ict-mcq-test.html');await begin(page,20,true);
      assert.equal(await page.locator('#ict-test-time-left').textContent(),'১৩:২০');
      await setAnswer(page,0,true);
      await page.locator('#ict-test-submit').click(); // Time may expire even during confirmation.
      await page.evaluate(()=>{window.advanceIctClock(800000);document.dispatchEvent(new Event('visibilitychange'));});
      await page.waitForFunction(()=>!document.querySelector('#ict-test-score').hidden);
      assert.match(await page.locator('#ict-test-score').textContent(),/সময় শেষ!.*১ \/ ২০/);
      assert.equal(await page.locator('#ict-test-confirm').isVisible(),false);
      await page.locator('#ict-test-again').click();await begin(page,10,true);
      assert.equal(await page.locator('#ict-test-time-left').textContent(),'০৬:৪০','a new test has a fresh clock');
      assert.equal(await page.locator('.ict-test-question input:checked').count(),0);
      assert.deepEqual(errors,[]);await context.close();
    }
    for (const mode of ['no-js','missing-bank','blocked-storage']) {
      const {context,page,errors,remote}=await setup(browser,{width:320,javaScriptEnabled:mode!=='no-js',blockedBank:mode==='missing-bank',blockedStorage:mode==='blocked-storage'});
      await page.goto(BASE+'ict-mcq-test.html');
      assert.equal(await page.locator('.ict-sheet-question').count(),24);
      await page.locator('#ict-question-sheet>summary').click();
      await page.locator('.ict-sheet-question details>summary').first().click();
      assert.equal(await page.locator('.ict-sheet-question details p').first().isVisible(),true);
      assert.equal(await fits(page),true,mode);
      if (mode==='blocked-storage') {await begin(page,10);await page.locator('#ict-test-submit').click();await page.locator('#ict-test-confirm-yes').click();assert.match(await page.locator('#ict-test-score').textContent(),/উত্তর দাওনি ১০টি/);}
      else assert.equal(await page.locator('#ict-test-setup').isVisible(),false);
      assert.deepEqual(errors,[],mode);assert.deepEqual(remote,[]);await context.close();
    }
    console.log(`ICT browser checks passed: local-only 10/20/24-question tests, shuffled correct answers, 3-pick keyboard lock, confirmation/cancel, automatic timeout/restart, unchanged tracker/storage, no-JS/script/storage fallbacks, both themes/320px/1440px and ${auditCount} active/result axe audits. No production submissions.`);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
