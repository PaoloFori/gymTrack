/* Guida: tasto «?» di ogni schermata (HELP) e benvenuto alla prima apertura (WELCOME).
   HELP[vista] = { t: titolo, r: [[voce, spiegazione], …] }. Se cambia una schermata, aggiorna anche qui. */
const AURA_TXT =
  "Ogni settimana in cui fai tutti gli allenamenti previsti vale un boost. Se ne salti qualcuno ne perdi uno, se non ti alleni mai si azzera. Sblocca fascia (1), cintura (3), mantello (5) e corona (7).";
const FORMA_TXT = "Va da 0 a 100 e dice quanto l'avatar è vicino all'obiettivo. Ogni allenamento la alza, ogni allenamento saltato la abbassa.";
const HELP = {
  home: {
    t: "Home",
    r: [
      ["Il tuo campione", "È l'avatar della sessione in corso. Toccalo per aprire sessione e dieta, o per collegare una dieta."],
      ["Forma", FORMA_TXT],
      ["Aura", AURA_TXT],
      ["Mascotte", "Compare quando colleghi una dieta alla sessione e cresce col passare delle settimane."],
      ["Calendario", "Segna i giorni in cui hai fatto allenamento."],
      ["Profilo", "Tocca il riquadro in alto per dati personali, notifiche e backup."]
    ]
  },
  sessioni: {
    t: "Sessioni",
    r: [
      ["Cos'è una sessione", "Un periodo di allenamento da 1 a 12 mesi con un obiettivo, le sue schede e il suo avatar. Ne hai una alla volta."],
      ["Quando finisce", "La chiudi, vedi il riepilogo e l'avatar resta nello storico. Poi ne inizi un'altra con un avatar nuovo."],
      [
        "Carica JSON",
        "Serve per portare qui una scheda che hai già, in PDF o su carta: l'app ti dà il testo da copiare in un assistente IA, che la converte."
      ],
      ["Storico", "Tocca una sessione passata per rivedere schede, allenamenti e riepilogo."]
    ]
  },
  corrente: {
    t: "La sessione in corso",
    r: [
      ["Schede", "Una per ogni allenamento della settimana. Le scrivi tu o le fai creare all'IA. Con «Inizia» parte l'allenamento."],
      ["Forma", FORMA_TXT],
      ["Aura", AURA_TXT],
      [
        "Movimento e avatar",
        "Sotto l'avatar scegli l'esercizio che fa. Con «Cambia avatar» cambi personaggio e mascotte, senza perdere i progressi."
      ],
      ["Chiudere la sessione", "A fine periodo, o prima se vuoi. Vedrai il riepilogo di tutto quello che hai fatto."]
    ]
  },
  sess: {
    t: "Sessione passata",
    r: [
      ["Avatar finale", "È com'era l'avatar quando hai chiuso la sessione."],
      ["Riepilogo", "Prima e dopo, numeri e miglioramenti. Puoi anche condividerlo come immagine."],
      ["Grafico 📈", "Accanto a ogni esercizio, mostra come sono cambiati i carichi nel tempo."]
    ]
  },
  scheda: {
    t: "La scheda",
    r: [
      ["Serie × ripetizioni", "«3 × 8» vuol dire 3 serie da 8 ripetizioni. «rec» è la pausa tra una serie e l'altra."],
      ["Ultima volta", "I carichi che hai usato nell'ultimo allenamento."],
      ["Superset", "Due esercizi di fila senza pausa: la freccia ↓ indica che si lega a quello dopo."],
      ["Modifica", "Per aggiungere, spostare o togliere esercizi, e per duplicare la scheda."]
    ]
  },
  workout: {
    t: "Durante l'allenamento",
    r: [
      ["Come si procede", "Tocca un esercizio, fai le serie e segnale come fatte. Alla fine premi «Fine scheda»: salva e mostra il riepilogo."],
      ["Colori", "Un esercizio completato ha la spunta. Se l'hai iniziato, vedi quante serie hai fatto."],
      ["Schermo acceso", "Tieni l'app aperta: se il telefono va in stand by o passi a un'altra app, l'avviso di fine recupero può non arrivare."],
      ["Se esci per sbaglio", "L'allenamento resta salvato: riapri l'app e continui da dove eri."]
    ]
  },
  wex: {
    t: "L'esercizio",
    r: [
      ["Kg e ripetizioni", "Trovi già i valori dell'ultima volta. Cambiali prima di segnare la serie."],
      ["Spunta ✓", "Segna la serie come fatta e fa partire il recupero. Non si può annullare."],
      ["R", "È una serie di riscaldamento: non conta per volume e record."],
      ["Nota", "Scrivi quello che ti serve ricordare, per esempio l'altezza del sedile. La ritrovi la volta dopo."]
    ]
  },
  dieta: {
    t: "Dieta",
    r: [
      [
        "Creare una dieta",
        "Hai già un piano? L'app ti dà il testo da copiare in un assistente IA, che lo converte. Puoi anche fartene proporre uno o copiarne uno che hai già."
      ],
      ["Collegarla a una sessione", "Dalla Home, toccando l'avatar. Così compare la mascotte. Una dieta può anche stare da sola."],
      ["Diete passate", "Quelle non più in uso restano qui e le puoi riprendere."]
    ]
  },
  dietad: {
    t: "La tua dieta",
    r: [
      ["Piano", "Cosa mangiare giorno per giorno. Oggi è già aperto, con il pasto di adesso o il prossimo in evidenza."],
      ["Spesa", "Tutto quello che serve per la settimana, diviso per reparto. Tocca una voce quando l'hai presa."],
      ["Quantità", "I grammi sono a crudo, come nel piano di partenza."]
    ]
  },
  analisi: {
    t: "Analisi",
    r: [
      ["Cosa guardi", "In alto scegli se vedere tutto o una sola sessione."],
      ["Volume", "Chili × ripetizioni, sommati su tutte le serie. Dice quanto lavoro hai fatto."],
      ["Aderenza", "Allenamenti fatti rispetto a quelli previsti."],
      ["Record", "Il miglior carico, massimale stimato o volume per ogni esercizio. Il massimale è un calcolo, non una prova."],
      ["Peso", "Aggiungi il tuo peso quando vuoi per vederne l'andamento."]
    ]
  },
  profilo: {
    t: "Profilo",
    r: [
      ["Dati personali", "Altezza e peso servono per l'aspetto dell'avatar."],
      ["Notifiche", "Avvisano a fine recupero. Su iPhone funzionano solo se hai aggiunto l'app alla Home."],
      [
        "Backup",
        "I dati sono solo su questo telefono. Salva ogni tanto il file su Drive o iCloud: se cambi telefono o cancelli i dati del browser, ti serve per recuperarli."
      ]
    ]
  }
};
function helpBtn() {
  return HELP[view.name] ? '<button class="qm" data-act="help" aria-label="Come funziona questa schermata">?</button>' : "";
}
function helpSheet(k) {
  const H = HELP[k.v];
  return sheetShell(
    esc(H.t),
    `<dl class="help">${H.r.map((x) => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl>`,
    `<div class="grid2"><button class="btn" data-act="welcome">Rivedi il benvenuto</button><button class="btn primary" data-act="close-sheet">Ho capito</button></div>`
  );
}
SHEETS.help = { html: helpSheet };
ACT["help"] = function () {
  sheet = { kind: "help", v: view.name };
  render();
};

