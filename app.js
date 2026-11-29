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
  settings: { newPerDay: 15, dir: "en", autoSpeak: false, theme: "auto", cat: "all", remind: false, remindAt: "20:00", showTr: false },
  today: { date: "", newDone: 0, reviews: 0 },
  history: {},        // "YYYY-MM-DD" -> çalışılan kart sayısı
  read: {},           // okunan metinler
});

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
  if (state.today.date !== k) { state.today = { date: k, newDone: 0, reviews: 0 }; save(); }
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
  if (wasNew) state.today.newDone++;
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
  if (includeStar) cats.push(["star", "★ Yıldızlı"]);
  const html = `<div class="chips">${cats.map(([k, v]) => `<button class="chip ${k === active ? "active" : ""}" data-cat="${k}">${v}</button>`).join("")}</div>`;
  return { html, bind(root) { root.querySelectorAll(".chip[data-cat]").forEach((b) => b.onclick = () => onPick(b.dataset.cat)); } };
}

// ============ Yönlendirme ============
let current = "home";
let backHandler = null;
function go(tab) {
  current = tab; backHandler = null; session = null;
  stopSpeak(); closeSheet();
  rollDay(); setTab(tab); window.scrollTo(0, 0);
  ({ home: renderHome, study: renderStudyIntro, read: renderRead, quiz: renderQuizSetup, list: renderList, settings: renderSettings })[tab]();
}
document.querySelectorAll(".tabbar button").forEach((b) => b.onclick = () => go(b.dataset.tab));
$("#backBtn").onclick = () => (backHandler ? backHandler() : go(current));
$("#settingsBtn").onclick = () => go("settings");

// ============ Seviyeler (desteler) ============
const DECK_SIZE = 20;
let DECKS = [];
function buildDecks() {
  const base = WORDLIST.filter((x) => !x.custom).sort((a, b) => hash(a.w) - hash(b.w)).map((x) => x.w);
  DECKS = [];
  for (let i = 0; i < base.length; i += DECK_SIZE) DECKS.push(base.slice(i, i + DECK_SIZE));
  // çok küçük kalan son desteyi bir öncekiyle birleştir
  if (DECKS.length > 1 && DECKS[DECKS.length - 1].length < DECK_SIZE / 2) { const last = DECKS.pop(); DECKS[DECKS.length - 1].push(...last); }
  DECKS = DECKS.map((words, i) => ({ id: i, name: `Seviye ${i + 1}`, words }));
  const custom = WORDLIST.filter((x) => x.custom).map((x) => x.w);
  if (custom.length) DECKS.push({ id: DECKS.length, name: "Kendi Kelimelerim", words: custom, custom: true });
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

// ============ ANA SAYFA ============
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; if (current === "home") renderHome(); });

