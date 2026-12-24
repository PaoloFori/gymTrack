/* Riepilogo di fine sessione: prima e dopo, numeri, miglioramenti; si condivide come immagine. */
function recapData(x) {
  const logs = LOG.filter((l) => l.sid === x.id),
    F = x.finale || {},
    fine = x.chiuseTs || endOf(x),
    n = Math.max(logs.length, x.fatti || 0),
    prev = Math.max(1, Math.round((x.giorni * (fine - x.start)) / WEEK));
  let kg = 0,
    min = 0,
    rec = 0;
  const es = {};
  /* LOG va dal più recente al più vecchio: qui serve l'ordine del tempo */
  logs
    .slice()
    .reverse()
    .forEach((l) => {
      min += Number(l.durMin) || 0;
      rec += (l.prs || []).length;
      (l.ex || []).forEach((e) => {
        kg += exVol(e.sets);
        const top = topSet(W(e.sets)),
          k = exKey(e),
          v = top ? num(top.kg) : 0;
        if (!k || !v) return;
        const o = es[k] || (es[k] = { nome: e.nome, da: v, a: v });
        o.a = Math.max(o.a, v);
      });
    });
  const su = Object.keys(es)
    .map((k) => es[k])
    .filter((o) => o.a > o.da)
    .sort((a, b) => b.a / b.da - a.a / a.da)
    .slice(0, 3);
  return {
    n: n,
    prev: prev,
    pct: Math.min(100, Math.round((100 * n) / prev)),
    kg: kg,
    min: min,
    rec: rec,
    su: su,
    perf: logs.length ? progress(x, fine).perf : 0,
    P: Math.round(F.P || 0),
    fat: F.fat || 0,
    fine: fine,
    liv: livello({ P: F.P || 0, fat: F.fat || 0 }, x.obiettivo),
    ini: levels(x.obiettivo)[0].n,
    st: { p: F.p || 0, fat: F.fat || 0, aura: F.aura || 0 }
  };
}
function recapTitle(r) {
  return r.P >= 60 ? "Missione compiuta!" : r.P >= 35 ? "Bel lavoro!" : "Sessione conclusa";
}
function recapTxt(r) {
  if (r.P >= 85) return "Hai centrato l'obiettivo. Più di così era difficile chiedere.";
  if (r.P >= 60) return "L'obiettivo era a un passo. La costanza si vede.";
  if (r.P >= 35) return "Una buona base: la prossima sessione può partire da qui.";
  if (r.fat > 0.3) return "Questa volta la vita si è messa in mezzo. La prossima sessione riparte da zero: scegli pure meno allenamenti a settimana.";
  return "Ogni allenamento fatto conta. Per la prossima prova un numero di allenamenti che riesci a tenere ogni settimana.";
}
const hm2 = (m) => (m < 60 ? m + " min" : Math.round(m / 60) + " h");
/* Numeri da mostrare, senza quelli vuoti (una sessione importata come passata ha solo il totale). */
function recapStats(r) {
  return [
    [r.n + "/" + r.prev, "allenamenti"],
    r.kg ? [tons(r.kg), "t sollevate"] : null,
    r.min ? [hm2(r.min), "in palestra"] : null,
    r.perf ? [r.perf, r.perf === 1 ? "settimana perfetta" : "settimane perfette"] : null,
    r.rec ? [r.rec, "record"] : null,
    [r.pct + "%", "aderenza"]
  ].filter(Boolean);
}
function recapSheet(k) {
  const x = S.sessioni.find((q) => q.id === k.id);
  if (!x) return "";
  const r = recapData(x),
    d = dietOf(x),
    ini = avatarSVG(x.tipo, { p: 0 }, x),
    fin = avatarSVG(x.tipo, Object.assign({ anim: "train" }, r.st), x);
  return sheetShell(
    recapTitle(r),
    `<p class="meta" style="margin:-4px 0 12px">${esc(x.nome)} · ${esc(x.obiettivo)} · ${fd(x.start)} – ${fd(r.fine)}</p>
    <div class="recav"><figure>${ini}<figcaption>${esc(r.ini)}<small>all'inizio</small></figcaption></figure><span aria-hidden="true">›</span><figure class="fin">${fin}<figcaption>${esc(r.liv)}<small>forma ${r.P} su 100</small></figcaption></figure></div>
    <p class="rectxt">${recapTxt(r)}</p>
    <div class="grid3">${recapStats(r)
      .map((s) => statTile(s[0], s[1]))
      .join("")}</div>
    ${r.su.length ? `<div class="meta" style="margin:16px 0 2px;font-weight:600">I miglioramenti più grandi</div>${r.su.map((o) => `<div class="prrow"><b>${esc(o.nome)}</b><span>${kgf(o.da)} → ${kgf(o.a)} kg</span></div>`).join("")}` : ""}
    ${d ? `<p class="meta" style="margin:12px 0 0">Con la dieta «${esc(d.nome)}».</p>` : ""}`,
    `${CLOUD ? "" : `<button class="btn wide" style="margin-top:16px" data-act="img-share">Condividi come immagine</button>`}
    <div class="grid2" style="margin-top:10px"><button class="btn" data-act="close-sheet">Chiudi</button>${attiva() ? `<button class="btn primary" data-act="open-sess" data-id="${attiva().id}">Sessione in corso</button>` : '<button class="btn primary" data-act="new-sess">Nuova sessione</button>'}</div>`
  );
}
SHEETS.riep = { html: recapSheet };
ACT["recap"] = function (d) {
  openRecap(d.id);
};
function openRecap(id) {
  sheet = { kind: "riep", id: id };
  render();
  const x = S.sessioni.find((q) => q.id === id);
  if (x) prepImg("gymtrack-riepilogo.png", () => recapPng(x));
}
/* ---------- immagini da condividere (riepilogo di sessione e di fine scheda) ----------
   Si preparano appena si apre la finestra: su iPhone la condivisione deve partire subito dopo il tocco. */