/* ---------- benvenuto ---------- */
const WCTX = { obiettivo: "Ipertrofia", altezza: 175, peso: 72 };
const WELCOME = [
  {
    t: "Questo è GymTrack",
    p: "Segni i tuoi allenamenti e il tuo avatar cresce con te. Funziona anche senza rete, e i dati restano sul tuo telefono.",
    img: () => avatarSVG("umano", { p: 0.8, aura: 2, anim: "train" }, Object.assign({ mov: "curl" }, WCTX))
  },
  {
    t: "La sessione è la tua missione",
    p: "Scegli un obiettivo e quanto dura, da 1 a 12 mesi. Poi aggiungi le schede: le tue, oppure fatte con l'aiuto dell'IA.",
    img: () => `<div class="welrow">${[0, 0.5, 1].map((p) => avatarSVG("donna", { p: p }, WCTX)).join("")}</div>`
  },
  {
    t: "Ogni allenamento conta",
    p: "Completi una scheda e l'avatar migliora. Se fai tutti gli allenamenti della settimana guadagni aura. Se ne salti, torna indietro.",
    img: () => avatarSVG("lupo", { p: 0.9, aura: 5, anim: "train" }, Object.assign({ mov: "stacchi" }, WCTX))
  },
  {
    t: "E la dieta, se vuoi",
    p: "Hai il piano dei pasti e la lista della spesa. Se la colleghi alla sessione arriva una mascotte che si allena con te. Per qualsiasi dubbio, tocca il «?» in alto.",
    img: () =>
      avatarSVG(
        "umano",
        { p: 0.6, aura: 1, anim: "diet" },
        Object.assign({ mov: "squat", masc: "avocado", start: 0, mesi: 2, dietMs: 5 * WEEK }, WCTX)
      )
  }
];
function welcomeSheet(k) {
  const w = WELCOME[k.i],
    last = k.i === WELCOME.length - 1;
  return `<div class="scrim"><div class="sheet wel" role="dialog" aria-modal="true" aria-label="Benvenuto">
    <div class="avstage">${w.img()}</div>
    <h2>${w.t}</h2><p>${w.p}</p>
    <div class="weldots" role="img" aria-label="Passo ${k.i + 1} di ${WELCOME.length}">${WELCOME.map((_, i) => `<i class="${i === k.i ? "on" : ""}"></i>`).join("")}</div>
    <button class="btn primary wide" data-act="${last ? "wel-start" : "wel-next"}">${last ? (attiva() ? "Ho capito" : "Crea la prima sessione") : "Avanti"}</button>
    <button class="btn wide welskip" data-act="wel-end">${last ? "Prima do un'occhiata" : "Salta"}</button>
  </div></div>`;
}
SHEETS.welcome = { html: welcomeSheet };
function welcomeDone() {
  sheet = null;
  if (!S.visto) {
    S.visto = true;
    saveApp();
  }
}
/* Solo se l'app è davvero vuota: chi ha già dati non lo vede. */
function welcomeMaybe() {
  if (S.visto || sheet || session || S.sessioni.length || S.diete.length || LOG.length || S.profile.nome) return;
  sheet = { kind: "welcome", i: 0 };
  render();
}
ACT["welcome"] = function () {
  sheet = { kind: "welcome", i: 0 };
  render();
};
ACT["wel-next"] = function () {
  sheet.i = Math.min(sheet.i + 1, WELCOME.length - 1);
  render();
};
ACT["wel-end"] = function () {
  welcomeDone();
  render();
};
ACT["wel-start"] = function () {
  welcomeDone();
  if (attiva()) render();
  else act("new-sess", {});
};
