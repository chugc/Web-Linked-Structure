/* HSC 2027 — shared site script */
const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bn = n => String(n).replace(/\d/g, d => BN_DIGITS[d]);

/* ---------- COUNTDOWN (home page) ---------- */
const target = new Date("2027-06-06T10:00:00+06:00").getTime();
function tick(){
  if(!$("#cdD")) return;
  const diff = Math.max(0, target - Date.now());
  $("#cdD").textContent = bn(Math.floor(diff / 864e5));
  $("#cdH").textContent = bn(Math.floor(diff / 36e5) % 24);
  $("#cdM").textContent = bn(Math.floor(diff / 6e4) % 60);
  $("#cdS").textContent = bn(Math.floor(diff / 1e3) % 60);
}
tick(); setInterval(tick, 1000);

/* ---------- CHAPTER TRACKER (generic, localStorage) ---------- */
const KEY = k => "hsc2027:" + k;
let trackerStorageWarned = false;
function warnTrackerStorage(){
  if(trackerStorageWarned) return;
  trackerStorageWarned = true;
  const item = $(".chap, .item");
  const container = item && (item.closest(".wrap") || item.parentElement);
  if(!container) return;
  const notice = document.createElement("p");
  notice.className = "storage-notice";
  notice.id = "tracker-storage-notice";
  notice.setAttribute("role", "status");
  notice.textContent = "ব্রাউজারের স্টোরেজে প্রবেশ বা অগ্রগতি সংরক্ষণ করা যাচ্ছে না। এই পেজে টিক দেওয়া যাবে, কিন্তু পরিবর্তন রিলোড বা অন্য পেজে গেলে নাও থাকতে পারে।";
  container.insertBefore(notice, container.firstChild);
}
function readProgress(key){
  try { return localStorage.getItem(key); }
  catch (_) { warnTrackerStorage(); return null; }
}
function saveProgress(key, done){
  try { done ? localStorage.setItem(key, "1") : localStorage.removeItem(key); }
  catch (_) { warnTrackerStorage(); }
}
function refreshCard(card){
  const chaps = card.querySelectorAll(".chap");
  const items = card.querySelectorAll(".item");
  const all   = chaps.length + items.length;
  const done  = card.querySelectorAll(".chap.done").length + card.querySelectorAll(".item.done").length;
  const pct   = all ? Math.round(done / all * 100) : 0;
  const bar = card.querySelector(".bar i");
  const cnt = card.querySelector(".cnt, .prog");
  if(bar) bar.style.width = pct + "%";
  if(cnt) cnt.textContent = bn(done) + "/" + bn(all) + " · " + bn(pct) + "%";
}
function refreshOverall(){
  const all  = $$(".chap").concat($$(".item"));
  const done = $$(".chap.done").length + $$(".item.done").length;
  const pct  = all.length ? Math.round(done / all.length * 100) : 0;
  if($("#overallPct")) $("#overallPct").textContent = bn(pct) + "%";
  if($("#overallBar")) $("#overallBar").style.width = pct + "%";
  if($("#overallTxt")) $("#overallTxt").textContent =
    bn(done) + "টি তালিকার আইটেম সম্পন্ন · আরও " + bn(all.length - done) + "টি বাকি";
}
function refreshAll(){
  $$(".tcard").forEach(refreshCard);
  refreshOverall();
}
function itemIndex(el){
  const items = el.parentNode.querySelectorAll(".item");
  return [...items].indexOf(el);
}
function loadState(){
  $$(".chap").forEach(el => {
    el.setAttribute("role", "checkbox");
    el.setAttribute("tabindex", "0");
    if(readProgress(KEY(el.dataset.subject + ":" + el.dataset.chapter)) === "1")
      el.classList.add("done");
    el.setAttribute("aria-checked", String(el.classList.contains("done")));
  });
  $$(".item").forEach((el,i) => {
    el.setAttribute("role", "checkbox");
    el.setAttribute("tabindex", "0");
    const subject = el.dataset.subject || "english-2";
    const idx = el.dataset.item != null ? el.dataset.item : i;
    if(readProgress(KEY(subject + ":" + idx)) === "1")
      el.classList.add("done");
    el.setAttribute("aria-checked", String(el.classList.contains("done")));
  });
  refreshAll();
}
function toggleChapter(el){
  let k;
  if(el.matches(".item")){
    const subject = el.dataset.subject || "english-2";
    const idx = el.dataset.item != null ? el.dataset.item : itemIndex(el);
    k = KEY(subject + ":" + idx);
  } else {
    k = KEY(el.dataset.subject + ":" + el.dataset.chapter);
  }
  el.classList.toggle("done");
  const done = el.classList.contains("done");
  el.setAttribute("aria-checked", String(done));
  saveProgress(k, done);
  const card = el.closest(".tcard");
  if(card) refreshCard(card);
  refreshOverall();
}
document.addEventListener("click", e => {
  const el = e.target.closest(".chap") || e.target.closest(".item");
  if(el) toggleChapter(el);
});
document.addEventListener("keydown", e => {
  if(e.key !== " " && e.key !== "Enter") return;
  const el = e.target.closest(".chap") || e.target.closest(".item");
  if(!el) return;
  e.preventDefault();
  toggleChapter(el);
});
const resetBtn = $("#resetBtn");
if(resetBtn) resetBtn.addEventListener("click", () => {
  if(!confirm("সত্যিই সব অগ্রগতি মুছে ফেলতে চাও?")) return;
  try { Object.keys(localStorage).filter(k => k.startsWith("hsc2027:")).forEach(k => localStorage.removeItem(k)); }
  catch (_) { warnTrackerStorage(); }
  $$(".chap").forEach(el => { el.classList.remove("done"); el.setAttribute("aria-checked", "false"); });
  $$(".item").forEach(el => { el.classList.remove("done"); el.setAttribute("aria-checked", "false"); });
  refreshAll();
});
loadState();