function renderHome() {
  setTitle("YDS Kelime");
  const total = WORDLIST.length;
  let nNew = 0, nLearn = 0, nMast = 0;
  for (const x of WORDLIST) { const s = statusOf(x.w); if (s === "new") nNew++; else if (s === "learning") nLearn++; else nMast++; }
  const due = dueList("all").length;
  const newToday = Math.min(newRemaining(), newList("all").length);
  const goal = state.today.reviews + due + newToday;
  const pct = goal ? Math.min(1, state.today.reviews / goal) : 1;
  const C = 2 * Math.PI * 42;
  const cd = currentDeck(), cs = deckStats(cd);
  const unread = STORIES.find((s) => !state.read[s.id]);

  view.innerHTML = `
    <div class="card hero">
      <div class="ring">
        <svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="42" fill="none" stroke-width="10"/>
        <circle class="bar" cx="50" cy="50" r="42" fill="none" stroke-width="10" stroke-linecap="round"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
        <div class="label"><b>${state.today.reviews}</b><span>bugün</span></div>
      </div>
      <div>
        <h2>${due + newToday === 0 ? (state.today.reviews ? "Bugünlük tamam! 🎉" : "Hazırsın") : "Bugünkü çalışman"}</h2>
        <div class="muted small">${due} tekrar · ${newToday} yeni kelime bekliyor</div>
        <div class="muted small">Seri: ${streak()} gün</div>
      </div>
    </div>
    <button class="btn primary" id="startBtn">${due + newToday ? "Çalışmaya Başla" : "Ekstra Çalış"}</button>

    <div class="section-title">Kaldığın yer</div>
    <button class="card deck-cta" id="deckBtn">
      <div class="row"><b>${esc(cd.name)}</b><span class="spacer"></span><span class="muted small">${cs.seen}/${cs.total} kelime</span></div>
      <div class="progress" style="margin-top:10px"><i style="width:${cs.pct * 100}%"></i></div>
    </button>
    ${unread ? `<button class="card deck-cta" id="storyBtn">
      <div class="small muted">📖 Okuma önerisi · ${esc(unread.topic)}</div>
      <div style="font-weight:700;margin-top:4px">${esc(unread.title)}</div>
      <div class="small muted">${esc(unread.tr)}</div>
    </button>` : ""}
    <div class="btn-row">
      <button class="btn" id="quizBtn">Hızlı Test</button>
      <button class="btn" id="hardBtn">Zor Kelimeler</button>
    </div>
    ${deferredInstall ? `<div style="height:10px"></div><button class="btn ghost" id="installBtn">📲 Uygulamayı Telefona Yükle</button>` : ""}

    <div class="section-title">İlerleme (${total} kelime)</div>
    <div class="stats">
      <div class="stat new"><b>${nNew}</b><span>Yeni</span></div>
      <div class="stat learning"><b>${nLearn}</b><span>Öğreniliyor</span></div>
      <div class="stat mastered"><b>${nMast}</b><span>Öğrenildi</span></div>
    </div>
    <p class="muted small center">"Öğrenildi" = ${MASTERED_DAYS}+ gün aralıkla doğru hatırlanan kelime.</p>
  `;
  $("#startBtn").onclick = () => { current = "study"; setTab("study"); due + newToday ? startStudy("all") : renderDeck(cd.id); };
  $("#deckBtn").onclick = () => { current = "study"; setTab("study"); renderDeck(cd.id); };
  if (unread) $("#storyBtn").onclick = () => { current = "read"; setTab("read"); renderStory(unread.id); };
  $("#quizBtn").onclick = () => startQuiz({ type: "mix", count: 10, pool: "all", cat: "all" });
  $("#hardBtn").onclick = () => startQuiz({ type: "mix", count: 20, pool: "hard", cat: "all" });
  if (deferredInstall) $("#installBtn").onclick = async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice.catch(() => { });
    deferredInstall = null; renderHome();
  };
}

// ============ ÇALIŞ ============
function renderStudyIntro() {
  setTitle("Çalış");
  const due = dueList("all").length;
  const nw = Math.min(newRemaining(), newList("all").length);
  const tiles = DECKS.map((d, i) => {
    const s = deckStats(d), open = deckUnlocked(i);
    const done = s.pct >= 1;
    return `<button class="deck ${open ? "" : "locked"} ${done ? "done" : ""}" data-deck="${i}">
      <div class="deck-name">${open ? "" : "🔒 "}${esc(d.name)}</div>
      <div class="deck-sub">${open ? `${s.seen}/${s.total}${s.due ? ` · <span class="due">${s.due} tekrar</span>` : ""}` : "Kilitli"}</div>
      <div class="progress"><i style="width:${s.pct * 100}%"></i></div>
      ${done ? `<span class="deck-check">✓</span>` : ""}
    </button>`;
  }).join("");
  view.innerHTML = `
    <div class="card">
      <div class="row"><div><div class="lbl" style="font-weight:700">Günlük çalışma</div>
        <div class="muted small">${due} tekrar · ${nw} yeni (günlük limit ${state.settings.newPerDay})</div></div></div>
      <div style="height:12px"></div>
      <button class="btn primary" id="go" ${due + nw ? "" : "disabled"}>${due + nw ? `Başla (${due + nw} kart)` : "Bugünlük bitti 🎉"}</button>
    </div>
    <div class="section-title">Seviyeler</div>
    <p class="muted small" style="margin:-4px 4px 10px">Bir seviyenin %80'ini çalışınca sıradaki açılır.</p>
    <div class="decks">${tiles}</div>
    <div class="section-title">Kategoriye göre serbest tekrar</div>
    <div class="chips">${[["all", "Karışık"], ...Object.entries(POS), ["star", "★ Yıldızlı"]].map(([k, v]) => `<button class="chip" data-cram="${k}">${v}</button>`).join("")}</div>
    <p class="muted small" style="margin-top:14px">
      <b>İpucu:</b> Kartı <b>sağa</b> kaydır = biliyorum, <b>sola</b> kaydır = bilmiyorum, <b>dokun</b> = arkasını çevir.
    </p>`;
  $("#go").onclick = () => startStudy("all");
  view.querySelectorAll("[data-deck]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.deck;
    if (!deckUnlocked(i)) return toast(`Önce ${DECKS[i - 1].name}'in %80'ini çalış`);
    renderDeck(i);
  });
  view.querySelectorAll("[data-cram]").forEach((b) => b.onclick = () => startStudy(b.dataset.cram, { cram: true }));
}

