/* YDS / YÖKDİL Kelime Ezberleme — aralıklı tekrar (SRS) + testler */
"use strict";

// ============ Sabitler ============
const STORE_KEY = "ydsKelime_v1";
const DAY = 86400000;
const MASTERED_DAYS = 21; // bu aralığa ulaşan kart "öğrenildi" sayılır
const POS = {
  v: "Fiil", n: "İsim", adj: "Sıfat", adv: "Zarf", phr: "Phrasal Verb", conj: "Bağlaç",
};
const POS_SHORT = { v: "fiil", n: "isim", adj: "sıfat", adv: "zarf", phr: "phrasal", conj: "bağlaç" };

// ============ Durum ============
const defaultState = () => ({
  cards: {},          // kelime -> { i: aralık(gün), e: kolaylık, d: vade(ms), r: tekrar, l: hata, star, qw: test hatası }
  custom: [],         // kullanıcının eklediği kelimeler
  settings: { newPerDay: 10, practiceGoal: 5, dir: "en", autoSpeak: false, theme: "auto", cat: "all", remind: false, remindAt: "20:00", showTr: false },
  today: newDay(""),
  history: {},        // "YYYY-MM-DD" -> çalışılan kart sayısı
  read: {},           // okunan metinler
  practice: {},       // pratik türü -> toplam saniye
  streakShown: "",    // seri ekranının gösterildiği gün
});
function newDay(date) {
  return { date, newDone: 0, reviews: 0, reviewDone: false, hardDone: false, storyDone: false, practiceSec: 0, storyId: null };
}

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw);
    const d = defaultState();
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, today: { ...d.today, ...(s.today || {}) } };
  } catch (e) {
    return defaultState();
  }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* depolama kapalı olabilir */ }
}

function todayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
function rollDay() {
  const k = todayKey();
  if (state.today.date !== k) { state.today = newDay(k); save(); }
}

// ============ Kelimeler ============
function allWords() {
  const list = WORDS.map(([w, p, t, s, e]) => ({ w, p, t, s, e, custom: false }));
  for (const c of state.custom) list.push({ ...c, custom: true });
  return list;
}
let WORDLIST = allWords();
const byWord = () => Object.fromEntries(WORDLIST.map((x) => [x.w, x]));
let WMAP = byWord();
function refreshWords() { WORDLIST = allWords(); WMAP = byWord(); if (typeof buildDecks === "function") buildDecks(); }

function cardOf(w) { return state.cards[w]; }
function statusOf(w) {
  const c = state.cards[w];
  if (!c || c.r === undefined) return "new";
  return c.i >= MASTERED_DAYS ? "mastered" : "learning";
}
function inCat(x, cat) { return cat === "all" || x.p === cat || (cat === "star" && state.cards[x.w]?.star); }

// ============ SRS (SM-2 türevi) ============
// grade: 0 = Bilmiyorum, 1 = Zor, 2 = İyi, 3 = Kolay
function nextInterval(c, grade) {
  const i = c ? c.i : 0;
  const e = c ? c.e : 2.5;
  if (grade === 0) return 0;
  if (grade === 1) return Math.max(1, Math.round(i * 1.2));
  if (grade === 2) return i === 0 ? 1 : i < 3 ? 3 : Math.round(i * e);
  return i === 0 ? 4 : Math.round(Math.max(i * e * 1.3, i + 4));
}
function grade(w, g) {
  const old = state.cards[w];
  const c = old ? { ...old } : { i: 0, e: 2.5, r: 0, l: 0 };
  const wasNew = !old || old.r === undefined;
  c.r = (c.r || 0);
  c.l = c.l || 0;
  const ni = nextInterval(old && old.r !== undefined ? old : null, g);
  if (g === 0) { c.l++; c.e = Math.max(1.3, c.e - 0.2); c.r = 0; }
  else { c.r++; if (g === 1) c.e = Math.max(1.3, c.e - 0.15); if (g === 3) c.e += 0.15; }
  c.i = ni;
  c.d = ni === 0 ? Date.now() : startOfToday() + ni * DAY;
  state.cards[w] = c;
  state.today.reviews++;
  const k = todayKey();
  state.history[k] = (state.history[k] || 0) + 1;
  save();
}
function fmtInterval(days) {
  if (days === 0) return "<1 dk";
  if (days < 30) return `${days} g`;
  if (days < 365) return `${Math.round(days / 30)} ay`;
  return `${(days / 365).toFixed(1)} yıl`;
}

function dueList(cat = state.settings.cat) {
  const endToday = startOfToday() + DAY;
  return WORDLIST.filter((x) => {
    const c = state.cards[x.w];
    return c && c.r !== undefined && c.d < endToday && inCat(x, cat);
  }).sort((a, b) => state.cards[a.w].d - state.cards[b.w].d);
}
// Yeni kelimeler kategoriler karışık ama her seferinde aynı sırada gelsin
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function newList(cat = state.settings.cat) {
  return WORDLIST.filter((x) => statusOf(x.w) === "new" && inCat(x, cat))
    .sort((a, b) => (a.custom === b.custom ? hash(a.w) - hash(b.w) : a.custom ? -1 : 1));
}
function newRemaining() { return Math.max(0, state.settings.newPerDay - state.today.newDone); }

