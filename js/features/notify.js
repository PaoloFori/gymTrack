/* Avviso per gli allenamenti saltati (si attiva dal Profilo).
   Non c'è un server che lo invii: parte dall'app, quindi arriva solo se è aperta o appena passata in secondo piano
   (su iPhone solo se è aggiunta alla Home). Se l'app si apre in ritardo lo manda solo se è scaduto da meno di 30 minuti. */

var NDEF = {
  train: { on: false, at: "18:00" }
};
function notifCfg() {
  var c = S.notif && typeof S.notif === "object" ? S.notif : (S.notif = {});
  Object.keys(NDEF).forEach((k) => (c[k] = Object.assign({}, NDEF[k], c[k] || {})));
  delete c.water; // promemoria di acqua e pasti: rimossi
  delete c.meals;
  if (!c.sent || typeof c.sent !== "object") c.sent = {};
  return c;
}
function trainMsg() {
  var a = attiva();
  if (!a || a.start > Date.now()) return "";
  var g = progress(a);
  if (g.over) return "";
  var last = LOG.filter((l) => l.sid === a.id).reduce((m, l) => Math.max(m, l.ts), 0),
    t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  if (last >= t0.getTime()) return ""; // oggi ti sei già allenato
  var exp = Math.round((g.thisT * todayI()) / 7),
    gap = Math.floor((Date.now() - (last || a.start)) / 86400000);
  if (g.thisC < exp)
    return `Stai saltando troppi allenamenti: questa settimana ne hai fatti ${g.thisC} su ${g.thisT} e a oggi dovresti essere a ${exp}. Oggi è il momento di allenarti!`;
  if (gap >= 3) return `Sono ${gap} giorni che non ti alleni. Un allenamento oggi ti rimette in carreggiata!`;
  return "";
}
function notifTick() {
  try {
    if (typeof S === "undefined" || notifState() !== "granted") return;
    var c = notifCfg(),
      dn = new Date(),
      nm = dn.getHours() * 60 + dn.getMinutes(),
      changed = false;
    if (c.day !== dn.toDateString()) {
      c.day = dn.toDateString();
      c.sent = {};
      changed = true;
    }
    /* slots = minuti; manda l'ultimo scaduto (se recente) e segna come fatti tutti quelli passati */
    var fire = (id, slots, send) => {
      var due = -1;
      slots.forEach((m, i) => {
        if (m <= nm && !c.sent[id + i]) due = i;
      });
      if (due < 0) return;
      slots.forEach((m, i) => {
        if (m <= nm) c.sent[id + i] = 1;
      });
      changed = true;
      if (nm - slots[due] <= 30) send(due);
    };
    if (c.train.on)
      fire("t", [hm(c.train.at)], () => {
        var msg = trainMsg();
        if (msg) notify("💪 Allenamento", msg, "gymtrack-train");
      });
    if (changed) saveApp();
  } catch (e) {}
}
function notifStart() {
  setInterval(notifTick, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) notifTick();
  });
  notifTick();
  /* tiene aggiornato «Adesso / Prossimo» nel piano della dieta mentre l'app è aperta */
  setInterval(() => {
    var ae = document.activeElement;
    if (document.hidden || sheet || !/^(home|dietad)$/.test(view.name) || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) return;
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }, 60000);
}

/* ---- interfaccia ---- */
const nChip = (k, on, label) =>
  `<button class="eq" data-act="n-tog" data-k="${k}" aria-pressed="${on}"><span>${on ? "✓" : "+"}</span> ${label}</button>`;
function notifTrainCard() {
  var t = notifCfg().train;
  return `<div class="meta" style="margin:14px 0 6px;font-weight:600">Allenamenti saltati</div><div class="eqs" style="margin-bottom:8px">${nChip("train", t.on, "Avvisami se sono indietro")}</div>${
    t.on
      ? `<div class="field"><label for="n-at">Controlla ogni giorno alle</label><input id="n-at" type="time" data-n="train.at" value="${t.at}"></div><p class="hint" style="margin:0">Ti avviso se in questa settimana hai fatto meno allenamenti del previsto, o se sono passati 3 giorni senza allenarti. Non ti disturbo se oggi ti sei già allenato.</p>`
      : ""
  }`;
}
ACT["n-tog"] = function (d) {
  var o = notifCfg()[d.k];
  o.on = !o.on;
  if (o.on) askNotif();
  saveApp();
  render();
};
HOOKS.change.push(function (t) {
  if (t.dataset.n === undefined) return;
  var p = t.dataset.n.split("."),
    c = notifCfg(),
    v = t.value;
  if (!/^\d{1,2}:\d{2}$/.test(v)) return true;
  c[p[0]][p[1]] = v;
  c.sent = {};
  saveApp();
  render();
  return true;
});