function renderDeck(i) {
  const d = DECKS[i]; if (!d) return renderStudyIntro();
  const s = deckStats(d);
  setTitle(d.name, true);
  backHandler = () => go("study");
  const nNew = s.total - s.seen;
  const words = d.words.map((w) => WMAP[w]).filter(Boolean);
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
    <button class="btn primary" id="learn" ${nNew + s.due ? "" : "disabled"}>${nNew ? `Öğren (${nNew} yeni${s.due ? ` + ${s.due} tekrar` : ""})` : s.due ? `Tekrar et (${s.due})` : "Hepsini çalıştın ✓"}</button>
    <div style="height:10px"></div>
    <div class="btn-row">
      <button class="btn" id="dtest" ${words.length >= 4 ? "" : "disabled"}>Test et</button>
      <button class="btn" id="dcram">Hızlı tekrar</button>
    </div>
    <div class="section-title">Bu seviyedeki kelimeler</div>
    <div class="card" style="padding:6px 14px">${words.map((x) => `<div class="mini-row"><span class="dot ${statusOf(x.w)}"></span><b>${esc(x.w)}</b><span class="muted small ell">${esc(x.t)}</span></div>`).join("")}</div>`;
  const back = () => renderDeck(i);
  $("#learn").onclick = () => startStudy("all", { words: d.words, back });
  $("#dtest").onclick = () => startQuiz({ type: "mix", count: Math.min(20, words.length), pool: "all", cat: "all", words: d.words, title: d.name });
  $("#dcram").onclick = () => startStudy("all", { words: d.words, cram: true, back });
}

let session = null;
function startStudy(cat, opts = {}) {
  const set = opts.words ? new Set(opts.words) : null;
  const ok = (x) => !set || set.has(x.w);
  let queue;
  if (opts.cram) {
    const pool = WORDLIST.filter((x) => inCat(x, cat) && ok(x));
    queue = shuffle(pool).slice(0, 20).map((x) => ({ w: x.w, cram: true }));
  } else {
    const due = dueList(cat).filter(ok).map((x) => ({ w: x.w }));
    const nCount = set ? Infinity : newRemaining();
    const fresh = newList(cat).filter(ok).slice(0, nCount).map((x) => ({ w: x.w, isNew: true }));
    // yeni kartları tekrarların arasına serpiştir
    queue = due.slice();
    fresh.forEach((f, idx) => queue.splice(Math.min(queue.length, idx * 3 + 1), 0, f));
  }
  if (!queue.length) { toast("Çalışılacak kart yok"); return opts.back ? opts.back() : renderStudyIntro(); }
  session = { queue, done: 0, again: 0, back: opts.back || null, cat, opts };
  backHandler = () => { const b = session && session.back; session = null; b ? b() : go("study"); };
  showCard(false);
}

function dirFor() {
  const d = state.settings.dir;
  return d === "mix" ? (Math.random() < 0.5 ? "en" : "tr") : d;
}

function showCard(revealed) {
  if (!session) return;
  if (!session.queue.length) return finishStudy();
  const item = session.queue[0];
  const x = WMAP[item.w];
  if (!x) { session.queue.shift(); return showCard(false); }
  if (!revealed) item.dir = dirFor();
  setTitle("Çalış", true);
  const c = cardOf(x.w);
  const pct = (session.done / (session.done + session.queue.length)) * 100;
  const front = item.dir === "en"
    ? `<div class="word">${esc(x.w)}</div>`
    : `<div class="word tr">${esc(x.t)}</div>`;
  const opts = [0, 1, 2, 3].map((g) => fmtInterval(nextInterval(c && c.r !== undefined ? c : null, g)));
  let actions;
  if (item.pending) {
    actions = `<p class="small muted center" style="margin:12px 0 0">Bu kelime birazdan tekrar sorulacak.</p>
      <button class="btn primary reveal" id="cont">Devam</button>`;
  } else if (!revealed) {
    actions = `<button class="btn primary reveal" id="reveal">Cevabı Göster</button>`;
  } else if (item.cram) {
    actions = `<div class="btn-row reveal"><button class="btn danger" data-g="0">Bilemedim</button><button class="btn primary" data-g="2">Bildim</button></div>`;
  } else {
    actions = `<div class="grades">
        <button class="grade again" data-g="0">Bilmiyorum<small>${opts[0]}</small></button>
        <button class="grade hard" data-g="1">Zor<small>${opts[1]}</small></button>
        <button class="grade good" data-g="2">İyi<small>${opts[2]}</small></button>
        <button class="grade easy" data-g="3">Kolay<small>${opts[3]}</small></button>
      </div>`;
  }
  view.innerHTML = `
    <div class="study-top"><span>${session.done}/${session.done + session.queue.length}</span><div class="progress"><i style="width:${pct}%"></i></div></div>
    <div class="flash ${item.pending ? "missed" : ""}" id="flash">
      <div class="swipe-label yes">BİLİYORUM</div>
      <div class="swipe-label no">BİLMİYORUM</div>
      <div class="front">
        ${item.isNew ? `<span class="tag-new">● YENİ KELİME</span>` : ""}
        <span class="pos">${POS[x.p] || x.p}</span>
        ${front}
        ${item.dir === "en" || revealed ? `<button class="speak" id="spk" aria-label="Dinle">${SPEAK_ICON}</button>` : ""}
      </div>
      ${revealed ? `
      <div class="back">
        <div class="meaning">${item.dir === "en" ? esc(x.t) : esc(x.w)}</div>
        ${x.s ? `<div class="syn"><b>Eş anlamlı:</b> ${esc(x.s)}</div>` : ""}
        ${x.e ? `<div class="ex">${highlight(x.e, x.w)}</div>` : ""}
      </div>` : `<div class="tap-hint">Çevirmek için dokun</div>`}
    </div>
    ${item.pending ? "" : `<div class="swipe-hint"><span>← Bilmiyorum</span><span>Biliyorum →</span></div>`}
    ${actions}
    <div class="row" style="margin-top:12px">
      <button class="mini ${c?.star ? "on" : ""}" id="starBtn">${c?.star ? "★ Yıldızlı" : "☆ Yıldızla"}</button>
      <span class="spacer"></span>
      ${!item.cram && !item.pending ? `<button class="mini" id="knownBtn">Zaten biliyorum</button>` : ""}
    </div>`;

  const spk = $("#spk"); if (spk) spk.onclick = () => speak(x.w);
  if (!revealed && item.dir === "en" && state.settings.autoSpeak) speak(x.w);
  if (revealed && item.dir === "tr" && state.settings.autoSpeak) speak(x.w);
  const rv = $("#reveal"); if (rv) rv.onclick = () => showCard(true);
  const ct = $("#cont"); if (ct) ct.onclick = () => advance(0);
  view.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => answer(+b.dataset.g));
  $("#starBtn").onclick = () => { toggleStar(x.w); showCard(revealed); };
  const kb = $("#knownBtn"); if (kb) kb.onclick = () => markKnown(x.w);

  attachSwipe($("#flash"), (dir) => {
    if (item.pending) return advance(0);
    if (dir === "right") return answer(2);
    if (revealed) return answer(0);
    // görmeden "bilmiyorum" dedi: işaretle ve anlamını göster
    applyGrade(item, 0); item.pending = true; vibrate(30); showCard(true);
  }, () => {
    if (item.pending) return advance(0);
    if (!revealed) showCard(true);
  });
}

// Kartı parmakla sağa/sola kaydırma
function attachSwipe(el, onSwipe, onTap) {
  let sx = 0, sy = 0, dx = 0, active = false, horiz = null;
  const yes = el.querySelector(".swipe-label.yes"), no = el.querySelector(".swipe-label.no");
  el.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    active = true; horiz = null; sx = e.clientX; sy = e.clientY; dx = 0;
    el.style.transition = "none";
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
  if (item.cram) {
    const k = todayKey(); state.history[k] = (state.history[k] || 0) + 1; state.today.reviews++; save();
  } else grade(item.w, g);
}
function advance(g) {
  const item = session.queue.shift();
  if (g === 0) {
    // aynı oturumda birkaç kart sonra tekrar göster
    session.queue.splice(Math.min(3, session.queue.length), 0, { w: item.w, cram: item.cram });
    session.again++;
  } else session.done++;
  showCard(false);
}
function answer(g) {
  applyGrade(session.queue[0], g);
  vibrate(g === 0 ? 30 : 10);
  advance(g);
}

function markKnown(w) {
  const c = state.cards[w] || { e: 2.5, l: 0 };
  const wasNew = c.r === undefined;
  Object.assign(c, { i: 120, r: (c.r || 0) + 1, d: startOfToday() + 120 * DAY });
  state.cards[w] = c;
  if (wasNew) state.today.newDone++;
  save();
  session.queue.shift(); session.done++;
  toast("Bildiğin kelimelere eklendi (120 gün sonra sorulacak)");
  showCard(false);
}
function toggleStar(w) {
  const c = state.cards[w] || {};
  c.star = !c.star; state.cards[w] = c; save();
}

function finishStudy() {
  const s = session; session = null;
  setTitle("Çalış", !!s.back);
  backHandler = s.back ? () => s.back() : null;
  const words = [...new Set(s.opts.words || [])];
  const due = s.opts.words ? 0 : dueList("all").length;
  view.innerHTML = `
    <div class="empty">
      <div class="big">🎉</div>
      <h2>Oturum tamamlandı</h2>
      <p class="muted">${s.done} kart çalıştın${s.again ? `, ${s.again} kez tekrar ettin` : ""}.</p>
    </div>
    ${due ? `<button class="btn primary" id="more">Devam et (${due} kart)</button><div style="height:10px"></div>` : ""}
    <button class="btn" id="q">Bu kelimelerle test çöz</button>
    <div style="height:10px"></div>
    <button class="btn ghost" id="home">${s.back ? "Geri dön" : "Ana sayfa"}</button>`;
  if (due) $("#more").onclick = () => startStudy("all");
  $("#q").onclick = () => startQuiz(words.length >= 4
    ? { type: "mix", count: Math.min(20, words.length), pool: "all", cat: "all", words }
    : { type: "mix", count: 10, pool: "studied", cat: "all" });
  $("#home").onclick = () => (s.back ? s.back() : go("home"));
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
  view.innerHTML = `
    <p class="muted small" style="margin:4px 4px 12px">YDS/YÖKDİL tarzı kısa metinler. Renkli kelimelere dokununca anlamı açılır.</p>
    ${STORIES.map((s) => {
      const ws = storyWords(s); const known = ws.filter((w) => statusOf(w) !== "new").length;
      return `<button class="card story-item" data-id="${s.id}">
        <div class="row"><span class="pos">${esc(s.topic)}</span><span class="spacer"></span>${state.read[s.id] ? `<span class="read-ok">✓ Okundu</span>` : ""}</div>
        <div class="story-title">${esc(s.title)}</div>
        <div class="muted small">${esc(s.tr)}</div>
        <div class="row small muted" style="margin-top:8px"><span>${known}/${ws.length} kelimeyi çalıştın</span><span class="spacer"></span></div>
        <div class="progress" style="margin-top:6px"><i style="width:${ws.length ? known / ws.length * 100 : 0}%"></i></div>
      </button>`;
    }).join("")}`;
  view.querySelectorAll(".story-item").forEach((b) => b.onclick = () => renderStory(b.dataset.id));
}

function renderStory(id) {
  const s = STORIES.find((x) => x.id === id); if (!s) return renderRead();
  setTitle("Okuma", true);
  backHandler = () => go("read");
  const showTr = state.settings.showTr;
  const ws = storyWords(s);
  const unknown = ws.filter((w) => statusOf(w) !== "mastered");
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
    <button class="btn primary" id="studyW" ${unknown.length ? "" : "disabled"}>Bu metnin kelimelerini çalış (${unknown.length})</button>
    <div style="height:10px"></div>
    <button class="btn ${state.read[s.id] ? "ghost" : ""}" id="readBtn">${state.read[s.id] ? "✓ Okundu" : "Okudum olarak işaretle"}</button>`;
  view.querySelectorAll(".wd").forEach((el) => el.onclick = () => openWordSheet(el.dataset.w, () => renderStory(id)));
  $("#listen").onclick = () => speak(storyPlain(s));
  $("#trBtn").onclick = () => { state.settings.showTr = !showTr; save(); renderStory(id); };
  $("#studyW").onclick = () => { current = "study"; setTab("study"); startStudy("all", { words: unknown, back: () => { current = "read"; setTab("read"); renderStory(id); } }); };
  $("#readBtn").onclick = () => { state.read[s.id] = !state.read[s.id]; save(); if (state.read[s.id]) toast("Harika! 📖"); renderStory(id); };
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
      <button class="mini ${c?.star ? "on" : ""}" id="sStar">${c?.star ? "★ Yıldızlı" : "☆ Yıldızla"}</button>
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

// ============ TEST ============
const QUIZ_TYPES = [
  ["mix", "Karışık"],
  ["en-tr", "İngilizce → Türkçe"],
  ["tr-en", "Türkçe → İngilizce"],
  ["syn", "Eş Anlamlı"],
  ["blank", "Boşluk Doldurma"],
];
const QUIZ_POOLS = [
  ["all", "Tüm kelimeler"],
  ["studied", "Çalıştıklarım"],
  ["hard", "Zorlandıklarım"],
];
let quizCfg = { type: "mix", count: 10, pool: "all", cat: "all" };

function renderQuizSetup() {
  setTitle("Test");
  const group = (name, opts, val) => `<div class="chips">${opts.map(([k, v]) => `<button class="chip ${String(k) === String(val) ? "active" : ""}" data-${name}="${k}">${v}</button>`).join("")}</div>`;
  const chips = catChips(quizCfg.cat, (c) => { quizCfg.cat = c; renderQuizSetup(); });
  view.innerHTML = `
    <div class="opt-group"><label>Soru tipi</label>${group("type", QUIZ_TYPES, quizCfg.type)}</div>
    <div class="opt-group"><label>Kelime havuzu</label>${group("pool", QUIZ_POOLS, quizCfg.pool)}</div>
    <div class="opt-group"><label>Kategori</label>${chips.html}</div>
    <div class="opt-group"><label>Soru sayısı</label>${group("count", [[10, "10"], [20, "20"], [30, "30"], [50, "50"]], quizCfg.count)}</div>
    <button class="btn primary" id="start">Teste Başla</button>
    <p class="muted small" style="margin-top:14px">YDS ve YÖKDİL'de kelime soruları genellikle cümle içinde boşluk doldurma şeklindedir.
    "Boşluk Doldurma" ve "Eş Anlamlı" tipleri sınav formatına en yakın olanlardır.</p>`;
  view.querySelectorAll("[data-type]").forEach((b) => b.onclick = () => { quizCfg.type = b.dataset.type; renderQuizSetup(); });
  view.querySelectorAll("[data-pool]").forEach((b) => b.onclick = () => { quizCfg.pool = b.dataset.pool; renderQuizSetup(); });
  view.querySelectorAll("[data-count]").forEach((b) => b.onclick = () => { quizCfg.count = +b.dataset.count; renderQuizSetup(); });
  chips.bind(view);
  $("#start").onclick = () => startQuiz(quizCfg);
}

let quiz = null;
function blankable(x) {
  if (!x.e) return false;
  const re = wordRegex(x.w);
  return !!(re && re.test(x.e));
}
function startQuiz(cfg) {
  quizCfg = { ...cfg };
  let pool = WORDLIST.filter((x) => inCat(x, cfg.cat));
  if (cfg.pool === "studied") pool = pool.filter((x) => statusOf(x.w) !== "new");
  if (cfg.pool === "hard") pool = pool.filter((x) => { const c = state.cards[x.w]; return c && ((c.l || 0) > 0 || (c.qw || 0) > 0 || (c.r !== undefined && c.e < 2.3)); });
  if (cfg.words) { const ws = new Set(cfg.words); pool = pool.filter((x) => ws.has(x.w)); }
  if (pool.length < 4) {
    current = "quiz"; setTab("quiz"); renderQuizSetup();
    toast(cfg.pool === "hard" ? "Henüz zorlandığın kelime yok — önce biraz çalış!" : cfg.pool === "studied" ? "Önce birkaç kelime çalışmalısın" : "Bu seçimde yeterli kelime yok");
    return;
  }
  const types = cfg.type === "mix" ? ["en-tr", "tr-en", "syn", "blank"] : [cfg.type];
  const picked = shuffle(pool).slice(0, cfg.count);
  const questions = picked.map((x) => {
    let t = types[Math.floor(Math.random() * types.length)];
    if (t === "blank" && !blankable(x)) t = "en-tr";
    if (t === "syn" && !x.s) t = "en-tr";
    return makeQuestion(x, t);
  });
  quiz = { cfg, questions, idx: 0, correct: 0, wrong: [] };
  current = "quiz"; setTab("quiz");
  backHandler = () => { quiz = null; go("quiz"); };
  showQuestion();
}

function distractors(x, n, key) {
  const same = shuffle(WORDLIST.filter((y) => y.w !== x.w && y.p === x.p && y[key] !== x[key]));
  const other = shuffle(WORDLIST.filter((y) => y.w !== x.w && y.p !== x.p && y[key] !== x[key]));
  const out = [];
  for (const y of [...same, ...other]) { if (out.length >= n) break; if (!out.some((o) => o[key] === y[key])) out.push(y); }
  return out;
}

function makeQuestion(x, t) {
  const firstSyn = (x.s || "").split(",")[0].trim();
  if (t === "en-tr") {
    const opts = shuffle([x, ...distractors(x, 3, "t")]);
    return { x, t, prompt: esc(x.w), hint: "Türkçe anlamı hangisi?", opts: opts.map((o) => ({ label: o.t, ok: o.w === x.w })), speak: x.w };
  }
  if (t === "tr-en") {
    const opts = shuffle([x, ...distractors(x, 3, "w")]);
    return { x, t, prompt: esc(x.t), hint: "İngilizcesi hangisi?", opts: opts.map((o) => ({ label: o.w, ok: o.w === x.w })), small: true };
  }
  if (t === "syn") {
    const opts = shuffle([x, ...distractors(x, 3, "w")]);
    return { x, t, prompt: esc(x.w), hint: "Eş anlamlısı (en yakın anlamlısı) hangisi?", opts: opts.map((o) => ({ label: o.w === x.w ? firstSyn : (o.s || "").split(",")[0].trim() || o.w, ok: o.w === x.w })), speak: x.w };
  }
  // blank
  const re = wordRegex(x.w);
  const sentence = esc(x.e).replace(re, `<span class="blank">&nbsp;</span>`);
  const opts = shuffle([x, ...distractors(x, 3, "w")]);
  return { x, t, prompt: sentence, hint: "Boşluğa en uygun kelime hangisi?", opts: opts.map((o) => ({ label: o.w, ok: o.w === x.w })), sentence: true };
}

function showQuestion() {
  const q = quiz.questions[quiz.idx];
  setTitle(`Test ${quiz.idx + 1}/${quiz.questions.length}`, true);
  const pct = (quiz.idx / quiz.questions.length) * 100;
  view.innerHTML = `
    <div class="study-top"><span>✓ ${quiz.correct}</span><div class="progress"><i style="width:${pct}%"></i></div><span>${quiz.idx + 1}/${quiz.questions.length}</span></div>
    <div class="card">
      <div class="center"><span class="pos">${POS[q.x.p]}</span></div>
      <div class="q-prompt ${q.sentence ? "sentence" : ""}" style="${q.small ? "font-size:24px" : ""}">${q.prompt}</div>
      <div class="q-hint">${q.hint}</div>
    </div>
    <div class="options">${q.opts.map((o, i) => `<button class="option" data-i="${i}">${esc(o.label)}</button>`).join("")}</div>
    <div class="feedback" id="fb"></div>`;
  view.querySelectorAll(".option").forEach((b) => b.onclick = () => pick(+b.dataset.i));
}

function pick(i) {
  const q = quiz.questions[quiz.idx];
  const btns = view.querySelectorAll(".option");
  btns.forEach((b, j) => { b.disabled = true; if (q.opts[j].ok) b.classList.add("correct"); });
  const ok = q.opts[i].ok;
  const c = state.cards[q.x.w] || {};
  if (ok) { quiz.correct++; vibrate(10); }
  else {
    btns[i].classList.add("wrong"); vibrate([40, 40, 40]);
    quiz.wrong.push(q.x);
    c.qw = (c.qw || 0) + 1; state.cards[q.x.w] = c;
    // kelime çalışılmışsa tekrar zamanını öne çek
    if (c.r !== undefined) { c.d = Date.now(); c.i = Math.min(c.i, 1); }
  }
  save();
  const x = q.x;
  $("#fb").innerHTML = `
    <div class="card">
      <div class="row"><b style="font-size:18px">${esc(x.w)}</b><span class="pos">${POS_SHORT[x.p]}</span><span class="spacer"></span>
      <button class="speak" id="spk" aria-label="Dinle">${SPEAK_ICON}</button></div>
      <div style="margin-top:6px;font-weight:600">${esc(x.t)}</div>
      ${x.s ? `<div class="small muted" style="margin-top:4px">≈ ${esc(x.s)}</div>` : ""}
      ${x.e ? `<div class="small" style="margin-top:6px;font-style:italic">${highlight(x.e, x.w)}</div>` : ""}
    </div>
    <button class="btn primary" id="next">${quiz.idx + 1 < quiz.questions.length ? "Sonraki Soru" : "Sonucu Gör"}</button>`;
  $("#spk").onclick = () => speak(x.w);
  $("#next").onclick = () => { quiz.idx++; quiz.idx < quiz.questions.length ? showQuestion() : finishQuiz(); };
  $("#next").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function finishQuiz() {
  const q = quiz; backHandler = null;
  const n = q.questions.length, pct = Math.round((q.correct / n) * 100);
  setTitle("Test Sonucu");
  const msg = pct >= 90 ? "Mükemmel! 🏆" : pct >= 70 ? "Çok iyi! 👏" : pct >= 50 ? "Fena değil, devam! 💪" : "Biraz daha tekrar lazım 📚";
  view.innerHTML = `
    <div class="card center">
      <div class="score-big">%${pct}</div>
      <div><b>${q.correct}</b> / ${n} doğru</div>
      <div class="muted" style="margin-top:4px">${msg}</div>
    </div>
    ${q.wrong.length ? `<div class="section-title">Yanlış yaptıkların</div>
      ${q.wrong.map((x) => `<div class="card" style="padding:12px 14px;margin-bottom:8px"><b>${esc(x.w)}</b> <span class="muted">— ${esc(x.t)}</span></div>`).join("")}
      <button class="btn primary" id="retryWrong">Yanlışları Tekrar Sor</button><div style="height:10px"></div>` : ""}
    <button class="btn" id="again">Yeni Test</button>
    <div style="height:10px"></div>
    <button class="btn ghost" id="setup">Test Ayarları</button>`;
  if (q.wrong.length) $("#retryWrong").onclick = () => {
    const types = q.cfg.type === "mix" ? ["en-tr", "tr-en", "syn", "blank"] : [q.cfg.type];
    const questions = shuffle(q.wrong).map((x) => {
      let t = types[Math.floor(Math.random() * types.length)];
      if (t === "blank" && !blankable(x)) t = "en-tr";
      if (t === "syn" && !x.s) t = "en-tr";
      return makeQuestion(x, t);
    });
    quiz = { cfg: q.cfg, questions, idx: 0, correct: 0, wrong: [] };
    backHandler = () => { quiz = null; go("quiz"); };
    showQuestion();
  };
  $("#again").onclick = () => startQuiz(q.cfg);
  $("#setup").onclick = () => { quiz = null; go("quiz"); };
  quiz = null;
}

// ============ KELİME LİSTESİ ============
let listState = { q: "", cat: "all", status: "all", open: null, limit: 60 };
function renderList() {
  setTitle("Kelimeler");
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
      <span class="txt"><span class="w">${esc(x.w)} ${c?.star ? `<span class="star">★</span>` : ""}</span><span class="t">${esc(x.t)}</span></span>
      <span class="pos">${POS_SHORT[x.p] || x.p}</span></button>
    ${open ? `<div class="detail">
      ${x.s ? `<p><b>Eş anlamlı:</b> ${esc(x.s)}</p>` : ""}
      ${x.e ? `<p style="font-style:italic" class="muted">${highlight(x.e, x.w)}</p>` : ""}
      <p class="small muted">Durum: ${stLabel}${c && c.r !== undefined ? ` · sonraki tekrar: ${c.d <= Date.now() ? "şimdi" : new Date(c.d).toLocaleDateString("tr-TR")}` : ""}${c && (c.l || c.qw) ? ` · ${(c.l || 0) + (c.qw || 0)} hata` : ""}</p>
      <div class="actions">
        <button class="mini" data-act="speak">🔊 Dinle</button>
        <button class="mini ${c?.star ? "on" : ""}" data-act="star">${c?.star ? "★ Yıldızlı" : "☆ Yıldızla"}</button>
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
      <div class="setting"><div><div class="lbl">Günlük yeni kelime</div><div class="desc">Her gün eklenecek yeni kart sayısı</div></div>
        ${sel("newPerDay", [[5, 5], [10, 10], [15, 15], [20, 20], [30, 30], [50, 50]], s.newPerDay)}</div>
      <div class="setting"><div><div class="lbl">Kart yönü</div><div class="desc">Kartın ön yüzünde ne görünsün</div></div>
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
      <input class="input" id="nw" placeholder="İngilizce kelime (ör. alleviate)" autocapitalize="off" autocomplete="off">
      <input class="input" id="nt" placeholder="Türkçe anlamı (ör. hafifletmek)">
      <input class="input" id="ns" placeholder="Eş anlamlılar (isteğe bağlı, virgülle)">
      <input class="input" id="ne" placeholder="Örnek cümle (isteğe bağlı)">
      ${sel("np", Object.entries(POS), "v").replace("<select", '<select style="width:100%;margin-bottom:10px"')}
      <button class="btn primary" id="addBtn">Kelimeyi Ekle</button>
      ${state.custom.length ? `<p class="small muted" style="margin:10px 0 0">${state.custom.length} özel kelimen var (Kelimeler sekmesinden silebilirsin).</p>` : ""}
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