function streak() {
  let n = 0;
  const d = new Date(); d.setHours(12, 0, 0, 0);
  if (!state.history[todayKey(d.getTime())]) d.setDate(d.getDate() - 1); // bugün henüz çalışılmadıysa dünden say
  while (state.history[todayKey(d.getTime())]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ============ Seslendirme ============
let enVoice = null;
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const vs = speechSynthesis.getVoices();
  enVoice = vs.find((v) => /en[-_]US/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// Android uygulaması (APK) içinde mi çalışıyoruz?
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const PLUG = (NATIVE && window.Capacitor.Plugins) || {};
function stopSpeak() {
  if (PLUG.TextToSpeech) PLUG.TextToSpeech.stop().catch(() => { });
  else if ("speechSynthesis" in window) speechSynthesis.cancel();
}
function speak(text) {
  text = text.replace(/\.\.\./g, "");
  if (PLUG.TextToSpeech) {
    PLUG.TextToSpeech.stop().catch(() => { }).then(() =>
      PLUG.TextToSpeech.speak({ text, lang: "en-US", rate: 0.9 })
    ).catch(() => toast("Seslendirme için telefonda İngilizce ses paketi gerekli"));
    return;
  }
  if (!("speechSynthesis" in window)) { toast("Bu cihazda seslendirme desteklenmiyor"); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US"; u.rate = 0.9;
  if (enVoice) u.voice = enVoice;
  speechSynthesis.speak(u);
}
const SPEAK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>`;

// ============ Yardımcılar ============
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

// Örnek cümlede kelimeyi bulan düzenli ifade (çekimli hâlleri de yakalar)
function wordRegex(w) {
  if (w.includes("...")) return null;
  const parts = w.split(" ").map((p) => {
    let stem = p.toLowerCase();
    if (stem.length > 4) stem = stem.replace(/(e|y)$/, "");
    return stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[a-z]*";
  });
  return new RegExp(`\\b${parts.join("\\s+(?:[a-z]+\\s+)?")}\\b`, "i");
}
function highlight(sentence, w) {
  const re = wordRegex(w);
  const s = esc(sentence);
  if (!re) return s;
  return s.replace(re, (m) => `<mark>${m}</mark>`);
}

function setTitle(t, back) {
  $("#title").textContent = t;
  $("#backBtn").hidden = !back;
  const s = streak();
  $("#streak").textContent = s ? `🔥 ${s}` : "";
}
function setTab(tab) {
  document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
}

function catChips(active, onPick, includeStar = true) {
  const cats = [["all", "Tümü"], ...Object.entries(POS)];
  if (includeStar) cats.push(["star", "♥ Favoriler"]);
  const html = `<div class="chips">${cats.map(([k, v]) => `<button class="chip ${k === active ? "active" : ""}" data-cat="${k}">${v}</button>`).join("")}</div>`;
  return { html, bind(root) { root.querySelectorAll(".chip[data-cat]").forEach((b) => b.onclick = () => onPick(b.dataset.cat)); } };
}


// ============ Yönlendirme ============
let current = "home";
let backHandler = null;
let session = null;   // kart tekrar oturumu
let ex = null;        // alıştırma oturumu
let slides = null;    // slayt gösterisi
function go(tab) {
  current = tab; backHandler = null; session = null; ex = null; stopSlides();
  immersive(false); stopSpeak(); closeSheet();
  rollDay(); setTab(tab); window.scrollTo(0, 0);
  ({ home: renderHome, practice: renderPractice, read: renderRead, progress: renderProgress, settings: renderSettings, list: renderList })[tab]();
}
document.querySelectorAll(".tabbar button").forEach((b) => b.onclick = () => go(b.dataset.tab));
$("#backBtn").onclick = () => (backHandler ? backHandler() : go(current));
$("#settingsBtn").onclick = () => go("settings");

// Oturum sırasında üst ve alt menüyü gizle (tam ekran ders)
function immersive(on) { document.body.classList.toggle("immersive", on); window.scrollTo(0, 0); }
const X_ICON = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
function sessTop(pct) {
  return `<div class="sess-top"><button class="icon-btn" id="xBtn" aria-label="Kapat">${X_ICON}</button>
    <div class="progress big"><i style="width:${Math.round(pct * 100)}%"></i></div><span class="pct">${Math.round(pct * 100)}%</span></div>`;
}
function bindX(fn) { const b = $("#xBtn"); if (b) b.onclick = fn; }

function addActivity(n = 1) {
  const k = todayKey(); state.history[k] = (state.history[k] || 0) + n; save();
}

// ============ Seviyeler ============
const DECK_SIZE = 20;
let DECKS = [];
function buildDecks() {
  const base = WORDLIST.filter((x) => !x.custom).sort((a, b) => hash(a.w) - hash(b.w)).map((x) => x.w);
  DECKS = [];
  for (let i = 0; i < base.length; i += DECK_SIZE) DECKS.push(base.slice(i, i + DECK_SIZE));
  if (DECKS.length > 1 && DECKS[DECKS.length - 1].length < DECK_SIZE / 2) { const last = DECKS.pop(); DECKS[DECKS.length - 1].push(...last); }
  DECKS = DECKS.map((words, i) => ({ id: i, name: `Seviye ${i + 1}`, words }));
  // kullanıcının eklediği kelimeler: her liste (dosya) ayrı, 20'şerlik desteler
  const groups = {};
  for (const x of WORDLIST.filter((y) => y.custom)) (groups[x.src || "Kendi Kelimelerim"] ||= []).push(x.w);
  for (const [src, ws] of Object.entries(groups)) {
    const parts = Math.ceil(ws.length / DECK_SIZE);
    for (let i = 0; i < parts; i++) DECKS.push({ id: DECKS.length, name: parts > 1 ? `${src} · ${i + 1}` : src, words: ws.slice(i * DECK_SIZE, (i + 1) * DECK_SIZE), custom: true, src });
  }
}
function deckStats(d) {
  let seen = 0, mastered = 0, due = 0;
  const end = startOfToday() + DAY;
  for (const w of d.words) {
    const s = statusOf(w);
    if (s !== "new") { seen++; if (state.cards[w].d < end) due++; }
    if (s === "mastered") mastered++;
  }
  return { seen, mastered, due, total: d.words.length, pct: d.words.length ? seen / d.words.length : 0 };
}
function deckUnlocked(i) {
  const d = DECKS[i];
  if (i === 0 || d.custom) return true;
  if (deckStats(d).seen > 0) return true;
  return deckStats(DECKS[i - 1]).pct >= 0.8;
}
function currentDeck() {
  return DECKS.find((d, i) => !d.custom && deckUnlocked(i) && deckStats(d).pct < 1) || DECKS[0];
}

// ============ Günlük plan ============
function hardWords() {
  return WORDLIST.filter((x) => { const c = state.cards[x.w]; return c && c.r !== undefined && ((c.l || 0) + (c.qw || 0) > 0 || c.e < 2.3); })
    .sort((a, b) => ((state.cards[b.w].l || 0) + (state.cards[b.w].qw || 0)) - ((state.cards[a.w].l || 0) + (state.cards[a.w].qw || 0)));
}
function todaysWords() { return WORDLIST.filter((x) => state.cards[x.w]?.ld === state.today.date); }
function dailyStory() {
  if (state.today.storyId && STORIES.find((s) => s.id === state.today.storyId)) return STORIES.find((s) => s.id === state.today.storyId);
  const learned = new Set(todaysWords().map((x) => x.w));
  const unread = STORIES.filter((s) => !state.read[s.id]);
  const pool = unread.length ? unread : STORIES;
  // bugün öğrenilen kelimeleri en çok içeren metni seç
  const best = pool.map((s) => [s, storyWords(s).filter((w) => learned.has(w)).length]).sort((a, b) => b[1] - a[1])[0][0];
  state.today.storyId = best.id; save();
  return best;
}
function tasks() {
  const t = state.today;
  const due = dueList("all").length;
  const newLeft = newList("all").length;
  const reviewDone = t.reviewDone || due === 0;
  const newDone = t.newDone >= state.settings.newPerDay || newLeft === 0;
  return [
    { id: "review", icon: "🔁", title: "Geçmişi tekrar et", sub: due ? `${due} kelime tekrar bekliyor` : (t.reviewDone ? "Tamamlandı" : "Tekrar edilecek kelime yok"), done: reviewDone, open: true },
    { id: "learn", icon: "✨", title: "Yeni kelimeler öğren", sub: newLeft ? "" : "Tüm kelimeleri öğrendin!", done: newDone, open: reviewDone, badge: `${Math.min(t.newDone, state.settings.newPerDay)} / ${state.settings.newPerDay}` },
    { id: "hard", icon: "⛰️", title: "Zor kelimeler", sub: "", done: t.hardDone, open: reviewDone && newDone },
    { id: "story", icon: "📖", title: "Günün okuması", sub: "", done: t.storyDone, open: reviewDone && newDone && t.hardDone },
  ];
}
function runTask(id) {
  if (id === "review") return startReview({ daily: true });
  if (id === "learn") return startLearn({});
  if (id === "hard") {
    let ws = hardWords().slice(0, 10).map((x) => x.w);
    if (ws.length < 4) ws = [...new Set([...ws, ...todaysWords().map((x) => x.w)])].slice(0, 10);
    if (ws.length < 2) { state.today.hardDone = true; save(); toast("Henüz zorlandığın kelime yok 👍"); return renderHome(); }
    return startExercise({
      steps: buildSteps(ws, ["en-tr", "tr-en", "blank", "type"], Math.min(12, ws.length * 2)),
      mode: "hard",
      onFinish: (r) => { state.today.hardDone = true; save(); celebrateTask("⛰️", "Görev tamamlandı!", `${r.words.length} zor kelimeyi çalıştın. Doğru oranı: %${r.acc}`); },
    });
  }
  if (id === "story") { const s = dailyStory(); immersive(false); current = "read"; setTab("read"); return renderStory(s.id, { daily: true }); }
}

// ============ ÖĞREN (ana sayfa) ============
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; if (current === "home") renderHome(); });

function renderHome() {
  setTitle("YDS Kelime");
  const ts = tasks();
  const total = WORDLIST.length;
  const seen = WORDLIST.filter((x) => statusOf(x.w) !== "new").length;
  const days = Object.keys(state.history).length;
  const nextIdx = ts.findIndex((t) => !t.done && t.open);
  view.innerHTML = `
    <h2 class="page-h">Bugünkü planın</h2>
    <div class="tasks">
      ${ts.map((t, i) => `<button class="task ${t.done ? "done" : ""} ${i === nextIdx ? "next" : ""} ${t.open ? "" : "locked"}" data-task="${t.id}">
        <span class="task-ic">${t.icon}</span>
        <span class="task-txt"><b>${t.title}</b>${!t.open ? `<small>Önceki görevi tamamla</small>` : t.sub ? `<small>${esc(t.sub)}</small>` : ""}</span>
        ${t.badge && !t.done && t.open ? `<span class="task-badge">${t.badge}</span>` : ""}
        ${t.done ? `<span class="task-check">✓</span>` : !t.open ? `<span class="task-lock">🔒</span>` : ""}
      </button>`).join("")}
    </div>
    ${nextIdx === -1 ? `<p class="center muted small">Bugünkü planı bitirdin 🎉 Pratik sekmesinden çalışmaya devam edebilirsin.</p>` : ""}
    ${deferredInstall ? `<button class="btn ghost" id="installBtn" style="margin-bottom:14px">📲 Uygulamayı Telefona Yükle</button>` : ""}
    <h2 class="page-h">Öğrenme yolculuğun</h2>
    <div class="card journey">
      <div><span class="j-ic">🎯</span><b>%${Math.round(seen / total * 100)}</b><small>${seen}/${total} kelime</small></div>
      <div><span class="j-ic">📅</span><b>${days}</b><small>çalışılan gün</small></div>
      <div><span class="j-ic">🔥</span><b>${streak()}</b><small>günlük seri</small></div>
    </div>`;
  view.querySelectorAll("[data-task]").forEach((b) => b.onclick = () => {
    const t = ts.find((x) => x.id === b.dataset.task);
    if (!t.open) return toast("Önce önceki görevi tamamla");
    if (t.done && t.id !== "learn" && t.id !== "story") return toast("Bu görevi bugün tamamladın ✓");
    if (t.id === "learn" && newList("all").length === 0) return toast("Tüm kelimeleri öğrendin! 🎓");
    runTask(t.id);
  });
  if (deferredInstall) $("#installBtn").onclick = async () => {
    deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => { }); deferredInstall = null; renderHome();
  };
}

// ============ Kutlama ekranları ============
function celebrate({ icon, ring, title, text, list, primary, secondary }) {
  immersive(true); stopSpeak();
  view.innerHTML = `
    <div class="cele">
      <div class="cele-ic ${ring ? "ring" : ""}">${icon}${ring ? `<span class="cele-badge">${ring}</span>` : ""}</div>
      <h2>${title}</h2>
      ${text ? `<p>${text}</p>` : ""}
      ${list || ""}
    </div>
    <div class="cele-actions ${secondary ? "two" : ""}">
      ${secondary ? `<button class="btn" id="cSec">${secondary.label}</button>` : ""}
      <button class="btn primary" id="cPri">${primary.label}</button>
    </div>`;
  backHandler = () => (secondary ? secondary.fn() : primary.fn());
  $("#cPri").onclick = primary.fn;
  if (secondary) $("#cSec").onclick = secondary.fn;
}
// Günün ilk görevinden sonra seri ekranı
function withStreak(next) {
  if (state.streakShown === state.today.date || !state.history[state.today.date]) return next();
  state.streakShown = state.today.date; save();
  const names = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const d = new Date(); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); d.setHours(12);
  const week = names.map((n, i) => { const k = todayKey(d.getTime() + i * DAY); return `<div class="wk"><span>${n}</span><i class="${state.history[k] ? "on" : ""}">${state.history[k] ? "✓" : ""}</i></div>`; }).join("");
  celebrate({
    icon: "🔥", title: `${streak()} günlük seri!`, text: "Serini korumak için her gün biraz çalış.",
    list: `<div class="card week">${week}</div>`,
    primary: { label: "Devam et", fn: next },
  });
}
function celebrateTask(icon, title, text) {
  celebrate({ icon, ring: "✓", title, text, primary: { label: "Devam et", fn: () => withStreak(() => go("home")) } });
}

// ============ YENİ KELİME ÖĞRENME ============
// 1) Kelime seçimi  2) Tanıtım + anlam kartları  3) Alıştırmalar  4) Koleksiyon ekranı
let pick = null;
function startLearn({ cands, back }) {
  const goal = state.settings.newPerDay;
  const left = goal - state.today.newDone;
  const size = Math.max(1, Math.min(5, left > 0 ? left : 5));
  const list = (cands || newList("all").map((x) => x.w)).filter((w) => statusOf(w) === "new");
  if (!list.length) { toast("Öğrenilecek yeni kelime kalmadı 🎓"); return back ? back() : go("home"); }
  pick = { list, idx: 0, chosen: [], size, back };
  immersive(true);
  backHandler = () => { pick = null; back ? back() : go("home"); };
  renderPick();
}
function renderPick() {
  const p = pick;
  if (p.chosen.length >= p.size || p.idx >= p.list.length) {
    const chosen = p.chosen; pick = null;
    if (!chosen.length) { toast("Kelime seçmedin"); return p.back ? p.back() : go("home"); }
    return learnWords(chosen, p.back);
  }
  const x = WMAP[p.list[p.idx]];
  const C = 2 * Math.PI * 54;
  view.innerHTML = `
    <div class="pick">
      <div class="sess-top"><button class="icon-btn" id="xBtn" aria-label="Kapat">${X_ICON}</button><span class="spacer"></span></div>
      <div class="pick-ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke-width="8" class="track"/>
        <circle cx="60" cy="60" r="54" fill="none" stroke-width="8" class="bar" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p.chosen.length / p.size)}"/></svg>
        <b>${p.chosen.length} / ${p.size}</b></div>
      <p class="pick-hint">Öğrenmeye başlamak için ${p.size} kelime seç.</p>
      <div class="pick-card">
        <span class="pos">${POS[x.p]}</span>
        <div class="pick-word">${esc(x.w)}</div>
        <div class="pick-tr">${esc(x.t)}</div>
        <button class="speak" id="spk" aria-label="Dinle">${SPEAK_ICON}</button>
        <button class="btn primary" id="want">Öğrenmek istiyorum</button>
        <button class="btn" id="know">Bunu biliyorum</button>
      </div>
      <div class="pick-nav">
        <button class="icon-btn" id="prev" ${p.idx ? "" : "disabled"} aria-label="Önceki">‹</button>
        <button class="link-btn" id="auto">Otomatik seç</button>
        <button class="icon-btn" id="next" aria-label="Atla">›</button>
      </div>
    </div>`;
  bindX(backHandler);
  $("#spk").onclick = () => speak(x.w);
  $("#want").onclick = () => { p.chosen.push(x.w); p.idx++; vibrate(10); renderPick(); };
  $("#know").onclick = () => { markKnownWord(x.w); p.idx++; toast("Bildiklerine eklendi"); renderPick(); };
  $("#next").onclick = () => { p.idx++; renderPick(); };
  $("#prev").onclick = () => { if (p.idx) { p.idx--; const i = p.chosen.indexOf(p.list[p.idx]); if (i >= 0) p.chosen.splice(i, 1); renderPick(); } };
  $("#auto").onclick = () => {
    while (p.chosen.length < p.size && p.idx < p.list.length) { const w = p.list[p.idx++]; if (!p.chosen.includes(w)) p.chosen.push(w); }
    renderPick();
  };
}
function markKnownWord(w) {
  const c = state.cards[w] || { e: 2.5, l: 0 };
  Object.assign(c, { i: 120, r: (c.r || 0) + 1, d: startOfToday() + 120 * DAY });
  state.cards[w] = c; save();
}

function learnWords(words, back) {
  const steps = [];
  for (const w of words) { steps.push({ type: "intro", w }); steps.push({ type: "meaning", w }); }
  const drills = [];
  for (const w of words) {
    drills.push({ type: "en-tr", w, n: 3 });
    drills.push({ type: "listen", w, n: 3 });
    drills.push({ type: blankable(WMAP[w]) ? "blank" : "tr-en", w, n: 3 });
  }
  // önce hafif sorular, sonra yazma
  steps.push(...shuffle(drills));
  for (const w of shuffle(words)) steps.push({ type: "type", w });
  startExercise({
    steps, pool: words, mode: "learn", learning: true,
    onFinish: (r) => {
      for (const w of words) {
        const m = r.mistakes[w] || 0;
        const c = state.cards[w] || {};
        Object.assign(c, { i: 1, e: m ? 2.3 : 2.5, r: 1, l: m ? 1 : 0, d: startOfToday() + DAY, ld: state.today.date });
        state.cards[w] = c;
      }
      state.today.newDone += words.length; save();
      afterLearn(words, back);
    },
  });
}
function afterLearn(words, back) {
  const list = () => `<div class="coll">${words.map((w) => `<button class="coll-item" data-w="${esc(w)}"><span><b>${esc(w)}</b><small>${esc(WMAP[w].t)}</small></span><span class="heart ${state.cards[w]?.star ? "on" : ""}">${state.cards[w]?.star ? "♥" : "♡"}</span></button>`).join("")}</div>`;
  const next = () => withStreak(() => {
    const goal = state.settings.newPerDay;
    if (back) return back();
    if (state.today.newDone < goal && newList("all").length) {
      celebrate({
        icon: "🌅", ring: `${state.today.newDone} / ${goal}`,
        title: `${state.today.newDone} yeni kelime öğrendin. Devam edelim mi?`,
        text: `Bugünkü hedefe ulaşmak için ${goal - state.today.newDone} kelime daha öğrenmen gerekiyor.`,
        primary: { label: "Evet", fn: () => startLearn({}) },
        secondary: { label: "Hayır", fn: () => go("home") },
      });
    } else go("home");
  });
  const draw = () => {
    celebrate({ icon: "🏁", title: "Harika!", text: `Koleksiyonuna ${words.length} yeni kelime eklendi.`, list: list(), primary: { label: "Devam et", fn: next } });
    view.querySelectorAll(".coll-item").forEach((b) => b.onclick = () => { toggleStar(b.dataset.w); draw(); });
  };
  draw();
}

// ============ ALIŞTIRMA MOTORU ============
function blankable(x) { if (!x || !x.e) return false; const re = wordRegex(x.w); return !!(re && re.test(x.e)); }
function buildSteps(words, types, count) {
  const steps = [];
  const ws = shuffle(words);
  for (let i = 0; i < count; i++) {
    const w = ws[i % ws.length];
    let t = types[Math.floor(Math.random() * types.length)];
    if (t === "blank" && !blankable(WMAP[w])) t = "en-tr";
    if (t === "syn" && !WMAP[w].s) t = "en-tr";
    steps.push({ type: t, w });
  }
  return steps;
}
function practicePool() {
  const learned = WORDLIST.filter((x) => statusOf(x.w) !== "new").map((x) => x.w);
  return learned.length >= 4 ? learned : WORDLIST.map((x) => x.w);
}

function startExercise({ steps, pool, mode, onFinish, learning }) {
  ex = { steps: steps.slice(), done: 0, mistakes: {}, correct: 0, answered: 0, pool: pool || steps.map((s) => s.w), mode, onFinish, learning, start: Date.now(), words: [...new Set(steps.map((s) => s.w))] };
  immersive(true);
  backHandler = () => quitExercise();
  renderStep();
}
function quitExercise() {
  if (ex && ex.done > 0 && !confirm("Çıkmak istiyor musun? Bu dersteki ilerleme kaydedilmeyecek.")) return;
  if (ex) logPractice(ex.mode, ex.start);
  ex = null; go(current);
}
function logPractice(mode, start) {
  const sec = Math.round((Date.now() - start) / 1000);
  if (!mode || sec < 1) return;
  state.practice[mode] = (state.practice[mode] || 0) + sec;
  state.today.practiceSec = (state.today.practiceSec || 0) + sec;
  save();
}

function optionsFor(st, key) {
  const x = WMAP[st.w], n = st.n || 4;
  const seen = new Set([x[key]]);
  const out = [x];
  const fromPool = shuffle(ex.pool.filter((w) => w !== x.w)).map((w) => WMAP[w]).filter(Boolean);
  const same = shuffle(WORDLIST.filter((y) => y.p === x.p && y.w !== x.w));
  const any = shuffle(WORDLIST.filter((y) => y.w !== x.w));
  for (const y of [...fromPool, ...same, ...any]) {
    if (out.length >= n) break;
    const v = key === "syn1" ? firstSyn(y) : y[key];
    if (!v || seen.has(v)) continue;
    seen.add(v); out.push(y);
  }
  return shuffle(out);
}
function firstSyn(x) { return (x.s || "").split(",")[0].trim(); }

function renderStep() {
  if (!ex) return;
  const st = ex.steps[0];
  if (!st) return finishExercise();
  const x = WMAP[st.w];
  if (!x) { ex.steps.shift(); return renderStep(); }
  const pct = ex.done / (ex.done + ex.steps.length);
  let body = "", foot = "";
  const spkBtn = `<button class="speak" id="spk" aria-label="Dinle">${SPEAK_ICON}</button>`;

  if (st.type === "intro") {
    body = `<div class="lcard">
      <div class="lcard-top"><span class="pos">${POS[x.p]}</span><div class="lc-word">${esc(x.w)}</div>${spkBtn}</div>
      <div class="lcard-bot">${x.e ? `<p class="lc-ex">${highlight(x.e, x.w)}</p><button class="link-btn" id="spkEx">🔊 Cümleyi dinle</button>` : ""}
      <p class="small muted" style="margin-top:14px">Bu kelimenin anlamını tahmin etmeye çalış.</p></div></div>`;
    foot = `<button class="btn primary" id="nextStep">Sonraki</button>`;
  } else if (st.type === "meaning") {
    body = `<div class="lcard">
      <div class="lcard-top warm"><div class="lc-word tr">${esc(x.t)}</div></div>
      <div class="lcard-bot"><div class="row" style="justify-content:center"><b style="font-size:24px">${esc(x.w)}</b>${spkBtn}</div>
      ${x.s ? `<p class="small" style="margin-top:12px"><span class="muted">Eş anlamlıları:</span> <b>${esc(x.s)}</b></p>` : ""}
      ${x.e ? `<p class="lc-ex">${highlight(x.e, x.w)}</p>` : ""}</div></div>`;
    foot = `<button class="btn good" id="nextStep">Anladım</button>`;
  } else if (st.type === "type") {
    const first = x.w[0];
    body = `<div class="qcard"><span class="pos">${POS[x.p]}</span><div class="q-big tr">${esc(x.t)}</div>
      <p class="muted small">İngilizcesini yaz · ipucu: <b>${esc(first)}${"_".repeat(Math.max(0, x.w.length - 1)).replace(/_/g, " _")}</b> (${x.w.length} harf)</p></div>
      <input class="input type-in" id="typeIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Kelimeyi yaz…">`;
    foot = `<div class="btn-row"><button class="btn" id="skip">Bilmiyorum</button><button class="btn primary" id="check">Kontrol et</button></div>`;
  } else {
    let prompt = "", hint = "", key = "w";
    if (st.type === "en-tr") { prompt = `<div class="q-big">${esc(x.w)}</div>${spkBtn}`; hint = "Hangisi doğru çeviri?"; key = "t"; }
    if (st.type === "tr-en") { prompt = `<div class="q-big tr">${esc(x.t)}</div>`; hint = "İngilizcesi hangisi?"; }
    if (st.type === "syn") { prompt = `<div class="q-big">${esc(x.w)}</div>${spkBtn}`; hint = "Eş anlamlısı (en yakın anlamlısı) hangisi?"; key = "syn1"; }
    if (st.type === "blank") { prompt = `<div class="q-sent">${esc(x.e).replace(wordRegex(x.w), `<span class="blank">&nbsp;</span>`)}</div>`; hint = "Boşluğa hangisi gelir?"; }
    if (st.type === "listen") { prompt = `<button class="speak huge" id="spk" aria-label="Dinle">${SPEAK_ICON}</button>`; hint = "Duyduğun kelimeyi seç"; }
    st.opts = st.opts || optionsFor(st, key === "syn1" ? "syn1" : key);
    const label = (o) => key === "t" ? o.t : key === "syn1" ? firstSyn(o) : o.w;
    body = `<div class="qcard ${st.type === "listen" ? "listen" : ""}">${st.type === "listen" ? "" : `<span class="pos">${POS[x.p]}</span>`}${prompt}<p class="q-hint">${hint}</p></div>
      <div class="options">${st.opts.map((o, i) => `<button class="option" data-i="${i}">${esc(label(o))}</button>`).join("")}</div>`;
  }

  view.innerHTML = `${sessTop(pct)}<div class="step">${body}</div><div class="step-foot" id="foot">${foot}</div>`;
  bindX(backHandler);
  const spk = $("#spk"); if (spk) spk.onclick = () => speak(x.w);
  const spkEx = $("#spkEx"); if (spkEx) spkEx.onclick = () => speak(x.e);
  if (st.type === "intro" || st.type === "listen" || (st.type === "en-tr" && state.settings.autoSpeak)) setTimeout(() => speak(x.w), 250);
  const ns = $("#nextStep"); if (ns) ns.onclick = () => { ex.done++; ex.steps.shift(); renderStep(); };
  view.querySelectorAll(".option").forEach((b) => b.onclick = () => answerChoice(st, +b.dataset.i));
  if (st.type === "type") {
    const inp = $("#typeIn"); setTimeout(() => inp.focus(), 100);
    const check = () => { const v = inp.value.trim().toLowerCase().replace(/\s+/g, " "); if (!v) return; answerType(st, v === x.w.toLowerCase()); };
    $("#check").onclick = check;
    inp.onkeydown = (e) => { if (e.key === "Enter") check(); };
    $("#skip").onclick = () => answerType(st, false);
  }
}

function answerChoice(st, i) {
  const btns = view.querySelectorAll(".option");
  btns.forEach((b, j) => { b.disabled = true; if (st.opts[j].w === st.w) b.classList.add("correct"); });
  const ok = st.opts[i].w === st.w;
  if (!ok) btns[i].classList.add("wrong");
  resolve(st, ok);
}
function answerType(st, ok) {
  const inp = $("#typeIn"); inp.disabled = true;
  inp.classList.add(ok ? "correct" : "wrong");
  resolve(st, ok);
}
function resolve(st, ok) {
  const x = WMAP[st.w];
  ex.answered++; addActivity(1);
  if (ok) {
    ex.correct++; vibrate(10);
    const foot = $("#foot");
    foot.innerHTML = `<div class="fb good">✓ Doğru!</div>`;
    setTimeout(() => { if (!ex || ex.steps[0] !== st) return; ex.done++; ex.steps.shift(); renderStep(); }, 750);
    return;
  }
  vibrate([40, 40, 40]);
  ex.mistakes[st.w] = (ex.mistakes[st.w] || 0) + 1;
  if (!ex.learning) {
    const c = state.cards[st.w];
    if (c && c.r !== undefined) { c.qw = (c.qw || 0) + 1; c.d = Date.now(); c.i = Math.min(c.i, 1); save(); }
  }
  $("#foot").innerHTML = `<div class="fb bad">
      <div class="row"><b>${esc(x.w)}</b><span class="spacer"></span><button class="speak sm" id="fbSpk">${SPEAK_ICON}</button></div>
      <div>${esc(x.t)}</div>${x.s ? `<div class="small muted">≈ ${esc(x.s)}</div>` : ""}</div>
    <button class="btn primary" id="cont">Devam</button>`;
  $("#fbSpk").onclick = () => speak(x.w);
  $("#cont").onclick = () => {
    ex.steps.shift();
    const again = { type: st.type, w: st.w, n: st.n };
    ex.steps.splice(Math.min(ex.steps.length, 3 + Math.floor(Math.random() * 3)), 0, again);
    renderStep();
  };
}
function finishExercise() {
  const e = ex; ex = null;
  logPractice(e.mode, e.start);
  const acc = e.answered ? Math.round(e.correct / e.answered * 100) : 100;
  e.onFinish({ mistakes: e.mistakes, acc, words: e.words, correct: e.correct, answered: e.answered });
}
function quizResult(title) {
  return (r) => {
    const wrong = Object.keys(r.mistakes);
    celebrate({
      icon: r.acc >= 80 ? "🏆" : r.acc >= 50 ? "👏" : "📚", ring: `%${r.acc}`, title,
      text: `${r.answered} cevaptan ${r.correct} doğru.`,
      list: wrong.length ? `<div class="coll">${wrong.map((w) => `<div class="coll-item"><span><b>${esc(w)}</b><small>${esc(WMAP[w].t)}</small></span><span class="small muted">${r.mistakes[w]}×</span></div>`).join("")}</div>` : "",
      primary: { label: "Devam et", fn: () => withStreak(() => go(current)) },
    });
  };
}

// ============ KART TEKRARI (kaydırmalı) ============
function startReview({ daily, words, cram, cat = "all", onFinish }) {
  const set = words ? new Set(words) : null;
  const ok = (x) => !set || set.has(x.w);
  let queue;
  if (cram) queue = shuffle(WORDLIST.filter((x) => inCat(x, cat) && ok(x))).slice(0, 20).map((x) => ({ w: x.w, cram: true }));
  else queue = dueList(cat).filter(ok).map((x) => ({ w: x.w }));
  if (!queue.length) { toast("Tekrar edilecek kelime yok"); if (daily) { state.today.reviewDone = true; save(); } return go(current); }
  session = { queue, done: 0, again: 0, start: Date.now(), daily, onFinish, cram, words: new Set() };
  immersive(true);
  backHandler = () => { if (session && session.done && !confirm("Tekrarı bırakmak istiyor musun?")) return; if (session) logPractice("cards", session.start); session = null; go(current); };
  showCard(false);
}
function dirFor() { const d = state.settings.dir; return d === "mix" ? (Math.random() < 0.5 ? "en" : "tr") : d; }

function showCard(revealed) {
  if (!session) return;
  if (!session.queue.length) return finishReview();
  const item = session.queue[0];
  const x = WMAP[item.w];
  if (!x) { session.queue.shift(); return showCard(false); }
  if (!revealed) item.dir = dirFor();
  const c = state.cards[x.w];
  const pct = session.done / (session.done + session.queue.length);
  const front = item.dir === "en" ? `<div class="word">${esc(x.w)}</div>` : `<div class="word tr">${esc(x.t)}</div>`;
  const opts = [0, 1, 2, 3].map((g) => fmtInterval(nextInterval(c && c.r !== undefined ? c : null, g)));
  let actions;
  if (item.pending) actions = `<p class="small muted center" style="margin:12px 0 0">Bu kelime birazdan tekrar sorulacak.</p><button class="btn primary reveal" id="cont">Devam</button>`;
  else if (!revealed) actions = `<button class="btn primary reveal" id="reveal">Cevabı Göster</button>`;
  else if (item.cram) actions = `<div class="btn-row reveal"><button class="btn danger" data-g="0">Bilemedim</button><button class="btn primary" data-g="2">Bildim</button></div>`;
  else actions = `<div class="grades">
      <button class="grade again" data-g="0">Bilmiyorum<small>${opts[0]}</small></button>
      <button class="grade hard" data-g="1">Zor<small>${opts[1]}</small></button>
      <button class="grade good" data-g="2">İyi<small>${opts[2]}</small></button>
      <button class="grade easy" data-g="3">Kolay<small>${opts[3]}</small></button></div>`;
  view.innerHTML = `${sessTop(pct)}
    <div class="flash ${item.pending ? "missed" : ""}" id="flash">
      <div class="swipe-label yes">BİLİYORUM</div><div class="swipe-label no">BİLMİYORUM</div>
      <div class="front">
        <span class="pos">${POS[x.p] || x.p}</span>${front}
        ${item.dir === "en" || revealed ? `<button class="speak" id="spk" aria-label="Dinle">${SPEAK_ICON}</button>` : ""}
      </div>
      ${revealed ? `<div class="back">
        <div class="meaning">${item.dir === "en" ? esc(x.t) : esc(x.w)}</div>
        ${x.s ? `<div class="syn"><b>Eş anlamlı:</b> ${esc(x.s)}</div>` : ""}
        ${x.e ? `<div class="ex">${highlight(x.e, x.w)}</div>` : ""}
      </div>` : `<div class="tap-hint">Çevirmek için dokun</div>`}
    </div>
    ${item.pending ? "" : `<div class="swipe-hint"><span>← Bilmiyorum</span><span>Biliyorum →</span></div>`}
    ${actions}
    <div class="row" style="margin-top:12px">
      <button class="mini ${c?.star ? "on" : ""}" id="starBtn">${c?.star ? "♥ Favori" : "♡ Favorilere ekle"}</button>
    </div>`;
  bindX(backHandler);
  const spk = $("#spk"); if (spk) spk.onclick = () => speak(x.w);
  if (!revealed && item.dir === "en" && state.settings.autoSpeak) speak(x.w);
  if (revealed && item.dir === "tr" && state.settings.autoSpeak) speak(x.w);
  const rv = $("#reveal"); if (rv) rv.onclick = () => showCard(true);
  const ct = $("#cont"); if (ct) ct.onclick = () => advance(0);
  view.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => answerCard(+b.dataset.g));
  $("#starBtn").onclick = () => { toggleStar(x.w); showCard(revealed); };
  attachSwipe($("#flash"), (dir) => {
    if (item.pending) return advance(0);
    if (dir === "right") return answerCard(2);
    if (revealed) return answerCard(0);
    applyGrade(item, 0); item.pending = true; vibrate(30); showCard(true);
  }, () => { if (item.pending) return advance(0); if (!revealed) showCard(true); });
}
function attachSwipe(el, onSwipe, onTap) {
  let sx = 0, sy = 0, dx = 0, active = false, horiz = null;
  const yes = el.querySelector(".swipe-label.yes"), no = el.querySelector(".swipe-label.no");
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    active = true; horiz = null; sx = e.clientX; sy = e.clientY; dx = 0; el.style.transition = "none";
  });
  el.addEventListener("pointermove", (e) => {
    if (!active) return;
    dx = e.clientX - sx; const dy = e.clientY - sy;
    if (horiz === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      horiz = Math.abs(dx) > Math.abs(dy);
      if (horiz) try { el.setPointerCapture(e.pointerId); } catch (err) { }
    }
    if (!horiz) return;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    yes.style.opacity = Math.max(0, Math.min(1, dx / 90));
    no.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  const end = () => {
    if (!active) return; active = false;
    if (horiz && Math.abs(dx) > 90) {
      const dir = dx > 0 ? "right" : "left";
      el.style.transition = "transform .22s ease-out, opacity .22s";
      el.style.transform = `translateX(${dx > 0 ? 120 : -120}vw) rotate(${dx > 0 ? 20 : -20}deg)`;
      el.style.opacity = "0";
      setTimeout(() => onSwipe(dir), 180);
      return;
    }
    el.style.transition = "transform .2s"; el.style.transform = "";
    yes.style.opacity = 0; no.style.opacity = 0;
    if (!horiz && Math.abs(dx) < 8) onTap();
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", () => { active = false; el.style.transform = ""; yes.style.opacity = 0; no.style.opacity = 0; });
}
function applyGrade(item, g) {
  session.words.add(item.w);
  if (item.cram) { state.today.reviews++; addActivity(1); }
  else grade(item.w, g);
}
function advance(g) {
  const item = session.queue.shift();
  if (g === 0) { session.queue.splice(Math.min(3, session.queue.length), 0, { w: item.w, cram: item.cram }); session.again++; }
  else session.done++;
  showCard(false);
}
function answerCard(g) { applyGrade(session.queue[0], g); vibrate(g === 0 ? 30 : 10); advance(g); }
function toggleStar(w) { const c = state.cards[w] || {}; c.star = !c.star; state.cards[w] = c; save(); }

function finishReview() {
  const s = session; session = null;
  logPractice("cards", s.start);
  if (s.onFinish) return s.onFinish(s);
  if (s.daily) { state.today.reviewDone = true; save(); }
  celebrate({
    icon: "🔁", ring: "✓", title: `Görev tamamlandı!<br>${s.words.size} kelimeyi tekrarladın.`,
    text: "Aralıklı tekrar, kelimeleri çok daha uzun süre hatırlamanı sağlar.",
    primary: { label: "Devam et", fn: () => withStreak(() => go(current)) },
  });
}

// ============ PRATİK ============
const PRACTICE = [
  { id: "slides", icon: "🎞️", name: "Slayt gösterisi", desc: "Kelimeler otomatik geçer, dinle ve tekrar et" },
  { id: "cards", icon: "🃏", name: "Kart kaydırma", desc: "Biliyorum / bilmiyorum diye hızlı tekrar" },
  { id: "listen", icon: "🎧", name: "Dinleme", desc: "Duyduğun kelimeyi bul" },
  { id: "write", icon: "✍️", name: "Yazma", desc: "Türkçesini gör, İngilizcesini yaz" },
  { id: "translate", icon: "🔤", name: "Çeviri testi", desc: "İngilizce ↔ Türkçe eşleştir" },
  { id: "blank", icon: "🧩", name: "Boşluk doldurma", desc: "YDS tarzı: cümleyi tamamla" },
  { id: "syn", icon: "🔗", name: "Eş anlamlılar", desc: "YDS'de çok çıkan eş anlam soruları" },
  { id: "custom", icon: "⚙️", name: "Özel test", desc: "Kategori, havuz ve soru sayısını sen seç" },
];
function fmtDur(sec) { sec = sec || 0; if (sec < 60) return `${sec} sn`; const m = Math.floor(sec / 60); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk`; }
function renderPractice() {
  setTitle("Pratik");
  const goal = state.settings.practiceGoal * 60;
  const done = state.today.practiceSec || 0;
  view.innerHTML = `
    <p class="muted small" style="margin:2px 4px 12px">${statusCount() >= 4 ? "Öğrendiğin kelimelerle pratik yap." : "Henüz az kelime öğrendin; pratikler tüm listeden sorulur."}</p>
    <div class="pr-list">${PRACTICE.map((p) => `<button class="pr-item" data-p="${p.id}">
      <span class="pr-ic">${p.icon}</span><span class="pr-txt"><b>${p.name}</b><small>${p.desc}</small></span>
      <span class="pr-time">⏱ ${fmtDur(state.practice[p.id])}</span></button>`).join("")}</div>
    <div class="goal-bar">
      <span>⏱️</span><div style="flex:1"><b>Günlük pratik hedefin</b><div class="progress" style="margin-top:6px"><i style="width:${Math.min(100, done / goal * 100)}%"></i></div></div>
      <span class="goal-pill">${Math.floor(done / 60)} / ${state.settings.practiceGoal} dk</span>
    </div>`;
  view.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => startPractice(b.dataset.p));
}
function statusCount() { return WORDLIST.filter((x) => statusOf(x.w) !== "new").length; }
function startPractice(id) {
  const pool = practicePool();
  const res = quizResult("Pratik tamamlandı!");
  if (id === "slides") return startSlides(pool);
  if (id === "cards") return startReview({ cram: true, words: pool, onFinish: (s) => celebrate({ icon: "🃏", ring: "✓", title: "Güzel tekrar!", text: `${s.words.size} kelimeye baktın.`, primary: { label: "Devam et", fn: () => withStreak(() => go("practice")) } }) });
  if (id === "custom") return renderQuizSetup();
  const types = { listen: ["listen"], write: ["type"], translate: ["en-tr", "tr-en"], blank: ["blank"], syn: ["syn"] }[id];
  let ws = pool;
  if (id === "blank") ws = pool.filter((w) => blankable(WMAP[w]));
  if (id === "syn") ws = pool.filter((w) => WMAP[w].s);
  if (ws.length < 4) ws = WORDLIST.map((x) => x.w).filter((w) => id !== "blank" || blankable(WMAP[w]));
  startExercise({ steps: buildSteps(ws, types, 10), pool: ws, mode: id, onFinish: res });
}

