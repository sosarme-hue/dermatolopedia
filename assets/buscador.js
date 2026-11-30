/* Buscador con sugerencias de Dermatolopedia: muestra resultados desde 3 letras en toda la web */
(function () {
  "use strict";
  var me = document.currentScript, src = me ? me.src : "";
  var root = src.replace(/assets\/buscador\.js.*$/, "");
  var lang = (document.documentElement.lang || "es").slice(0, 2) === "en" ? "en" : "es";
  var MIN = 3, MAX = 8;
  var TX = lang === "en"
    ? { none: "No results. Try another word or browse all topics.", all: "Browse all topics →", topics: "topics/" }
    : { none: "Sin resultados. Prueba otra palabra o mira todos los temas.", all: "Ver todos los temas →", topics: "temas/" };
  // palabras de uso común que equivalen a términos médicos
  var ALIAS = lang === "en" ? {
    spots: ["acne", "pimple"], pimples: ["acne"], zits: ["acne"], mole: ["naev", "nevus", "melanoma"], moles: ["naev", "nevus", "melanoma"],
    dandruff: ["seborrhoeic", "seborrheic"], baldness: ["alopecia", "hair loss"], fungus: ["fungal", "tinea", "candid"], ringworm: ["tinea"],
    hives: ["urticaria"], itch: ["prurit", "itch"], itching: ["prurit", "itch"], shingles: ["zoster"], cold: ["herpes"], athlete: ["tinea pedis", "foot"],
    lice: ["pedicul", "lice"], wart: ["wart", "verruc"], warts: ["wart", "verruc"], rash: ["eruption", "rash", "dermatitis"], eczema: ["eczema", "dermatitis"],
    sunburn: ["sun", "uv"], scabies: ["scabies"], history: ["history", "people"]
  } : {
    granos: ["acne", "grano", "pustul"], espinillas: ["acne", "comedon"], lunar: ["nevo", "nevus", "lunar", "melanoma"], lunares: ["nevo", "nevus", "lunar", "melanoma"],
    caspa: ["seborreic"], calvicie: ["alopecia", "caida del pelo"], hongos: ["tina", "micosis", "candid", "hongo"], hongo: ["tina", "micosis", "candid"],
    ronchas: ["urticaria", "habon"], picor: ["prurito", "picor"], comezon: ["prurito", "picor"], picazon: ["prurito", "picor"], culebrilla: ["zoster"],
    calentura: ["herpes simple"], pupa: ["herpes simple"], piojos: ["pedicul", "piojo"], verruga: ["verruga"], verrugas: ["verruga"], sarpullido: ["erupcion", "exantema", "dermatitis"],
    eccema: ["eccema", "eczema", "dermatitis"], eczema: ["eccema", "dermatitis"], quemadura: ["quemadura", "solar"], sarna: ["escabiosis", "sarna"], historia: ["historia", "personajes"],
    pie: ["pie", "pies"], atleta: ["tina del pie", "pie de atleta"], manchas: ["mancha", "melasma", "lentigo", "vitiligo"]
  };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ\s-]/g, " "); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var idx = null, loading = null;
  function load() {
    if (idx) return Promise.resolve(idx);
    if (!loading) loading = fetch(root + "assets/search-" + lang + ".json").then(function (r) { return r.json(); }).then(function (j) {
      idx = j.map(function (p) {
        var T = norm(p.t), K = norm(p.k), D = norm(p.d), N = norm(p.n);
        return { p: p, T: T, Tw: T.split(/[\s-]+/), K: K, Kw: K.split(/[\s-]+/), D: D, Dw: D.split(/[\s-]+/), N: N, Nw: N.split(/[\s-]+/), sec: p.k === p.t || /\/$/.test(p.u) && p.u.split("/").length <= 2 };
      });
      return idx;
    }).catch(function () { idx = []; return idx; });
    return loading;
  }
  function pre(list, w) { for (var i = 0; i < list.length; i++) if (list[i].indexOf(w) === 0) return true; return false; }
  function dl(a, b) { // distancia de Damerau-Levenshtein
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function near(a, b) { // ¿b es una versión con erratas del comienzo de a?
    var tol = b.length >= 7 ? 2 : 1;
    if (a.length < b.length - tol) return false;
    for (var L = Math.max(1, b.length - 1); L <= Math.min(a.length, b.length + 1); L++) if (dl(a.slice(0, L), b) <= tol) return true;
    return false;
  }
  function fuzzy(list, w) { if (w.length < 4) return false; for (var i = 0; i < list.length; i++) if (near(list[i], w)) return true; return false; }
  function scoreWord(e, w, fz) {
    if (e.T.indexOf(w) === 0) return 12;
    if (pre(e.Tw, w)) return 9;
    if (w.length >= 4 && e.T.indexOf(w) >= 0) return 6;
    if (pre(e.Kw, w)) return 5;
    if (pre(e.Dw, w)) return 4;
    if (pre(e.Nw, w)) return 2;
    if (w.length >= 4 && (e.D.indexOf(w) >= 0 || e.N.indexOf(w) >= 0)) return 1;
    if (fz && fuzzy(e.Tw, w)) return 3;
    if (fz && fuzzy(e.Dw, w)) return 1;
    return 0;
  }
  function aliases(w) { // palabras coloquiales, también a medio escribir («culebr» → culebrilla)
    var out = [];
    for (var k in ALIAS) if (k === w || (w.length >= 4 && k.indexOf(w) === 0)) out = out.concat(ALIAS[k]);
    return out;
  }
  function pass(words, fz) {
    var out = [];
    idx.forEach(function (e) {
      var s = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i], best = scoreWord(e, w, fz);
        aliases(w).forEach(function (a) { var aw = norm(a), v = aw.indexOf(" ") > 0 ? ((e.T + " " + e.D).indexOf(aw) >= 0 ? 6 : 0) : scoreWord(e, aw, false); if (v > best) best = v; });
        if (!best) return;
        s += best;
      }
      if (e.sec) s += 0.5;
      out.push({ e: e, s: s });
    });
    return out;
  }
  function find(q) {
    var words = norm(q).split(/\s+/).filter(Boolean);
    var out = pass(words, false);
    if (out.length < 3) { // pocas coincidencias exactas: probamos con erratas
      var seen = {}; out.forEach(function (x) { seen[x.e.p.u] = 1; });
      pass(words, true).forEach(function (x) { if (!seen[x.e.p.u]) { x.s -= 20; out.push(x); } });
    }
    out.sort(function (a, b) { return b.s - a.s || a.e.p.t.length - b.e.p.t.length; });
    return out.slice(0, MAX).map(function (x) { return x.e.p; });
  }
  function mark(t, q) {
    var words = norm(q).split(/\s+/).filter(function (w) { return w.length >= 2; });
    var nt = norm(t), hit = [];
    words.forEach(function (w) { var re = new RegExp("(^|[\\s-])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), m; while ((m = re.exec(nt))) hit.push([m.index + m[1].length, m.index + m[1].length + w.length]); });
    if (!hit.length) return esc(t);
    hit.sort(function (a, b) { return a[0] - b[0]; });
    var o = "", p = 0;
    hit.forEach(function (h) { if (h[0] < p) return; o += esc(t.slice(p, h[0])) + "<mark>" + esc(t.slice(h[0], h[1])) + "</mark>"; p = h[1]; });
    return o + esc(t.slice(p));
  }
  var css = ".bx-wrap{position:relative}.bx-list{position:absolute;left:0;right:0;top:calc(100% + 6px);background:var(--card,#fff);color:var(--ink,#43343c);border:1px solid var(--line,#e5d9d5);border-radius:12px;box-shadow:0 18px 44px rgba(0,0,0,.16);max-height:min(70vh,460px);overflow:auto;z-index:60;text-align:left;padding:4px 0}" +
    ".bx-list[hidden]{display:none}.bx-list a{display:block;padding:9px 14px;text-decoration:none;color:inherit;border-bottom:1px solid var(--line,#eee);font:600 15px/1.35 system-ui,sans-serif}.bx-list a:last-child{border-bottom:0}" +
    ".bx-list a small{display:block;font-weight:400;font-size:12.5px;opacity:.75;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bx-list a .bx-k{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--accent2,var(--green,#8b465d));margin-right:6px}" +
    ".bx-list a.on,.bx-list a:hover{background:var(--mint,#f4e8e9)}.bx-list mark{background:none;color:var(--accent2,var(--green,#8b465d));text-decoration:underline;text-underline-offset:2px}.bx-list .bx-all{font-weight:700;font-size:14px;color:var(--accent2,var(--green,#8b465d))}" +
    "@media (prefers-color-scheme: dark){:root:not([data-theme=light]) .bx-list{background:var(--card,#1d2b2a);color:var(--ink,#eee)}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function attach(inp) {
    var host = inp.closest("form") || inp.parentNode;
    host.classList.add("bx-wrap");
    var box = document.createElement("div"); box.className = "bx-list"; box.hidden = true; box.setAttribute("role", "listbox");
    box.id = "bx-" + Math.random().toString(36).slice(2, 8);
    host.appendChild(box);
    inp.setAttribute("autocomplete", "off"); inp.setAttribute("role", "combobox"); inp.setAttribute("aria-autocomplete", "list"); inp.setAttribute("aria-controls", box.id); inp.setAttribute("aria-expanded", "false");
    var act = -1, seq = 0;
    function links() { return box.querySelectorAll("a[href]"); }
    function setAct(i) { var a = links(); if (!a.length) return; act = (i + a.length) % a.length; for (var k = 0; k < a.length; k++) a[k].classList.toggle("on", k === act); a[act].scrollIntoView({ block: "nearest" }); }
    function close() { box.hidden = true; act = -1; inp.setAttribute("aria-expanded", "false"); }
    function run() {
      var v = inp.value.trim(), my = ++seq;
      if (norm(v).replace(/\s/g, "").length < MIN) { close(); return; }
      load().then(function () {
        if (my !== seq) return;
        var hits = find(v);
        box.innerHTML = (hits.length ? hits.map(function (p) {
          var href = /^https?:/.test(p.u) ? p.u : root + p.u;
          return '<a role="option" href="' + esc(href) + '"><span class="bx-k">' + esc(p.k || "") + "</span>" + mark(p.t, v) + "<small>" + esc(p.d || "") + "</small></a>";
        }).join("") : '<p style="margin:0;padding:10px 14px;font-size:14px">' + TX.none + "</p>") + '<a class="bx-all" href="' + root + TX.topics + '">' + TX.all + "</a>";
        box.hidden = false; act = -1; inp.setAttribute("aria-expanded", "true");
      });
    }
    inp.addEventListener("input", run);
    inp.addEventListener("focus", function () { if (inp.value.trim().length >= MIN) run(); });
    inp.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setAct(act + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setAct(act - 1); }
      else if (e.key === "Escape") { close(); }
      else if (e.key === "Enter") { var a = links(); if (a.length > 1) { e.preventDefault(); e.stopPropagation(); location.href = a[act >= 0 ? act : 0].href; } }
    });
    document.addEventListener("click", function (e) { if (!host.contains(e.target)) close(); });
  }
  function init() {
    load();
    var list = document.querySelectorAll("input[data-buscador]");
    for (var i = 0; i < list.length; i++) attach(list[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
