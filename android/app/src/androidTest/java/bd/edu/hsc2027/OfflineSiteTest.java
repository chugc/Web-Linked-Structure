package bd.edu.hsc2027;

import android.app.Instrumentation;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.SystemClock;
import android.view.View;
import android.webkit.WebView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.Assert.*;
import static org.junit.Assume.assumeTrue;

@RunWith(AndroidJUnit4.class)
public class OfflineSiteTest {
    @Test public void firstLaunchAndStudyFeaturesWorkWithoutNetwork() throws Exception {
        assumeTrue("true".equals(InstrumentationRegistry.getArguments().getString("requireOffline")));
        Instrumentation i = InstrumentationRegistry.getInstrumentation();
        assertEquals("Dedicated install identity", "bd.edu.chugc.studyportal", i.getTargetContext().getPackageName());
        ConnectivityManager cm = (ConnectivityManager) i.getTargetContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkInfo info = cm.getActiveNetworkInfo();
        assertTrue("Emulator must actually be disconnected", info == null || !info.isConnected());
        Intent intent = new Intent(i.getTargetContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        MainActivity activity = (MainActivity) i.startActivitySync(intent);
        try {
            WebView web = activity.findViewById(android.R.id.content).findViewWithTag("site-webview");
            View overlay = activity.findViewById(android.R.id.content).findViewWithTag("error-overlay");
            assertPage(i, web, overlay, "HSC 2027 স্টাডি প্ল্যাটফর্ম");
            assertEquals("true", js(i, web, "Boolean(document.querySelector('#cdD') && document.querySelector('#cdD').textContent !== '—')"));
            assertEquals("true", js(i, web, "location.origin === 'https://hsc2027.de5.net'"));
            assertEquals("Offline campus decorations respect motion preferences", "true", js(i, web,
                    "(() => {const layer=document.querySelector('.hero-galaxy'); const field=document.querySelector('.hero-galaxy .galaxy-field'); const button=document.querySelector('.galaxy-toggle'); const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches; return !!layer && !!field && !!button && getComputedStyle(layer).pointerEvents === 'none' && document.documentElement.getAttribute('data-galaxy-motion') === (reduced ? 'reduced' : 'running') && button.hidden === reduced && field.children.length === (reduced ? 0 : innerWidth <= 760 ? 45 : 86);})()"));
            assertEquals("Offline lite mode keeps fewer animations running outside the menu", "true", js(i, web,
                    "(() => {if(matchMedia('(prefers-reduced-motion: reduce)').matches)return true; const button=document.querySelector('.galaxy-toggle'); const field=document.querySelector('.hero-galaxy .galaxy-field'); button.click(); const lite=document.documentElement.getAttribute('data-galaxy-motion') === 'lite' && !button.closest('nav') && !!button.closest('main') && field.children.length === (innerWidth <= 760 ? 6 : 12) && document.querySelectorAll('.galaxy-field > span').length === (innerWidth <= 760 ? 10 : 18) && getComputedStyle(field.firstElementChild).animationPlayState === 'running'; button.click(); return lite && document.documentElement.getAttribute('data-galaxy-motion') === 'running' && button.getAttribute('aria-pressed') === 'false';})()"));
            // Test countdown progression with a fixed time before its target, regardless of the emulator clock.
            assertEquals("true", js(i, web, "(() => { const now=Date.now; try { Date.now=()=>target-10000; tick(); const before=document.querySelector('#cdS').textContent; Date.now=()=>target-11000; tick(); return before !== document.querySelector('#cdS').textContent; } finally { Date.now=now; tick(); } })()"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "physics.html"));
            assertPage(i, web, overlay, "পদার্থ");
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "routine.html"));
            assertPage(i, web, overlay, "রুটিন");
            assertEquals("Three offline study plans remain selectable", "true", js(i, web,
                    "['science','arts','commerce'].every(id => { const tab=document.querySelector('#routine-tab-'+id); tab.click(); return tab.getAttribute('aria-selected') === 'true' && !document.getElementById(id).hidden && document.querySelectorAll('#'+id+' .study-week-table tbody tr').length === 7; })"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "bangla.html"));
            assertPage(i, web, overlay, "বাংলা ১ম পত্র");
            js(i, web, "window.__mcqSmokeErrors=[]; window.addEventListener('error', e => window.__mcqSmokeErrors.push(e.message));");
            String quizFlow = js(i, web,
                    "(() => {if(!window.HSC_BANGLA_MCQ_BANK || HSC_BANGLA_MCQ_BANK.questions.length !== 130)return false; document.querySelector('#mcq-open').click(); const count=document.querySelector('#mcq-count'); count.value='5'; count.dispatchEvent(new Event('change')); document.querySelector('#mcq-start').click(); const radio=document.querySelector('#mcq-list .mcq-question-block .mcq-option input'); if(!radio)return false; radio.click(); document.querySelector('#mcq-submit').click(); document.querySelector('#mcq-confirm-yes').click(); return !document.querySelector('#mcq-result').hidden && document.querySelectorAll('.mcq-review-item').length === 5;})()");
            assertEquals("Offline MCQ flow: " + js(i, web, "JSON.stringify({ua:navigator.userAgent, errors:window.__mcqSmokeErrors, bank:!!window.HSC_BANGLA_MCQ_BANK, questions:document.querySelectorAll('.mcq-review-item').length})"), "true", quizFlow);
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "tracker.html"));
            assertPage(i, web, overlay, "ট্র্যাকার");
            assertEquals("true", js(i, web, "(() => {let el=document.querySelector('.chap'); if(!el)return false; if(!el.classList.contains('done'))el.click(); return el.classList.contains('done')})()"));
            i.runOnMainSync(web::reload);
            SystemClock.sleep(1000); assertPage(i, web, overlay, "ট্র্যাকার");
            assertEquals("true", js(i, web, "document.querySelector('.chap').classList.contains('done')"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "teachers.html"));
            assertPage(i, web, overlay, "শিক্ষক পরিচিতি");
            assertEquals("true", js(i, web, "(() => {const c=document.querySelector('#teacher-principal'); if (!c || c.open) return false; c.querySelector('summary').click(); return c.open && c.querySelector('a').getAttribute('href') === 'tel:01712612992';})()"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "college-info.html"));
            assertPage(i, web, overlay, "কলেজ পরিচিতি");
            assertEquals("true", js(i, web, "Boolean(document.querySelector('#vigilance') && document.querySelector('img[src=\"assets/college-booklet/vigilance.jpg\"]'))"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "honours-info.html"));
            assertPage(i, web, overlay, "স্নাতক (সম্মান)");
            assertEquals("true", js(i, web, "Boolean(document.querySelector('#bangla') && document.querySelector('#history'))"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "college-routine.html"));
            assertPage(i, web, overlay, "কলেজের ক্লাস রুটিন");
            assertEquals("true", js(i, web, "Boolean(document.querySelector('img[src=\"assets/college-booklet/class-routine.jpg\"]'))"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "hsc-2027-routine.html"));
            assertPage(i, web, overlay, "সম্ভাব্য রুটিন");
            assertEquals("true", js(i, web, "document.body.textContent.includes('চূড়ান্ত রুটিন নয়')"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "feedback.html"));
            assertPage(i, web, overlay, "মতামত");
            StringBuilder fixture = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    i.getContext().getAssets().open("feedback-smoke.js"), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) fixture.append(line).append('\n');
            }
            assertEquals("true", js(i, web, fixture.toString()));
            long feedbackUntil = SystemClock.elapsedRealtime() + 20000;
            while (SystemClock.elapsedRealtime() < feedbackUntil && !"true".equals(js(i, web, "window.__feedbackSmokePassed"))
                    && "null".equals(js(i, web, "window.__feedbackSmokeError"))) SystemClock.sleep(100);
            assertEquals("Offline and mocked feedback: " + js(i, web, "window.__feedbackSmokeError"),
                    "true", js(i, web, "window.__feedbackSmokePassed"));
            i.runOnMainSync(() -> web.loadUrl(NavigationPolicy.HOME + "dabi.html"));
            assertPage(i, web, overlay, "পেজটি সরানো হয়েছে");
            assertEquals("true", js(i, web, "!document.querySelector('#support-form')"));
        } finally { i.runOnMainSync(activity::finish); }
    }
    private static void assertPage(Instrumentation i, WebView web, View overlay, String title) {
        long until = SystemClock.elapsedRealtime() + 60000; AtomicReference<String> state = new AtomicReference<>("loading");
        while (SystemClock.elapsedRealtime() < until) {
            i.runOnMainSync(() -> {
                if (overlay.getVisibility() == View.VISIBLE) state.set("error");
                else if (web.getProgress() == 100 && web.getTitle() != null && web.getTitle().contains(title)) state.set("ok");
            });
            if (!state.get().equals("loading")) break;
            SystemClock.sleep(250);
        }
        assertEquals("Offline page " + title, "ok", state.get());
    }
    private static String js(Instrumentation i, WebView web, String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1); AtomicReference<String> result = new AtomicReference<>("none");
        i.runOnMainSync(() -> web.evaluateJavascript(script, value -> { result.set(value); done.countDown(); }));
        assertTrue(done.await(15, TimeUnit.SECONDS)); return result.get();
    }
}