// Slayt gösterisi
function startSlides(pool) {
  const words = shuffle(pool).slice(0, 30);
  slides = { words, i: 0, phase: 0, paused: false, timer: null, start: Date.now() };
  immersive(true);
  backHandler = () => { const s = slides; stopSlides(); if (s) logPractice("slides", s.start); go("practice"); };
  slideTick();
}
function stopSlides() { if (slides && slides.timer) clearTimeout(slides.timer); slides = null; }
function slideTick() {
  const s = slides; if (!s) return;
  if (s.i >= s.words.length) { const st = s.start; stopSlides(); logPractice("slides", st); return celebrate({ icon: "🎞️", ring: "✓", title: "Slayt gösterisi bitti", text: `${s.words.length} kelimeyi gözden geçirdin.`, primary: { label: "Devam et", fn: () => withStreak(() => go("practice")) } }); }
  const x = WMAP[s.words[s.i]];
  view.innerHTML = `${sessTop(s.i / s.words.length)}
    <div class="slide">
      <span class="pos">${POS[x.p]}</span>
      <div class="lc-word">${esc(x.w)}</div>
      <div class="slide-tr ${s.phase ? "show" : ""}">${esc(x.t)}</div>
      ${s.phase && x.e ? `<p class="lc-ex">${highlight(x.e, x.w)}</p>` : ""}
    </div>
    <div class="btn-row"><button class="btn" id="sPrev">‹ Önceki</button><button class="btn primary" id="sPause">${s.paused ? "▶ Devam" : "⏸ Duraklat"}</button><button class="btn" id="sNext">Sonraki ›</button></div>`;
  bindX(backHandler);
  if (s.phase === 0) speak(x.w);
  const go2 = (d) => { clearTimeout(s.timer); s.i = Math.max(0, s.i + d); s.phase = 0; slideTick(); };
  $("#sPrev").onclick = () => go2(-1);
  $("#sNext").onclick = () => go2(1);
  $("#sPause").onclick = () => { s.paused = !s.paused; clearTimeout(s.timer); if (!s.paused) schedule(); slideTick(); };
  function schedule() {
    s.timer = setTimeout(() => { if (slides !== s) return; if (s.phase === 0) s.phase = 1; else { s.phase = 0; s.i++; } slideTick(); }, s.phase === 0 ? 2200 : 3200);
  }
  if (!s.paused) schedule();
}

