// Dosyadan toplu kelime alma: Word (.docx), Excel (.xlsx), PDF, CSV, TXT ve yapıştırılan metin.
// Her şey telefonun içinde okunur; dosya hiçbir yere gönderilmez.
"use strict";
const Importer = (() => {
  // ---------- Dosya okuma: her biçimi satır/hücre listesine çevir ----------
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = () => rej(new Error(src + " yüklenemedi"));
      document.head.appendChild(s);
    });
  }
  async function unzip(buf, filter) {
    if (!window.fflate) await loadScript("vendor/fflate.min.js");
    return window.fflate.unzipSync(new Uint8Array(buf), { filter: (f) => filter(f.name) });
  }
  const dec = (u8) => new TextDecoder("utf-8").decode(u8);
  const xml = (str) => new DOMParser().parseFromString(str, "application/xml");
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const S = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

  // Word: paragraflar satır, tablolar satır/hücre olur
  async function readDocx(buf) {
    const files = await unzip(buf, (n) => n === "word/document.xml");
    if (!files["word/document.xml"]) throw new Error("Word dosyası okunamadı");
    const doc = xml(dec(files["word/document.xml"]));
    const body = doc.getElementsByTagNameNS(W, "body")[0];
    const rows = [];
    const paraText = (p) => {
      let out = "";
      const walk = (n) => {
        for (const c of n.childNodes) {
          if (c.nodeType !== 1) continue;
          if (c.namespaceURI === W && c.localName === "t") out += c.textContent;
          else if (c.namespaceURI === W && c.localName === "tab") out += "\t";
          else if (c.namespaceURI === W && (c.localName === "br" || c.localName === "cr")) out += "\n";
          else walk(c);
        }
      };
      walk(p); return out;
    };
    const visit = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType !== 1 || c.namespaceURI !== W) continue;
        if (c.localName === "p") paraText(c).split("\n").forEach((l) => rows.push(l.split("\t")));
        else if (c.localName === "tbl") {
          for (const tr of c.getElementsByTagNameNS(W, "tr")) {
            const cells = [];
            for (const tc of tr.childNodes) {
              if (tc.nodeType === 1 && tc.localName === "tc") cells.push([...tc.getElementsByTagNameNS(W, "p")].map(paraText).join(" "));
            }
            rows.push(cells);
          }
        } else if (c.localName === "sdt" || c.localName === "sdtContent" || c.localName === "customXml") visit(c);
      }
    };
    visit(body);
    return rows;
  }

  // Excel: tüm sayfaların satırları
  async function readXlsx(buf) {
    const files = await unzip(buf, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
    const shared = [];
    if (files["xl/sharedStrings.xml"]) {
      const d = xml(dec(files["xl/sharedStrings.xml"]));
      for (const si of d.getElementsByTagNameNS(S, "si")) shared.push([...si.getElementsByTagNameNS(S, "t")].map((t) => t.textContent).join(""));
    }
    const sheets = Object.keys(files).filter((n) => n.includes("worksheets")).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
    if (!sheets.length) throw new Error("Excel dosyası okunamadı");
    const colIdx = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    const rows = [];
    for (const name of sheets) {
      const d = xml(dec(files[name]));
      for (const r of d.getElementsByTagNameNS(S, "row")) {
        const cells = [];
        for (const c of r.getElementsByTagNameNS(S, "c")) {
          const t = c.getAttribute("t");
          let v = "";
          if (t === "s") v = shared[+(c.getElementsByTagNameNS(S, "v")[0]?.textContent || 0)] || "";
          else if (t === "inlineStr") v = [...c.getElementsByTagNameNS(S, "t")].map((x) => x.textContent).join("");
          else v = c.getElementsByTagNameNS(S, "v")[0]?.textContent || "";
          const i = c.getAttribute("r") ? colIdx(c.getAttribute("r")) : cells.length;
          while (cells.length < i) cells.push("");
          cells[i] = v;
        }
        rows.push(cells);
      }
    }
    return rows;
  }

  // PDF: metni satırlara böl; aralarında büyük boşluk olan parçalar ayrı hücre olur
  async function readPdf(buf, onProgress) {
    const pdfjs = await import(new URL("vendor/pdf.min.mjs", location.href).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("vendor/pdf.worker.min.mjs", location.href).href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    const rows = [];
    for (let pn = 1; pn <= doc.numPages; pn++) {
      onProgress && onProgress(pn, doc.numPages);
      const page = await doc.getPage(pn);
      const tc = await page.getTextContent();
      const lines = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 10;
        let line = lines.find((l) => Math.abs(l.y - y) < h * 0.5);
        if (!line) { line = { y, h, items: [] }; lines.push(line); }
        line.items.push({ x, w: it.width, s: it.str, h });
      }
      lines.sort((a, b) => b.y - a.y);
      for (const l of lines) {
        l.items.sort((a, b) => a.x - b.x);
        const cells = [""];
        let end = null;
        for (const it of l.items) {
          if (end !== null) {
            const gap = it.x - end;
            if (gap > it.h * 1.5) cells.push("");
            else if (gap > it.h * 0.15 && !/\s$/.test(cells[cells.length - 1])) cells[cells.length - 1] += " ";
          }
          cells[cells.length - 1] += it.s;
          end = it.x + it.w;
        }
        rows.push(cells);
      }
    }
    return rows;
  }

  // CSV: ; veya , ile ayrılmış, tırnaklı alanları destekler
  function readCsv(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const semi = lines.filter((l) => l.includes(";")).length, tab = lines.filter((l) => l.includes("\t")).length;
    const delim = tab > lines.length / 2 ? "\t" : semi > lines.length / 2 ? ";" : ",";
    return lines.map((line) => {
      const out = []; let cur = "", q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"') q = true;
        else if (ch === delim) { out.push(cur); cur = ""; }
        else cur += ch;
      }
      out.push(cur); return out;
    });
  }
  const readText = (text) => text.split(/\r?\n/).map((l) => l.split("\t"));

  async function readFile(file, onProgress) {
    const name = file.name.toLowerCase();
    const ext = name.split(".").pop();
    if (ext === "doc") throw new Error("Eski .doc biçimi desteklenmiyor. Word'de 'Farklı Kaydet → .docx' yapıp tekrar dene.");
    if (ext === "xls") throw new Error("Eski .xls biçimi desteklenmiyor. Excel'de 'Farklı Kaydet → .xlsx' yapıp tekrar dene.");
    if (ext === "docx") return readDocx(await file.arrayBuffer());
    if (ext === "xlsx") return readXlsx(await file.arrayBuffer());
    if (ext === "pdf") return readPdf(await file.arrayBuffer(), onProgress);
    if (ext === "csv") return readCsv(await file.text());
    if (ext === "txt" || file.type.startsWith("text/")) return readText(await file.text());
    throw new Error("Bu dosya türü desteklenmiyor. Word (.docx), Excel (.xlsx), PDF, CSV veya TXT seç.");
  }

  // ---------- Satırları kelime + anlama ayrıştırma ----------
  const TR = /[çğıöşüÇĞİÖŞÜâîû]/;
  const POSMAP = {
    v: "v", verb: "v", fiil: "v", n: "n", noun: "n", isim: "n", adj: "adj", adjective: "adj", "sıfat": "adj", sifat: "adj",
    adv: "adv", adverb: "adv", zarf: "adv", phr: "phr", "phrasal verb": "phr", phrasal: "phr", "phr v": "phr", "phr. v": "phr",
    conj: "conj", conjunction: "conj", "bağlaç": "conj", baglac: "conj", prep: "conj", preposition: "conj", "edat": "conj",
  };
  const POSRE = /[([]\s*(v|n|adj|adv|phr\.?\s*v|phr|phrasal verb|conj|prep|verb|noun|adjective|adverb|fiil|isim|sıfat|zarf|bağlaç|edat)\.?\s*[)\]]/i;
  const HEAD = new Set(["kelime", "kelimeler", "word", "words", "english", "ingilizce", "vocabulary", "term", "terim", "türkçe", "anlam", "anlamı", "meaning", "no", "sıra"]);

  // Başlık/açıklama satırlarını kelime sanmamak için
  const TRWORD = /\b(kelime\w*|liste\w*|ünite|unite|bölüm|bolum|sayfa|ders\w*|ek|ve|ile|bu|şu|için|icin|soru\w*|cevap\w*|sınav\w*|sinav\w*|konu\w*|yds|yökdil|yokdil|ydt|toefl|ielts)\b/i;
  const ENHEAD = /\b(unit|chapter|page|lesson|vocabulary|word list|exercise|test|part|section)\b/i;
  const posKey = (s) => s.toLowerCase().replace(/[()[\].]/g, " ").replace(/\s+/g, " ").trim();
  const isEnglish = (s) => !!s && /^[A-Za-z][A-Za-z'’\-\/ .]*$/.test(s) && !TR.test(s) && s.split(/\s+/).length <= 5;
  // Türkçe görünümlü mü? (Türkçe harf ya da -mek/-mak ile biten fiil)
  const looksTurkish = (s) => TR.test(s) || /\b\w+m[ae]k\b/.test(s) || /\w+(lik|lık|luk|lük|siz|sız|suz|süz|ci|cı|cu|cü)\b/.test(s);
  const isSentence = (s) => s.split(/\s+/).length >= 5 && /[.!?]["”']?$/.test(s) && !TR.test(s);
  function cleanWord(s) {
    s = s.replace(POSRE, " ").replace(/^\s*\d+\s*[.)\-:]?\s+/, "").replace(/[.,;:*•·]+$/, "").replace(/^[•·*\-–—]\s*/, "").replace(/\s+/g, " ").trim();
    return /^[A-Z]{2,4}$/.test(s) ? s : s.toLowerCase();
  }
  const cleanMeaning = (s) => s.replace(POSRE, " ").replace(/^[\s\-–—:=>]+/, "").replace(/\s+/g, " ").replace(/[;.]+$/, "").trim();

  // Tek hücrelik satırı "kelime – anlam" olarak böl
  function splitLine(line) {
    const pos = line.match(POSRE);
    let l = line.replace(/^\s*(?:\d+\s*[.)\-]\s*|[•·*]\s*)/, "");
    if (pos) l = l.replace(POSRE, " — ");
    const pats = [
      /^(.+?)\s+[-–—]+\s+(.+)$/,      // abandon - terk etmek
      /^(.+?)\s*[:=>]+\s*(.+)$/,       // abandon: terk etmek
      /^(.+?)\s*[–—]+\s*(.+)$/,        // abandon—terk etmek
      /^(.+?)\s{2,}(.+)$/,             // abandon    terk etmek
      /^([A-Za-z][A-Za-z'’ ]*?)-(.+)$/, // abandon-terk etmek
    ];
    for (const re of pats) {
      const m = l.match(re);
      if (!m) continue;
      let [a, b] = [m[1].trim(), m[2].trim()];
      if ((isEnglish(a) && !looksTurkish(a)) || (isEnglish(b) && looksTurkish(a))) return { cells: [a, b], pos: pos ? POSMAP[posKey(pos[1])] : null };
    }
    // "abandon terk etmek": İngilizce baş + Türkçe karakterli kuyruk
    const m = l.match(/^([A-Za-z][A-Za-z'’\-]*(?: [A-Za-z][A-Za-z'’\-]*){0,2}?)\s+(\S*[çğıöşüÇĞİÖŞÜ].*)$/);
    if (m && m[2].split(/\s+/).length <= 5 && !/[.!?]$/.test(m[2].trim())) return { cells: [m[1], m[2]], pos: pos ? POSMAP[posKey(pos[1])] : null };
    return { cells: [l.trim()], pos: pos ? POSMAP[posKey(pos[1])] : null };
  }

  function guessPos(w, t) {
    if (w.includes(" ")) return "phr";
    const first = (t.split(/[,;]/)[0] || "").trim();
    if (/m[ae]k$/.test(first)) return "v";
    if (/\b(ly)$/.test(w)) return "adv";
    if (/(ous|ful|ive|ible|able|ic|al|ent|ant|less)$/.test(w)) return "adj";
    return "n";
  }

  function rowToEntries(cells) {
    cells = cells.map((c) => String(c ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
    while (cells.length && /^\d+[.)]?$/.test(cells[0])) cells.shift();
    if (!cells.length) return [];
    // yan yana iki sütunlu listeler: kelime | anlam | kelime | anlam
    if (cells.length >= 4 && cells.length % 2 === 0 &&
      cells.every((c, i) => (i % 2 === 0 ? isEnglish(c) : !isSentence(c))) &&
      cells.some((c, i) => i % 2 === 1 && TR.test(c)) && !cells.some((c, i) => i % 2 === 0 && TR.test(c))) {
      const out = [];
      for (let i = 0; i < cells.length; i += 2) out.push(...rowToEntries([cells[i], cells[i + 1]]));
      return out;
    }
    let pos = null;
    if (cells.length > 2) cells = cells.filter((c) => { const k = posKey(c); if (POSMAP[k]) { pos = POSMAP[k]; return false; } return true; });
    if (cells.length === 1) { const sp = splitLine(cells[0]); cells = sp.cells; pos = pos || sp.pos; }
    let [a, b = "", ...rest] = cells;
    const pm = a.match(POSRE) || b.match(POSRE);
    if (pm) pos = pos || POSMAP[posKey(pm[1])] || null;
    if (b && (!isEnglish(cleanWord(a)) || looksTurkish(a)) && isEnglish(cleanWord(b)) && !looksTurkish(b)) [a, b] = [b, a];
    const w = cleanWord(a);
    if (!isEnglish(w) || w.replace(/[^A-Za-z]/g, "").length < 2 || HEAD.has(w.toLowerCase())) return [];
    if (HEAD.has(cleanMeaning(b).toLowerCase())) return [];
    if (TRWORD.test(w) || (ENHEAD.test(w) && (w.includes(" ") || /\d/.test(b)))) return [];
    // anlam yerine Türkçe bir cümle gelmişse (açıklama satırı) alma
    if (b && b.split(/\s+/).length >= 4 && /[.!?:]$/.test(b.trim()) && looksTurkish(b)) return [];
    if (cleanMeaning(b).split(/\s+/).length > 10) return [];
    let t = cleanMeaning(b), s = "", e = "";
    if (isSentence(t)) { e = t; t = ""; }
    for (const r of rest) {
      if (!e && isSentence(r)) e = r;
      else if (!TR.test(r) && r.split(/\s+/).length <= 8) s = s ? `${s}, ${r}` : r;
      else if (!t) t = cleanMeaning(r);
    }
    return [{ w, t, s, e, p: pos || guessPos(w, t) }];
  }

  function parse(rows) {
    const seen = new Set(), out = [];
    for (const r of rows) for (const ent of rowToEntries(r)) {
      const k = ent.w.toLowerCase();
      if (seen.has(k)) { const prev = out.find((x) => x.w.toLowerCase() === k); if (prev && !prev.t && ent.t) prev.t = ent.t; continue; }
      seen.add(k); out.push(ent);
    }
    return out;
  }

  return { readFile, readText, parse, rowToEntries };
})();
if (typeof module !== "undefined") module.exports = Importer;