let shareImg = null;
function prepImg(nome, make) {
  const cur = (shareImg = { nome: nome, make: make, blob: null });
  if (CLOUD) return;
  make().then(
    (b) => {
      cur.blob = b;
    },
    () => {}
  );
}
/* Tela 1080×1350 con sfondo scuro. T(testo, x, y, corpo, colore, allineamento, titolo? («num» = senza maiuscole), larghezza massima). */
async function imgBase() {
  const cv = document.createElement("canvas"),
    c = cv.getContext("2d"),
    X = 1080,
    Y = 1350,
    acc = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#2b4fe0";
  cv.width = X;
  cv.height = Y;
  try {
    await Promise.all([document.fonts.load('700 80px "Barlow Condensed"'), document.fonts.load('600 30px "Public Sans"')]);
  } catch (e) {}
  c.fillStyle = "#10151f";
  c.fillRect(0, 0, X, Y);
  const T = (t, px, py, size, col, al, disp, max) => {
    c.font = disp ? `700 ${size}px "Barlow Condensed","Arial Narrow",sans-serif` : `600 ${size}px "Public Sans",system-ui,sans-serif`;
    c.fillStyle = col;
    c.textAlign = al || "left";
    c.fillText(disp && disp !== "num" ? String(t).toUpperCase() : t, px, py, max || X - 120);
  };
  return { cv, c, T, acc, X, Y };
}
function imgBlob(cv) {
  return new Promise((ok, ko) => cv.toBlob((b) => (b ? ok(b) : ko(new Error("immagine non creata"))), "image/png"));
}
function svgImg(svg, h) {
  return new Promise((ok, ko) => {
    const vb = /viewBox="([^"]+)"/.exec(svg)[1].split(" ").map(Number),
      im = new Image();
    im.onload = () => ok(im);
    im.onerror = ko;
    im.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(svg.replace("<svg ", `<svg width="${Math.round((h * vb[2]) / vb[3])}" height="${h}" `));
  });
}
async function recapPng(x) {
  const r = recapData(x),
    { cv, c, T, acc, X } = await imgBase(),
    A = await svgImg(avatarSVG(x.tipo, { p: 0 }, x), 430),
    Z = await svgImg(avatarSVG(x.tipo, Object.assign({ mov: x.mov }, r.st), x), 700);
  c.fillStyle = "#e4eaf4";
  c.fillRect(0, 250, X, 720);
  c.fillStyle = acc;
  c.fillRect(0, 250, X, 10);
  T(recapTitle(r), 60, 130, 104, "#fff", "left", true);
  T(`${x.nome} · ${x.obiettivo} · ${fd(x.start)} – ${fd(r.fine)}`, 60, 196, 32, "#aeb9cc");
  c.drawImage(A, 60, 444);
  c.drawImage(Z, 690 - Z.width / 2, 212);
  T(r.ini, 60 + A.width / 2, 932, 40, "#10151f", "center", true, 330);
  T(r.liv, 690, 938, 58, "#10151f", "center", true, 560);
  const st = recapStats(r).slice(0, 3),
    w = (X - 120) / st.length;
  st.forEach((s, i) => {
    T(s[0], 60 + w * i, 1085, 96, "#fff", "left", true, w - 24);
    T(s[1], 60 + w * i, 1130, 30, "#aeb9cc", "left", false, w - 24);
  });
  c.fillStyle = "#2a3344";
  c.fillRect(60, 1168, X - 120, 2);
  if (r.su[0]) T(`${r.su[0].nome}: da ${kgf(r.su[0].da)} a ${kgf(r.su[0].a)} kg`, 60, 1232, 38, "#fff");
  T("GymTrack", 60, 1300, 40, "#aeb9cc", "left", true);
  T(`Forma ${r.P} su 100`, X - 60, 1300, 32, "#aeb9cc", "right");
  return imgBlob(cv);
}
ACT["img-share"] = function () {
  const q = shareImg;
  if (!q) return;
  const send = (blob) => {
    const f = new File([blob], q.nome, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f] }).catch(() => {});
      return;
    }
    const u = URL.createObjectURL(blob),
      l = document.createElement("a");
    l.href = u;
    l.download = f.name;
    document.body.appendChild(l);
    l.click();
    l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
    toast("Immagine scaricata");
  };
  if (q.blob) send(q.blob);
  else q.make().then(send, () => toast("Immagine non riuscita, riprova"));
};