// Özel test ayarları
const QUIZ_TYPES = [["mix", "Karışık"], ["en-tr", "İng → Tür"], ["tr-en", "Tür → İng"], ["syn", "Eş anlamlı"], ["blank", "Boşluk doldurma"], ["listen", "Dinleme"], ["type", "Yazma"]];
const QUIZ_POOLS = [["all", "Tüm kelimeler"], ["studied", "Öğrendiklerim"], ["hard", "Zorlandıklarım"], ["star", "Favorilerim"]];
let quizCfg = { type: "mix", count: 10, pool: "all", cat: "all" };
function renderQuizSetup() {
  immersive(false); setTitle("Özel test", true); backHandler = () => go("practice");
  const group = (name, opts, val) => `<div class="chips">${opts.map(([k, v]) => `<button class="chip ${String(k) === String(val) ? "active" : ""}" data-${name}="${k}">${v}</button>`).join("")}</div>`;
  const chips = catChips(quizCfg.cat, (c) => { quizCfg.cat = c; renderQuizSetup(); }, false);
  view.innerHTML = `
    <div class="opt-group"><label>Soru tipi</label>${group("type", QUIZ_TYPES, quizCfg.type)}</div>
    <div class="opt-group"><label>Kelime havuzu</label>${group("pool", QUIZ_POOLS, quizCfg.pool)}</div>
    <div class="opt-group"><label>Kategori</label>${chips.html}</div>
    <div class="opt-group"><label>Soru sayısı</label>${group("count", [[10, "10"], [20, "20"], [30, "30"], [50, "50"]], quizCfg.count)}</div>
    <button class="btn primary" id="start">Teste Başla</button>`;
  view.querySelectorAll("[data-type]").forEach((b) => b.onclick = () => { quizCfg.type = b.dataset.type; renderQuizSetup(); });
  view.querySelectorAll("[data-pool]").forEach((b) => b.onclick = () => { quizCfg.pool = b.dataset.pool; renderQuizSetup(); });
  view.querySelectorAll("[data-count]").forEach((b) => b.onclick = () => { quizCfg.count = +b.dataset.count; renderQuizSetup(); });
  chips.bind(view);
  $("#start").onclick = () => startCustomQuiz(quizCfg);
}
function startCustomQuiz(cfg) {
  let pool = WORDLIST.filter((x) => inCat(x, cfg.cat));
  if (cfg.pool === "studied") pool = pool.filter((x) => statusOf(x.w) !== "new");
  if (cfg.pool === "hard") { const h = new Set(hardWords().map((x) => x.w)); pool = pool.filter((x) => h.has(x.w)); }
  if (cfg.pool === "star") pool = pool.filter((x) => state.cards[x.w]?.star);
  if (cfg.words) { const s = new Set(cfg.words); pool = pool.filter((x) => s.has(x.w)); }
  if (pool.length < 4) return toast(cfg.pool === "hard" ? "Henüz zorlandığın kelime yok" : cfg.pool === "star" ? "Favorilerinde en az 4 kelime olmalı" : "Bu seçimde yeterli kelime yok");
  const types = cfg.type === "mix" ? ["en-tr", "tr-en", "syn", "blank", "listen"] : [cfg.type];
  const ws = pool.map((x) => x.w);
  startExercise({ steps: buildSteps(ws, types, Math.min(cfg.count, Math.max(ws.length, 10))), pool: ws, mode: "custom", onFinish: quizResult(cfg.title || "Test tamamlandı!") });
}