/* Navigation is progressively enhanced by interface.js, independent of tracker storage. */

/* ---------- REVEAL ON SCROLL ---------- */
// Content is visible by default, even when scripts or IntersectionObserver fail.
if(typeof IntersectionObserver !== "undefined") {
  const elements = $$(".reveal");
  try {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); }
    }), {threshold:.12});
    elements.forEach(el => {
      if(el.getBoundingClientRect().top >= window.innerHeight) el.classList.add("reveal-pending");
      io.observe(el);
    });
  } catch (_) {
    elements.forEach(el => el.classList.remove("reveal-pending"));
  }
}

/* ---------- MISC ---------- */
const yr = $("#year"); if(yr) yr.textContent = bn(new Date().getFullYear());

/* ---------- COLLEGE NOTICE: a date range, in Bangladesh time ---------- */
const notice = document.querySelector("#college-notice");
if(notice){
  const row = notice.querySelector(".meet-row");
  const status = row && row.querySelector(".meet-status");
  const done = document.querySelector("#notice-done");
  const bdDay = t => Math.floor((t + 6 * 36e5) / 864e5);   // calendar day in UTC+6
  // The board's notice runs from its issue date until the last day of the deadline.
  const deadline = row ? (row.dataset.deadline || "") : "";
  function updateNotice(){
    if(!row || !status) return;
    const now = Date.now(), start = Date.parse(row.dataset.start), end = Date.parse(row.dataset.end);
    const today = bdDay(now), deadlineDay = bdDay(end) - 1;
    if(now >= end){
      row.dataset.state = "done";
      status.textContent = "✓ সময়সীমা শেষ" + (deadline ? " — " + deadline : "");
    } else if(now >= start){
      const left = deadlineDay - today;
      row.dataset.state = "live";
      status.textContent = left > 0
        ? "চলছে · বাকি " + bn(left) + " দিন" + (deadline ? " (" + deadline + " পর্যন্ত)" : "")
        : "চলছে · আজই শেষ দিন" + (deadline ? " (" + deadline + ")" : "");
    } else {
      const days = bdDay(start) - today;
      row.dataset.state = days <= 1 ? "today" : "soon";
      status.textContent = days === 0 ? "আজ থেকে শুরু" : days === 1 ? "আগামীকাল থেকে" : "আর " + bn(days) + " দিন বাকি";
    }
    if(done) done.hidden = now < end;
  }
  updateNotice();
  setInterval(updateNotice, 60000);
}
