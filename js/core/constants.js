/* Costanti: chiavi di salvataggio, gruppi muscolari, obiettivi, attrezzi, parametri degli avatar. */
var LS = "gymtrack.v2",
  WEEK = 7 * 864e5;
var GR = ["Petto", "Schiena", "Spalle", "Bicipiti", "Tricipiti", "Gambe", "Glutei", "Addome", "Polpacci", "Altro"];
var OBJ = ["Ipertrofia", "Forza", "Dimagrimento", "Mantenimento", "Ricomposizione"];
var EQ = {
  Petto: [
    "Panca piana con bilanciere",
    "Panca inclinata con bilanciere",
    "Panca con manubri",
    "Chest press",
    "Pec deck",
    "Croci ai cavi",
    "Parallele per dip"
  ],
  Schiena: ["Lat machine", "Pulley basso", "Rematore con bilanciere", "Macchina row", "Sbarra per trazioni", "T-bar", "Rack per stacchi"],
  Spalle: ["Shoulder press", "Manubri", "Cavi per alzate", "Reverse pec deck", "Multipower"],
  Bicipiti: ["Bilanciere EZ", "Panca Scott", "Curl ai cavi", "Manubri curl"],
  Tricipiti: ["Push down ai cavi", "Macchina per tricipiti", "Panca piana con bilanciere EZ", "Corda per cavi"],
  Gambe: [
    "Leg press",
    "Leg extension",
    "Leg curl",
    "Hack squat",
    "Multipower per gambe",
    "Rack per squat",
    "Macchina adduttori",
    "Macchina abduttori"
  ],
  Glutei: ["Hip thrust", "Glute machine", "Cavi per kickback"],
  Polpacci: ["Calf in piedi", "Calf seduto"],
  Addome: ["Crunch machine", "Cavi per crunch", "Panca addominali", "Sbarra per gambe alzate"]
};
var CLOUD = !!window.claude;
/* Testo mostrato per ogni obiettivo (l'aspetto dell'avatar sta in OB, js/avatar/draw.js). */
var OBJP = {
  Ipertrofia: { txt: "Ipertrofia: l'avatar parte magro ed esile e mette massa, con spalle, petto e braccia sempre più grossi." },
  Forza: { txt: "Forza: l'avatar parte debole e diventa compatto e potente, fino alla cintura da powerlifter." },
  Dimagrimento: { txt: "Dimagrimento: l'avatar parte in sovrappeso e si asciuga fino a essere snello e definito." },
  Mantenimento: { txt: "Mantenimento: l'avatar parte fuori allenamento e arriva a un fisico sano ed equilibrato, con tanto di medaglia." },
  Ricomposizione: { txt: "Ricomposizione: l'avatar parte morbido e senza tono e perde grasso mettendo muscolo." }
};
var AV = {
  umano: "Uomo",
  donna: "Donna",
  ninja: "Ninja",
  samurai: "Samurai",
  oni: "Oni",
  strega: "Strega",
  vampiro: "Vampiro",
  pugile: "Pugile",
  kitsune: "Volpe",
  mecha: "Mecha",
  slime: "Slime",
  alieno: "Alieno",
  lupo: "Lupo",
  gorilla: "Gorilla",
  animale: "Orso",
  leone: "Leone",
  toro: "Toro",
  gatto: "Gatto",
  cane: "Cane"
};
var AVK = Object.keys(AV);
/* Mascotte della dieta (sessione.masc), disegnate in MB (js/avatar/draw.js). */
var MASC = { avocado: "Avocado", broccolo: "Broccolo", uovo: "Uovo", banana: "Banana", carota: "Carota", mela: "Mela" };
/* Movimenti dell'avatar animato (sessione.mov). */
var MOV = { curl: "Curl", panca: "Panca piana", squat: "Squat", stacchi: "Stacchi da terra", corsa: "Tapis roulant" };