// ============ İLERLEME ============
function renderProgress() {
  setTitle("İlerleme");
  let nNew = 0, nLearn = 0, nMast = 0;
  for (const x of WORDLIST) { const s = statusOf(x.w); if (s === "new") nNew++; else if (s === "learning") nLearn++; else nMast++; }
  const names = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const days = [];
  for (let i = 6; i >= 0; i--) { const t = Date.now() - i * DAY; const d = new Date(t); days.push({ k: todayKey(t), n: state.history[todayKey(t)] || 0, l: names[(d.getDay() + 6) % 7] }); }
  const max = Math.max(10, ...days.map((d) => d.n));
  const totalPractice = Object.values(state.practice).reduce((a, b) => a + b, 0);
  const tiles = DECKS.map((d, i) => {
    const s = deckStats(d), open = deckUnlocked(i), done = s.pct >= 1;
    return `<button class="deck ${open ? "" : "locked"} ${done ? "done" : ""}" data-deck="${i}">
      <div class="deck-name">${open ? "" : "🔒 "}${esc(d.name)}</div>
      <div class="deck-sub">${open ? `${s.seen}/${s.total}${s.due ? ` · <span class="due">${s.due} tekrar</span>` : ""}` : "Kilitli"}</div>
      <div class="progress"><i style="width:${s.pct * 100}%"></i></div>${done ? `<span class="deck-check">✓</span>` : ""}</button>`;
  }).join("");
  view.innerHTML = `
    <div class="card journey">
      <div><span class="j-ic">🔥</span><b>${streak()}</b><small>günlük seri</small></div>
      <div><span class="j-ic">📅</span><b>${Object.keys(state.history).length}</b><small>çalışılan gün</small></div>
      <div><span class="j-ic">⏱️</span><b>${fmtDur(totalPractice)}</b><small>toplam pratik</small></div>
    </div>
    <div class="section-title">Son 7 gün</div>
    <div class="card chart">${days.map((d) => `<div class="bar-col"><span class="bar-n">${d.n || ""}</span><div class="bar-track"><i style="height:${d.n / max * 100}%"></i></div><span class="bar-l">${d.l}</span></div>`).join("")}</div>
    <div class="section-title">Kelimeler (${WORDLIST.length})</div>
    <div class="stats">
      <div class="stat new"><b>${nNew}</b><span>Yeni</span></div>
      <div class="stat learning"><b>${nLearn}</b><span>Öğreniliyor</span></div>
      <div class="stat mastered"><b>${nMast}</b><span>Öğrenildi</span></div>
    </div>
    <div class="btn-row"><button class="btn" id="allWords">📚 Tüm kelimeler</button><button class="btn" id="favs">♥ Favoriler</button></div>
    <div class="section-title">Seviyeler</div>
    <p class="muted small" style="margin:-4px 4px 10px">Bir seviyenin %80'ini öğrenince sıradaki açılır.</p>
    <div class="decks">${tiles}</div>
    <p class="muted small center" style="margin-top:16px">"Öğrenildi" = ${MASTERED_DAYS}+ gün aralıkla doğru hatırlanan kelime.</p>`;
  $("#allWords").onclick = () => { listState.status = "all"; listState.cat = "all"; openList(); };
  $("#favs").onclick = () => { listState.cat = "star"; listState.status = "all"; openList(); };
  view.querySelectorAll("[data-deck]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.deck;
    if (!deckUnlocked(i)) return toast(`Önce ${DECKS[i - 1].name}'in %80'ini öğren`);
    renderDeck(i);
  });
}
function openList() { current = "progress"; renderList(); }

