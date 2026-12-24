/* Riepilogo a fine scheda: avatar, numeri di oggi e un andamento interessante nel tempo. Si condivide come immagine. */
const PESI_CURIOSI = [
  [1300, "un'auto", "auto"],
  [5000, "un elefante", "elefanti"],
  [40000, "un camion a pieno carico", "camion a pieno carico"]
];
/* «quanto 3 elefanti»: usa il paragone più grande che ci sta almeno una volta. */
function comeCosa(kg) {
  const q = PESI_CURIOSI.filter((x) => kg >= x[0]).pop();
  if (!q) return "";
  const n = Math.round(kg / q[0]);
  return n === 1 ? q[1] : n + " " + q[2];
}
function durTxt(ms) {
  const w = Math.round(ms / WEEK),
    y = Math.round(ms / (36.525 * 864e5)) / 10;
  if (y >= 2) return kgf(y) + " anni";
  return w >= 9 ? Math.round(ms / (30.4 * 864e5)) + " mesi" : w > 1 ? w + " settimane" : Math.max(1, Math.round(ms / 864e5)) + " giorni";
}
/* Al massimo 24 punti ben distribuiti, tenendo sempre il primo e l'ultimo. */
function pochi(p) {
  return p.length <= 24 ? p : Array.from({ length: 24 }, (_, i) => p[Math.round((i * (p.length - 1)) / 23)]);
}
/* Sceglie cosa raccontare: prima gli esercizi cresciuti (a rotazione tra i migliori tre), poi il volume della scheda, poi il totale. */
function doneStory(l, past) {
  const cand = [];
  (l.ex || []).forEach((e) => {
    const pts = [];
    past.forEach((q) =>
      (q.ex || []).forEach((z) => {
        const top = sameEx(z, e) && topSet(W(z.sets));
        if (top && num(top.kg) > 0) pts.push({ x: q.ts, y: num(top.kg) });
      })
    );
    const a = pts[0],
      b = pts[pts.length - 1];
    if (pts.length >= 3 && b.y > a.y)
      cand.push({
        g: b.y / a.y,
        t: `${e.nome}: +${kgf(b.y - a.y)} kg in ${durTxt(b.x - a.x)}`,
        sub: "Carico più alto di ogni allenamento",
        pts: pochi(pts)
      });
  });
  if (cand.length) {
    cand.sort((a, b) => b.g - a.g);
    return cand[past.length % Math.min(3, cand.length)];
  }
  const same = past.filter((q) => q.schedaId === l.schedaId).map((q) => ({ x: q.ts, y: Math.round(logVol(q)) }));
  if (same.length >= 3 && same[same.length - 1].y) {
    const d = Math.round(100 * (same[same.length - 1].y / (same[0].y || same[same.length - 1].y) - 1));
    return {
      t: d > 0 ? `«${l.schedaNome}»: +${d}% di volume dalla prima volta` : `«${l.schedaNome}», volta dopo volta`,
      sub: "Chili × ripetizioni di ogni allenamento",
      pts: pochi(same)
    };
  }
  return {
    t: past.length < 2 ? "Il primo allenamento è fatto!" : `Già ${past.length} allenamenti insieme`,
    sub: "Dopo tre volte con gli stessi esercizi qui vedrai i tuoi progressi.",
    pts: []
  };
}
function doneData(l) {
  const x = S.sessioni.find((q) => q.id === l.sid),
    past = LOG.filter((q) => q.ts <= l.ts).reverse(), // dal più vecchio
    tot = past.reduce((t, q) => t + logVol(q), 0),
    ws = wsOf(l.ts),
    prev = past.filter((q) => q.schedaId === l.schedaId && q.id !== l.id).pop(),
    vol = logVol(l),
    L = x ? sessLevel(x) : null;
  return {
    x: x || Object.assign({ tipo: "umano", obiettivo: "Ipertrofia" }, S.profile),
    st: L ? L.st : { p: 0.5 },
    liv: L ? L.label : "",
    f: l.forma || null, // [prima, dopo]
    n: past.length,
    vol: vol,
    serie: (l.ex || []).reduce((t, e) => t + W(e.sets).length, 0),
    diff: prev && logVol(prev) ? Math.round(100 * (vol / logVol(prev) - 1)) : null,
    sett: past.filter((q) => q.sid === l.sid && q.ts >= ws).length,
    prevSett: x ? Number(x.giorni) || 0 : 0,
    tot: tot,
    come: comeCosa(tot),
    story: doneStory(l, past)
  };
}
function doneTitle(l, r) {
  if ((l.prs || []).length) return l.prs.length === 1 ? "Nuovo record!" : l.prs.length + " nuovi record!";
  return l.boost ? "Settimana perfetta!" : "Scheda completata!";
}
function doneStats(l, r) {
  return [
    [l.durMin ? (l.durMin < 100 ? l.durMin + "′" : hm2(l.durMin)) : "—", "durata"],
    [r.vol >= 1000 ? tons(r.vol) + " t" : Math.round(r.vol) + " kg", "sollevati"],
    [r.serie, r.serie === 1 ? "serie" : "serie fatte"]
  ];
}
function doneSheet(k) {
  const l = LOG.find((q) => q.id === k.id);
  if (!l) return "";
  const r = doneData(l),
    s = r.story,
    su = r.f && Math.round(r.f[1]) > Math.round(r.f[0]);
  const week =
    r.prevSett > 0
      ? `<div class="row" style="margin-top:10px"><span class="meta grow" style="margin:0">Questa settimana ${Math.min(r.sett, r.prevSett)} su ${r.prevSett}</span><span class="auradots">${Array.from({ length: r.prevSett }, (_, i) => `<i class="${i < r.sett ? "on" : ""}"></i>`).join("")}</span></div>`
      : "";
  return sheetShell(
    doneTitle(l, r),
    `<p class="meta" style="margin:-4px 0 12px">${esc(l.schedaNome)} · ${fdl(l.ts)} · allenamento n. ${r.n}</p>
    <div class="avstage avdone">${avatarSVG(r.x.tipo, Object.assign({ anim: "train" }, r.st), r.x)}</div>
    ${r.liv ? `<div class="row" style="margin-top:12px"><div class="lvl grow">${esc(r.liv)}</div>${r.f ? `<div class="meta" style="font-weight:600">Forma ${su ? `${Math.round(r.f[0])} → ` : ""}${Math.round(r.f[1])}</div>` : ""}</div>` : ""}
    ${week}
    <div class="grid3" style="margin-top:14px">${doneStats(l, r)
      .map((q) => statTile(q[0], q[1]))
      .join("")}</div>
    ${r.diff !== null && r.diff > 0 ? `<p class="rectxt">Il ${r.diff}% di volume in più rispetto all'ultima volta con questa scheda.</p>` : ""}
    ${(l.prs || []).length ? `<div class="meta" style="margin:16px 0 2px;font-weight:600">Record di oggi 🏆</div>${l.prs.map((q) => `<div class="prrow"><b>${esc(q.nome)}</b><span>${esc(q.tipo)} · ${esc(q.val)}</span></div>`).join("")}` : ""}
    <div class="donestory"><b>${esc(s.t)}</b><span class="meta">${esc(s.sub)}</span>${s.pts.length > 1 ? lineChart(s.pts, s.t) : ""}</div>
    ${r.tot >= 1000 ? `<p class="meta" style="margin:12px 0 0">In tutto hai sollevato ${tons(r.tot)} tonnellate${r.come ? `: più o meno quanto ${r.come}` : ""}.</p>` : ""}`,
    `${CLOUD ? "" : `<button class="btn wide" style="margin-top:16px" data-act="img-share">Condividi come immagine</button>`}
    <button class="btn primary wide" style="margin-top:10px" data-act="close-sheet">${k.fresh ? "Ottimo!" : "Chiudi"}</button>`
  );
}
SHEETS.fatto = { html: doneSheet };
function openDone(id, fresh) {
  sheet = { kind: "fatto", id: id, fresh: !!fresh };
  render();
  const l = LOG.find((q) => q.id === id);
  if (l) prepImg("gymtrack-allenamento.png", () => donePng(l));
}
ACT["done"] = function (d) {
  openDone(d.id);
};
async function donePng(l) {
  const r = doneData(l),
    s = r.story,
    { cv, c, T, acc, X, Y } = await imgBase(),
    A = await svgImg(avatarSVG(r.x.tipo, Object.assign({ mov: r.x.mov }, r.st), r.x), 640);
  c.fillStyle = "#e4eaf4";
  c.fillRect(0, 230, X, 640);
  c.fillStyle = acc;
  c.fillRect(0, 230, X, 10);
  T(doneTitle(l, r), 60, 126, 100, "#fff", "left", true);
  T(`${l.schedaNome} · ${fdl(l.ts)} · allenamento n. ${r.n}`, 60, 188, 32, "#aeb9cc");
  c.drawImage(A, 330 - A.width / 2, 236);
  doneStats(l, r).forEach((q, i) => {
    T(q[0], 660, 372 + i * 150, 104, "#10151f", "left", "num", 360);
    T(q[1], 660, 412 + i * 150, 30, "#4d5a6e");
  });
  if (r.liv) T(r.liv, 660, 812, 44, "#10151f", "left", true, 360);
  T(s.t, 60, 940, 40, "#fff");
  if (s.pts.length > 1) {
    const ys = s.pts.map((q) => q.y),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      t0 = s.pts[0].x,
      t1 = s.pts[s.pts.length - 1].x,
      px = (v) => 75 + ((v - t0) / (t1 - t0 || 1)) * 930,
      py = (v) => 1190 - ((v - y0) / (y1 - y0 || 1)) * 150;
    c.beginPath();
    s.pts.forEach((q, i) => (i ? c.lineTo(px(q.x), py(q.y)) : c.moveTo(px(q.x), py(q.y))));
    c.lineWidth = 8;
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = "#ffc93c";
    c.stroke();
    s.pts.forEach((q, i) => {
      c.beginPath();
      c.arc(px(q.x), py(q.y), i === s.pts.length - 1 ? 15 : 7, 0, 7);
      c.fillStyle = i === s.pts.length - 1 ? "#fff" : "#ffc93c";
      c.fill();
    });
    T(`${kgf(ys[0])} kg`, 60, 1244, 30, "#aeb9cc");
    T(`${kgf(ys[ys.length - 1])} kg`, X - 60, 1244, 30, "#fff", "right");
  } else T(s.sub, 60, 996, 30, "#aeb9cc");
  T("GymTrack", 60, 1312, 40, "#aeb9cc", "left", true);
  if (r.tot >= 1000) T(`${tons(r.tot)} t in tutto${r.come ? `, quanto ${r.come}` : ""}`, X - 60, 1310, 30, "#aeb9cc", "right", false, 700);
  return imgBlob(cv);
}
