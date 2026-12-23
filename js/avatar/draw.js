/* Disegno SVG degli avatar, in stile anime: contorni a inchiostro, ombre piatte, capelli a ciocche.
   Un solo scheletro per tutti i personaggi; cambiano testa (headHuman, headBeast, headMecha, headSlime), tavolozza (PAL) e proporzioni (SP).
   Il corpo si interpola tra inizio (p=0) e obiettivo perfetto (p=1): muscolo M e grasso F, vedi OB. L'abbigliamento cambia con l'evoluzione (stage 0-4).
   Il movimento (MOVE: curl, panca, squat, stacchi, corsa) nasce da poche funzioni del tempo u in [0,1) (lift, dep, floorK), campionate in SMIL da G(), samp() e partA().
   Coordinate: figura centrata in x=0, piedi a y=400. Tutto e' chiuso in questa funzione; fuori si usa solo avatarSVG(). */
var AVATAR = (function () {
  var U = 0,
    RIM = null,
    T0 = 0.35,
    ANIM = false,
    DUR = 3.8,
    NS = 24,
    MOVE = "curl",
    INK = "#241a30",
    CX = 150;
  var lerp = (a, b, t) => a + (b - a) * t,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    f = (v) => (+v).toFixed(1);
  var hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  var mix = (a, b, t) => {
    var A = hex(a),
      B = hex(b);
    return (
      "#" +
      A.map((v, i) =>
        Math.round(lerp(v, B[i], t))
          .toString(16)
          .padStart(2, "0")
      ).join("")
    );
  };
  var tone = (b, k) => ({ b: b, d: mix(b, "#4a2358", k || 0.27), l: mix(b, "#ffffff", 0.42), k: mix(b, "#3a1440", 0.55) });
  /* spline: punto = [x, y, 1 se spigolo] */
  function sp(P, open, t) {
    var n = P.length,
      k = t || 0.17,
      d = "M" + f(P[0][0]) + " " + f(P[0][1]),
      g = (i) => (open ? P[clamp(i, 0, n - 1)] : P[(i + n) % n]);
    for (var i = 0; i < (open ? n - 1 : n); i++) {
      var a = g(i - 1),
        b = g(i),
        c = g(i + 1),
        e = g(i + 2),
        s1 = b[2] ? 0 : k,
        s2 = c[2] ? 0 : k;
      d +=
        "C" +
        [b[0] + (c[0] - a[0]) * s1, b[1] + (c[1] - a[1]) * s1, c[0] - (e[0] - b[0]) * s2, c[1] - (e[1] - b[1]) * s2, c[0], c[1]].map(f).join(" ");
    }
    return d + (open ? "" : "Z");
  }
  var mir = (R) =>
    R.concat(
      R.slice()
        .reverse()
        .filter((p) => Math.abs(p[0]) > 0.01)
        .map((p) => [-p[0], p[1], p[2]])
    );
  var P = (d, a) => `<path d="${d}" ${a}/>`;
  var num = "(-?[\\d.]+)",
    reQ = new RegExp("^M" + num + " " + num + " Q" + num + " " + num + " " + num + " " + num + "$");
  /* segno di pennino: sottile agli estremi, pieno al centro */
  function pen(m, w) {
    var x0 = m[0],
      y0 = m[1],
      cx = m[2],
      cy = m[3],
      x1 = m[4],
      y1 = m[5],
      L = Math.hypot(x1 - x0, y1 - y0) || 1,
      nx = (-(y1 - y0) / L) * w,
      ny = ((x1 - x0) / L) * w;
    return `M${f(x0)} ${f(y0)} Q${f(cx + nx)} ${f(cy + ny)} ${f(x1)} ${f(y1)} Q${f(cx - nx)} ${f(cy - ny)} ${f(x0)} ${f(y0)}Z`;
  }
  function line(d, c, w, o) {
    var op = o === undefined ? 1 : +o;
    if (op < 0.04) return "";
    if (c && c !== INK && (w || 1.8) < 2.2) {
      var seg = d.split(/(?=M)/).map((x) => x.trim()),
        ms = seg.map((x) => reQ.exec(x));
      if (ms.every(Boolean))
        return P(ms.map((m) => pen(m.slice(1).map(Number), (w || 1.8) * 1.05)).join(""), `fill="${c}" opacity="${op.toFixed(2)}"`);
    }
    return P(
      d,
      `fill="none" stroke="${c || INK}" stroke-width="${w || 1.8}" stroke-linecap="round" stroke-linejoin="round" opacity="${op.toFixed(2)}"`
    );
  }
  function part(d, c, o) {
    o = o || {};
    var id = "v" + ++U;
    return (
      `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${RIM && !o.nr ? mix(c.b, RIM, 0.6) : c.d}"/><g clip-path="url(#${id})">${RIM && !o.nr ? `<path d="${d}" fill="${c.d}" transform="translate(-1.7 -0.7)"/>` : ""}<path d="${d}" fill="${c.b}" transform="translate(${o.sx === undefined ? -4 : o.sx} ${o.sy === undefined ? -2 : o.sy})"/>${o.in || ""}</g>` +
      (o.ns ? "" : P(o.line || d, `fill="none" stroke="${INK}" stroke-width="${o.w || 2.5}" stroke-linejoin="round" stroke-linecap="round"`))
    );
  }
  var an = (attr, v, dur, bg, ex) =>
    `<animate attributeName="${attr}" values="${v.join(";")}" dur="${dur}s" begin="${bg || 0}s" repeatCount="indefinite" ${ex || ""}/>`;
  var anT = (type, v, dur, bg, ex) =>
    `<animateTransform attributeName="transform" type="${type}" values="${v.join(";")}" dur="${dur}s" begin="${bg || 0}s" repeatCount="indefinite" ${ex || ""}/>`;
  /* ---------- movimento: tutto nasce da «lift», la salita del manubrio (0 giu', 1 su) ---------- */
  var ss = (x) => {
    x = clamp(x, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  };
  function lift(u) {
    u = ((u % 1) + 1) % 1;
    return u < 0.27 ? ss(u / 0.27) : u < 0.35 ? 1 : u < 0.76 ? 1 - ss((u - 0.35) / 0.41) : 0;
  }
  /* discesa e risalita con carico (panca, squat): giu' controllato, su deciso */
  function dep(u) {
    u = ((u % 1) + 1) % 1;
    return u < 0.42 ? ss(u / 0.42) : u < 0.48 ? 1 : u < 0.78 ? 1 - ss((u - 0.48) / 0.3) : 0;
  }
  var lean = (u) => (MOVE === "curl" ? lift(u) - lift(u + 0.5) : MOVE === "corsa" ? 0.9 * Math.sin(2 * Math.PI * (u + 0.1)) : 0),
    breath = (u) => (MOVE === "corsa" ? 0 : Math.sin(u * (MOVE === "curl" ? 4 : 2) * Math.PI - 0.6));
  /* stacco: 1 con il bilanciere a terra, 0 in piedi; le ginocchia partono prima del busto */
  function floorK(u) {
    u = ((u % 1) + 1) % 1;
    return u < 0.1 ? 1 : u < 0.44 ? 1 - ss((u - 0.1) / 0.34) : u < 0.56 ? 0 : u < 0.92 ? ss((u - 0.56) / 0.36) : 1;
  }
  /* inclinazione del busto in avanti = accorciamento visto di fronte */
  var LN = (u) => (MOVE === "squat" ? 0.17 * dep(u) : MOVE === "stacchi" ? 0.52 * Math.pow(floorK(u - 0.015), 0.85) : 0);
  var DROP = 60,
    VY = (u) =>
      MOVE === "squat" ? DROP * dep(u) : MOVE === "stacchi" ? 52 * floorK(u) : MOVE === "corsa" ? -4.5 + 4.5 * Math.cos(4 * Math.PI * (u - 0.14)) : 0;
  /* curva periodica attraverso n chiavi equidistanti */
  function key(K, u) {
    var n = K.length,
      x = (((u % 1) + 1) % 1) * n,
      i = Math.floor(x),
      t = x - i,
      a = K[(i + n - 1) % n],
      b = K[i % n],
      c = K[(i + 1) % n],
      e = K[(i + 2) % n];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
  }
  var samp = (fn) => {
    var v = [];
    for (var i = 0; i <= NS; i++) v.push(fn(i / NS));
    return v;
  };
  /* gruppo mosso da fn(u); fermo in T0 se l'animazione e' spenta */
  var G = (type, fn, x) => `<g transform="${type}(${fn(ANIM ? 0 : T0)})">${ANIM ? anT(type, samp(fn), DUR) : ""}${x}</g>`;
  /* come part(), ma con il contorno che cambia forma nel tempo */
  function partA(fn, c, o) {
    o = o || {};
    if (!ANIM || o.still) return part(fn(ANIM ? 0 : T0), c, o);
    var id = "m" + ++U,
      use = (a) => `<use href="#${id}" ${a}/>`;
    return (
      `<defs><path id="${id}" d="${fn(0)}">${an("d", samp(fn), DUR)}</path><clipPath id="${id}c">${use("")}</clipPath></defs>` +
      use(`fill="${c.d}"`) +
      `<g clip-path="url(#${id}c)">${use(`fill="${c.b}" transform="translate(${o.sx === undefined ? -4 : o.sx} -2)"`)}${o.in || ""}</g>` +
      use(`fill="none" stroke="${INK}" stroke-width="${o.w || 2.5}" stroke-linejoin="round" stroke-linecap="round"`)
    );
  }
  var rot = (k, lag, x, y, inner) => G("rotate", (u) => (k * lean(u - lag)).toFixed(2) + " " + f(x) + " " + f(y), inner);
  var wave = (k, ph, x, y, inner, n) =>
    G("rotate", (u) => (k * Math.sin((u * (n || 2) - ph) * 2 * Math.PI)).toFixed(2) + " " + f(x) + " " + f(y), inner);
  var PAL = {
    umano: { s: "#f6c9a8", hair: "#5b3327", hl: "#d98a56", eye: "#2f9a78" },
    vampiro: { s: "#e4dcec", hair: "#1f1a2b", hl: "#6d5f94", eye: "#e02a48" },
    pugile: { s: "#c98d62", hair: "#2a1d1a", hl: "#6b4a3c", eye: "#5a3a22" },
    slime: { s: "#4fd3cf", p: "#b4f5ee", dk: "#1c8f9c", eye: "#1c3f6b" },
    ninja: { s: "#eec09c", hair: "#26324a", hl: "#5e7bb0", eye: "#8a5be0" },
    samurai: { s: "#ecb98f", hair: "#23222e", hl: "#66688c", eye: "#a8622a" },
    oni: { s: "#d9584a", hair: "#f2ede4", hl: "#ffffff", eye: "#ffc21f" },
    strega: { s: "#fbd9c4", hair: "#8d74d6", hl: "#d3c4ff", eye: "#d9569b" },
    kitsune: { s: "#fde0cd", hair: "#f1eef8", hl: "#ffffff", eye: "#d9762b" },
    mecha: { s: "#cfd8e6", p: "#7f8da6", dk: "#3c4760", eye: "#27e0ff" },
    donna: { s: "#f9d0b3", hair: "#a8324e", hl: "#ef7f92", eye: "#1f9d86" },
    lupo: { s: "#8393ad", p: "#e9eef6", dk: "#48546b", eye: "#f2b632" },
    gorilla: { s: "#474c60", p: "#a4a8b8", dk: "#2b2e3d", eye: "#d9792b" },
    animale: { s: "#a4683d", p: "#efd0a6", dk: "#5f3a21", eye: "#4c8a3f" },
    leone: { s: "#eeb552", p: "#fdeabf", dk: "#a14f1c", eye: "#2f8f6b" },
    toro: { s: "#7d5342", p: "#e3c9b0", dk: "#40281f", eye: "#d8452f" },
    gatto: { s: "#f2a057", p: "#fff1df", dk: "#b8601f", eye: "#4fae4a" },
    cane: { s: "#dca36a", p: "#fdeed4", dk: "#8b5630", eye: "#5a8fd6" },
    alieno: { s: "#86dd77", p: "#c9f6b9", dk: "#3a8f55", eye: "#c04be8" }
  };
  var SP = {
    umano: {},
    vampiro: { sw: 0.98 },
    pugile: { sw: 1.04, aw: 1.06 },
    slime: { sw: 0.96, ww: 1.1 },
    ninja: { sw: 0.97 },
    samurai: { sw: 1.02 },
    oni: { sw: 1.08, aw: 1.1 },
    strega: { fem: 1, aw: 0.82, sw: 0.84 },
    kitsune: { fem: 1, aw: 0.84, sw: 0.86 },
    mecha: { sw: 1.08, aw: 1.08 },
    donna: { fem: 1, aw: 0.84, sw: 0.86 },
    lupo: {},
    gorilla: { sw: 1.1, aw: 1.22 },
    animale: { sw: 1.05, aw: 1.08, ww: 1.1 },
    leone: { sw: 1.03 },
    toro: { sw: 1.1, aw: 1.12 },
    gatto: { sw: 0.92, aw: 0.88 },
    cane: { sw: 0.97, aw: 0.95 },
    alieno: { sw: 0.88, aw: 0.82, ww: 0.88 }
  };
  /* da p=0 a p=1: muscolo m0→m1, grasso f0→f1 */
  var OB = {
    Ipertrofia: { m0: 0.02, m1: 1, f0: 0.05, f1: 0, c: "#e8412f", c2: "#ffc93c" },
    Forza: { m0: 0.12, m1: 0.96, f0: 0.22, f1: 0.2, c: "#f0940f", c2: "#2a2a36" },
    Dimagrimento: { m0: 0.06, m1: 0.52, f0: 0.95, f1: 0, c: "#0fae9f", c2: "#ffffff" },
    Mantenimento: { m0: 0.12, m1: 0.62, f0: 0.4, f1: 0.02, c: "#35a852", c2: "#ffffff" },
    Ricomposizione: { m0: 0.06, m1: 0.8, f0: 0.62, f1: 0, c: "#7c4df0", c2: "#ffc93c" }
  };

  /* ---------- occhi anime ---------- */
  function eye(x, y, d, w, h, col, A, skin, male) {
    var fi = A.fierce,
      ti = A.tired,
      id = "e" + ++U,
      g = "g" + U;
    h = h * (1 - 0.22 * fi - 0.3 * ti);
    var ix = x - d * w * 0.86,
      iy = y + 0.8 + 2 * fi,
      ox = x + d * w * 1.02,
      oy = y - 1.6 - 1.4 * fi + 2.6 * ti,
      ty = y - h * 0.98 + ti * 2;
    var c1x = x - d * w * 0.62,
      c1y = ty + 1.6 + fi * 2.4,
      c2x = x + d * w * 0.52,
      c2y = ty - 0.8;
    var top = `M${f(ix)} ${f(iy)} C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(ox)} ${f(oy)}`;
    var white = top + ` C${f(x + d * w * 0.78)} ${f(y + h * 0.72)} ${f(x - d * w * 0.42)} ${f(y + h * 0.84)} ${f(ix)} ${f(iy)}Z`;
    var th = male ? 2.5 : 3.1;
    /* palpebra piena, piu' spessa verso l'esterno */
    var lid = `M${f(ix - d * 0.6)} ${f(iy + 0.6)} C${f(c1x)} ${f(c1y - th * 0.7)} ${f(c2x)} ${f(c2y - th)} ${f(ox + d * (male ? 1.6 : 3.4))} ${f(oy - (male ? 0.6 : 2.6))} L${f(ox - d * 0.2)} ${f(oy + 2.2)} C${f(c2x)} ${f(c2y + 1)} ${f(c1x)} ${f(c1y + 0.6)} ${f(ix - d * 0.6)} ${f(iy + 0.6)}Z`;
    var irx = w * (male ? 0.58 : 0.64),
      iry = h * 0.92,
      cy = y - h * 0.05,
      cxx = x - d * 0.5;
    var iris = `<ellipse cx="${f(cxx)}" cy="${f(cy)}" rx="${f(irx)}" ry="${f(iry)}" fill="url(#${g})" stroke="${mix(col, "#120a24", 0.82)}" stroke-width="1.2"/><path d="M${f(cxx - irx * 0.72)} ${f(cy + iry * 0.36)} Q${f(cxx)} ${f(cy + iry * 1.25)} ${f(cxx + irx * 0.72)} ${f(cy + iry * 0.36)} Q${f(cxx)} ${f(cy + iry * 0.75)} ${f(cxx - irx * 0.72)} ${f(cy + iry * 0.36)}Z" fill="${mix(col, "#ffffff", 0.65)}" opacity=".85"/><ellipse cx="${f(cxx)}" cy="${f(cy)}" rx="${f(irx * 0.4)}" ry="${f(iry * 0.44)}" fill="#160c26"/><ellipse cx="${f(cxx - irx * 0.36)}" cy="${f(cy - iry * 0.36)}" rx="${f(irx * 0.38)}" ry="${f(iry * 0.25)}" fill="#fff"/><circle cx="${f(cxx + irx * 0.42)}" cy="${f(cy + iry * 0.36)}" r="${f(irx * 0.18)}" fill="#fff"/>`;
    var o =
      `<defs><clipPath id="${id}"><path d="${white}"/></clipPath><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset=".12" stop-color="${mix(col, "#120a24", 0.75)}"/><stop offset=".62" stop-color="${col}"/><stop offset="1" stop-color="${mix(col, "#ffffff", 0.4)}"/></linearGradient></defs>` +
      `<path d="${white}" fill="#fff"/><g clip-path="url(#${id})">${G("translate", (u) => f(-1.5 * lean(u - 0.03)) + " " + f(-0.5 * Math.abs(lean(u))), iris)}<path d="${top} l0 2.4 C${f(c2x)} ${f(c2y + 3.6)} ${f(c1x)} ${f(c1y + 3.4)} ${f(ix)} ${f(iy + 2)}Z" fill="#2a1c48" opacity=".3"/></g>` +
      P(lid, `fill="${INK}"`) +
      line(
        `M${f(x + d * w * 0.86)} ${f(y + h * 0.42)} Q${f(x + d * w * 0.3)} ${f(y + h * 0.86)} ${f(x - d * w * 0.2)} ${f(y + h * 0.72)}`,
        skin.k,
        1.2,
        0.9
      ) +
      line(
        `M${f(x - d * w * 0.55)} ${f(ty - 1.6 + fi * 2)} Q${f(x + d * w * 0.3)} ${f(ty - 4.6)} ${f(x + d * w * 0.98)} ${f(oy - 3.6)}`,
        skin.k,
        1.1,
        0.6
      ) +
      (ti > 0.4
        ? line(`M${f(x - d * w * 0.6)} ${f(y + h + 2.4)} Q${f(x)} ${f(y + h + 4)} ${f(x + d * w * 0.6)} ${f(y + h + 1.6)}`, skin.k, 1.2, 0.6)
        : "");
    if (ANIM)
      o += `<g opacity="0"><animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;0.9;0.915;0.94;0.96;1" dur="4.7s" repeatCount="indefinite"/><path d="${white}" fill="${skin.b}" stroke="${skin.b}" stroke-width="3.4"/><path d="${lid}" fill="${skin.b}"/>${line(`M${f(ix)} ${f(y + 1.6)} Q${f(x)} ${f(y + h * 0.75)} ${f(ox + d)} ${f(y)}`, INK, 2.4)}</g>`;
    return o;
  }
  function brow(x, y, d, w, A, c, th) {
    var fi = A.fierce,
      sa = A.sadk,
      t = th || 2.8,
      x0 = x - d * w * 0.95,
      y0 = y + 4.4 * fi - 3.5 * sa,
      x1 = x + d * w * 1.25,
      y1 = y - 1.8 * fi + 3 * sa + 0.8,
      mx = x + d * w * 0.45,
      my = Math.min(y0, y1) - 0.8 - fi;
    return P(
      `M${f(x0)} ${f(y0 - t * 0.55)} Q${f(mx)} ${f(my - t * 0.6)} ${f(x1)} ${f(y1)} Q${f(mx)} ${f(my + t * 0.75)} ${f(x0 + d * 0.6)} ${f(y0 + t * 0.6)}Z`,
      `fill="${c}" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"`
    );
  }
  function mouth(y, A, w, k) {
    if (A.sad) return line(`M${-w} ${y + 1.8} Q0 ${y - 2.6} ${w} ${y + 1.8}`, INK, 2);
    if (A.stage >= 4)
      return `<path d="M${-w * 1.25} ${y - 1.4} Q0 ${y + 0.6} ${w * 1.35} ${y - 2.4} Q${w * 0.9} ${y + 7} 0 ${y + 7} Q${-w * 0.9} ${y + 6.4} ${-w * 1.25} ${y - 1.4}Z" fill="#7a1f35" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M${-w * 0.98} ${y - 0.4} Q0 ${y + 1.4} ${w * 1.05} ${y - 1.1} L${w * 0.86} ${y + 1.7} Q0 ${y + 3.3} ${-w * 0.78} ${y + 2}Z" fill="#fff"/>`;
    if (A.stage >= 2) return line(`M${-w * 0.9} ${y} Q${w * 0.2} ${y + 2.6} ${w * 1.1} ${y - 1.8}`, INK, 2);
    if (A.tired > 0.4) return line(`M${-w * 0.7} ${y + 0.6} Q${-w * 0.2} ${y - 1.2} ${w * 0.2} ${y + 0.4} T${w * 0.8} ${y}`, INK, 1.8);
    return line(`M${-w * 0.8} ${y} Q0 ${y + 2.4} ${w * 0.8} ${y}`, INK, 1.8);
  }
  var spark = (x, y, r, c) =>
    `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z" fill="${c}"/>`;
  var blush = (A, x, y) => [-1, 1].map((d) => `<ellipse cx="${d * x}" cy="${y}" rx="5" ry="2.6" fill="#ff6f86" opacity=".32"/>`).join("");
  function band(A, y0, hw, c) {
    if (A.stage < 2 && !A.aura) return ""; // la fascia arriva con la terza evoluzione o con il primo boost
    var d = `M${-hw} ${y0 + 1} Q0 ${y0 - 9} ${hw} ${y0 + 1} L${hw - 0.4} ${y0 + 8} Q0 ${y0 - 1.5} ${-hw + 0.4} ${y0 + 8}Z`;
    return part(d, tone(c), { w: 2, sx: -5, sy: -1 });
  }

  /* ---------- teste ---------- */
  function lerpPts(a, b, t) {
    return a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t), p[2]]);
  }
  function lerpPts(a, b, t) {
    return a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t), p[2]]);
  }
  /* ciocca: base larga in (x0,y0)-(x1,y1), punta in (tx,ty) */
  var lock = (x0, y0, x1, y1, tx, ty, b) =>
    sp([
      [x0, y0],
      [lerp(x0, tx, 0.55) + (b || 0), lerp(y0, ty, 0.55)],
      [tx, ty, 1],
      [lerp(x1, tx, 0.5) + (b || 0) * 0.6, lerp(y1, ty, 0.5)],
      [x1, y1]
    ]);
  var gloss = (hl, a) => a.map((q) => P(pen(q, 2.6), `fill="${hl}" opacity=".9"`)).join("");
  function headHuman(kind, A, pal, C) {
    var fem = kind !== "umano" && kind !== "ninja" && kind !== "samurai" && kind !== "oni" && kind !== "vampiro" && kind !== "pugile",
      s = C.skin,
      F = A.F,
      M = A.M,
      back = "",
      o = "",
      pw = clamp(A.pr * 1.05 - (A.sad ? 0.3 : 0), 0, 1);
    var hair = tone(pal.hair, kind === "oni" || kind === "kitsune" ? 0.22 : 0.4),
      L = (a, b, k) => sp(lerpPts(a, b, pw), 0, k || 0.15);
    var face = mir([
      [0, -34],
      [19, -30],
      [26.5, -12],
      [25.6 + F, 5],
      [(fem ? 20 : 21 + M * 1.6) + F * 4.5, 18],
      [(fem ? 8.5 : 10 + M * 4) + F * 8, fem ? 29 : 30.5],
      [fem ? 2.6 : 4.6 + M * 2, 34.5 + F],
      [0, 35 + F]
    ]);
    var over = (x0, y0, x1, y1, tx, ty, b) => {
      var q = [
        [x0, y0],
        [lerp(x0, tx, 0.62) + b, lerp(y0, ty, 0.6)],
        [tx, ty, 1],
        [lerp(x1, tx, 0.45) + b, lerp(y1, ty, 0.6)],
        [x1, y1]
      ];
      return part(sp(q), hair, {
        w: 2,
        sx: -2.4,
        nr: 1,
        line: sp([[lerp(x0, tx, 0.3), lerp(y0, ty, 0.3)]].concat(q.slice(1, 4), [[lerp(x1, tx, 0.25), lerp(y1, ty, 0.3)]]), 1)
      });
    };
    /* --- dietro --- */
    if (kind === "donna") {
      var tl = part(
        L(
          [
            [4, -34],
            [18, -44],
            [32, -36],
            [38, -12],
            [37, 12],
            [33, 40, 1],
            [30, 22],
            [25, 34, 1],
            [25, 6],
            [22, -14],
            [14, -26]
          ],
          [
            [4, -34],
            [22, -54],
            [46, -52],
            [60, -28],
            [62, 6],
            [56, 44, 1],
            [51, 18],
            [42, 34, 1],
            [40, 0],
            [31, -20],
            [14, -26]
          ]
        ),
        hair,
        {
          sx: -5,
          sy: -4,
          in: gloss(pal.hl, [
            [26, -40, 44, -34, 47, -4],
            [32, -30, 40, -18, 41, 2]
          ])
        }
      );
      back +=
        rot(4.5, 0.14, 12, -32, wave(2, 0.2, 12, -32, tl)) +
        part(
          sp(
            mir([
              [0, -40],
              [24, -34],
              [31, -8],
              [29, 14],
              [25, 28, 1],
              [21, 8],
              [0, 10]
            ])
          ),
          hair,
          { sx: 0, sy: 0 }
        );
    } else if (kind === "umano")
      back += part(
        sp(
          mir([
            [0, -41],
            [16, -39],
            [28, -26],
            [33, -6],
            [31, 15, 1],
            [26, 8],
            [21, 17, 1],
            [0, 8]
          ])
        ),
        hair,
        { sx: 0, sy: 0 }
      );
    else if (kind === "samurai") {
      back +=
        rot(
          3.5,
          0.14,
          4,
          -36,
          part(
            L(
              [
                [-4, -36],
                [-7, -46],
                [2, -54],
                [12, -50],
                [20, -40, 1],
                [12, -40],
                [8, -34]
              ],
              [
                [-5, -36],
                [-13, -52],
                [-8, -72, 1],
                [2, -62],
                [12, -76, 1],
                [16, -60],
                [34, -62, 1],
                [24, -48],
                [30, -38, 1],
                [14, -40],
                [8, -34]
              ].filter((x, i) => [0, 1, 3, 4, 5, 8, 10].indexOf(i) >= 0)
            ),
            hair,
            { in: gloss(pal.hl, [[-3, -44, 0, -56, 9, -64]]) }
          )
        ) +
        part(
          sp(
            mir([
              [0, -40],
              [24, -34],
              [30, -10],
              [27, 10],
              [0, 12]
            ])
          ),
          hair,
          { sx: 0, sy: 0 }
        );
    } else if (kind === "oni") {
      back += rot(
        1.8,
        0.12,
        0,
        -10,
        part(
          L(
            [
              [-10, -40],
              [-28, -34],
              [-36, -14],
              [-37, 10],
              [-38, 34, 1],
              [-28, 22],
              [-24, 40, 1],
              [0, 26],
              [24, 40, 1],
              [28, 22],
              [38, 34, 1],
              [37, 10],
              [36, -14],
              [28, -34],
              [10, -40]
            ],
            [
              [-10, -46],
              [-34, -46],
              [-48, -24],
              [-46, 6],
              [-62, 40, 1],
              [-40, 34],
              [-38, 62, 1],
              [0, 34],
              [38, 62, 1],
              [40, 34],
              [62, 40, 1],
              [46, 6],
              [48, -24],
              [34, -46],
              [10, -46]
            ]
          ),
          hair,
          { sx: -4 }
        )
      );
    } else if (kind === "vampiro") {
      var ck = tone("#2a2036", 0.4);
      back +=
        part(
          sp([
            [-20, 46],
            [-46, 40],
            [-44 - 6 * pw, 2 - 10 * pw, 1],
            [-26, 22],
            [0, 30],
            [26, 22],
            [44 + 6 * pw, 2 - 10 * pw, 1],
            [46, 40],
            [20, 46]
          ]),
          tone("#a01f38", 0.35),
          { in: line("M-38 12 Q-34 30 -26 40 M38 12 Q34 30 26 40", "#4a0c1c", 2) }
        ) +
        part(
          sp(
            mir([
              [0, -40],
              [24, -34],
              [30, -10],
              [27, 12, 1],
              [0, 12]
            ])
          ),
          hair,
          { sx: 0 }
        );
      back += [-1, 1]
        .map((d) =>
          part(
            sp([
              [d * 24, -6],
              [d * 42, -16, 1],
              [d * 32, 8],
              [d * 25, 11]
            ]),
            s,
            { sx: -1, w: 2 }
          )
        )
        .join("");
    } else if (kind === "pugile") {
      back += part(
        sp(
          mir([
            [0, -37],
            [20, -33],
            [28, -14],
            [27, 4],
            [0, 8]
          ])
        ),
        hair,
        { sx: 0 }
      );
    } else if (kind === "strega")
      back += rot(
        2,
        0.12,
        0,
        -10,
        part(
          sp(
            mir([
              [0, -40],
              [26, -34],
              [35, -8],
              [37, 14],
              [30, 30, 1],
              [24, 20],
              [0, 20]
            ])
          ),
          hair,
          { sx: 0 }
        )
      );
    else if (kind === "kitsune")
      back += rot(
        2.4,
        0.14,
        0,
        -10,
        wave(
          1.2,
          0.2,
          0,
          -10,
          part(
            L(
              [
                [0, -40],
                [26, -34],
                [34, -6],
                [36, 40],
                [38, 78],
                [28, 104, 1],
                [16, 88],
                [0, 96, 1],
                [-16, 88],
                [-28, 104, 1],
                [-38, 78],
                [-36, 40],
                [-34, -6],
                [-26, -34]
              ],
              [
                [0, -40],
                [26, -34],
                [35, -6],
                [42, 44],
                [50, 96],
                [44, 136, 1],
                [22, 112],
                [0, 128, 1],
                [-22, 112],
                [-44, 136, 1],
                [-50, 96],
                [-42, 44],
                [-35, -6],
                [-26, -34]
              ]
            ),
            hair,
            {
              sx: -5,
              in: gloss("#cfc6ea", [
                [30, 10, 40, 60, 38, 110],
                [-30, 10, -40, 60, -38, 110],
                [18, 40, 24, 70, 22, 100]
              ])
            }
          )
        )
      );
    if (kind === "kitsune")
      back += [-1, 1]
        .map((d) =>
          wave(
            2,
            0.1,
            d * 18,
            -28,
            part(
              sp([
                [d * 30, -16],
                [d * 35, -(54 + 6 * pw), 1],
                [d * 5, -32]
              ]),
              hair,
              { sx: -2 }
            ) +
              P(
                sp([
                  [d * 26, -24],
                  [d * 31, -(45 + 5 * pw), 1],
                  [d * 13, -31]
                ]),
                'fill="#e88a9a"'
              )
          )
        )
        .join("");
    /* --- viso --- */
    [-1, 1].forEach((d) => {
      o +=
        part(
          sp([
            [d * 25, -2],
            [d * 31, -5],
            [d * 32.5, 3],
            [d * 28.5, 12],
            [d * 24.5, 10]
          ]),
          s,
          { sx: -1, sy: -1, w: 2 }
        ) + line(`M${d * 28.8} -1 Q${d * 30} 3 ${d * 27.5} 6`, s.k, 1.1, 0.7);
    });
    o += part(sp(face), s, {
      sx: -3.2,
      sy: -2.2,
      w: 2.4,
      in: `<path d="${sp([
        [-30, -36],
        [30, -36],
        [30, -5, 1],
        [20, -10],
        [13, -1, 1],
        [6, -11],
        [-5, 0, 1],
        [-13, -10],
        [-30, -1, 1]
      ])}" fill="${s.d}" opacity=".8"/>`
    });
    if (fem || A.tired > 0.3) o += blush(A, 16.5, 15);
    var ew = fem ? 9 : 8.4,
      eh = fem ? 11.2 : 8.8;
    if (kind === "kitsune")
      ([-1, 1].forEach((d) => {
        o +=
          P(pen([d * 17, 11, d * 23, 9, d * 25, 3], 2.4), 'fill="#d83a4a"') + P(pen([d * 12, 13.5, d * 18, 14.5, d * 22, 12], 1.8), 'fill="#d83a4a"');
      }),
        (o += P("M0 -19 Q3.4 -13 0 -8 Q-3.4 -13 0 -19Z", 'fill="#d83a4a"')));
    if (kind === "oni")
      [-1, 1].forEach((d) => {
        o += P(`M${d * 21} 8 L${d * 10} 14 L${d * 20} 13Z M${d * 21} 15 L${d * 12} 19 L${d * 19} 19.5Z`, 'fill="#7d1f28"');
      });
    [-1, 1].forEach((d) => {
      o += eye(d * 12.4, 5, d, ew, eh, pal.eye, A, s, !fem);
    });
    o +=
      P("M.6 12.5 Q-1.6 17 -2.2 18.6 L1.6 19.2 Q2.2 16 .6 12.5Z", `fill="${s.d}"`) +
      line("M-2.2 18.8 Q-.4 20 1.6 19.2", s.k, 1.4, 0.9) +
      mouth(25.4, A, fem ? 4.4 : 5.8);
    if (kind === "oni")
      [-1, 1].forEach((d) => {
        o += P(`M${d * 4.6} 26 L${d * 6.2} 19.8 L${d * 7.8} 26Z`, `fill="#fff" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"`);
      });
    if (!fem && M > 0.5) o += line("M-21 19 Q-18 22 -17.5 26 M21 19 Q18 22 17.5 26", s.k, 1.5, (M - 0.5) * 1.6);
    if (kind === "samurai")
      o += P("M-9 29 Q0 27.5 9 29 L6 33.5 Q0 36 -6 33.5Z", `fill="${hair.b}" opacity=".22"`) + line("M14 13 Q17 17 18 22", s.k, 2, 0.9);
    [-1, 1].forEach((d) => {
      o += brow(d * 12.4, fem ? -9.5 : -7, d, 7.2, A, kind === "oni" || kind === "kitsune" ? "#b9aeca" : hair.d, fem ? 2 : 3.6);
    });
    /* --- capelli davanti --- */
    var rib = "";
    if (kind === "umano") {
      o += part(
        L(
          [
            [-29, 6, 1],
            [-32, -10],
            [-34, -22, 1],
            [-28, -31],
            [-22, -42, 1],
            [-12, -42],
            [0, -47, 1],
            [8, -43],
            [20, -44, 1],
            [23, -35],
            [33, -30, 1],
            [31, -18],
            [33, -8, 1],
            [29, 6, 1],
            [25, -10],
            [19, -3, 1],
            [14, -16],
            [6, 0, 1],
            [1, -15],
            [-8, 2, 1],
            [-12, -14],
            [-19, -1, 1],
            [-24, -13]
          ],
          [
            [-30, 12, 1],
            [-35, -8],
            [-46, -14, 1],
            [-36, -26],
            [-42, -44, 1],
            [-24, -44],
            [-16, -62, 1],
            [2, -52],
            [20, -64, 1],
            [24, -47],
            [46, -50, 1],
            [37, -31],
            [50, -20, 1],
            [31, 12, 1],
            [26, -10],
            [20, -1, 1],
            [15, -17],
            [7, 1, 1],
            [1, -17],
            [-9, 3, 1],
            [-13, -15],
            [-20, 0, 1],
            [-25, -14]
          ]
        ),
        hair,
        {
          sx: -3,
          sy: -4,
          in:
            gloss(pal.hl, [
              [-24, -18, -21, -30, -10, -33],
              [-7, -31, 0, -37, 7, -34],
              [11, -33, 20, -32, 25, -20]
            ]) + line("M-14 -46 Q-10 -30 -13 -16 M18 -48 Q12 -32 14 -18 M2 -46 Q0 -32 1 -18", hair.k, 2, 0.6)
        }
      );
      rib = "band";
    } else if (kind === "donna") {
      o += part(
        L(
          [
            [-30, 10, 1],
            [-31.5, -12],
            [-23, -34],
            [0, -43],
            [23, -34],
            [31.5, -12],
            [30, 10, 1],
            [25.5, -6],
            [21, -15],
            [15, -3, 1],
            [11, -18],
            [4, 0, 1],
            [-1, -18],
            [-9, 1, 1],
            [-13, -17],
            [-20, 0, 1],
            [-24, -12]
          ],
          [
            [-34, 30, 1],
            [-34, -12],
            [-24, -38],
            [0, -47],
            [24, -38],
            [34, -12],
            [34, 30, 1],
            [26, -4],
            [22, -18],
            [17, -2, 1],
            [12, -20],
            [6, 1, 1],
            [0, -20],
            [-8, 2, 1],
            [-12, -18],
            [-20, 0, 1],
            [-24, -12]
          ]
        ),
        hair,
        {
          sx: -3.5,
          sy: -4,
          in:
            gloss(pal.hl, [
              [-25, -16, -21, -29, -9, -32],
              [-5, -30, 3, -35, 10, -31],
              [14, -30, 22, -26, 25, -15]
            ]) + line("M-6 -44 Q-10 -30 -10 -18 M8 -44 Q12 -30 10 -18", hair.k, 2, 0.55)
        }
      );
      o += part("M8 -40 L18 -46 L23 -36 L13 -32Z", tone(C.c), { w: 1.8 });
      rib = "band";
    } else if (kind === "samurai") {
      o += part(
        sp([
          [-29, 10, 1],
          [-31, -12],
          [-22, -35],
          [0, -43],
          [22, -35],
          [31, -12],
          [29, 10, 1],
          [25, -10],
          [16, -22],
          [5, -25],
          [0, -19, 1],
          [-5, -25],
          [-16, -22],
          [-25, -10]
        ]),
        hair,
        {
          sx: -3,
          sy: -3,
          in:
            gloss(pal.hl, [
              [-23, -20, -17, -32, -4, -36],
              [5, -36, 16, -33, 22, -22]
            ]) + line("M-24 -14 Q-12 -32 0 -40 M24 -14 Q12 -32 2 -40", hair.k, 1.8, 0.5)
        }
      );
      o +=
        rot(3, 0.13, -8, -26, part(lock(-12, -26, -6, -27, -15 - 3 * pw, 8 + 4 * pw, -4), hair, { w: 2, sx: -1.5 })) +
        rot(3, 0.13, 14, -24, part(lock(12, -26, 17, -23, 20, 2, 3), hair, { w: 2, sx: -1.5 }));
      o += part("M-9 -44 Q0 -39 9 -44 L8 -36 Q0 -32 -8 -36Z", tone(C.band), { w: 2 });
    } else if (kind === "oni") {
      [-1, 1].forEach((d) => {
        o += part(
          sp([
            [d * 9, -28],
            [d * (13 + 3 * pw), -46 - 6 * pw],
            [d * (25 + 8 * pw), -56 - 16 * pw, 1],
            [d * (24 + 4 * pw), -42],
            [d * 22, -27]
          ]),
          tone("#f3dfb4", 0.35),
          { in: line(`M${d * 10} -36 Q${d * 17} -34 ${d * 26} -37 M${d * 12} -44 Q${d * 19} -42 ${d * 28} -46`, "#8a6a3a", 1.8) }
        );
      });
      o += part(
        L(
          [
            [-31, 14, 1],
            [-34, -12],
            [-26, -32],
            [-10, -38],
            [0, -42, 1],
            [10, -38],
            [26, -32],
            [34, -12],
            [31, 14, 1],
            [26, -8],
            [19, -1, 1],
            [13, -15],
            [5, -3, 1],
            [0, -17],
            [-7, 0, 1],
            [-13, -15],
            [-20, 0, 1],
            [-25, -10]
          ],
          [
            [-37, 32, 1],
            [-37, -14],
            [-28, -34],
            [-12, -40],
            [0, -48, 1],
            [12, -40],
            [28, -34],
            [37, -14],
            [37, 32, 1],
            [27, -6],
            [20, 2, 1],
            [14, -16],
            [6, 0, 1],
            [0, -18],
            [-8, 3, 1],
            [-13, -16],
            [-21, 2, 1],
            [-26, -10]
          ]
        ),
        hair,
        { sx: -3, sy: -3, in: line("M-14 -38 Q-18 -24 -15 -12 M14 -38 Q18 -24 14 -12 M0 -44 Q3 -30 0 -18", hair.k, 2, 0.45) }
      );
    } else if (kind === "vampiro") {
      o += part(
        L(
          [
            [-29, 10, 1],
            [-31, -12],
            [-22, -34],
            [0, -41],
            [22, -34],
            [31, -12],
            [29, 10, 1],
            [26, -8],
            [19, -20],
            [9, -23],
            [0, -12, 1],
            [-9, -23],
            [-19, -20],
            [-26, -8]
          ],
          [
            [-30, 14, 1],
            [-35, -10],
            [-37, -30, 1],
            [-20, -44],
            [6, -52],
            [36, -44, 1],
            [32, -14],
            [30, 14, 1],
            [26, -8],
            [19, -21],
            [9, -25],
            [0, -11, 1],
            [-9, -25],
            [-19, -21],
            [-26, -8]
          ].slice(0, 14)
        ),
        hair,
        {
          sx: -3,
          sy: -4,
          in:
            gloss(pal.hl, [
              [-26, -18, -22, -31, -8, -36],
              [4, -38, 18, -36, 25, -24]
            ]) + line("M-20 -20 Q-10 -36 8 -44 M14 -22 Q18 -34 28 -40 M0 -14 Q0 -32 14 -44", hair.k, 2, 0.6)
        }
      );
      [-1, 1].forEach((d) => {
        o += P(
          `M${d * 2.6} ${A.stage >= 4 ? 25.6 : 25} L${d * 3.8} 28.9 L${d * 5.4} ${A.stage >= 4 ? 25.2 : 24.8}Z`,
          `fill="#fff" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"`
        );
      });
    } else if (kind === "pugile") {
      o += part(
        sp([
          [-28.5, 3, 1],
          [-30, -14],
          [-20, -35],
          [0, -40],
          [20, -35],
          [30, -14],
          [28.5, 3, 1],
          [25, -8, 1],
          [22, -18, 1],
          [10, -21],
          [-10, -21],
          [-22, -18, 1],
          [-25, -8, 1]
        ]),
        hair,
        { sx: -3, in: line("M-12 -36 L-9 -31 M-3 -38 L-1 -33 M7 -37 L8 -32 M-18 -30 L-15 -26 M15 -33 L15 -28", pal.hl, 2.3, 0.8) }
      );
      o +=
        part("M-9 9.5 L9 9.5 L9 15.5 L-9 15.5Z", tone("#f6f1ea"), { w: 1.7, sx: -2 }) +
        line("M-3.5 9.5 V15.5 M3.5 9.5 V15.5", "#b9a99a", 1.2) +
        line("M16 -10 L21 -4", s.k, 2.2);
      if (A.stage >= 1) {
        var hg = tone(C.c);
        [-1, 1].forEach((d) => {
          o += part(
            sp([
              [d * 23, -20],
              [d * 31, -18],
              [d * 35, 0],
              [d * 32, 18],
              [d * 23, 22],
              [d * 21, 12],
              [d * 25, 0]
            ]),
            hg,
            { sx: -3 }
          );
        });
        o += part("M-32 -16 Q0 -30 32 -16 L31 -30 Q0 -46 -31 -30Z", hg, { sx: -4, sy: -3 }) + line("M-24 -26 Q0 -37 24 -26", hg.l, 2.3, 0.7);
        if (A.stage >= 4)
          o += `<path d="M0 -36 l2.4 5 5.4 .7 -4 3.8 1 5.4 -4.8 -2.6 -4.8 2.6 1 -5.4 -4 -3.8 5.4 -.7Z" fill="#ffc93c" stroke="${INK}" stroke-width="1.4"/>`;
      }
    } else if (kind === "strega") {
      o += part(
        sp([
          [-33, 27, 1],
          [-36, -4],
          [-26, -34],
          [0, -42],
          [26, -34],
          [36, -4],
          [33, 27, 1],
          [27, 14],
          [26, -8],
          [16, -4],
          [8, -6],
          [2, -13],
          [-6, -5],
          [-16, -3],
          [-25, -7],
          [-27, 14]
        ]),
        hair,
        {
          sx: -3.5,
          in:
            gloss(pal.hl, [
              [-28, -6, -28, -18, -20, -22],
              [10, -17, 20, -20, 26, -12],
              [30, 4, 32, 12, 30, 20]
            ]) + line("M-10 -24 Q-14 -14 -12 -5 M14 -24 Q14 -12 12 -6", hair.k, 1.8, 0.5)
        }
      );
      var hat = tone("#4b3590", 0.35),
        tip = part(
          L(
            [
              [-22, -26],
              [-15, -52],
              [-2, -72],
              [16, -80, 1],
              [12, -60],
              [18, -44],
              [23, -26]
            ],
            [
              [-23, -26],
              [-17, -58],
              [-3, -74],
              [28, -82, 1],
              [15, -64],
              [20, -48],
              [24, -26]
            ]
          ),
          hat,
          { in: line("M-8 -56 Q2 -50 14 -54 M-4 -70 Q4 -66 11 -68", hat.k, 2, 0.7) }
        );
      o += rot(
        1.5,
        0.1,
        0,
        -26,
        tip +
          part("M-24 -36 Q0 -27 24 -36 L25 -25 Q0 -16 -25 -25Z", tone(C.band), { w: 2 }) +
          part(
            sp([
              [-52, -16, 1],
              [-28, -30],
              [0, -24],
              [28, -30],
              [52, -16, 1],
              [26, -16],
              [0, -11],
              [-26, -16]
            ]),
            hat
          ) +
          spark(0, -29, 9, "#ffe27a")
      );
    } else if (kind === "kitsune") {
      o += part(
        L(
          [
            [-31, 34, 1],
            [-34, -8],
            [-25, -35],
            [0, -43],
            [25, -35],
            [34, -8],
            [31, 34, 1],
            [26, 6],
            [25, -10],
            [18, 0, 1],
            [12, -14],
            [4, -4, 1],
            [0, -26],
            [-5, -3, 1],
            [-12, -14],
            [-19, 1, 1],
            [-25, -10],
            [-26, 6]
          ],
          [
            [-36, 62, 1],
            [-35, -8],
            [-25, -36],
            [0, -45],
            [25, -36],
            [35, -8],
            [36, 62, 1],
            [26, 8],
            [25, -10],
            [18, 1, 1],
            [12, -14],
            [4, -2, 1],
            [0, -26],
            [-5, -1, 1],
            [-12, -14],
            [-19, 2, 1],
            [-25, -10],
            [-26, 8]
          ]
        ),
        hair,
        {
          sx: -3,
          sy: -3,
          in:
            gloss("#cfc6ea", [
              [-29, 0, -31, 20, -31, 44],
              [29, 0, 31, 20, 31, 44]
            ]) + line("M-4 -42 Q-14 -28 -13 -14 M4 -42 Q14 -28 13 -14", hair.k, 2, 0.4)
        }
      );
      o += [-1, 1]
        .map((d) =>
          wave(
            5,
            0.15,
            d * 31,
            -14,
            line(`M${d * 31} -12 V8`, "#d83a4a", 2.4) +
              `<circle cx="${d * 31}" cy="-12" r="3.6" fill="${C.band}" stroke="${INK}" stroke-width="1.6"/><path d="M${d * 31} 6 l3 9 h-6Z" fill="#d83a4a" stroke="${INK}" stroke-width="1.3"/>`
          )
        )
        .join("");
    } else {
      /* ninja: cappuccio e maschera, si vede solo lo sguardo */
      var cw = tone("#2b3a5c", 0.4),
        slit = sp([
          [-24, -6],
          [-12, -12],
          [0, -8],
          [12, -12],
          [24, -6],
          [23, 9],
          [12, 14],
          [0, 11],
          [-12, 14],
          [-23, 9]
        ]);
      var hood = sp([
        [0, -42 - 4 * pw],
        [20, -36],
        [31, -16],
        [32, 8],
        [25, 26],
        [10, 38],
        [0, 40],
        [-10, 38],
        [-25, 26],
        [-32, 8],
        [-31, -16],
        [-20, -36]
      ]);
      o =
        part(hood, cw, { sx: -5, sy: -3, in: line("M-9 20 Q0 24 9 20 M-14 28 Q0 33 14 27 M-22 -26 Q-10 -36 2 -37", cw.k, 2.1, 0.8) }) +
        part(slit, s, { sx: 0, sy: 4, w: 2.2 });
      [-1, 1].forEach((d) => {
        o += eye(d * 11.8, 2.5, d, 8.2, 8.4, pal.eye, A, s, 1) + brow(d * 11.8, -7, d, 7, A, hair.d, 3.4);
      });
      o +=
        part("M-29 -22 Q0 -31 29 -22 L30 -12 Q0 -21 -30 -12Z", tone(C.band), { w: 2.2, sx: -5 }) +
        P("M0 -25.5 L4.5 -20.5 L0 -15.5 L-4.5 -20.5Z", `fill="#fff" stroke="${INK}" stroke-width="1.4"`);
      var sc1 = tone(C.c),
        sf = (y, k) =>
          part(
            L(
              [
                [10, 36],
                [30, 40 + y],
                [44, 54 + y],
                [54, 74 + y, 1],
                [36, 62 + y],
                [8, 46]
              ],
              [
                [10, 36],
                [40, 26 + y],
                [70, 38 + y],
                [92, 24 + y, 1],
                [70, 52 + y],
                [8, 46]
              ]
            ),
            sc1,
            { in: line(`M20 ${40 + y * 0.6} Q46 ${36 + y} 70 ${43 + y}`, sc1.k, 2, 0.6) }
          );
      back = wave(5, 0.1, 10, 40, sf(10)) + wave(6, 0.28, 10, 40, sf(-2));
      o += part(
        sp([
          [-22, 27],
          [0, 37],
          [22, 27],
          [27, 38],
          [14, 49],
          [0, 52],
          [-14, 49],
          [-27, 38]
        ]),
        sc1,
        { in: line("M-20 36 Q0 47 20 36", sc1.k, 2.1, 0.8) }
      );
    }
    if (rib && (A.stage >= 2 || A.aura)) {
      o += band(A, -23, 31, C.band);
      /* ciocche sopra la fascia */
      o +=
        kind === "umano"
          ? over(-17, -34, -4, -36, -10, 5, -1) + over(1, -36, 14, -35, 6, 3, 2)
          : over(-17, -35, -4, -38, -9, 4, -2) + over(6, -38, 17, -35, 14, 1, 2);
      if (kind === "umano")
        back += [0, 1]
          .map((i) =>
            rot(
              9,
              0.14 + i * 0.05,
              26,
              -18,
              wave(
                5,
                0.1 + i * 0.2,
                26,
                -18,
                part(
                  sp(
                    i
                      ? [
                          [26, -20],
                          [42, -14],
                          [54, 2, 1],
                          [40, -4],
                          [27, -13]
                        ]
                      : [
                          [26, -20],
                          [47, -25],
                          [64, -13, 1],
                          [45, -15],
                          [27, -14]
                        ]
                  ),
                  tone(C.band),
                  { w: 1.8 }
                )
              )
            )
          )
          .join("");
    }
    return { back: back, front: o };
  }
  /* slime: testa di gelatina che traballa, con bolle dentro */
  function headSlime(kind, A, pal, C) {
    var s = C.skin,
      pw = A.pr,
      o = "",
      wob = (x) =>
        G(
          "scale",
          (u) => {
            var k = 0.035 * Math.sin(2 * Math.PI * (u * 2 - 0.15));
            return (1 + k).toFixed(3) + " " + (1 - k).toFixed(3);
          },
          x
        );
    var h = part(
      sp(
        lerpPts(
          [
            [-37, 22],
            [-38, 2],
            [-29, -20],
            [-13, -28],
            [4, -26],
            [18, -30],
            [31, -18],
            [38, 4],
            [36, 22],
            [24, 34],
            [0, 36],
            [-24, 34]
          ],
          [
            [-33, 22],
            [-38, 0],
            [-34, -24],
            [-23, -42],
            [-9, -33],
            [3, -48],
            [21, -35],
            [36, -20],
            [35, 14],
            [23, 33],
            [0, 37],
            [-22, 34]
          ],
          pw
        )
      ),
      s,
      {
        sx: -6,
        sy: -5,
        in:
          `<circle cx="22" cy="-14" r="5" fill="${pal.p}" opacity=".55"/><circle cx="27" cy="-2" r="2.6" fill="${pal.p}" opacity=".6"/><circle cx="-26" cy="18" r="3.4" fill="${pal.p}" opacity=".5"/>` +
          P(pen([-30, 0, -29, -20, -12, -24], 4.2), 'fill="#fff" opacity=".85"')
      }
    );
    o += h;
    [-1, 1].forEach((d) => {
      var hgt = 8.6 * (1 - 0.35 * A.tired),
        fi = A.fierce;
      o +=
        (ANIM
          ? `<g><animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 .1;1 1;1 1" keyTimes="0;.9;.93;.96;1" dur="4.7s" repeatCount="indefinite"/>`
          : "<g>") +
        G(
          "translate",
          (u) => f(-1.6 * lean(u - 0.03)) + " 0",
          `<ellipse cx="${d * 13}" cy="2" rx="6" ry="${f(hgt)}" fill="${INK}"/><path d="M${d * 13 - 4} 5 Q${d * 13} ${f(5 + hgt * 0.8)} ${d * 13 + 4} 5Z" fill="${pal.dk}"/><ellipse cx="${d * 13 - 1.8}" cy="-1.6" rx="2.5" ry="3" fill="#fff"/><circle cx="${d * 13 + 2.2}" cy="5" r="1.2" fill="#fff"/>`
        ) +
        "</g>";
      if (fi > 0.2 || A.sad) o += brow(d * 13, -10, d, 6.4, A, pal.dk, 3);
    });
    o += blush(A, 22, 13) + mouth(17, A, 6);
    o += band(A, -19, 34, C.band);
    return { back: "", front: `<g transform="translate(0 34)">${wob(`<g transform="translate(0 -34)">${o}</g>`)}</g>` };
  }
  function headMecha(kind, A, pal, C) {
    var s = C.skin,
      c = tone(C.c),
      dk = tone(pal.dk),
      o = "",
      pw = A.pr,
      gl = A.sad ? "#ff8a3c" : pal.eye;
    var back = [-1, 1].map((d) => part(`M${d * 24} -14 L${d * (38 + 4 * pw)} ${-34 - 16 * pw} L${d * 38} -2 L${d * 26} 8Z`, c)).join("");
    o += part(
      sp(
        mir([
          [0, -40],
          [20, -36],
          [30, -18],
          [30, 4, 1],
          [25, 16],
          [15, 30, 1],
          [6, 35, 1],
          [0, 35]
        ])
      ),
      s,
      { sx: -4 }
    );
    o += part(
      sp([
        [-7, -39, 1],
        [0, -52 - 14 * pw, 1],
        [7, -39, 1],
        [5, -22, 1],
        [-5, -22, 1]
      ]),
      c,
      { w: 2.2 }
    );
    o += part("M-27 -12 L-6 -7 H6 L27 -12 L25 9 L9 13 H-9 L-25 9Z", tone("#131a2c"), { sx: 0, sy: 0 });
    [-1, 1].forEach((d) => {
      var fi = A.fierce * 4,
        y = 1,
        h = 5.5 - 2.5 * A.tired;
      o +=
        `<g>${ANIM ? '<animate attributeName="opacity" values="1;1;.15;1;1" keyTimes="0;.9;.93;.96;1" dur="4.7s" repeatCount="indefinite"/>' : ""}` +
        G(
          "translate",
          (u) => f(-1.6 * lean(u - 0.03)) + " 0",
          `<path d="M${d * 5.5} ${y - h + fi + 1} L${d * 20} ${y - h - fi * 0.3} L${d * 19} ${y + h - 1} L${d * 7} ${y + h}Z" fill="${gl}"/><path d="M${d * 8} ${f(y - h * 0.2 + fi * 0.6)} L${d * 17} ${f(y - h * 0.5)} L${d * 16.5} ${y + 1} L${d * 9} ${y + 2}Z" fill="#fff" opacity=".85"/>`
        ) +
        "</g>";
    });
    o +=
      part("M-10 17 H10 L7 29 H-7Z", dk, { w: 2 }) +
      line("M-6 21 H6 M-5 25 H5", INK, 1.6) +
      line("M-22 17 L-13 20 M22 17 L13 20 M-18 -28 L-12 -20 M18 -28 L12 -20", s.k, 1.6, 0.8);
    return { back: back, front: o };
  }
  /* volpe: una coda in piu' a ogni evoluzione */
  function foxTails(A, pal, hw) {
    var c = tone("#f1eef8", 0.22),
      n = A.stage + 1,
      o = "";
    for (var i = n - 1; i >= 0; i--) {
      var d = i % 2 ? -1 : 1,
        k = Math.floor(i / 2);
      o +=
        `<g transform="translate(0 228) scale(${d} 1) rotate(${-26 * k + 6})">` +
        wave(
          4,
          i * 0.17,
          0,
          0,
          part(
            sp([
              [0, -8],
              [30, 0],
              [62, -16],
              [80, -52],
              [100, -92],
              [84, -132, 1],
              [72, -112],
              [50, -84],
              [34, -44],
              [14, -22]
            ]),
            c,
            {
              sx: -5 * d,
              in:
                P(
                  sp([
                    [40, -92],
                    [66, -88],
                    [76, -100],
                    [88, -84],
                    [120, -80],
                    [120, -150],
                    [50, -150]
                  ]),
                  'fill="#e8604f"'
                ) + line("M34 -16 Q58 -36 70 -74 M26 -20 Q44 -50 58 -78", c.k, 2, 0.35)
            }
          )
        ) +
        "</g>";
    }
    return o;
  }
  function headBeast(kind, A, pal, C) {
    var s = C.skin,
      p = tone(pal.p, 0.2),
      dk = tone(pal.dk),
      o = "",
      back = "",
      F = A.F,
      pr = A.pr,
      both = (fn) => [-1, 1].map(fn).join("");
    var E = { x: 12.5, y: 1, w: 7.2, h: 7.6 },
      my = 25,
      mw = 5.5,
      by = -9,
      bandY = -22,
      bw = 28,
      nose = "";
    if (kind === "lupo") {
      back += both(
        (d) =>
          part(
            sp([
              [d * 27, -14],
              [d * (27 + 2 * pr), -(50 + 8 * pr), 1],
              [d * 4, -26]
            ]),
            s,
            { sx: -2 }
          ) +
          P(
            sp([
              [d * 22.5, -22],
              [d * 24.5, -(43 + 7 * pr), 1],
              [d * 11, -26]
            ]),
            `fill="${dk.b}"`
          )
      );
      var fu = 5 * pr;
      o += part(
        sp(
          mir([
            [0, -31],
            [18, -29],
            [27, -14],
            [30, 0],
            [39 + fu, 8, 1],
            [31, 11],
            [38 + fu, 21, 1],
            [27, 20],
            [28 + fu * 0.6, 32, 1],
            [16, 29],
            [0, 38]
          ]),
          0,
          0.14
        ),
        s,
        {
          in:
            P(
              sp(
                mir([
                  [0, -4],
                  [6, -1],
                  [14, 9],
                  [28, 5],
                  [50, 6],
                  [50, 40],
                  [0, 44]
                ])
              ),
              `fill="${p.b}"`
            ) +
            P(
              sp([
                [0, -32],
                [5, -22],
                [2, -6],
                [0, -2, 1],
                [-2, -6],
                [-5, -22]
              ]),
              `fill="${dk.b}" opacity=".8"`
            )
        }
      );
      o += part(
        sp(
          mir([
            [0, 7],
            [8, 10],
            [13, 20],
            [9, 30],
            [0, 34]
          ])
        ),
        p,
        { w: 1.9, sx: -2 }
      );
      nose = "M-6.5 10 Q0 6.5 6.5 10 Q5.5 16.5 0 18 Q-5.5 16.5 -6.5 10Z";
      my = 24.5;
      E.w = 7.6;
      E.h = 7;
    } else if (kind === "gatto") {
      back += both(
        (d) =>
          part(
            sp([
              [d * 29, -10],
              [d * 31, -48, 1],
              [d * 5, -28]
            ]),
            s,
            { sx: -2 }
          ) +
          P(
            sp([
              [d * 25, -20],
              [d * 27, -40, 1],
              [d * 12, -27]
            ]),
            'fill="#f59aa8"'
          )
      );
      o += part(
        sp(
          mir([
            [0, -30],
            [19, -28],
            [30, -10],
            [32 + F * 2, 8],
            [35, 17, 1],
            [27, 20],
            [16, 30],
            [0, 33]
          ])
        ),
        s,
        {
          in:
            P(
              sp(
                mir([
                  [0, 4],
                  [9, 7],
                  [17, 16],
                  [14, 30],
                  [0, 40]
                ])
              ),
              `fill="${p.b}"`
            ) +
            line("M0 -31 V-18 M-8 -30 L-6.5 -20 M8 -30 L6.5 -20", pal.dk, 3.4) +
            both((d) => line(`M${d * 34} 3 L${d * 25} 5 M${d * 34} 11 L${d * 26} 11`, pal.dk, 3))
        }
      );
      o += both((d) => line(`M${d * 17} 17 L${d * 40} 12 M${d * 17} 21 L${d * 40} 23`, INK, 1.1, 0.8));
      nose = "M-4 12.5 Q0 10.8 4 12.5 L0 17Z";
      C.nose = "#e8677f";
      E = { x: 13.5, y: 2, w: 8.4, h: 10.2 };
      my = 21;
      mw = 5;
    } else if (kind === "cane") {
      o += part(
        sp(
          mir([
            [0, -31],
            [18, -29],
            [27, -14],
            [28 + F * 2, 6],
            [22 + F * 3, 20],
            [12, 31],
            [0, 34]
          ])
        ),
        s,
        {
          in:
            P(
              sp(
                mir([
                  [0, -30],
                  [4, -20],
                  [5, -4],
                  [14, 8],
                  [18, 20],
                  [12, 36],
                  [0, 40]
                ])
              ),
              `fill="${p.b}"`
            ) +
            P(
              sp([
                [4, -10],
                [14, -14],
                [23, -4],
                [20, 12],
                [9, 10]
              ]),
              `fill="${pal.dk}" opacity=".75"`
            )
        }
      );
      o += part(
        sp(
          mir([
            [0, 7],
            [9, 10],
            [15, 20],
            [10, 29],
            [0, 32]
          ])
        ),
        p,
        { w: 1.9, sx: -2 }
      );
      var ear = (d) =>
        part(
          sp([
            [d * 14, -30],
            [d * 27, -30],
            [d * 38, -8],
            [d * 38, 14],
            [d * 30, 20],
            [d * 25, 4],
            [d * 22, -14]
          ]),
          dk,
          { sx: -3 }
        );
      o += both((d) => wave(4, 0.1, d * 20, -28, ear(d)));
      nose = "M-7 10 Q0 6.5 7 10 Q6 17 0 18.5 Q-6 17 -7 10Z";
      my = 24;
      E.w = 7.8;
      E.h = 8.8;
    } else if (kind === "animale") {
      back += both(
        (d) =>
          part(
            sp([
              [d * 14, -26],
              [d * 18, -42],
              [d * 32, -42],
              [d * 36, -28],
              [d * 26, -16]
            ]),
            s,
            { sx: -2 }
          ) +
          P(
            sp([
              [d * 20, -27],
              [d * 23, -36],
              [d * 31, -34],
              [d * 30, -26]
            ]),
            `fill="${pal.p}" opacity=".9"`
          )
      );
      o += part(
        sp(
          mir([
            [0, -31],
            [19, -29],
            [30, -12],
            [32 + F * 3, 7],
            [28 + F * 4, 21],
            [15, 31],
            [0, 34]
          ])
        ),
        s
      );
      o += part(
        sp(
          mir([
            [0, 5],
            [12, 8],
            [18, 19],
            [12, 30],
            [0, 32.5]
          ])
        ),
        p,
        { w: 1.9, sx: -2.5 }
      );
      nose = "M-7.5 9 Q0 5.5 7.5 9 Q6 16 0 17 Q-6 16 -7.5 9Z";
      my = 23.5;
      E.h = 7.4;
      E.w = 6.8;
      E.y = -1;
    } else if (kind === "leone") {
      var N = 15,
        R0 = 40 + 8 * pr,
        q = [];
      for (var i = 0; i < N * 2; i++) {
        var a = -Math.PI / 2 + (i * Math.PI) / N,
          r = i % 2 ? R0 * 0.84 : R0 * (1.13 + 0.08 * Math.sin(i * 2.3));
        q.push([Math.cos(a) * r, Math.sin(a) * r * 1.02 + 1, i % 2 ? 0 : 1]);
      }
      back += part(sp(q, 0, 0.2), tone(pal.dk, 0.35), {
        sx: -5,
        sy: -5,
        in: line(
          [0, 1, 2, 3, 4, 5, 6, 7]
            .map((i) => {
              var a = -Math.PI * 0.95 + i * 0.42;
              return `M${f(Math.cos(a) * 31)} ${f(Math.sin(a) * 31)} L${f(Math.cos(a) * 40)} ${f(Math.sin(a) * 40)}`;
            })
            .join(""),
          "#e08a3a",
          2.6,
          0.9
        )
      });
      back += both((d) =>
        part(
          sp([
            [d * 16, -26],
            [d * 20, -39],
            [d * 31, -36],
            [d * 30, -22]
          ]),
          s,
          { sx: -2 }
        )
      );
      o += part(
        sp(
          mir([
            [0, -30],
            [18, -28],
            [27, -12],
            [27, 7],
            [21, 21],
            [12, 32],
            [0, 35]
          ])
        ),
        s,
        {
          in: P(
            sp(
              mir([
                [0, 14],
                [14, 17],
                [16, 28],
                [0, 44]
              ])
            ),
            `fill="${p.b}"`
          )
        }
      );
      o +=
        part(
          sp(
            mir([
              [0, 8],
              [10, 12],
              [15, 20],
              [8, 26],
              [0, 25]
            ])
          ),
          p,
          { w: 1.8, sx: -2 }
        ) + line("M-6 -4 L-5 9 M6 -4 L5 9", s.k, 1.3, 0.6);
      nose = "M-7 9.5 Q0 7 7 9.5 L2 16 Q0 17.4 -2 16Z";
      C.nose = "#8c3f3a";
      my = 25.5;
      E.h = 7;
      E.y = -1;
      bw = 27;
    } else if (kind === "toro") {
      var hl = 12 * pr;
      back += both(
        (d) =>
          part(
            sp([
              [d * 18, -18],
              [d * 38, -24],
              [d * (46 + hl * 0.5), -44 - hl, 1],
              [d * (56 + hl * 0.4), -26 - hl * 0.4],
              [d * 46, -8],
              [d * 22, -6]
            ]),
            tone("#efe3cb"),
            { sx: -3 }
          ) +
          part(
            sp([
              [d * 24, -8],
              [d * 42, -8],
              [d * 48, 2, 1],
              [d * 38, 6],
              [d * 25, 3]
            ]),
            s,
            { sx: -2 }
          )
      );
      o += part(
        sp(
          mir([
            [0, -31],
            [18, -30],
            [28, -16],
            [27, 2],
            [21, 16],
            [18, 28],
            [0, 36]
          ])
        ),
        s
      );
      o += part(
        sp([
          [-13, -31],
          [-8, -41, 1],
          [-3, -36],
          [3, -43, 1],
          [6, -35],
          [14, -38, 1],
          [13, -29],
          [8, -16, 1],
          [3, -22],
          [-2, -14, 1],
          [-6, -21],
          [-11, -17, 1]
        ]),
        dk,
        { w: 2 }
      );
      o +=
        part(
          sp(
            mir([
              [0, 9],
              [14, 11],
              [20, 20],
              [15, 32],
              [0, 35]
            ])
          ),
          p,
          { w: 1.9, sx: -2.5 }
        ) + both((d) => P(`M${d * 5} 16 Q${d * 9} 13 ${d * 11} 17 Q${d * 8} 20 ${d * 5} 16Z`, `fill="${INK}"`));
      my = 27;
      mw = 6;
      E.h = 6.8;
      E.y = -2;
      bandY = -99;
      o +=
        P("M-5 19 A5.5 6 0 1 0 5 19", `fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"`) +
        P("M-5 19 A5.5 6 0 1 0 5 19", 'fill="none" stroke="#ffc93c" stroke-width="2.1" stroke-linecap="round"');
      my = 30;
    } else if (kind === "gorilla") {
      back += both((d) =>
        part(
          sp([
            [d * 25, -4],
            [d * 33, -6],
            [d * 34, 5],
            [d * 27, 10]
          ]),
          p,
          { sx: -1, w: 2 }
        )
      );
      o += part(
        sp(
          mir([
            [0, -44 - 4 * pr],
            [14, -38],
            [26, -20],
            [30, 0],
            [29, 18],
            [17, 32],
            [0, 35]
          ])
        ),
        s,
        { in: line("M-12 -34 Q-20 -26 -23 -14", s.l, 3, 0.6) }
      );
      o += part(
        sp(
          mir([
            [0, -10],
            [9, -14],
            [20, -11],
            [23, 0],
            [20, 12],
            [22, 23],
            [12, 32],
            [0, 34]
          ])
        ),
        p,
        { w: 1.9, sx: -3 }
      );
      o +=
        both((d) => P(`M${d * 1.5} 13 Q${d * 5} 9.5 ${d * 8} 13.5 Q${d * 5} 16.5 ${d * 1.5} 15Z`, `fill="${INK}"`)) +
        line("M-9 20 Q0 17.5 9 20", p.k, 1.2, 0.5);
      my = 25.5;
      mw = 8;
      E = { x: 10.5, y: 1, w: 6.4, h: 6 };
      by = -7;
      bandY = -27;
      bw = 24;
    } else {
      back += both(
        (d) =>
          line(`M${d * 9} -34 Q${d * 14} -50 ${d * (21 + 5 * pr)} ${-56 - 6 * pr}`, INK, 6) +
          line(`M${d * 9} -34 Q${d * 14} -50 ${d * (21 + 5 * pr)} ${-56 - 6 * pr}`, s.b, 2.6) +
          `<circle cx="${d * (21 + 5 * pr)}" cy="${-57 - 6 * pr}" r="5.5" fill="#ff74d0" stroke="${INK}" stroke-width="2.2"/><circle cx="${d * (21 + 5 * pr) - 1.6}" cy="${-59 - 6 * pr}" r="1.7" fill="#fff"/>`
      );
      o += part(
        sp(
          mir([
            [0, -42],
            [20, -38],
            [33, -20],
            [32, 0],
            [21, 18],
            [9, 31],
            [0, 34]
          ])
        ),
        s,
        {
          in:
            P(
              sp(
                mir([
                  [0, -40],
                  [12, -36],
                  [0, -28]
                ])
              ),
              `fill="${s.l}" opacity=".5"`
            ) + `<circle cx="22" cy="-22" r="3" fill="${dk.b}" opacity=".5"/><circle cx="16" cy="-29" r="2" fill="${dk.b}" opacity=".5"/>`
        }
      );
      E = { x: 14, y: 0, w: 10, h: 11.5 };
      my = 23;
      mw = 4.6;
      by = -16;
      bandY = -27;
      bw = 31.5;
    }
    [-1, 1].forEach((d) => {
      o +=
        eye(d * E.x, E.y, d, E.w, E.h, pal.eye, A, s) +
        brow(d * E.x, E.y + by - E.h * 0.15 + 3, d, E.w * 0.95, A, kind === "gorilla" ? pal.dk : kind === "alieno" ? pal.dk : dk.d, 3.4);
    });
    if (nose)
      o +=
        P(nose, `fill="${C.nose || "#1d1726"}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`) +
        `<ellipse cx="-2" cy="${kind === "gatto" ? 13 : 10.8}" rx="2" ry="1" fill="#fff" opacity=".65"/>` +
        (kind === "gatto" ? line("M0 17 V20", INK, 1.5) : line("M0 17.5 V22.5", INK, 1.5));
    o += mouth(my, A, mw);
    if (bandY > -90) o += band(A, bandY, bw, C.band);
    return { back: back, front: o };
  }

  /* ---------- aura ---------- */
  function flame(W, H, j) {
    var y = (v) => 402 - v * H,
      w = (i, k) => 1 + k * Math.sin(j * 2.1 + i * 1.7),
      R = [
        [0.62, 0],
        [0.98, 0.1],
        [1.26 * w(1, 0.05), 0.3 * w(2, 0.08), 1],
        [0.97, 0.25],
        [1.08, 0.38],
        [1.32 * w(3, 0.05), 0.6 * w(4, 0.05), 1],
        [0.98, 0.5],
        [0.96, 0.64],
        [1.1 * w(5, 0.06), 0.86 * w(6, 0.04), 1],
        [0.74, 0.74],
        [0.6, 0.86],
        [0.56 * w(7, 0.1), 1.05 * w(8, 0.03), 1],
        [0.28, 0.9]
      ];
    var r = R.map((p) => [p[0] * W, y(p[1]), p[2]]),
      l = R.map((p, i) => [-p[0] * W * w(i + 9, 0.05), y(p[1] * w(i + 4, 0.03)), p[2]]).reverse();
    return sp(r.concat([[4 * Math.sin(j * 2), y(1.13 * w(2, 0.03)), 1]], l), 0, 0.2);
  }
  function aura(k, anim) {
    if (!k) return "";
    var n = Math.min(k, 10),
      H = 250 + n * 11,
      W = 80 + n * 2.6,
      id = "au" + ++U;
    var c = n >= 7 ? ["#2f8cff", "#8fd6ff", "#e9fbff"] : n >= 4 ? ["#ff8a00", "#ffcf33", "#fff8cf"] : ["#ffb52e", "#ffe07a", "#fffbe2"],
      o = `<defs>`;
    [0, 1, 2].forEach((i) => {
      o += `<linearGradient id="${id + i}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c[i]}" stop-opacity="${[0.75, 0.75, 0.7][i]}"/><stop offset=".55" stop-color="${c[i]}" stop-opacity="${[0.55, 0.5, 0.4][i]}"/><stop offset="1" stop-color="${c[i]}" stop-opacity="${[0.25, 0.1, 0][i]}"/></linearGradient>`;
    });
    o += "</defs>";
    [1, 0.84, 0.66].forEach((s, i) => {
      var v = [0, 1, 2].map((j) => flame(W * s, H * s, j + i));
      o += `<path d="${v[0]}" fill="url(#${id + i})">${anim ? an("d", [v[0], v[1], v[2], v[0]], [1.1, 0.85, 0.7][i]) : ""}</path>`;
    });
    for (var i = 0; i < 4 + n; i++) {
      var x = ((i * 61) % (W * 2)) - W,
        y = 380 - ((i * 83) % 250);
      o += `<circle cx="${f(x)}" cy="${y}" r="${1.6 + (i % 3) * 0.8}" fill="${c[1]}">${anim ? an("cy", [y, y - 90], 1.4 + (i % 4) * 0.3, -i * 0.3) + an("opacity", [0, 1, 0], 1.4 + (i % 4) * 0.3, -i * 0.3) : ""}</circle>`;
    }
    return `<g transform="translate(${CX} 0)">${o}</g>`;
  }
  /* aura vista dall'alto (panca) */
  function burst(k, anim) {
    if (!k) return "";
    var n = Math.min(k, 10),
      c = n >= 7 ? ["#2f8cff", "#8fd6ff", "#e9fbff"] : n >= 4 ? ["#ff8a00", "#ffcf33", "#fff8cf"] : ["#ffb52e", "#ffe07a", "#fffbe2"];
    var sh = (s, j) => {
      var q = [],
        N = 16;
      for (var i = 0; i < N * 2; i++) {
        var a = (i * Math.PI) / N,
          r = i % 2 ? 0.8 : 1.08 + 0.09 * Math.sin(i * 2.3 + j * 2.1);
        q.push([Math.cos(a) * (108 + n * 3) * r * s, 196 + Math.sin(a) * (165 + n * 3) * r * s, i % 2 ? 0 : 1]);
      }
      return sp(q, 0, 0.2);
    };
    return (
      `<g transform="translate(${CX} 0)">` +
      [1, 0.84, 0.68]
        .map((s, i) => {
          var v = [0, 1, 2].map((j) => sh(s, j + i));
          return `<path d="${v[0]}" fill="${c[i]}" opacity="${[0.6, 0.65, 0.6][i]}">${anim ? an("d", [v[0], v[1], v[2], v[0]], [1.1, 0.85, 0.7][i]) : ""}</path>`;
        })
        .join("") +
      "</g>"
    );
  }
  function tail(kind, A, C, pal, hw) {
    var s = C.skin,
      x = hw - 6,
      T = {
        lupo: () =>
          part(
            sp([
              [x, 228],
              [x + 30, 238],
              [x + 56, 214],
              [x + 58, 180],
              [x + 46, 156, 1],
              [x + 34, 180],
              [x + 22, 206],
              [x, 214]
            ]),
            s,
            {
              in: P(
                sp([
                  [x + 38, 178],
                  [x + 46, 150],
                  [x + 70, 160],
                  [x + 66, 192],
                  [x + 52, 188]
                ]),
                `fill="${pal.p}"`
              )
            }
          ),
        cane: () =>
          part(
            sp([
              [x, 226],
              [x + 24, 222],
              [x + 42, 196],
              [x + 40, 168, 1],
              [x + 26, 186],
              [x + 14, 206],
              [x, 212]
            ]),
            s,
            {
              in: P(
                sp([
                  [x + 24, 190],
                  [x + 40, 160],
                  [x + 56, 180],
                  [x + 40, 200]
                ]),
                `fill="${pal.p}"`
              )
            }
          ),
        gatto: () =>
          line(`M${x} 226 C${x + 60} 240 ${x + 24} 176 ${x + 54} 160`, INK, 14) +
          line(`M${x} 226 C${x + 60} 240 ${x + 24} 176 ${x + 54} 160`, s.b, 9.2) +
          line(`M${x + 44} 168 Q${x + 48} 163 ${x + 54} 160`, pal.dk, 9.2),
        leone: () =>
          line(`M${x} 226 C${x + 54} 240 ${x + 28} 186 ${x + 52} 172`, INK, 10) +
          line(`M${x} 226 C${x + 54} 240 ${x + 28} 186 ${x + 52} 172`, s.b, 5.4) +
          part(
            sp([
              [x + 46, 176],
              [x + 46, 158],
              [x + 62, 142, 1],
              [x + 66, 162],
              [x + 58, 178]
            ]),
            tone(pal.dk)
          ),
        toro: () =>
          line(`M${x} 224 C${x + 34} 226 ${x + 36} 250 ${x + 32} 282`, INK, 9) +
          line(`M${x} 224 C${x + 34} 226 ${x + 36} 250 ${x + 32} 282`, s.b, 4.6) +
          part(
            sp([
              [x + 27, 278],
              [x + 38, 278],
              [x + 40, 294],
              [x + 30, 306, 1],
              [x + 25, 292]
            ]),
            tone(pal.dk)
          ),
        animale: () =>
          part(
            sp([
              [x, 214],
              [x + 14, 212],
              [x + 18, 224],
              [x + 8, 234],
              [x, 230]
            ]),
            s
          )
      }[kind];
    if (!T) return "";
    return wave(kind === "cane" ? 11 : 5, 0.12, x, 222, T(), kind === "cane" ? 7 : 2);
  }

  /* ---------- mascotte della dieta ----------
     Ogni voce di MB: c colore di braccia e gambe, (x, y) spalla, b disegno del corpo con base a y=-5.
     Fa lo stesso movimento dell'avatar, sugli stessi tempi (lift, dep, floorK, DUR). */
  var mFace = (y, k) =>
      `<g transform="translate(0 ${y}) scale(${k || 1})">` +
      [-9, 9].map((x) => `<ellipse cx="${x}" rx="3.6" ry="5" fill="${INK}"/><circle cx="${x - 1}" cy="-2" r="1.4" fill="#fff"/>`).join("") +
      `<path d="M-5 9 Q0 15 5 9Z" fill="#8a2a38" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="-16" cy="7" rx="3" ry="1.8" fill="#ff6f86" opacity=".6"/><ellipse cx="16" cy="7" rx="3" ry="1.8" fill="#ff6f86" opacity=".6"/></g>`,
    mP = (d, c, w) => P(d, `fill="${c}" stroke="${INK}" stroke-width="${w || 2.6}" stroke-linejoin="round" stroke-linecap="round"`),
    mBand = (y, w) => mP(`M${-w} ${y} Q0 ${y - 8} ${w} ${y} L${w + 1.5} ${y + 7} Q0 ${y - 1} ${-w - 1.5} ${y + 7}Z`, "#e8412f", 2),
    mLine = (d, c, w) => P(d, `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"`);
  var MB = {
    avocado: {
      c: "#5a9a3c",
      x: 29,
      y: -44,
      b: () =>
        mP(
          "M0 -112 C16 -112 22 -92 26 -74 C32 -54 36 -44 33 -30 C30 -13 16 -6 0 -6 C-16 -6 -30 -13 -33 -30 C-36 -44 -32 -54 -26 -74 C-22 -92 -16 -112 0 -112Z",
          "#4d8a35"
        ) +
        `<path d="M0 -104 C11 -104 16 -88 20 -72 C26 -54 28 -44 26 -32 C23 -18 13 -13 0 -13 C-13 -13 -23 -18 -26 -32 C-28 -44 -26 -54 -20 -72 C-16 -88 -11 -104 0 -104Z" fill="#dff0a0"/><circle cy="-29" r="13" fill="#9a5a2b" stroke="${INK}" stroke-width="2.2"/><ellipse cx="-4" cy="-34" rx="4" ry="3" fill="#fff" opacity=".5"/>` +
        mFace(-72) +
        mBand(-87, 17)
    },
    broccolo: {
      c: "#a5cf6b",
      x: 17,
      y: -38,
      b: () =>
        mP("M-15 -60 Q-13 -30 -19 -12 Q-10 -5 0 -5 Q10 -5 19 -12 Q13 -30 15 -60Z", "#b5d97a") +
        mP("M-20 -52 C-44 -48 -50 -72 -34 -82 C-36 -104 -12 -112 -2 -101 C12 -114 36 -104 34 -83 C50 -72 44 -48 20 -52 Q0 -44 -20 -52Z", "#3c9a48") +
        mLine("M-30 -74 q5 -9 14 -7 M-6 -96 q8 -6 14 1 M22 -82 q9 0 11 8", "#7fd07a", 3.6) +
        mFace(-66)
    },
    uovo: {
      c: "#f1e4d3",
      x: 31,
      y: -38,
      k: 0.88,
      b: () =>
        mP("M0 -98 C20 -98 37 -62 37 -40 C37 -17 20 -5 0 -5 C-20 -5 -37 -17 -37 -40 C-37 -62 -20 -98 0 -98Z", "#fffaf0") +
        `<circle cy="-28" r="15" fill="#ffb928" stroke="#e08f10" stroke-width="2"/><ellipse cx="-5" cy="-33" rx="4.5" ry="3" fill="#fff" opacity=".7"/>` +
        mLine("M28 -60 Q33 -44 27 -26", "#e3d3bd", 4) +
        mFace(-62) +
        mBand(-78, 20)
    },
    banana: {
      c: "#f3c52e",
      x: 21,
      y: -46,
      b: () =>
        mP("M-6 -118 L5 -119 L8 -106 C28 -88 32 -36 14 -8 Q2 -2 -11 -8 C-26 -34 -26 -84 -7 -106Z", "#ffd93d") +
        mLine("M14 -94 C22 -70 22 -36 10 -12", "#d99c17", 3) +
        mP("M-6 -118 L5 -119 L6 -111 L-6 -110Z", "#8a5a2b", 2) +
        mFace(-68, 0.92) +
        mBand(-84, 20)
    },
    carota: {
      c: "#f28a2c",
      x: 21,
      y: -52,
      b: () =>
        mP(
          "M0 -92 C-16 -118 -26 -112 -20 -102 C-8 -92 -4 -90 0 -90 C4 -90 8 -92 20 -102 C26 -112 16 -118 0 -92Z M0 -90 C-9 -112 -5 -126 0 -126 C5 -126 9 -112 0 -90Z",
          "#46b35c",
          2.4
        ) +
        mP("M0 -94 C22 -96 30 -82 26 -62 C22 -38 12 -18 0 -4 C-12 -18 -22 -38 -26 -62 C-30 -82 -22 -96 0 -94Z", "#ff9838") +
        mLine("M12 -44 h9 M-19 -38 h8 M4 -26 h7", "#d46a14", 2.6) +
        mFace(-68) +
        mBand(-84, 22)
    },
    mela: {
      c: "#d63d33",
      x: 35,
      y: -40,
      k: 0.84,
      b: () =>
        mP("M0 -76 C-12 -90 -42 -86 -42 -50 C-42 -20 -22 -2 0 -9 C22 -2 42 -20 42 -50 C42 -86 12 -90 0 -76Z", "#ea4b3f") +
        mLine("M-31 -56 Q-30 -72 -17 -74", "#ffb3a8", 5) +
        mLine("M0 -76 Q-1 -90 5 -97", INK, 3.4) +
        mP("M4 -88 Q18 -103 31 -92 Q20 -80 4 -88Z", "#46b35c", 2.2) +
        mFace(-46)
    }
  };
  /* arto a due segmenti: pts(u) = [attacco, giunto, estremita'] */
  function mLimb(pts, c, w) {
    var id = "k" + ++U,
      d = (u) =>
        pts(u)
          .map((p, i) => (i ? "L" : "M") + f(p[0]) + " " + f(p[1]))
          .join(" "),
      use = (s, sw) => `<use href="#${id}" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<defs><path id="${id}" d="${d(ANIM ? 0 : T0)}">${ANIM ? an("d", samp(d), DUR) : ""}</path></defs>${use(INK, w + 4.6)}${use(c, w)}`;
  }
  function mascot(kind, k) {
    var B = MB[kind] || MB.avocado,
      LEG = 17,
      bar = MOVE === "squat" || MOVE === "stacchi" || MOVE === "panca",
      sx = B.x,
      sy = B.y - LEG,
      floor0 = -11,
      down = (u) => (MOVE === "squat" ? 12 * dep(u) : MOVE === "stacchi" ? 11 * floorK(u) : MOVE === "corsa" ? 0.8 * VY(u) : 0),
      press = (u) => 1 - dep(u),
      own = (d) => (d < 0 ? 0 : 0.5);
    /* mano, rispetto alla spalla */
    function hand(u, d) {
      var l;
      if (MOVE === "squat") return [d * 9, -4];
      if (MOVE === "stacchi") return [d * 5, lerp(25, floor0 - sy - down(u), floorK(u))];
      if (MOVE === "panca") return [d * 8, lerp(16, -7, press(u))];
      if (MOVE === "corsa") {
        l = 0.5 - 0.5 * Math.cos(2 * Math.PI * (u + own(d) - 0.9));
        return [d * lerp(12, 5, l), lerp(20, -1, l)];
      }
      l = lift(u + own(d));
      var a = lerp(0.12, 2.3, l);
      return [d * (10 + 15 * Math.sin(a) * 0.75), 14 + 15 * Math.cos(a)];
    }
    function elbow(u, d) {
      var h = hand(u, d);
      if (MOVE === "stacchi") return [h[0] * 0.5 + d * 1.5, h[1] * 0.5];
      return [d * (MOVE === "panca" ? lerp(17, 14, press(u)) : 13), MOVE === "panca" ? lerp(14, 6, press(u)) : 14];
    }
    var legs = [-1, 1]
      .map((d) => {
        var foot = (u) => {
          if (MOVE === "panca") return [d * 17, 0];
          if (MOVE === "squat") return [d * 14, -3];
          if (MOVE === "corsa") return [d * 8, key([-2, -2, -3, -6, -14, -19, -16, -8], u + own(d))];
          return [d * 10, -3];
        };
        var pts = (u) => {
          var F = foot(u),
            h = [d * 9, -LEG - 7 + down(u)],
            out = MOVE === "squat" ? 12 * dep(u) : MOVE === "stacchi" ? 6 * floorK(u) : MOVE === "panca" ? 5 : 0;
          return [h, [(h[0] + F[0]) / 2 + d * out, (h[1] + F[1]) / 2], F];
        };
        return (
          mLimb(pts, B.c, 4.4) +
          G("translate", (u) => f(foot(u)[0]) + " " + f(foot(u)[1] + 3), mP(`M${-d * 6} 0 Q${-d * 6} -7 0 -7 Q${d * 9} -7 ${d * 10} 0Z`, "#fff", 2.2))
        );
      })
      .join("");
    var plates = [-1, 1]
        .map((d) => {
          var x = sx + 17;
          return mP(`M${d * x} -11 h${d * 6} v22 h${-d * 6}Z M${d * (x + 6)} -7.5 h${d * 4} v15 h${-d * 4}Z`, "#ffc93c", 2);
        })
        .join(""),
      rod = mLine(`M${-sx - 31} 0 H${sx + 31}`, INK, 5.4) + mLine(`M${-sx - 31} 0 H${sx + 31}`, "#c3cad8", 1.8) + plates,
      barG = bar ? G("translate", (u) => "0 " + f(sy + hand(u, 1)[1] + (MOVE === "panca" ? 0 : down(u))), rod) : "",
      DN = (x) => G("translate", (u) => "0 " + f(down(u)), x);
    var body = DN(
        G(
          "scale",
          (u) => {
            var q = MOVE === "stacchi" ? 0.1 * floorK(u) : MOVE === "squat" ? 0.05 * dep(u) : 0.012 * breath(u);
            return (1 + q * 0.5).toFixed(3) + " " + (1 - q).toFixed(3);
          },
          `<g transform="translate(0 ${-LEG})">${B.b()}</g>`
        )
      ),
      arms = [-1, 1]
        .map((d) => {
          var S0 = [d * sx, sy],
            pts = (u) => [S0, [S0[0] + elbow(u, d)[0], S0[1] + elbow(u, d)[1]], [S0[0] + hand(u, d)[0], S0[1] + hand(u, d)[1]]],
            fist = `<circle r="4.6" fill="${B.c}" stroke="${INK}" stroke-width="2"/>`;
          var tool = MOVE === "curl" ? mLine("M-10 0 H10", INK, 4) + mP("M-14 -6.5 h5.5 v13 h-5.5Z M8.5 -6.5 h5.5 v13 h-5.5Z", "#ffc93c", 2) : "";
          return [mLimb(pts, B.c, 4.4), G("translate", (u) => f(pts(u)[2][0]) + " " + f(pts(u)[2][1]), tool + fist)];
        })
        .reduce((a, x) => [a[0] + x[0], a[1] + x[1]], ["", ""]);
    var under =
      MOVE === "panca"
        ? `<rect x="-62" y="-140" width="124" height="152" rx="14" fill="#1a1030" opacity=".1"/>` +
          mP("M-15 -128 H15 Q20 -128 20 -123 V-22 Q20 -17 15 -17 H-15 Q-20 -17 -20 -22 V-123 Q-20 -128 -15 -128Z", "#2c3248", 2.2)
        : MOVE === "corsa"
          ? mP("M-34 8 L-27 -9 H27 L34 8Z", "#434b68", 2.2) + mP("M-37 5 H37 L38 12 H-38Z", "#46b35c", 2.2)
          : `<ellipse cy="1" rx="34" ry="6" fill="#1a1030" opacity=".2"/>`;
    return `<g transform="scale(${f(100 * k * (B.k || 1)) / 100})">${under}${MOVE === "squat" ? barG : ""}${legs}${body}${DN(arms[0])}${bar && MOVE !== "squat" ? barG : ""}${DN(arms[1])}</g>`;
  }
  /* foglie dietro all'avatar: n cresce con il tempo passato a dieta */
  function leaves(n) {
    var X = [-122, -84, 10, 104, 126, 74, -74, -126],
      Y = [330, 372, 386, 340, 220, 120, 150, 250],
      o = "";
    for (var i = 0; i < n; i++) {
      var pos = X.map((_, j) => X[(j + i * 2) % 8] + (i % 2 ? 8 : -8) + " " + (Y[(j + i * 2) % 8] - i * 6)),
        dur = 5 + (i % 3);
      pos.push(pos[0]);
      o += `<g transform="translate(${pos[0]})">${ANIM ? anT("translate", pos, dur * 2) : ""}<g transform="rotate(${i * 50})">${ANIM ? anT("rotate", [i * 50, i * 50 + 360], dur) : ""}${mP("M0 -13 C11 -8 11 7 0 14 C-11 7 -11 -8 0 -13Z", ["#58c26a", "#8fdc6a", "#2f9e57"][i % 3], 2)}<path d="M0 -8 V12" stroke="${INK}" stroke-width="1.4" opacity=".6"/></g></g>`;
    }
    return `<g transform="translate(${CX} 0)">${o}</g>`;
  }
  /* ---------- corpo ---------- */
  function draw(kind, o) {
    var O = OB[o.obiettivo] || OB.Ipertrofia,
      S = SP[kind] || {},
      pal = PAL[kind],
      pr = clamp(o.p || 0, 0, 1),
      fg = clamp(o.fat || 0, 0, 1);
    MOVE = o.move || "curl";
    DUR = { curl: 3.8, panca: 3.4, squat: 4, stacchi: 4.2, corsa: 0.74 }[MOVE];
    NS = MOVE === "corsa" ? 16 : 24;
    ANIM = !!o.anim;
    T0 = o.t === undefined ? { curl: 0.31, panca: 0.2, squat: 0.36, stacchi: 0.22, corsa: 0.8 }[MOVE] : o.t;
    RIM = !o.aura ? null : o.aura >= 7 ? "#9fe2ff" : o.aura >= 4 ? "#ffd34a" : "#ffe9a0";
    var human = !pal.dk,
      armor = kind === "mecha",
      gel = kind === "slime",
      fem = !!S.fem,
      stage = o.stage === undefined ? stageOf(100 * Math.pow(pr, 1 / 0.75)) : o.stage;
    /* peso e altezza spostano un po' il grasso di partenza e la statura */
    var hcm = Number(o.altezza) || 175,
      bmi = (Number(o.peso) || 75) / Math.pow(hcm / 100, 2),
      adj = clamp((bmi - 23) / 12, -0.25, 0.25) * (1 - pr * 0.8);
    var M = clamp(lerp(O.m0, O.m1, pr) * (1 - fg * 0.5), 0, 1),
      F = clamp(lerp(O.f0, O.f1, pr) + adj + fg * 0.8, 0, 1.15);
    var A = {
      pr: pr,
      M: M,
      F: F,
      stage: stage,
      anim: !!o.anim,
      aura: o.aura || 0,
      sad: fg > 0.25,
      sadk: fg > 0.25 ? 0.9 : clamp(0.45 - pr * 2.5, 0, 0.45),
      tired: fg > 0.25 ? 0.5 : clamp(1 - pr / 0.14, 0, 1) * (o.aura ? 0.3 : 0.85),
      fierce: fg > 0.25 ? 0 : clamp((pr - 0.25) / 0.6, 0, 1)
    };
    var C = { skin: tone(pal.s, human ? 0.24 : 0.3), c: O.c, band: stage >= 4 || (stage < 2 && o.aura) ? "#ffc93c" : O.c },
      s = C.skin;
    var def = clamp((M - 0.18) * 1.35, 0, 1) * clamp(1 - F * 1.5, 0, 1); // definizione muscolare
    var aw = S.aw || 1,
      sl = lerp(7, 0, clamp(pr * 2, 0, 1)) + fg * 6;
    var nk = (8.5 + 9.5 * M + 4 * F) * (fem ? 0.78 : 1),
      sw = (34 + 34 * M + 7 * F) * (S.sw || 1),
      cw = (28 + 23 * M + 13 * F) * (fem ? 0.93 : S.sw || 1),
      ww = (22 + 8 * M + 32 * F) * (S.ww || 1) * (fem ? 0.92 : 1),
      hw0 = (25 + 5 * M + 17 * F) * (fem ? 1.1 : 1);
    var tw = 12.5 + 10.5 * M + 7.5 * F,
      cc = tw + 3,
      hw = Math.max(hw0, cc + tw * 0.93),
      kn = 8.5 + 3.6 * M + 3 * F,
      ca = 9 + 7.6 * M + 4 * F,
      ank = 6 + 1.6 * M + 1.5 * F,
      kx = cc + 3 + 2 * M,
      ax = cc + 5 + 5 * M;
    var out = "",
      sh = sl * 0.5; // sh: spalle cadenti
    var trap = 121 - 6 * M + sh;

    /* gambe: anca, ginocchio e caviglia si muovono, la forma segue le ossa */
    var wide = MOVE === "squat" ? 15 : 0;
    function legJ(d, u) {
      var v = u + (d < 0 ? 0 : 0.5),
        dy = VY(u),
        k;
      if (MOVE === "squat") {
        k = dep(u);
        return {
          h: [d * (cc + 3 * k), 238 + dy],
          k: [d * (kx + 8 + 25 * k), 312 + 8 * k],
          a: [d * (ax + wide), 378],
          s: 1,
          t: 1 + 0.13 * k,
          o: 1 - 0.3 * k
        };
      }
      if (MOVE === "stacchi") {
        k = floorK(u);
        return { h: [d * (cc + 2 * k), 238 + dy], k: [d * (kx + 13 * k), 312 + 2 * k], a: [d * ax, 378], s: 1, t: 1 + 0.12 * k };
      }
      if (MOVE === "corsa")
        return {
          h: [d * cc, 238 + dy],
          k: [d * (kx - 1), key([306, 312, 316, 318, 313, 299, 287, 292], v)],
          a: [d * (ax + key([-6, -7, -7, -6, -4, -2, -3, -5], v)), key([380, 380, 377, 370, 349, 333, 335, 360], v)],
          s: key([1.06, 1.03, 0.99, 0.94, 0.86, 0.85, 0.95, 1.06], v),
          t: key([1.05, 1, 1, 1, 1, 1.04, 1.12, 1.12], v)
        };
      if (MOVE === "panca") return { h: [d * cc, 238], k: [d * (kx + 20), 292], a: [d * (ax + 24), 324], s: 1, t: 1.08 };
      return { h: [d * cc, 238], k: [d * kx, 312], a: [d * ax, 378], s: 1, t: 1 };
    }
    var nrm = (a, b, d) => {
      var x = b[0] - a[0],
        y = b[1] - a[1],
        L = Math.hypot(x, y) || 1;
      return [(y / L) * d, (-x / L) * d];
    };
    var at2 = (a, b, t, n, w) => [lerp(a[0], b[0], t) + n[0] * w, lerp(a[1], b[1], t) + n[1] * w];
    var legMove = MOVE === "squat" || MOVE === "stacchi" || MOVE === "corsa";
    [-1, 1].forEach((d) => {
      var LP = (u) => {
        var j = legJ(d, u),
          n = nrm(j.h, j.k, d),
          m = nrm(j.k, j.a, d),
          q = [(n[0] + m[0]) / 2, (n[1] + m[1]) / 2],
          t = j.t;
        return sp([
          at2(j.h, j.k, 0.04, n, tw * 0.4),
          at2(j.h, j.k, 0.3, n, tw * 0.86 * t * (j.o || 1)),
          at2(j.h, j.k, 0.68, n, Math.max(tw * 0.92, kn * 1.12) * t * (j.o || 1)),
          at2(j.k, j.k, 0, q, kn * 1.04 * t),
          at2(j.k, j.a, 0.36, m, ca * 1.12 * j.s),
          at2(j.a, j.a, 0, m, ank * j.s),
          at2(j.a, j.a, 0, [0, 1], 9),
          at2(j.a, j.a, 0, m, -ank * j.s),
          at2(j.k, j.a, 0.33, m, -ca * 0.86 * j.s),
          at2(j.k, j.k, 0, q, -kn * t),
          at2(j.h, j.k, 0.68, n, -Math.max(tw * 0.8, kn)),
          at2(j.h, j.k, 0.3, n, -tw * 0.72),
          at2(j.h, j.k, 0.04, n, -tw * 0.4)
        ]);
      };
      var kneeL = G(
        "translate",
        (u) => {
          var j = legJ(d, u);
          return f(j.k[0]) + " " + f(j.k[1]);
        },
        line(`M${f(-kn * 0.55)} 5 Q0 10 ${f(kn * 0.55)} 5`, s.k, 1.6, 0.6) +
          line(
            `M${f(d * tw * 0.3)} -30 Q${f(d * kn * 0.62)} -14 ${f(d * kn * 0.4)} -6 M${f(-d * tw * 0.5)} -24 Q${f(-d * kn * 0.75)} -12 ${f(-d * kn * 0.35)} -6`,
            s.k,
            1.7,
            def * (MOVE === "squat" ? 0.4 : 1)
          ) +
          line(`M${f(d * ca * 0.3)} 16 Q${f(d * ca * 0.7)} 34 ${f(d * 3)} 48`, s.k, 1.5, def * 0.8)
      );
      out += partA(LP, s, { still: !legMove, in: kneeL });
      var sc = tone(stage === 0 ? "#b9bfcc" : stage === 1 ? "#e9ecf2" : stage === 4 ? "#ffffff" : O.c),
        a = ank;
      var shoe =
        part(
          sp([
            [d * (-a - 1.5), -10, 1],
            [d * (a + 1.5), -10, 1],
            [d * (a + 1.5), 2],
            [d * (-a - 1.5), 2]
          ]),
          tone("#f7f7fb"),
          { w: 2 }
        ) +
        part(
          sp([
            [d * (-a - 2.5), -1, 1],
            [d * (a + 2.5), -2, 1],
            [d * (a + 7), 9],
            [d * (a + 12), 15],
            [d * (a + 11), 20, 1],
            [d * (-a - 6), 20, 1],
            [d * (-a - 6.5), 13],
            [d * (-a - 4), 7]
          ]),
          sc,
          { in: `<rect x="${f(-a - 14)}" y="15.5" width="${f(2 * a + 28)}" height="6" fill="${stage === 4 ? O.c : "#ffffff"}"/>` }
        ) +
        line(`M${f(-3.5)} 3 h7 M-4 7.5 h8.5`, INK, 1.5, 0.75) +
        line(`M${f(d * (a + 1))} 13 Q${f(d * (a + 5))} 8 ${f(d * (a + 9))} 13`, sc.k, 1.6, 0.5);
      out += G(
        "translate",
        (u) => {
          var j = legJ(d, u);
          return f(j.a[0]) + " " + f(j.a[1]);
        },
        G("scale", (u) => legJ(d, u).s.toFixed(3), shoe)
      );
    });
    /* squat: maglia dentro ai pantaloncini e cosce davanti al busto */
    var legsS = MOVE === "squat" ? out : "",
      low = legsS ? "" : out,
      HIP = (x) => G("translate", (u) => "0 " + f(VY(u)), x),
      tq = (u) => (1 + 0.006 * breath(u)) * (1 - LN(u)),
      UP = (x) =>
        HIP(
          rot(
            1.7,
            0.02,
            0,
            236,
            G(
              "translate",
              (u) => "0 " + (236 - 236 * tq(u)).toFixed(2),
              G("scale", (u) => (1 + 0.1 * LN(u)).toFixed(3) + " " + tq(u).toFixed(4), x)
            )
          )
        ),
      /* testa, braccia e bilanciere seguono le spalle senza schiacciarsi */
      UPR = MOVE === "squat" || MOVE === "stacchi" ? (x) => HIP(G("translate", (u) => "0 " + (102 * LN(u) - 0.6 * breath(u)).toFixed(2), x)) : UP;
    out = "";
    /* busto */
    var torso = mir([
      [0, 108],
      [nk, 108],
      [nk + 1, trap - 6],
      [nk + (sw - nk) * 0.45, trap + 1],
      [sw - 5, 129 + sh],
      [sw - 4, 143 + sh],
      [cw + 1, 160],
      [cw - 1 + F * 3, 178],
      [ww, fem ? 200 : 205],
      [hw - 2, 229],
      [hw - 9, 238],
      [0, 241]
    ]);
    out += part(sp(torso), s, {
      sx: -6,
      sy: -2,
      in:
        human || armor || gel || kind === "alieno"
          ? ""
          : P(
              sp(
                mir([
                  [0, 136],
                  [cw * 0.42, 142],
                  [ww * 0.62, 176],
                  [ww * 0.62, 214],
                  [0, 240]
                ])
              ),
              `fill="${pal.p}"`
            )
    });
    out += P(`M${f(-nk)} 110 Q0 ${f(136 - 4 * M)} ${f(nk)} 110 Z`, `fill="${s.d}"`); // ombra del collo
    out += line(
      `M${f(-nk - 1)} ${f(trap + 1)} Q${f(-nk * 0.5)} 127 -4 ${f(131)} M${f(nk + 1)} ${f(trap + 1)} Q${f(nk * 0.5)} 127 4 131`,
      s.k,
      1.4,
      0.4 + 0.4 * def
    );

    /* abbigliamento */
    var py = 158 + 5 * M,
      lk = O.c,
      W = {};
    if (stage === 0) W = { top: "loose", c: "#aab1c2", b: "#6f7890", len: 1 };
    else if (stage === 1) W = { top: "tee", c: O.c, b: "#343c55", len: 0 };
    else if (stage === 2) W = { top: "tank", c: O.c, b: "#262d44", len: 0, stripe: O.c };
    else if (stage === 3) W = { top: "tank", c: "#262a3d", b: O.c, len: 0, trim: O.c, stripe: "#ffffff" };
    else
      W =
        {
          Ipertrofia: { top: "bare", b: O.c, stripe: "#ffc93c" },
          Forza: { top: "tank", c: "#23232f", b: "#23232f", trim: O.c, belt: 1, stripe: O.c },
          Dimagrimento: { top: "tank", c: O.c, b: "#13606b", trim: "#ffffff", stripe: "#ffffff" },
          Mantenimento: { top: "tee", c: O.c, b: "#1f5b38", trim: "#ffffff", stripe: "#ffffff" },
          Ricomposizione: { top: "tank", c: O.c, b: "#33207a", trim: "#ffc93c", stripe: "#ffc93c" }
        }[o.obiettivo] || {};
    if (fem && W.top === "bare") W = { top: "bra", c: O.c, b: "#262a3d", trim: "#ffc93c", stripe: "#ffc93c" };
    var bT = tone(W.b, 0.32);
    if (W.top === "bare" || W.top === "bra") out += body();
    low += UP(out);
    out = "";
    if (kind === "samurai") W.len = 2;
    if (kind === "ninja" || kind === "vampiro") W.len = 1;
    var keep = out;
    out = "";
    /* pantaloncini: seguono anca e coscia */
    var hwid = W.len ? ank + (W.len === 2 ? 15 : 5) : tw * 1.04 + (fem ? 1 : 4),
      ht = fem ? 0.46 : 0.66;
    [-1, 1].forEach((d) => {
      var SPt = (u) => {
        var j = legJ(d, u),
          dy = VY(u),
          n = nrm(j.h, j.k, d),
          m = nrm(j.k, j.a, d),
          top = [[0, 226 + dy, 1], [d * (hw + 0.5), 226 + dy, 1], at2(j.h, j.k, 0.26, n, (tw * 1.08 * j.t + 3) * (j.o || 1))];
        if (W.len)
          return sp(
            top.concat(
              [at2(j.k, j.k, 0, n, kn * j.t + (W.len === 2 ? 11 : 5))],
              [
                at2(j.k, j.a, 0.38, m, ca + (W.len === 2 ? 11 : 5)),
                at2(j.k, j.a, 0.84, m, hwid).concat(1),
                at2(j.k, j.a, 0.86, m, -hwid).concat(1),
                at2(j.k, j.a, 0.36, m, -ca - 3.5),
                at2(j.k, j.k, 0, n, -kn * j.t - 5)
              ],
              [
                [d * 1.2, 253 + dy, 1],
                [0, 250 + dy, 1]
              ]
            )
          );
        return sp(
          top.concat([
            at2(j.h, j.k, ht, n, hwid * j.t * (j.o || 1)).concat(1),
            at2(j.h, j.k, ht + 0.03, n, -hwid + 3).concat(1),
            [d * 1.2, 253 + dy, 1],
            [0, 250 + dy, 1]
          ])
        );
      };
      /* la riga laterale e' un tratto colorato, non un riempimento */
      var sf = (u) => {
        var j = legJ(d, u),
          n = nrm(j.h, j.k, d),
          dy = VY(u),
          e = W.len
            ? [at2(j.k, j.k, 0, n, kn + (W.len === 2 ? 7 : 1.5)), at2(j.k, j.a, 0.9, nrm(j.k, j.a, d), hwid - 4.5)]
            : [at2(j.h, j.k, ht + 0.05, n, hwid * j.t * (j.o || 1) - 4.5)];
        return sp([[d * (hw - 2), 224 + dy], at2(j.h, j.k, 0.26, n, (tw * 1.08 * j.t + 3) * (j.o || 1) - 5)].concat(e), 1);
      };
      var stripe = W.stripe
        ? `<path d="${sf(ANIM ? 0 : T0)}" fill="none" stroke="${W.stripe}" stroke-width="3.2">${ANIM && legMove ? an("d", samp(sf), DUR) : ""}</path>`
        : "";
      out += partA(SPt, bT, {
        still: !legMove,
        in:
          (W.len === 2 && !legMove
            ? [0.1, 0.45, 0.8]
                .map((t) =>
                  line(
                    `M${f(d * (cc - tw * 0.5 + t * tw * 1.6))} 246 Q${f(d * (kx - 6 + t * 18))} 310 ${f(d * (ax - hwid + t * hwid * 2))} 364`,
                    bT.k,
                    2,
                    0.8
                  )
                )
                .join("")
            : "") +
          stripe +
          HIP(line(`M${f(d * 5)} 252 Q${f(d * 11)} 262 ${f(d * (cc - 2))} 266`, bT.k, 1.6, 0.7))
      });
    });
    if (kind === "pugile" && stage < 4)
      out += HIP(
        part(
          ((y) => `M${f(-hw - 2)} ${y} Q0 ${y + 5} ${f(hw + 2)} ${y} V${y + 11} Q0 ${y + 16} ${f(-hw - 2)} ${y + 11}Z`)(MOVE === "squat" ? 225 : 233),
          tone(stage ? "#ffffff" : "#8d95a8"),
          { w: 2.2, sx: -8 }
        )
      );
    if (MOVE === "squat") {
      legsS += out;
      out = "";
    }
    out = keep + out;
    low += out;
    out = "";
    if (W.top && W.top !== "bare") {
      var cT = tone(W.c, 0.32),
        lo = W.top === "loose" ? 5 : W.top === "tee" ? 2 : 1,
        hm = 235 + (W.top === "loose" ? 9 : 0),
        g,
        sIn = nk + Math.max(9, (sw - nk) * 0.46);
      if (W.top === "bra")
        g = mir([
          [0, 142],
          [nk * 0.72, 134],
          [nk + 2.5, trap - 4],
          [nk + 4, trap - 20, 1],
          [sIn - 1, trap - 20, 1],
          [sIn - 2, trap + 4],
          [sw * 0.62, 145],
          [cw + 1.5, 162],
          [cw, 180, 1],
          [0, 183]
        ]);
      else if (W.top === "tank")
        g = mir([
          [0, 143],
          [nk * 0.72, 134],
          [nk + 2.5, trap - 4],
          [nk + 4, trap - 20, 1],
          [sIn + 1, trap - 20, 1],
          [sIn, trap + 4],
          [sw * 0.68, 146],
          [cw + 2, 164],
          [cw + F * 3, 180],
          [ww + 1.5, 206],
          [hw + 1, hm - 2, 1],
          [0, hm + 2 + F * 4]
        ]);
      else
        g = mir([
          [0, trap + 9],
          [nk * 0.75, trap + 4],
          [nk + 1.5, trap - 7],
          [nk + 3, trap - 22, 1],
          [sw + 8, trap - 14, 1],
          [sw + 1, 146 + sh],
          [cw + lo, 164],
          [cw + lo + F * 3, 182],
          [ww + lo * 1.4, 208],
          [hw + lo, hm - 2, 1],
          [0, hm + 2 + F * 4]
        ]);
      var inn = "";
      var pc = cw * 0.86;
      if (M > 0.2 || fem)
        inn += P(
          `M0 ${f(py + 1)} Q${f(pc * 0.5)} ${f(py + 11)} ${f(pc)} ${f(py - 6)} L${f(pc)} ${f(py - 1)} Q${f(pc * 0.5)} ${f(py + 18)} 0 ${f(py + 8)} Q${f(-pc * 0.5)} ${f(py + 18)} ${f(-pc)} ${f(py - 1)} L${f(-pc)} ${f(py - 6)} Q${f(-pc * 0.5)} ${f(py + 11)} 0 ${f(py + 1)}Z`,
          `fill="${cT.d}" opacity="${clamp(fem ? 0.75 : (M - 0.2) * 1.6, 0, 0.9).toFixed(2)}"`
        );
      if (W.top !== "bra") {
        inn += line(
          `M${f(ww * 0.72)} 196 Q${f(ww * 0.4)} 204 ${f(ww * 0.2)} 202 M${f(-ww * 0.8)} 214 Q${f(-ww * 0.4)} 222 ${f(-ww * 0.1)} 218`,
          cT.k,
          1.5,
          0.55
        );
        if (F > 0.35) inn += line(`M${f(-ww * 0.7)} 222 Q0 ${f(234 + F * 5)} ${f(ww * 0.7)} 222`, cT.k, 1.6, clamp(F, 0, 0.7));
        if (def > 0.25)
          inn += line(`M0 ${f(py + 16)} V222 M${f(-ww * 0.42)} 190 H${f(ww * 0.42)} M${f(-ww * 0.4)} 205 H${f(ww * 0.4)}`, cT.k, 1.4, def * 0.45);
      }
      /* il tessuto e' ritagliato sulla sagoma delle spalle: le spalline girano sopra al trapezio */
      var gd = sp(g),
        gi = "g" + ++U,
        tee = W.top === "tee" || W.top === "loose",
        fat = tee ? 2.2 : 1.5;
      var over = sp(
        mir([
          [0, 100],
          [nk + fat, 100],
          [nk + 1 + fat, trap - 6 - fat * 0.4],
          [nk + (sw - nk) * 0.45 + fat * 0.3, trap + 1 - fat],
          [sw - 5 + fat, 129 + sh - fat],
          [sw - 4 + fat, 143 + sh],
          [cw + 4, 160],
          [cw + 4, 178],
          [ww, 205],
          [0, 215]
        ])
      );
      var half = `<rect x="-160" y="150" width="320" height="220"/>`;
      /* pieghe che seguono il corpo */
      inn += line(
        `M${f(cw * 0.96)} 158 Q${f(cw * 0.7)} 164 ${f(cw * 0.46)} 160 M${f(-cw * 0.96)} 160 Q${f(-cw * 0.72)} 168 ${f(-cw * 0.5)} 165` +
          (tee ? ` M${f(sw * 0.8)} 138 Q${f(cw * 0.75)} 150 ${f(cw * 0.6)} 152 M${f(-sw * 0.8)} 138 Q${f(-cw * 0.75)} 150 ${f(-cw * 0.62)} 153` : ""),
        cT.k,
        1.9,
        0.5
      );
      out += `<defs><clipPath id="${gi}a"><path d="${over}"/>${half}</clipPath><clipPath id="${gi}b"><path d="${gd}"/></clipPath></defs>`;
      /* ombra della stoffa sulla pelle */
      if (!tee)
        out += `<g clip-path="url(#${gi}c)"><g clip-path="url(#${gi}a)"><path d="${gd}" transform="translate(1.6 2.6)" fill="${s.d}" opacity=".9"/></g></g>`;
      out += `<g clip-path="url(#${gi}a)">${part(gd, cT, { sx: -6, sy: -2, in: inn })}</g>`;
      /* bordino su scollo e giromanica, poi il contorno delle spalle sopra al tessuto */
      var hem1 = W.trim || cT.d,
        nl = tee
          ? [
              [-nk - 3, trap - 22],
              [-nk - 1.5, trap - 7],
              [-nk * 0.75, trap + 4],
              [0, trap + 9],
              [nk * 0.75, trap + 4],
              [nk + 1.5, trap - 7],
              [nk + 3, trap - 22]
            ]
          : [
              [-nk - 4, trap - 20],
              [-nk - 2.5, trap - 4],
              [-nk * 0.72, 134],
              [0, W.top === "bra" ? 142 : 143],
              [nk * 0.72, 134],
              [nk + 2.5, trap - 4],
              [nk + 4, trap - 20]
            ];
      var si2 = W.top === "bra" ? sIn - 2 : sIn,
        ah = tee
          ? ""
          : [-1, 1]
              .map((d) =>
                sp(
                  [
                    [d * (si2 + 1), trap - 20],
                    [d * si2, trap + 4],
                    [d * sw * (W.top === "bra" ? 0.62 : 0.68), W.top === "bra" ? 145 : 146],
                    [d * (cw + 2), 164]
                  ],
                  1
                )
              )
              .join("");
      out += `<g clip-path="url(#${gi}a)"><g clip-path="url(#${gi}b)"><path d="${sp(nl, 1)}${ah}" fill="none" stroke="${hem1}" stroke-width="8.4"/><path d="${sp(nl, 1)}${ah}" fill="none" stroke="${INK}" stroke-width="2.4"/></g></g>`;
      out += `<g clip-path="url(#${gi}b)"><path d="${over}" fill="none" stroke="${INK}" stroke-width="2.8" clip-path="url(#${gi}c)"/></g><defs><clipPath id="${gi}c"><rect x="-160" y="60" width="320" height="${f(90 + sh)}"/></clipPath></defs>`;
      if (stage >= 2 && W.top !== "bra")
        out += `<g transform="translate(0 ${f(py - 4)}) scale(${f(0.9 + M * 0.4)})"><path d="M3 -9 L-6 2 L-0.5 2 L-3 10 L6.5 -2 L1 -2Z" fill="${stage === 3 ? O.c : "#fff"}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/></g>`;
    }
    function body() {
      var q = "",
        pc = cw * 0.84,
        od = Math.max(def, 0.15);
      if (!fem) {
        [-1, 1].forEach((d) => {
          q += P(
            `M${d * 1.2} ${f(py - 22)} Q${f(d * pc * 0.6)} ${f(py - 28)} ${f(d * pc * 1.04)} ${f(py - 14)} Q${f(d * pc)} ${f(py + 5)} ${f(d * pc * 0.52)} ${f(py + 8)} Q${f(d * 5)} ${f(py + 8)} ${d * 1.2} ${f(py)}Z`,
            `fill="${s.l}" opacity="${(od * 0.35).toFixed(2)}"`
          );
          q += P(
            `M${d * 1.2} ${f(py)} Q${f(d * 5)} ${f(py + 8)} ${f(d * pc * 0.52)} ${f(py + 8)} Q${f(d * pc)} ${f(py + 5)} ${f(d * pc * 1.04)} ${f(py - 14)} Q${f(d * pc * 1.08)} ${f(py + 10)} ${f(d * pc * 0.55)} ${f(py + 14)} Q${f(d * 4)} ${f(py + 13)} ${d * 1.2} ${f(py + 6)}Z`,
            `fill="${s.d}" opacity="${od.toFixed(2)}"`
          );
          q += line(
            `M${d * 1.2} ${f(py)} Q${f(d * 5)} ${f(py + 8)} ${f(d * pc * 0.52)} ${f(py + 8)} Q${f(d * pc)} ${f(py + 5)} ${f(d * pc * 1.03)} ${f(py - 13)}`,
            s.k,
            1.8,
            od
          );
          q += line(
            `M${f(d * cw * 0.95)} ${f(py + 14)} l${f(-d * 9)} 5 M${f(d * cw * 0.9)} ${f(py + 23)} l${f(-d * 9)} 5 M${f(d * cw * 0.82)} ${f(py + 32)} l${f(-d * 8)} 5`,
            s.k,
            1.5,
            def * 0.8
          );
        });
        q += line(`M0 ${f(py - 20)} V${f(py + 2)}`, s.k, 1.5, od);
      }
      var a0 = fem ? 188 : py + 17,
        aw2 = ww * 0.44,
        st = fem ? 11.5 : 14.5;
      for (var r = 0; r < 3; r++)
        [-1, 1].forEach((d) => {
          var y = a0 + r * st,
            w = aw2 * (1 - r * 0.07);
          q += P(
            `M${d * 1.4} ${f(y)} Q${f(d * w * 0.6)} ${f(y - 1.5)} ${f(d * w)} ${f(y + 1.5)} Q${f(d * w * 1.05)} ${f(y + st * 0.7)} ${f(d * w * 0.8)} ${f(y + st - 2.4)} Q${f(d * w * 0.4)} ${f(y + st - 0.8)} ${d * 1.4} ${f(y + st - 2)}Z`,
            `fill="${s.l}" fill-opacity="${(def * 0.4).toFixed(2)}" stroke="${s.k}" stroke-opacity="${(def * (fem ? 0.45 : 0.8)).toFixed(2)}" stroke-width="1.4"`
          );
        });
      q += line(
        `M${f(-ww * 0.86)} 208 Q${f(-ww * 0.6)} 222 ${f(-ww * 0.3)} 232 M${f(ww * 0.86)} 208 Q${f(ww * 0.6)} 222 ${f(ww * 0.3)} 232`,
        s.k,
        1.6,
        def
      );
      return q;
    }
    if (armor && M > 0)
      out += `<circle cx="0" cy="${f(py - 12)}" r="${f(6 + 4 * M)}" fill="#0b3b56" stroke="${INK}" stroke-width="2.4"/><circle cx="0" cy="${f(py - 12)}" r="${f(3.4 + 3 * M)}" fill="#4defff"/><circle cx="-1.5" cy="${f(py - 14)}" r="1.8" fill="#fff"/>`;
    if (kind === "oni")
      out += [-4, -3, -2, -1, 0, 1, 2, 3, 4]
        .map((i) => {
          var t = i / 4,
            x = t * (nk + 9),
            y = trap + 4 + 24 * (1 - t * t);
          return `<circle cx="${f(x)}" cy="${f(y)}" r="4.6" fill="#7a4bd0" stroke="${INK}" stroke-width="1.8"/><circle cx="${f(x - 1.4)}" cy="${f(y - 1.5)}" r="1.2" fill="#fff"/>`;
        })
        .join("");
    low += UP(out) + legsS;
    out = "";
    /* cintura da campione */
    if (stage >= 4 || o.aura >= 3) {
      var by = W.top === "bare" || W.top === "bra" ? 225 : 222,
        bh = o.obiettivo === "Forza" && stage >= 4 ? 15 : 10,
        hb = hw + 2.5;
      out +=
        part(
          `M${f(-hb)} ${by} Q0 ${by + 5} ${f(hb)} ${by} L${f(hb)} ${by + bh} Q0 ${by + bh + 5} ${f(-hb)} ${by + bh}Z`,
          tone(o.obiettivo === "Forza" && stage >= 4 ? "#8a4b24" : "#ffc93c"),
          { sx: -8 }
        ) +
        part(`M-9 ${by - 1} H9 V${by + bh + 6} H-9Z`, tone("#ffe48a"), { w: 2, sx: -2 }) +
        `<path d="M0 ${by + 1.5} l1.8 3.8 4 .5 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.5Z" fill="${O.c}"/>`;
    }
    low += HIP(out);
    out = "";
    if (o.obiettivo === "Mantenimento" && stage >= 3)
      out +=
        line(`M${f(-nk - 2)} ${f(trap)} L0 160 L${f(nk + 2)} ${f(trap)}`, INK, 6) +
        line(`M${f(-nk - 2)} ${f(trap)} L0 160 L${f(nk + 2)} ${f(trap)}`, "#d8392f", 3.4) +
        `<circle cx="0" cy="166" r="9.5" fill="#ffc93c" stroke="${INK}" stroke-width="2.2"/><circle cx="-2" cy="164" r="4.5" fill="#fff" opacity=".6"/>`;
    if (o.obiettivo === "Dimagrimento" && stage >= 2 && stage < 4)
      out += part(`M${f(-ww - 3)} 205 Q0 213 ${f(ww + 3)} 205 L${f(ww + 3)} 213 Q0 221 ${f(-ww - 3)} 213Z`, tone("#ffd21f"), {
        w: 1.9,
        in: line([-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => `M${f(i * ww * 0.24)} 206 v6`).join(""), "#6a5200", 1.2)
      });

    /* braccia: il gomito resta al fianco, l'avambraccio sale in avanti (prospettiva) e un po' in fuori */
    var ua = (6.6 + 11 * M + 4 * F) * aw,
      dr = (9.5 + 12.5 * M + 4 * F) * aw,
      el = (5.6 + 4 * M + 2.6 * F) * aw,
      fw = (6.4 + 7.6 * M + 3 * F) * aw,
      wr = (4.6 + 2.2 * M + 1.4 * F) * aw,
      UL = 51,
      FL = 44,
      hr = 7.6 + 1.9 * M;
    var ang = 6 + 7 * M + 14 * F;
    var dbS = [0.62, 0.8, 1, 1.2, 1.42][stage],
      dbC = tone(stage >= 4 ? "#ffc93c" : stage === 0 ? "#f28fb1" : "#5b6480", 0.35),
      arms = "",
      R2D = 180 / Math.PI,
      fists = "",
      yb = 129 + sh + dr * 0.25;
    var curl = MOVE === "curl",
      PH = [34, 37, 40, 43, 46][stage],
      barTop = 134 + sh + dr * 0.25 + 95,
      barD = (u) => barTop + (398 - PH - barTop - VY(u) - 102 * LN(u)) * Math.pow(floorK(u), 3),
      whip = (u) => {
        var b = (c, w) => Math.exp(-Math.pow((u - c) / w, 2)),
          a = 0.6 + stage;
        return MOVE === "squat"
          ? a * (1.3 * b(0.48, 0.09) - 0.7 * b(0.12, 0.08) - 0.7 * b(0.76, 0.07))
          : MOVE === "stacchi"
            ? a * (1.4 * b(0.14, 0.07) - 0.7 * b(0.44, 0.07))
            : 0;
      },
      benchY = (u) => lerp(164, 134, 1 - dep(u)),
      benchS = (u) => lerp(1, 1.11, 1 - dep(u));
    [-1, 1].forEach((d) => {
      var L = (u) => (curl ? lift(u + (d < 0 ? 0 : 0.5)) : MOVE === "corsa" ? 0.55 : MOVE === "panca" ? 0.3 * dep(u) : 0.5),
        sx = d * (sw - dr * 0.62),
        sy = 134 + sh + dr * 0.25;
      /* gomito e mano per i movimenti con bilanciere e per la corsa, rispetto alla spalla */
      function tgt(u) {
        var hx = dr * 0.62,
          k;
        if (MOVE === "squat") return { e: [hx + 15, 37], h: [hx + 13, yb - sy], z: 0 };
        if (MOVE === "stacchi") {
          k = Math.max(4, kx + kn + 24 - sx * d);
          var len = barD(u) - sy;
          return { e: [k * 0.5 + 3, len * 0.5], h: [k, len], z: 0.35 * floorK(u) };
        }
        if (MOVE === "panca") {
          k = dep(u);
          return { e: [hx + lerp(13, 31, k), lerp(20, 33, k)], h: [hx + 15, benchY(u) - sy], z: lerp(1.1, 0.2, k) };
        }
        k = 0.5 - 0.5 * Math.cos(2 * Math.PI * (u + (d < 0 ? 0 : 0.5) - 0.9));
        return { e: [lerp(15, 7, k) + 3 * M, lerp(37, 42, k)], h: [lerp(9, -7, k) + 4 * M, lerp(63, 6, k)], z: lerp(-0.35, 1, k) };
      }
      function pose(u) {
        if (!curl) {
          var t = tgt(u),
            A1 = Math.atan2(t.e[0], t.e[1]) * R2D,
            X = t.h[0] - t.e[0],
            Y = t.h[1] - t.e[1],
            B = Math.atan2(X, Y) * R2D;
          if (MOVE === "corsa") {
            if (B > 90) B -= 360;
          } else if (B < -90) B += 360;
          return { l: L(u), a: B - A1, ua: A1, us: Math.hypot(t.e[0], t.e[1]) / UL, n: Math.max(6, Math.hypot(X, Y)), z: t.z };
        }
        var l = L(u),
          x,
          y,
          z,
          th = lerp(0.12, 2.42 - 0.12 * M, l);
        x = Math.sin(th) * 0.52;
        y = Math.cos(th);
        z = Math.sin(th) * 0.85;
        return { l: l, us: 1, a: Math.atan2(x, y) * R2D, n: FL * Math.hypot(x, y), z: z };
      }
      var upD = sp([
        [-d * dr * 0.62, -dr * 0.5],
        [d * dr * 0.1, -dr * 0.98],
        [d * dr * 0.86, -dr * 0.45],
        [d * dr * 1.02, 6],
        [d * ua * 0.96, 20],
        [d * ua * 1.04, 32],
        [d * el * 1.02, UL - 2],
        [d * el * 0.6, UL + el * 0.6],
        [-d * el * 0.6, UL + el * 0.6],
        [-d * el, UL - 2],
        [-d * ua * 1.05, 28],
        [-d * ua * 0.95, 12]
      ]);
      var fPath = (u) => {
        var p = pose(u),
          k = p.n / FL,
          q = 1 + 0.12 * p.z;
        return sp(
          [
            [d * el * 0.98, -3],
            [d * fw * 1.08 * q, 10 * k],
            [d * fw * 0.84 * q, 24 * k],
            [d * wr * q, p.n],
            [-d * wr * q, p.n],
            [-d * fw * 0.88 * q, 22 * k],
            [-d * fw * q, 9 * k],
            [-d * el * 0.98, -3]
          ],
          1
        );
      };
      var id = "f" + ++U,
        fd = fPath(ANIM ? 0 : T0),
        use = (a) => `<use href="#${id}" ${a}/>`;
      var fore =
        `<defs><path id="${id}" d="${fd}">${ANIM ? an("d", samp(fPath), DUR) : ""}</path><clipPath id="${id}c">${use("")}</clipPath></defs><circle r="${f(el)}" fill="${s.b}" stroke="${INK}" stroke-width="2.5"/>` +
        use(`fill="${s.d}"`) +
        `<g clip-path="url(#${id}c)">${use(`fill="${s.b}" transform="translate(-3.4 -1)"`)}${G("scale", (u) => "1 " + (pose(u).n / FL).toFixed(3), line(`M${f(d * fw * 0.3)} 6 Q${f(d * fw * 0.62)} 20 ${f(d * wr * 0.35)} 33 M${f(-d * fw * 0.35)} 7 Q${f(-d * fw * 0.5)} 18 ${f(-d * wr * 0.3)} 28`, s.k, 1.6, def * 0.8))}</g>` +
        use(`fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`) +
        `<circle r="${f(el - 1.6)}" fill="${s.b}"/>` +
        line(`M${f(-el * 0.5)} ${f(el * 0.5)} Q0 ${f(el * 0.95)} ${f(el * 0.55)} ${f(el * 0.35)}`, s.k, 1.3, 0.5);
      /* mano e manubrio: origine al polso */
      var hy = hr * 0.75,
        hl = hr + 2.6 * dbS,
        ph = 11 * dbS,
        pw = 6.5 * dbS,
        cuff = "";
      if (stage >= 2)
        cuff = part(
          sp([
            [-wr - 1.8, -9, 1],
            [0, -7.6],
            [wr + 1.8, -9, 1],
            [wr + 1.6, 0.5, 1],
            [0, 2],
            [-wr - 1.6, 0.5, 1]
          ]),
          tone(C.band),
          { w: 2, sx: -3 }
        );
      var db = part(`M${f(-hl - 2)} ${f(hy - 2.4)} H${f(hl + 2)} V${f(hy + 2.4)} H${f(-hl - 2)}Z`, tone("#c3cad8"), { w: 2, sx: 0 });
      [-1, 1].forEach((e) => {
        var r = (x, w, h) => {
          var x0 = e > 0 ? x : -x - w;
          return (
            part(
              `M${f(x0 + 2)} ${f(hy - h)} H${f(x0 + w - 2)} Q${f(x0 + w)} ${f(hy - h)} ${f(x0 + w)} ${f(hy - h + 2)} V${f(hy + h - 2)} Q${f(x0 + w)} ${f(hy + h)} ${f(x0 + w - 2)} ${f(hy + h)} H${f(x0 + 2)} Q${f(x0)} ${f(hy + h)} ${f(x0)} ${f(hy + h - 2)} V${f(hy - h + 2)} Q${f(x0)} ${f(hy - h)} ${f(x0 + 2)} ${f(hy - h)}Z`,
              dbC,
              { w: 2, sx: -1.6, sy: -2 }
            ) + line(`M${f(x0 + w * 0.32)} ${f(hy - h * 0.6)} V${f(hy + h * 0.1)}`, "#ffffff", 2.3, 0.55)
          );
        };
        if (stage >= 2) db += r(hl + pw, pw * 0.8, ph * 0.72);
        db += r(hl, pw, ph);
      });
      var fing = "",
        fwid = hr * 0.5;
      for (var i = 0; i < 4; i++) {
        var fx = -hr * 0.98 + i * fwid * 0.98;
        fing += part(
          sp([
            [fx + 0.3, hy - hr * 0.35],
            [fx + fwid * 0.5, hy - hr * 0.62],
            [fx + fwid - 0.1, hy - hr * 0.35],
            [fx + fwid, hy + hr * 0.45],
            [fx + fwid * 0.5, hy + hr * (i === 0 || i === 3 ? 0.78 : 0.92)],
            [fx, hy + hr * 0.45]
          ]),
          s,
          { w: 1.6, sx: -1.2, sy: -1.2, nr: 1 }
        );
      }
      var hand =
        part(
          sp([
            [-wr * 0.95, -2],
            [wr * 0.95, -2],
            [hr * 1.02, hy - hr * 0.3],
            [hr * 0.96, hy + hr * 0.4],
            [-hr * 0.96, hy + hr * 0.4],
            [-hr * 1.02, hy - hr * 0.3]
          ]),
          s,
          { sx: -2.4, w: 2.2 }
        ) + `<path d="M${f(-wr * 0.85)} -3.4 H${f(wr * 0.85)} V1 H${f(-wr * 0.85)}Z" fill="${s.b}"/>`;
      /* il manubrio resta quasi orizzontale mentre il polso gira sotto di lui */
      var hG = G(
        "translate",
        (u) => "0 " + f(pose(u).n),
        G(
          "scale",
          (u) => (1 + 0.17 * pose(u).z).toFixed(3),
          hand +
            G(
              "rotate",
              (u) => {
                var l = L(u);
                return f(d * (pose(u).a + ang * (1 - 0.3 * l) + 9 * l - 5 * L(u + 0.05))) + " 0 " + f(hy);
              },
              db
            ) +
            fing +
            cuff
        )
      );
      if (kind === "pugile") {
        var wh = tone(MOVE === "corsa" ? O.c : "#f6f1ea");
        fing =
          MOVE === "corsa"
            ? part(
                sp([
                  [-hr * 1.1, hy - hr * 0.8],
                  [hr * 1.1, hy - hr * 0.8],
                  [hr * 1.65, hy + hr * 0.5],
                  [hr * 1.2, hy + hr * 1.7],
                  [-hr * 1.1, hy + hr * 1.7],
                  [-hr * 1.6, hy + hr * 0.5]
                ]),
                wh,
                { sx: -4, sy: -3 }
              ) +
              part(
                sp([
                  [-d * hr * 0.9, hy - hr * 0.3],
                  [-d * hr * 0.2, hy + hr * 0.2],
                  [-d * hr * 0.4, hy + hr],
                  [-d * hr * 1.5, hy + hr * 0.9],
                  [-d * hr * 1.6, hy + hr * 0.1]
                ]),
                wh,
                { w: 2 }
              )
            : fing;
        cuff = part(
          sp([
            [-wr - 2.2, -13, 1],
            [wr + 2.2, -13, 1],
            [wr + 2, 1, 1],
            [-wr - 2, 1, 1]
          ]),
          tone("#f6f1ea"),
          { w: 2, sx: -3, in: line(`M${f(-wr - 2)} -9 L${f(wr + 2)} -7 M${f(-wr - 2)} -4 L${f(wr + 2)} -2`, "#b9a99a", 1.3) }
        );
      }
      if (MOVE === "corsa" && kind !== "pugile")
        fing =
          part(
            sp([
              [-hr * 0.98, hy - hr * 0.7],
              [0, hy - hr * 0.9],
              [hr * 0.98, hy - hr * 0.7],
              [hr * 1.12, hy + hr * 0.1],
              [hr * 0.85, hy + hr * 0.85],
              [0, hy + hr],
              [-hr * 0.85, hy + hr * 0.85],
              [-hr * 1.12, hy + hr * 0.1]
            ]),
            s,
            { w: 2.2, sx: -2.6 }
          ) +
          line([-0.45, 0, 0.45].map((i) => `M${f(i * hr)} ${f(hy + hr * 0.05)} V${f(hy + hr * 0.85)}`).join(""), INK, 1.4, 0.85) +
          part(
            sp([
              [-d * hr * 0.95, hy - hr * 0.35],
              [-d * hr * 0.1, hy - hr * 0.45],
              [d * hr * 0.25, hy - hr * 0.1],
              [-d * hr * 0.1, hy + hr * 0.15],
              [-d * hr * 0.95, hy + hr * 0.1]
            ]),
            s,
            { w: 1.7, sx: -1 }
          );
      if (MOVE === "corsa")
        hG = G(
          "translate",
          (u) => "0 " + f(pose(u).n),
          G("scale", (u) => (1 + 0.2 * pose(u).z).toFixed(3), hand + fing + cuff)
        );
      else if (!curl) {
        hG = "";
        fists += G(
          "translate",
          (u) => {
            var t = tgt(u);
            return f(sx + d * t.h[0]) + " " + f(sy + t.h[1]);
          },
          G(
            "scale",
            (u) => (1 + 0.17 * tgt(u).z).toFixed(3),
            `<g transform="rotate(${d * (MOVE === "stacchi" ? 0 : MOVE === "panca" ? 172 : 176)}) translate(0 ${f(-hy)})">${cuff}${hand}${fing}</g>`
          )
        );
      }
      var bic = `<g transform="translate(0 28)">${G(
        "scale",
        (u) => {
          var l = L(u);
          return (0.92 + 0.2 * l).toFixed(3) + " " + (0.98 + 0.1 * l).toFixed(3);
        },
        `<path d="M${f(-d * ua * 0.62)} -13 Q${f(d * ua * 0.95)} -15 ${f(d * ua * 0.86)} 1 Q${f(d * ua * 0.7)} 14 ${f(-d * ua * 0.25)} 14 Q${f(-d * ua * 0.7)} 2 ${f(-d * ua * 0.62)} -13Z" fill="${s.l}" opacity="${clamp(M * 0.9 - 0.1, 0, 0.42).toFixed(2)}"/>` +
          line(`M${f(d * ua * 0.98)} -4 Q${f(d * ua * 0.8)} 14 ${f(-d * ua * 0.3)} 15`, s.k, 2, clamp(M * 1.4 - 0.2, 0, 1))
      )}</g>`;
      var a =
        part(upD, s, {
          sx: -3.4,
          in:
            line(`M${f(d * dr * 0.98)} 9 Q${f(d * ua * 0.35)} 23 ${f(-d * ua * 0.75)} 7`, s.k, 2.1, clamp(M * 1.3 - 0.15, 0, 1) * (1 - F * 0.5)) +
            `<ellipse cx="${f(-dr * 0.25)}" cy="${f(-dr * 0.35)}" rx="${f(dr * 0.34)}" ry="${f(dr * 0.24)}" fill="${s.l}" opacity="${(0.55 * M).toFixed(2)}"/>`
        }) + bic;
      if (armor)
        a += part(
          sp([
            [-d * dr * 0.7, -dr * 0.5],
            [d * dr * 0.1, -dr * 1.12],
            [d * dr * 1.02, -dr * 0.4],
            [d * dr * 1.22, 10, 1],
            [d * dr * 0.2, 14],
            [-d * dr * 0.72, 8, 1]
          ]),
          tone(O.c)
        );
      if (W.top === "loose" || W.top === "tee") {
        var sl2 = W.top === "loose" ? 31 : 23,
          e1 = W.top === "loose" ? 5 : 2.6;
        var slv = [
          [-d * dr * 0.72, -dr * 0.42],
          [d * dr * 0.1, -dr * 1.02 - 1.4],
          [d * (dr * 0.88 + 1), -dr * 0.46],
          [d * (dr * 1.02 + e1 * 0.6), 6],
          [d * (ua + e1), sl2, 1],
          [-d * (ua + e1 * 0.7), sl2 + 3, 1],
          [-d * ua * 1.06, 12]
        ];
        a += part(sp(slv), tone(W.c, 0.32), {
          sx: -4,
          line: sp([[d * dr * 0.02, -dr * 1.02 - 1.2]].concat(slv.slice(2), [[-d * ua * 1.02, 8]]), 1),
          in:
            (W.trim ? line(`M${f(-d * (ua + 4))} ${sl2} L${f(d * (ua + 4))} ${sl2 - 3}`, W.trim, 3) : "") +
            line(`M${f(-d * ua * 0.8)} 8 Q${f(d * ua * 0.1)} 16 ${f(d * ua * 0.6)} ${sl2 - 6}`, tone(W.c).k, 1.6, 0.5)
        });
      }
      if (curl)
        arms +=
          `<g transform="translate(${f(sx)} ${f(sy)})">` +
          G(
            "translate",
            (u) => f(-d * 1.2 * L(u)) + " " + f(-3 * L(u - 0.01)),
            G(
              "rotate",
              (u) => (-d * (ang + 4 * L(u) - 1.5 * L(u + 0.12))).toFixed(2),
              a + `<g transform="translate(0 ${UL})">${G("rotate", (u) => (-d * pose(u).a).toFixed(2), fore + hG)}</g>`
            )
          ) +
          "</g>";
      else
        arms +=
          `<g transform="translate(${f(sx)} ${f(sy)})">` +
          G(
            "rotate",
            (u) => (-d * pose(u).ua).toFixed(2),
            G("scale", (u) => "1 " + pose(u).us.toFixed(3), a) +
              G(
                "translate",
                (u) => "0 " + f(UL * pose(u).us),
                G("rotate", (u) => (-d * pose(u).a).toFixed(2), fore + hG)
              )
          ) +
          "</g>";
    });
    function barbell() {
      var x0 = Math.max(90, sw + 28),
        H1 = MOVE === "stacchi" ? PH : [10, 15, 21, 27, 33][stage],
        bend = (u) => {
          var e = whip(u);
          return `M${f(-x0 - 34)} ${f(e - 2.6)} Q0 ${f(-e - 2.6)} ${f(x0 + 34)} ${f(e - 2.6)} V${f(e + 2.6)} Q0 ${f(-e + 2.6)} ${f(-x0 - 34)} ${f(e + 2.6)}Z`;
        },
        b =
          MOVE === "squat" || MOVE === "stacchi"
            ? partA(bend, tone("#c3cad8"), { w: 2, sx: 0 })
            : part(`M${f(-x0 - 34)} -2.6 H${f(x0 + 34)} V2.6 H${f(-x0 - 34)}Z`, tone("#c3cad8"), { w: 2, sx: 0 }),
        x = x0;
      var pl = "";
      (stage < 3 ? [1] : [1, 0.78]).forEach((k) => {
        var w = 9,
          h = H1 * k;
        pl = [-1, 1]
          .map((e) => {
            var q = e > 0 ? x : -x - w;
            return (
              part(
                `M${f(q + 3)} ${f(-h)} H${f(q + w - 3)} Q${f(q + w)} ${f(-h)} ${f(q + w)} ${f(3 - h)} V${f(h - 3)} Q${f(q + w)} ${f(h)} ${f(q + w - 3)} ${f(h)} H${f(q + 3)} Q${f(q)} ${f(h)} ${f(q)} ${f(h - 3)} V${f(3 - h)} Q${f(q)} ${f(-h)} ${f(q + 3)} ${f(-h)}Z`,
                dbC,
                { w: 2.2, sx: -2 }
              ) + line(`M${f(q + 3)} ${f(-h * 0.6)} V${f(h * 0.2)}`, "#ffffff", 2.3, 0.5)
            );
          })
          .reduce((t, v) => t + v, pl);
        x += w + 1;
      });
      return b + G("translate", (u) => "0 " + f(whip(u)), pl);
    }
    var barBehind = MOVE === "squat" ? `<g transform="translate(0 ${f(yb)})">${barbell()}</g>` : "";
    if (MOVE === "panca")
      arms += G(
        "translate",
        (u) => "0 " + f(benchY(u)),
        G("scale", (u) => benchS(u).toFixed(3), barbell())
      );
    if (MOVE === "stacchi") arms += G("translate", (u) => "0 " + f(barD(u)), barbell());
    arms += fists;
    function towel() {
      var w = tone("#f4f6fb");
      return [-1, 1]
        .map((d) =>
          part(
            sp([
              [d * (nk - 3), trap - 8],
              [d * (nk + 9), trap - 3],
              [d * (nk + 13), 150],
              [d * (nk + 12), 184, 1],
              [d * (nk - 3), 185, 1],
              [d * (nk - 2), 145]
            ]),
            w,
            { in: line(`M${f(d * (nk - 4))} 176 H${f(d * (nk + 14))}`, O.c, 3) }
          )
        )
        .join("");
    }
    /* testa */
    var H = (human ? headHuman : armor ? headMecha : kind === "slime" ? headSlime : headBeast)(kind, A, pal, C),
      hyc = 78 + sl - (kind === "gorilla" ? -5 * M : 0),
      hs = (fem ? 1.05 : 1.05) + 0.02 * F;
    if (o.aura >= 7) {
      var cy0 =
        {
          gorilla: -44,
          alieno: -38,
          kitsune: -40,
          lupo: -27,
          gatto: -27,
          cane: -29,
          animale: -29,
          leone: -29,
          toro: -34,
          slime: -36,
          strega: -40,
          mecha: -36,
          pugile: -38
        }[kind] || -40;
      H.front +=
        part(
          `M-21 ${cy0} L-25 ${cy0 - 19} L-12 ${cy0 - 10} L0 ${cy0 - 25} L12 ${cy0 - 10} L25 ${cy0 - 19} L21 ${cy0} Q0 ${cy0 + 6} -21 ${cy0}Z`,
          tone("#ffc93c"),
          { sx: -4 }
        ) +
        [-12, 0, 12]
          .map(
            (x, i) =>
              `<circle cx="${x}" cy="${cy0 - 3 + (i === 1 ? 2 : 0)}" r="2.6" fill="${["#e8412f", "#3fa7ff", "#e8412f"][i]}" stroke="${INK}" stroke-width="1.2"/>`
          )
          .join("");
    }
    var HD = (x) => UPR(G("translate", (u) => "0 " + f(22 * LN(u)), HD0(x))),
      HD0 = (x) =>
        rot(
          -2.6,
          0.07,
          0,
          hyc + 32,
          G(
            "translate",
            (u) => f(-0.8 * lean(u - 0.07)) + " " + f(0.8 * breath(u - 0.08)),
            `<g transform="translate(0 ${f(hyc)}) scale(${hs.toFixed(3)})">${x}</g>`
          )
        );
    var sweat = A.tired > 0.5 || A.sad ? `<path d="M33 -24 q6 9 0 13 q-6 -4 0 -13Z" fill="#9adcff" stroke="${INK}" stroke-width="1.6"/>` : "";
    var capeC = kind === "vampiro" ? ["#a01f38", "#4a0c1c"] : kind === "strega" ? ["#4b3590", "#2c1c60"] : ["#c93a32", "#7a1a1c"];
    var cape =
      MOVE !== "panca" && (kind === "strega" || kind === "vampiro" || o.aura >= 5)
        ? UP(
            wave(
              1.6,
              0.1,
              0,
              130,
              part(
                sp([
                  [-sw * 0.8, 124, 1],
                  [0, 116],
                  [sw * 0.8, 124, 1],
                  [sw + 6, 200],
                  [sw + 18 + 6 * pr, 330, 1],
                  [sw * 0.55, 318],
                  [sw * 0.2, 336, 1],
                  [-sw * 0.2, 318],
                  [-sw * 0.6, 336, 1],
                  [-sw - 18 - 6 * pr, 326, 1],
                  [-sw - 6, 200]
                ]),
                tone(capeC[0], 0.35),
                {
                  in: line(
                    `M${f(-sw * 0.6)} 180 Q${f(-sw * 0.8)} 250 ${f(-sw)} 320 M${f(sw * 0.7)} 180 Q${f(sw * 0.9)} 250 ${f(sw)} 320`,
                    capeC[1],
                    2.1
                  )
                }
              ),
              1
            )
          )
        : "";
    var sc = lerp(0.9, 1, pr) * clamp(0.94 + ((hcm - 165) / 30) * 0.08, 0.9, 1.02),
      out2 = low + UP(out);
    if (kind === "pugile") out += towel();
    var tl = kind === "kitsune" ? foxTails(A, pal, hw) : tail(kind, A, C, pal, hw);
    out = "";
    /* attrezzi e pavimento */
    var sceneBack = "",
      sceneFront = "",
      floor = `<ellipse cx="${CX}" cy="400" rx="${f(48 + hw)}" ry="9" fill="#1a1030" opacity=".2"/>`,
      cT2 = tone(O.c),
      met = tone("#aeb8ca"),
      drk = tone("#2c3248");
    if (MOVE === "panca") {
      floor = `<rect x="6" y="20" width="288" height="376" rx="22" fill="#1a1030" opacity=".1"/>`;
      sceneBack =
        `<g opacity=".22"><path d="M-30 40 H46 V262 H-30Z" fill="#1a1030" transform="translate(6 8)"/></g>` +
        part("M-80 46 H80 V57 H-80Z", met, { w: 2.4 }) +
        [-1, 1]
          .map((d) => part(`M${d * 72} 40 H${d * 90} V${72} H${d * 72}Z`, cT2, { w: 2.4 }) + `<circle cx="${d * 81}" cy="56" r="4" fill="${INK}"/>`)
          .join("") +
        part("M-26 34 H26 Q36 34 36 44 V246 Q36 256 26 256 H-26 Q-36 256 -36 246 V44 Q-36 34 -26 34Z", drk, {
          sx: -5,
          in: line("M-29 42 V248 M29 42 V248", "#5a6486", 1.8, 0.9)
        });
    }
    if (MOVE === "corsa") {
      floor = `<ellipse cx="${CX}" cy="412" rx="132" ry="8" fill="#1a1030" opacity=".22"/>`;
      var yy = (t) => lerp(410, 372, Math.pow(clamp(t, 0, 1), 0.85)),
        ww2 = (t) => lerp(80, 60, clamp(t, 0, 1)),
        band0 = (t) =>
          `M${f(-ww2(t))} ${f(yy(t))} L${f(ww2(t))} ${f(yy(t))} L${f(ww2(t + 0.1))} ${f(yy(t + 0.1))} L${f(-ww2(t + 0.1))} ${f(yy(t + 0.1))}Z`;
      sceneBack =
        part("M-100 412 L-72 368 H72 L100 412Z", met, { sx: -3 }) +
        `<path d="M-82 411 L-61 371 H61 L82 411Z" fill="#262b3e" stroke="${INK}" stroke-width="2"/>` +
        [0, 1, 2, 3]
          .map(
            (i) =>
              `<path d="${band0(i / 4 + 0.05)}" fill="#434b68">${
                ANIM
                  ? an(
                      "d",
                      [0, 1, 2, 3, 4].map((q) => band0(i / 4 + q / 16)),
                      DUR / 4
                    )
                  : ""
              }</path>`
          )
          .join("");
      sceneFront =
        [-1, 1]
          .map((d) =>
            part(
              sp([
                [d * 92, 412, 1],
                [d * 102, 412, 1],
                [d * 100, 330],
                [d * 98, 262, 1],
                [d * 90, 262, 1],
                [d * 91, 330]
              ]),
              met,
              { sx: -3 }
            )
          )
          .join("") +
        part("M-104 256 Q0 249 104 256 V265 Q0 258 -104 265Z", cT2, { sx: -8 }) +
        part("M-27 244 H27 Q31 244 31 248 V270 Q31 274 27 274 H-27 Q-31 274 -31 270 V248 Q-31 244 -27 244Z", drk) +
        `<path d="M-24 249 H24 V269 H-24Z" fill="#0d3b46"/><path d="M-20 260 H-9 L-6 253 L-1 266 L3 257 L6 260 H20" fill="none" stroke="#4dffc6" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
        part("M-106 406 Q0 398 106 406 L108 420 H-108Z", cT2, { sx: -8 });
    }
    var puff =
      !ANIM || MOVE === "corsa" || MOVE === "curl"
        ? ""
        : `<g transform="translate(20 ${f(hyc + 27)})" fill="#fff" opacity="0">${an(
            "opacity",
            samp((u) => {
              var c = MOVE === "stacchi" ? 0.46 : 0.8;
              return u > c && u < c + 0.16 ? (0.85 * Math.sin(((u - c) / 0.16) * Math.PI)).toFixed(2) : 0;
            }),
            DUR
          )}<circle cx="4" cy="0" r="4"/><circle cx="11" cy="-2" r="5.4"/><circle cx="19" cy="0" r="3.6"/></g>`;
    if (gel && MOVE !== "corsa" && MOVE !== "panca") {
      var pu = 1.25 - 0.55 * pr;
      sceneBack += part(
        sp([
          [-70 * pu, 398],
          [-44 * pu, 387],
          [-10, 390],
          [30 * pu, 385],
          [66 * pu, 393],
          [80 * pu, 402],
          [40 * pu, 409],
          [-30 * pu, 408],
          [-78 * pu, 405]
        ]),
        s,
        { sx: -4, in: `<ellipse cx="${f(-40 * pu)}" cy="393" rx="10" ry="2.4" fill="#fff" opacity=".7"/>` }
      );
    }
    var fig = `<g transform="translate(${CX} ${f(400 * (1 - sc))}) scale(${sc.toFixed(3)})"><g transform="translate(0 400)">${G("skewX", (u) => (0.95 * lean(u - 0.01)).toFixed(2), `<g transform="translate(0 -400)">${sceneBack}${cape}${HIP(tl)}${HD(H.back)}${UPR(barBehind)}${out2}${HD(H.front + sweat)}${UPR(arms + puff)}${sceneFront}</g>`)}</g></g>`;
    var gl = stage >= 4 ? spark(-92, 92, 9, "#fff") + spark(96, 60, 7, "#fff") : "";
    /* dieta collegata: foglie dietro e mascotte a sinistra, che crescono con il tempo (grow 0-1) */
    var gr = clamp(o.grow || 0, 0, 1),
      back = o.diet ? leaves(Math.round(lerp(3, 10, gr))) : "",
      side = o.diet ? `<g transform="translate(-56 ${MOVE === "panca" ? 360 : 402})">${mascot(o.masc, lerp(0.7, 1.15, gr))}</g>` : "";
    return `<svg viewBox="${o.diet ? "-134 -14 446 438" : "-12 -14 324 438"}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Avatar">${floor}${back}${MOVE === "panca" ? burst(o.aura, A.anim) : aura(o.aura, A.anim)}${fig}<g transform="translate(${CX} 0)">${gl}</g>${side}</svg>`;
  }
  /* mascotte da sola e ferma, per la griglia di scelta */
  function mascotSVG(kind) {
    ANIM = false;
    MOVE = "curl";
    T0 = 0.31;
    RIM = null;
    return `<svg viewBox="-70 -150 140 160" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mascotte">${mascot(kind, 1)}</svg>`;
  }
  return { draw: draw, mascot: mascotSVG, has: (k) => !!PAL[k] };
})();

function reducedMotion() {
  try {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (e) {
    return false;
  }
}
/* kind = personaggio (AVK); st = { p, fat, aura, anim, mov }; ctx = sessione o profilo (obiettivo, altezza, peso, mov).
   anim: "train" oppure "diet" (dieta collegata). Fermo (miniature) usa il curl, salvo st.mov. */
function avatarSVG(kind, st, ctx) {
  ctx = ctx || S.profile;
  st = st || {};
  var mov = st.mov || (st.anim ? ctx.mov : "") || "curl";
  return AVATAR.draw(AVATAR.has(kind) ? kind : "umano", {
    p: st.p,
    fat: st.fat,
    aura: st.aura || 0,
    obiettivo: ctx.obiettivo,
    altezza: num(ctx.altezza),
    peso: num(ctx.peso),
    move: MOV[mov] ? mov : "curl",
    anim: !!st.anim && !reducedMotion(),
    diet: st.anim === "diet",
    masc: ctx.masc,
    grow: st.anim === "diet" ? dietGrow(ctx) : 0
  });
}
