// Validate exactly the same expressions used inside both native packaged apps.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright-core');
const checks = require('../desktop-lite/smoke-checks.json');
const BASE = 'http://127.0.0.1:8765/';
(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chugc-lite-browser-'));
  try {
    for (const restart of [false, true]) {
      const context = await chromium.launchPersistentContext(profile, {headless: true, reducedMotion: 'reduce',
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox']});
      const errors = [], external = [];
      try {
        await context.route('**/*', route => route.request().url().startsWith(BASE) ? route.continue() : (external.push(route.request().url()), route.abort()));
        const page = context.pages()[0] || await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        for (let i = 0; i < checks.length; i++) {
          await page.goto(BASE + checks[i].page);
          const expression = restart && i === 0 ? "localStorage.getItem('hsc2027:physics:0') === '1' && localStorage.getItem('site:theme') === 'dark'" : checks[i].check;
          if (checks[i].setup) {
            await page.addScriptTag({path:path.join(__dirname, 'fixtures', checks[i].setup)});
            await page.waitForFunction('window.__feedbackSmokeError || window.__feedbackSmokePassed === true');
          }
          assert.equal(await page.evaluate(expression), true, checks[i].name);
        }
        assert.deepEqual(errors, []);
        const expected = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
        assert.equal(external.length, 1, 'only the intentional offline feedback probe is attempted');
        assert.match(external[0], expected, 'the probe targets the Apps Script /exec endpoint');
        assert.ok(!external.some(u => /supabase/.test(u)), 'the retired Supabase endpoint is never contacted');
        console.log(`PASS shared native Lite smoke expressions; process restart = ${restart}`);
      } finally { await context.close(); }
    }
  } finally { fs.rmSync(profile, {recursive: true, force: true}); }
})().catch(error => { console.error(error); process.exitCode = 1; });