function renderDeck(i) {
  const d = DECKS[i]; if (!d) return renderProgress();
  immersive(false);
  const s = deckStats(d);
  setTitle(d.name, true);
  backHandler = () => go("progress");
  const nNew = s.total - s.seen;
  const words = d.words.map((w) => WMAP[w]).filter(Boolean);
  const back = () => { current = "progress"; setTab("progress"); immersive(false); renderDeck(i); };
  view.innerHTML = `
    <div class="card">
      <div class="row"><b style="font-size:18px">${esc(d.name)}</b><span class="spacer"></span><b>%${Math.round(s.pct * 100)}</b></div>
      <div class="progress" style="margin:10px 0 12px"><i style="width:${s.pct * 100}%"></i></div>
      <div class="stats" style="margin:0">
        <div class="stat new"><b>${nNew}</b><span>Yeni</span></div>
        <div class="stat learning"><b>${s.seen - s.mastered}</b><span>Öğreniliyor</span></div>
        <div class="stat mastered"><b>${s.mastered}</b><span>Öğrenildi</span></div>
      </div>
    </div>
    <button class="btn primary" id="learn" ${nNew ? "" : "disabled"}>${nNew ? `Yeni kelimeleri öğren (${nNew})` : "Hepsini öğrendin ✓"}</button>
    <div style="height:10px"></div>
    <div class="btn-row">
      <button class="btn" id="dtest" ${words.length >= 4 ? "" : "disabled"}>Test et</button>
      <button class="btn" id="drev" ${s.due ? "" : "disabled"}>Tekrar et${s.due ? ` (${s.due})` : ""}</button>
    </div>
    ${d.custom ? `<div style="height:10px"></div><button class="btn danger" id="delList">"${esc(d.src)}" listesini sil</button>` : ""}
    <div class="section-title">Bu seviyedeki kelimeler</div>
    <div class="card" style="padding:6px 14px">${words.map((x) => `<div class="mini-row"><span class="dot ${statusOf(x.w)}"></span><b>${esc(x.w)}</b><span class="muted small ell">${esc(x.t)}</span></div>`).join("")}</div>`;
  $("#learn").onclick = () => startLearn({ cands: d.words, back });
  if (d.custom) $("#delList").onclick = () => {
    const ws = state.custom.filter((x) => (x.src || "Kendi Kelimelerim") === d.src);
    if (!confirm(`"${d.src}" listesindeki ${ws.length} kelime ve ilerlemeleri silinsin mi?`)) return;
    const del = new Set(ws.map((x) => x.w));
    state.custom = state.custom.filter((x) => !del.has(x.w));
    for (const w of del) delete state.cards[w];
    save(); refreshWords(); toast("Liste silindi"); go("progress");
  };
  $("#dtest").onclick = () => startCustomQuiz({ type: "mix", count: 20, pool: "all", cat: "all", words: d.words, title: `${d.name} testi bitti!` });
  $("#drev").onclick = () => startReview({ words: d.words, onFinish: (ss) => celebrate({ icon: "🔁", ring: "✓", title: "Tekrar tamamlandı!", text: `${ss.words.size} kelimeyi tekrarladın.`, primary: { label: "Devam et", fn: () => withStreak(back) } }) });
}

// ============ OKUMA ============
function storyWords(s) {
  const out = [];
  for (const p of s.en) for (const m of p.matchAll(/\{([^}|]+)(?:\|([^}]+))?\}/g)) {
    const l = (m[2] || m[1]).toLowerCase(); if (WMAP[l] && !out.includes(l)) out.push(l);
  }
  return out;
}
function storyPlain(s) { return s.en.map((p) => p.replace(/\{([^}|]+)(?:\|[^}]+)?\}/g, "$1")).join(" "); }
function storyHtml(p) {
  let html = "", last = 0;
  for (const m of p.matchAll(/\{([^}|]+)(?:\|([^}]+))?\}/g)) {
    html += esc(p.slice(last, m.index));
    const l = (m[2] || m[1]).toLowerCase();
    html += `<span class="wd ${statusOf(l)}" data-w="${esc(l)}" role="button" tabindex="0">${esc(m[1])}</span>`;
    last = m.index + m[0].length;
  }
  return html + esc(p.slice(last));
}
function renderRead() {
  setTitle("Okuma");
  const daily = tasks()[3].open ? dailyStory() : null;
  view.innerHTML = `
    <p class="muted small" style="margin:4px 4px 12px">YDS/YÖKDİL tarzı kısa metinler. Renkli kelimelere dokununca anlamı açılır.</p>
    ${STORIES.map((s) => {
      const ws = storyWords(s); const known = ws.filter((w) => statusOf(w) !== "new").length;
      return `<button class="card story-item" data-id="${s.id}">
        <div class="row"><span class="pos">${esc(s.topic)}</span>${daily && daily.id === s.id ? `<span class="pos today">Günün okuması</span>` : ""}<span class="spacer"></span>${state.read[s.id] ? `<span class="read-ok">✓ Okundu</span>` : ""}</div>
        <div class="story-title">${esc(s.title)}</div>
        <div class="muted small">${esc(s.tr)}</div>
        <div class="row small muted" style="margin-top:8px"><span>${known}/${ws.length} kelimeyi öğrendin</span></div>
        <div class="progress" style="margin-top:6px"><i style="width:${ws.length ? known / ws.length * 100 : 0}%"></i></div>
      </button>`;
    }).join("")}`;
  view.querySelectorAll(".story-item").forEach((b) => b.onclick = () => renderStory(b.dataset.id, { daily: daily && daily.id === b.dataset.id }));
}
function renderStory(id, { daily } = {}) {
  const s = STORIES.find((x) => x.id === id); if (!s) return renderRead();
  immersive(false);
  setTitle("Okuma", true);
  backHandler = () => go(daily ? "home" : "read");
  const showTr = state.settings.showTr;
  const ws = storyWords(s);
  const unknown = ws.filter((w) => statusOf(w) === "new");
  const finishDaily = daily && !state.today.storyDone;
  view.innerHTML = `
    <div class="card">
      <span class="pos">${esc(s.topic)}</span>
      <h2 class="story-h">${esc(s.title)}</h2>
      <div class="muted small">${esc(s.tr)}</div>
      <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
        <button class="mini" id="listen">🔊 Dinle</button>
        <button class="mini ${showTr ? "on" : ""}" id="trBtn">🇹🇷 Çeviri ${showTr ? "açık" : "kapalı"}</button>
      </div>
    </div>
    <div class="card story">
      ${s.en.map((p, i) => `<p>${storyHtml(p)}</p>${showTr ? `<p class="tr-p">${esc(s.trText[i])}</p>` : ""}`).join("")}
    </div>
    <div class="legend small muted"><span><i class="dot"></i> yeni</span><span><i class="dot learning"></i> öğreniliyor</span><span><i class="dot mastered"></i> öğrenildi</span></div>
    <button class="btn primary" id="readBtn">${finishDaily ? "Okudum, görevi tamamla ✓" : state.read[s.id] ? "✓ Okundu" : "Okudum"}</button>
    <div style="height:10px"></div>
    <button class="btn" id="learnW" ${unknown.length ? "" : "disabled"}>Metindeki yeni kelimeleri öğren (${unknown.length})</button>`;
  view.querySelectorAll(".wd").forEach((el) => el.onclick = () => openWordSheet(el.dataset.w, () => renderStory(id, { daily })));
  $("#listen").onclick = () => speak(storyPlain(s));
  $("#trBtn").onclick = () => { state.settings.showTr = !showTr; save(); renderStory(id, { daily }); };
  $("#learnW").onclick = () => startLearn({ cands: unknown, back: () => { current = "read"; setTab("read"); immersive(false); renderStory(id, { daily }); } });
  $("#readBtn").onclick = () => {
    state.read[s.id] = true; addActivity(1);
    if (finishDaily) { state.today.storyDone = true; save(); return celebrateTask("📖", "Günün okuması tamamlandı!", "Bugünkü planın tamamı bitti. Harikasın! 🎉"); }
    save(); toast("Harika! 📖"); renderStory(id, { daily });
  };
}

// Alttan açılan kelime kartı
function openWordSheet(w, onChange) {
  const x = WMAP[w]; if (!x) return;
  const c = state.cards[w];
  const st = { new: "Yeni", learning: "Öğreniliyor", mastered: "Öğrenildi" }[statusOf(w)];
  closeSheet();
  const wrap = document.createElement("div");
  wrap.className = "sheet-wrap"; wrap.id = "sheet";
  wrap.innerHTML = `<div class="sheet" role="dialog">
    <div class="sheet-grip"></div>
    <div class="row"><b style="font-size:22px">${esc(x.w)}</b><span class="pos">${POS_SHORT[x.p]}</span><span class="spacer"></span>
      <button class="speak" id="sSpk" aria-label="Dinle">${SPEAK_ICON}</button></div>
    <div style="font-size:18px;font-weight:700;margin-top:8px">${esc(x.t)}</div>
    ${x.s ? `<div class="small muted" style="margin-top:6px">≈ ${esc(x.s)}</div>` : ""}
    ${x.e ? `<div class="small" style="margin-top:8px;font-style:italic">${highlight(x.e, x.w)}</div>` : ""}
    <div class="small muted" style="margin-top:8px">Durum: ${st}</div>
    <div class="actions" style="display:flex;gap:8px;margin-top:14px">
      <button class="mini ${c?.star ? "on" : ""}" id="sStar">${c?.star ? "♥ Favori" : "♡ Favorilere ekle"}</button>
      <span class="spacer"></span>
      <button class="mini" id="sClose">Kapat</button>
    </div></div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("open"));
  wrap.onclick = (e) => { if (e.target === wrap) closeSheet(); };
  $("#sSpk").onclick = () => speak(x.w);
  $("#sClose").onclick = closeSheet;
  $("#sStar").onclick = () => { toggleStar(w); closeSheet(); onChange && onChange(); openWordSheet(w, onChange); };
}
function closeSheet() { const s = $("#sheet"); if (s) s.remove(); }

// ============ TOPLU KELİME EKLEME ============
let imp = null; // { src, items: [{w,t,s,e,p,on,dup}] }
function renderImport() {
  immersive(false);
  setTitle("Toplu kelime ekle", true);
  backHandler = () => { imp = null; go("settings"); };
  view.innerHTML = `
    <div class="card">
      <b>📄 Dosyadan ekle</b>
      <p class="small muted" style="margin:6px 0 12px">Word (.docx), Excel (.xlsx), PDF, CSV veya TXT dosyası seç. Dosya telefonunda okunur, hiçbir yere gönderilmez.</p>
      <button class="btn primary" id="pickFile">Dosya seç</button>
      <input type="file" id="impWords" accept=".docx,.xlsx,.pdf,.csv,.txt,application/pdf,text/plain,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
      <div id="impStatus" class="small muted" style="margin-top:10px"></div>
    </div>
    <div class="card">
      <b>📋 Liste yapıştır</b>
      <p class="small muted" style="margin:6px 0 10px">Her satıra bir kelime yaz ya da bir yerden kopyalayıp yapıştır.</p>
      <textarea class="input paste" id="pasteBox" rows="6" placeholder="abandon - terk etmek&#10;deplete: tüketmek&#10;carry out = yürütmek"></textarea>
      <button class="btn" id="parsePaste">Listeyi oku</button>
    </div>
    <div class="card small">
      <b>Hangi biçimler tanınır?</b>
      <ul class="fmt">
        <li><b>Tablo / Excel sütunları:</b> Kelime | Anlam | Eş anlamlılar (isteğe bağlı) | Örnek cümle (isteğe bağlı)</li>
        <li><code>abandon - terk etmek</code> · <code>abandon: terk etmek</code> · <code>abandon = terk etmek</code></li>
        <li><code>1. abandon (v) terk etmek</code> · <code>• abandon – terk etmek</code></li>
        <li>Ters sıra da olur: <code>terk etmek - abandon</code></li>
        <li>Sadece İngilizce kelimeler: anlamlarını önizlemede yazabilirsin.</li>
      </ul>
      <p class="muted" style="margin:6px 0 0">Eski .doc/.xls dosyalarını önce .docx/.xlsx olarak kaydet. Taranmış (resim) PDF'lerden metin okunamaz.</p>
    </div>`;
  $("#pickFile").onclick = () => $("#impWords").click();
  $("#impWords").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const status = $("#impStatus");
    status.textContent = "Dosya okunuyor…";
    try {
      const rows = await Importer.readFile(f, (p, n) => { status.textContent = `PDF okunuyor… sayfa ${p}/${n}`; });
      const items = Importer.parse(rows);
      if (!items.length) { status.innerHTML = `<span style="color:var(--bad)">Bu dosyada kelime listesi bulunamadı. Biçimin "kelime - anlam" ya da tablo olduğundan emin ol.</span>`; return; }
      startPreview(f.name.replace(/\.[^.]+$/, ""), items);
    } catch (err) {
      status.innerHTML = `<span style="color:var(--bad)">${esc(err.message || "Dosya okunamadı")}</span>`;
    } finally { e.target.value = ""; }
  };
  $("#parsePaste").onclick = () => {
    const txt = $("#pasteBox").value;
    if (!txt.trim()) return toast("Önce listeyi yapıştır");
    const items = Importer.parse(Importer.readText(txt));
    if (!items.length) return toast("Listede kelime bulunamadı");
    startPreview("Yapıştırılan liste", items);
  };
}

function startPreview(src, items) {
  for (const it of items) {
    it.dup = !!(WMAP[it.w] || WMAP[it.w.toLowerCase()]);
    it.on = !it.dup && !!it.t;
  }
  imp = { src: src.slice(0, 40), items, limit: 150 };
  renderPreview();
}
function renderPreview() {
  const it = imp.items;
  const on = it.filter((x) => x.on).length, dup = it.filter((x) => x.dup).length, miss = it.filter((x) => !x.dup && !x.t).length;
  setTitle("Önizleme", true);
  backHandler = () => renderImport();
  const posSel = (i, v) => `<select class="pv-pos" data-i="${i}">${Object.entries(POS_SHORT).map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`).join("")}</select>`;
  view.innerHTML = `
    <div class="card">
      <div class="small muted">Liste adı</div>
      <input class="input" id="srcName" value="${esc(imp.src)}" maxlength="40" style="margin:4px 0 8px">
      <div class="row small" style="flex-wrap:wrap;gap:6px 12px">
        <span><b>${it.length}</b> kelime bulundu</span>
        ${dup ? `<span class="muted">${dup} tanesi zaten listede</span>` : ""}
        ${miss ? `<span style="color:var(--hard)">${miss} tanesinin anlamı eksik</span>` : ""}
      </div>
      <div class="row" style="margin-top:10px;gap:8px"><button class="mini" id="allOn">Tümünü seç</button><button class="mini" id="allOff">Hiçbirini seçme</button></div>
    </div>
    <div class="pv-list">${it.slice(0, imp.limit).map((x, i) => `
      <div class="pv-item ${x.on ? "on" : ""} ${x.dup ? "dup" : ""}">
        <label class="pv-check"><input type="checkbox" data-i="${i}" ${x.on ? "checked" : ""} ${x.dup ? "disabled" : ""}></label>
        <div class="pv-body">
          <div class="row"><b class="pv-w">${esc(x.w)}</b>${x.dup ? `<span class="pos">zaten var</span>` : posSel(i, x.p)}</div>
          ${x.dup ? `<div class="small muted">${esc(WMAP[x.w]?.t || "")}</div>` : `<input class="pv-t ${x.t ? "" : "miss"}" data-i="${i}" value="${esc(x.t)}" placeholder="Türkçe anlamını yaz…">`}
          ${x.s && !x.dup ? `<div class="small muted">≈ ${esc(x.s)}</div>` : ""}
        </div>
      </div>`).join("")}</div>
    ${it.length > imp.limit ? `<button class="btn ghost" id="pvMore">Daha fazla göster (${it.length - imp.limit})</button><div style="height:10px"></div>` : ""}
    <div class="pv-foot"><button class="btn primary" id="pvAdd" ${on ? "" : "disabled"}>${on} kelimeyi ekle</button></div>`;
  view.querySelectorAll(".pv-check input").forEach((c) => c.onchange = () => {
    const x = it[+c.dataset.i];
    if (c.checked && !x.t) { c.checked = false; toast("Önce Türkçe anlamını yaz"); view.querySelector(`.pv-t[data-i="${c.dataset.i}"]`)?.focus(); return; }
    x.on = c.checked; renderPreviewKeepScroll();
  });
  view.querySelectorAll(".pv-t").forEach((inp) => {
    inp.oninput = () => { const x = it[+inp.dataset.i]; x.t = inp.value.trim(); inp.classList.toggle("miss", !x.t); };
    inp.onchange = () => { const x = it[+inp.dataset.i]; x.on = !!x.t; renderPreviewKeepScroll(); };
  });
  view.querySelectorAll(".pv-pos").forEach((s) => s.onchange = () => { it[+s.dataset.i].p = s.value; });
  $("#srcName").oninput = (e) => { imp.src = e.target.value; };
  $("#allOn").onclick = () => { it.forEach((x) => { if (!x.dup && x.t) x.on = true; }); renderPreviewKeepScroll(); };
  $("#allOff").onclick = () => { it.forEach((x) => { x.on = false; }); renderPreviewKeepScroll(); };
  const more = $("#pvMore"); if (more) more.onclick = () => { imp.limit += 300; renderPreviewKeepScroll(); };
  $("#pvAdd").onclick = commitImport;
}
function renderPreviewKeepScroll() { const y = window.scrollY; renderPreview(); window.scrollTo(0, y); }

function commitImport() {
  const src = (imp.src || "").trim() || "Kendi Kelimelerim";
  const add = imp.items.filter((x) => x.on && x.t && !WMAP[x.w]);
  for (const x of add) state.custom.push({ w: x.w, p: x.p, t: x.t, s: x.s || "", e: x.e || "", src });
  save(); refreshWords();
  const words = add.map((x) => x.w);
  imp = null;
  celebrate({
    icon: "📥", ring: `+${words.length}`, title: `${words.length} kelime eklendi!`,
    text: `"${esc(src)}" listesi İlerleme → Seviyeler bölümünde. Günlük derslerde önce bu kelimeler gelir.`,
    primary: { label: "Hemen öğrenmeye başla", fn: () => startLearn({ cands: words, back: () => go("home") }) },
    secondary: { label: "Tamam", fn: () => go("progress") },
  });
}

// ============ KELİME LİSTESİ ============
let listState = { q: "", cat: "all", status: "all", open: null, limit: 60 };
function renderList() {
  setTitle("Kelimeler", true); backHandler = () => go("progress");
  const chips = catChips(listState.cat, (c) => { listState.cat = c; listState.limit = 60; renderList(); });
  const statuses = [["all", "Hepsi"], ["new", "Yeni"], ["learning", "Öğreniliyor"], ["mastered", "Öğrenildi"], ["hard", "Zor"]];
  const q = listState.q.toLocaleLowerCase("tr");
  const items = WORDLIST.filter((x) => {
    if (!inCat(x, listState.cat)) return false;
    const st = statusOf(x.w);
    if (listState.status === "hard") { const c = state.cards[x.w]; if (!c || !((c.l || 0) + (c.qw || 0))) return false; }
    else if (listState.status !== "all" && st !== listState.status) return false;
    if (!q) return true;
    return x.w.toLowerCase().includes(q) || x.t.toLocaleLowerCase("tr").includes(q) || (x.s || "").toLowerCase().includes(q);
  }).sort((a, b) => a.w.localeCompare(b.w, "en"));

  view.innerHTML = `
    <input class="search" id="search" type="search" placeholder="Ara (İngilizce, Türkçe veya eş anlamlı)…" value="${esc(listState.q)}" autocomplete="off">
    ${chips.html}
    <div class="chips">${statuses.map(([k, v]) => `<button class="chip ${k === listState.status ? "active" : ""}" data-st="${k}">${v}</button>`).join("")}</div>
    <div class="list-count">${items.length} kelime</div>
    <div id="items">${items.slice(0, listState.limit).map(itemHtml).join("")}</div>
    ${items.length > listState.limit ? `<button class="btn ghost" id="more">Daha fazla göster (${items.length - listState.limit})</button>` : ""}
    ${!items.length ? `<div class="empty"><div class="big">🔍</div><p class="muted">Sonuç bulunamadı</p></div>` : ""}`;
  chips.bind(view);
  view.querySelectorAll("[data-st]").forEach((b) => b.onclick = () => { listState.status = b.dataset.st; listState.limit = 60; renderList(); });
  const s = $("#search");
  s.oninput = () => { listState.q = s.value; listState.limit = 60; const pos = s.selectionStart; renderList(); const n = $("#search"); n.focus(); n.setSelectionRange(pos, pos); };
  const more = $("#more"); if (more) more.onclick = () => { listState.limit += 100; renderList(); };
  bindItems();
}
function itemHtml(x) {
  const st = statusOf(x.w);
  const c = state.cards[x.w];
  const open = listState.open === x.w;
  const stLabel = { new: "Yeni", learning: "Öğreniliyor", mastered: "Öğrenildi" }[st];
  return `<div class="word-item" data-w="${esc(x.w)}">
    <button class="head"><span class="dot ${st}"></span>
      <span class="txt"><span class="w">${esc(x.w)} ${c?.star ? `<span class="star">♥</span>` : ""}</span><span class="t">${esc(x.t)}</span></span>
      <span class="pos">${POS_SHORT[x.p] || x.p}</span></button>
    ${open ? `<div class="detail">
      ${x.s ? `<p><b>Eş anlamlı:</b> ${esc(x.s)}</p>` : ""}
      ${x.e ? `<p style="font-style:italic" class="muted">${highlight(x.e, x.w)}</p>` : ""}
      <p class="small muted">Durum: ${stLabel}${c && c.r !== undefined ? ` · sonraki tekrar: ${c.d <= Date.now() ? "şimdi" : new Date(c.d).toLocaleDateString("tr-TR")}` : ""}${c && (c.l || c.qw) ? ` · ${(c.l || 0) + (c.qw || 0)} hata` : ""}</p>
      <div class="actions">
        <button class="mini" data-act="speak">🔊 Dinle</button>
        <button class="mini ${c?.star ? "on" : ""}" data-act="star">${c?.star ? "♥ Favori" : "♡ Favorilere ekle"}</button>
        ${st !== "new" ? `<button class="mini" data-act="reset">Sıfırla</button>` : `<button class="mini" data-act="known">Biliyorum</button>`}
        ${x.custom ? `<button class="mini" data-act="del" style="color:var(--bad)">Sil</button>` : ""}
      </div></div>` : ""}
  </div>`;
}
function bindItems() {
  view.querySelectorAll(".word-item").forEach((el) => {
    const w = el.dataset.w;
    el.querySelector(".head").onclick = () => { listState.open = listState.open === w ? null : w; rerenderItem(el, w); };
    el.querySelectorAll("[data-act]").forEach((b) => b.onclick = () => {
      const act = b.dataset.act;
      if (act === "speak") return speak(w);
      if (act === "star") toggleStar(w);
      if (act === "known") { const c = state.cards[w] || { e: 2.5, l: 0 }; Object.assign(c, { i: 120, r: 1, d: startOfToday() + 120 * DAY }); state.cards[w] = c; save(); toast("Bildiğin kelimelere eklendi"); }
      if (act === "reset") { const star = state.cards[w]?.star; state.cards[w] = star ? { star } : {}; if (!star) delete state.cards[w]; save(); toast("Kelime ilerlemesi sıfırlandı"); }
      if (act === "del") {
        if (!confirm(`"${w}" silinsin mi?`)) return;
        state.custom = state.custom.filter((c) => c.w !== w); delete state.cards[w]; save(); refreshWords(); renderList(); return;
      }
      rerenderItem(el, w);
    });
  });
}
function rerenderItem(el, w) {
  const tmp = document.createElement("div"); tmp.innerHTML = itemHtml(WMAP[w]);
  const n = tmp.firstElementChild; el.replaceWith(n);
  // önceki açık öğeyi kapat
  view.querySelectorAll(".word-item").forEach((o) => { if (o !== n && o.querySelector(".detail")) { const t2 = document.createElement("div"); t2.innerHTML = itemHtml(WMAP[o.dataset.w]); o.replaceWith(t2.firstElementChild); } });
  bindItems();
}

// ============ AYARLAR ============
function applyTheme() {
  const t = state.settings.theme;
  if (t === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#111219" : "#f5f6fa");
}

function renderSettings() {
  setTitle("Ayarlar", true); backHandler = () => go("home");
  const s = state.settings;
  const sel = (id, opts, val) => `<select id="${id}">${opts.map(([k, v]) => `<option value="${k}" ${String(k) === String(val) ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  view.innerHTML = `
    <div class="section-title" style="margin-top:6px">Çalışma</div>
    <div class="card" style="padding:4px 16px">
      <div class="setting"><div><div class="lbl">Günlük yeni kelime hedefi</div><div class="desc">"Yeni kelimeler öğren" görevi</div></div>
        ${sel("newPerDay", [[5, 5], [10, 10], [15, 15], [20, 20], [30, 30]], s.newPerDay)}</div>
      <div class="setting"><div><div class="lbl">Günlük pratik hedefi</div><div class="desc">Pratik sekmesindeki süre hedefi</div></div>
        ${sel("practiceGoal", [[5, "5 dk"], [10, "10 dk"], [15, "15 dk"], [20, "20 dk"], [30, "30 dk"]], s.practiceGoal)}</div>
      <div class="setting"><div><div class="lbl">Tekrar kartı yönü</div><div class="desc">Kartın ön yüzünde ne görünsün</div></div>
        ${sel("dir", [["en", "İngilizce → Türkçe"], ["tr", "Türkçe → İngilizce"], ["mix", "Karışık"]], s.dir)}</div>
      <div class="setting"><div><div class="lbl">Otomatik seslendir</div><div class="desc">Kelime gösterildiğinde telaffuzu oku</div></div>
        <label class="switch"><input type="checkbox" id="autoSpeak" ${s.autoSpeak ? "checked" : ""}><span></span></label></div>
      <div class="setting"><div><div class="lbl">Günlük hatırlatma</div><div class="desc">${NATIVE ? "Her gün bu saatte bildirim gelsin" : "Bildirimler telefona kurulan uygulamada (APK) çalışır"}</div></div>
        <label class="switch"><input type="checkbox" id="remind" ${s.remind ? "checked" : ""} ${NATIVE ? "" : "disabled"}><span></span></label></div>
      ${s.remind && NATIVE ? `<div class="setting"><div><div class="lbl">Hatırlatma saati</div></div><input type="time" id="remindAt" class="input" style="width:auto;margin:0" value="${esc(s.remindAt)}"></div>` : ""}
      <div class="setting"><div><div class="lbl">Tema</div></div>
        ${sel("theme", [["auto", "Sistem"], ["light", "Açık"], ["dark", "Koyu"]], s.theme)}</div>
    </div>

    <div class="section-title">Kendi kelimeni ekle</div>
    <div class="card">
      <button class="btn primary" id="bulkBtn">📄 Dosyadan / listeden toplu ekle</button>
      <p class="small muted center" style="margin:8px 0 14px">Word, Excel, PDF, CSV, TXT ya da kopyala-yapıştır</p>
      <div class="small muted" style="margin-bottom:8px;font-weight:700">Tek kelime ekle</div>
      <input class="input" id="nw" placeholder="İngilizce kelime (ör. alleviate)" autocapitalize="off" autocomplete="off">
      <input class="input" id="nt" placeholder="Türkçe anlamı (ör. hafifletmek)">
      <input class="input" id="ns" placeholder="Eş anlamlılar (isteğe bağlı, virgülle)">
      <input class="input" id="ne" placeholder="Örnek cümle (isteğe bağlı)">
      ${sel("np", Object.entries(POS), "v").replace("<select", '<select style="width:100%;margin-bottom:10px"')}
      <button class="btn primary" id="addBtn">Kelimeyi Ekle</button>
      ${state.custom.length ? `<p class="small muted" style="margin:10px 0 0">${state.custom.length} özel kelimen var (İlerleme → Tüm kelimeler'den silebilirsin).</p>` : ""}
    </div>

    <div class="section-title">Yedekleme</div>
    <div class="card">
      <p class="small muted" style="margin-top:0">İlerlemen sadece bu telefonda saklanır. Telefon değiştirirken yedeğini al.</p>
      <div class="btn-row"><button class="btn" id="exp">${NATIVE ? "Yedeği Kopyala" : "Yedeği İndir"}</button><button class="btn" id="imp">Yedeği Yükle</button></div>
      <input type="file" id="impFile" accept="application/json,.json" hidden>
      <div id="bkBox"></div>
      <div style="height:10px"></div>
      <button class="btn danger" id="reset">Tüm İlerlemeyi Sıfırla</button>
    </div>
    <p class="muted small center">YDS Kelime · ${WORDS.length} hazır kelime · internetsiz çalışır</p>`;

  $("#newPerDay").onchange = (e) => { s.newPerDay = +e.target.value; save(); toast("Kaydedildi"); };
  $("#practiceGoal").onchange = (e) => { s.practiceGoal = +e.target.value; save(); toast("Kaydedildi"); };
  $("#dir").onchange = (e) => { s.dir = e.target.value; save(); toast("Kaydedildi"); };
  $("#autoSpeak").onchange = (e) => { s.autoSpeak = e.target.checked; save(); };
  $("#theme").onchange = (e) => { s.theme = e.target.value; save(); applyTheme(); };
  $("#remind").onchange = async (e) => {
    if (e.target.checked) {
      const ok = await askNotifPermission();
      if (!ok) { e.target.checked = false; return toast("Bildirim izni verilmedi. Telefon ayarlarından izin verebilirsin."); }
    }
    s.remind = e.target.checked; save();
    await scheduleReminder();
    toast(s.remind ? `Her gün ${s.remindAt}'de hatırlatacağım ⏰` : "Hatırlatma kapatıldı");
    renderSettings();
  };
  const ra = $("#remindAt");
  if (ra) ra.onchange = async (e) => { if (!e.target.value) return; s.remindAt = e.target.value; save(); await scheduleReminder(); toast(`Hatırlatma: her gün ${s.remindAt}`); };
  $("#bulkBtn").onclick = () => renderImport();
  $("#addBtn").onclick = () => {
    const w = $("#nw").value.trim(), t = $("#nt").value.trim();
    if (!w || !t) return toast("Kelime ve anlam gerekli");
    if (WMAP[w] || WMAP[w.toLowerCase()]) return toast("Bu kelime zaten listede");
    state.custom.push({ w, p: $("#np").value, t, s: $("#ns").value.trim(), e: $("#ne").value.trim() });
    save(); refreshWords(); toast(`"${w}" eklendi`); renderSettings();
  };
  $("#exp").onclick = async () => {
    const json = JSON.stringify(state);
    if (NATIVE) {
      $("#bkBox").innerHTML = `<p class="small muted">Aşağıdaki metin senin yedeğin. Kopyalayıp kendine mesaj/not olarak gönder.</p>
        <textarea class="input" id="bkText" rows="5" readonly>${esc(json)}</textarea>`;
      const ta = $("#bkText"); ta.focus(); ta.select();
      try { await navigator.clipboard.writeText(json); toast("Yedek panoya kopyalandı"); }
      catch (e) { try { document.execCommand("copy"); toast("Yedek panoya kopyalandı"); } catch (e2) { toast("Metni seçip kopyala"); } }
      return;
    }
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `yds-kelime-yedek-${todayKey()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("#imp").onclick = () => {
    if (!NATIVE) return $("#impFile").click();
    $("#bkBox").innerHTML = `<p class="small muted">Daha önce kopyaladığın yedek metnini buraya yapıştır.</p>
      <textarea class="input" id="bkText" rows="5" placeholder="{...}"></textarea>
      <button class="btn primary" id="bkLoad">Yükle</button>`;
    $("#bkLoad").onclick = () => importBackup($("#bkText").value);
  };
  $("#impFile").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    importBackup(await f.text());
  };
  function importBackup(text) {
    try {
      const data = JSON.parse(text);
      if (!data || typeof data.cards !== "object") throw new Error("format");
      if (!confirm("Mevcut ilerlemenin yerine yedek yüklenecek. Emin misin?")) return;
      const d = defaultState();
      state = { ...d, ...data, settings: { ...d.settings, ...(data.settings || {}) } };
      save(); refreshWords(); applyTheme(); toast("Yedek yüklendi"); renderSettings();
    } catch (err) { toast("Geçersiz yedek"); }
  }
  $("#reset").onclick = () => {
    if (!confirm("Tüm ilerleme, seri ve özel kelimeler silinecek. Emin misin?")) return;
    state = defaultState(); save(); refreshWords(); applyTheme(); toast("Sıfırlandı"); go("home");
  };
}

// ============ Başlat ============
// ============ Günlük hatırlatma (bildirim) ============
const NOTIF_ID = 1001;
const NOTIF_MSGS = [
  "Bugünkü kelimelerin seni bekliyor 📚",
  "5 dakikalık tekrar, sınavda 5 puan olabilir 💪",
  "Serini bozma! Bugün birkaç kart çalış 🔥",
  "YDS'ye bir adım daha yaklaş — hadi tekrar zamanı ⏰",
];
async function askNotifPermission() {
  const LN = PLUG.LocalNotifications; if (!LN) return false;
  try {
    let p = await LN.checkPermissions();
    if (p.display !== "granted") p = await LN.requestPermissions();
    return p.display === "granted";
  } catch (e) { return false; }
}
async function scheduleReminder() {
  const LN = PLUG.LocalNotifications; if (!LN) return;
  try { await LN.cancel({ notifications: [{ id: NOTIF_ID }] }); } catch (e) { }
  if (!state.settings.remind) return;
  const [hour, minute] = state.settings.remindAt.split(":").map(Number);
  try {
    await LN.schedule({ notifications: [{
      id: NOTIF_ID, title: "YDS Kelime",
      body: NOTIF_MSGS[Math.floor(Math.random() * NOTIF_MSGS.length)],
      schedule: { on: { hour, minute }, allowWhileIdle: true },
    }] });
  } catch (e) { toast("Bildirim kurulamadı"); }
}

buildDecks();
applyTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
rollDay();
go("home");
scheduleReminder();

// Android geri tuşu: önce iç ekrandan çık, ana sayfadaysa uygulamayı kapat
if (PLUG.App) {
  PLUG.App.addListener("backButton", () => {
    if ($("#sheet")) closeSheet();
    else if (backHandler) backHandler();
    else if (current !== "home") go("home");
    else PLUG.App.exitApp();
  });
}

if (!NATIVE && "serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { }));
}
