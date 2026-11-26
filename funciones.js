/* Sección 2 – Funciones: tabla jerárquica con similitud promedio (léxica, semántica, combinada) y nivel de alineación */
(function (N) {
  const D = window.DATA, { h, $ } = N;
  const dep = (id) => N.persona[id].dependencia;
  const LEVELS = ["Alta", "Media", "Baja", "Sin materialización"];
  const MODES = {
    A: { label: "Dependencia › Persona › Función", levels: ["Dependencias", "Personas", "Funciones"] },
    B: { label: "Persona › Función", levels: ["Personas", "Funciones"] },
    C: { label: "Nivel de alineación › Persona › Función", levels: ["Niveles", "Personas", "Funciones"] },
  };
  const state = { mode: "A", deps: new Set(N.DEPS), niveles: new Set(LEVELS), q: "", incluirSin: false, sortKey: "label", dir: 1, open: new Set() };

  function stats(list) {
    const used = state.incluirSin ? list : list.filter((f) => !f.sin);
    const dist = { Alta: 0, Media: 0, Baja: 0, "Sin materialización": 0 };
    list.forEach((f) => dist[f.nivel]++);
    return {
      n: list.length, used: used.length,
      lex: N.mean(used.map((f) => f.lex)), sem: N.mean(used.map((f) => f.sem)), com: N.mean(used.map((f) => f.com)), dist,
      nivel: used.length ? N.nivelFromCom(N.mean(used.map((f) => f.com))) : "Sin materialización",
    };
  }

  function filtered() {
    const q = N.norm(state.q);
    return D.funciones.filter((f) => {
      if (!state.deps.has(dep(f.p)) || !state.niveles.has(f.nivel)) return false;
      if (!q) return true;
      return N.norm(N.persona[f.p].nombre).includes(q) || N.norm(f.funcion + " " + f.mat + " " + f.terminos).includes(q);
    });
  }

  function group(list, keyFn, labelFn, extra) {
    const m = new Map();
    list.forEach((f) => { const k = keyFn(f); if (!m.has(k)) m.set(k, []); m.get(k).push(f); });
    return [...m].map(([k, arr]) => ({ key: k, label: labelFn(k), fs: arr, stats: stats(arr), ...(extra ? extra(k) : {}) }));
  }

  function tree() {
    const rows = filtered();
    const persons = (list, prefix) => group(list, (f) => f.p, (k) => N.persona[k].nombre, (k) => ({ kind: "persona", pid: k })).map((n) => {
      n.key = prefix + "|" + n.key; n.children = n.fs.map((f) => ({ key: n.key + "|" + f.num, kind: "leaf", f, label: f.funcion, fs: [f], stats: leafStats(f) })); return n;
    });
    if (state.mode === "A") return group(rows, (f) => dep(f.p), (k) => k, (k) => ({ kind: "dep", dep: k })).map((d) => { d.key = "d:" + d.key; d.children = persons(d.fs, d.key); return d; });
    if (state.mode === "C") return LEVELS.map((lv) => {
      const fs = rows.filter((f) => f.nivel === lv); if (!fs.length) return null;
      const n = { key: "n:" + lv, kind: "nivel", label: lv, fs, stats: stats(fs), levelName: lv }; n.children = persons(fs, n.key); return n;
    }).filter(Boolean);
    return persons(rows, "p");
  }
  function leafStats(f) {
    const dist = { Alta: 0, Media: 0, Baja: 0, "Sin materialización": 0 }; dist[f.nivel] = 1;
    return { n: 1, used: f.sin ? 0 : 1, lex: f.lex, sem: f.sem, com: f.com, dist, nivel: f.nivel };
  }

  function sortNodes(nodes) {
    const k = state.sortKey, d = state.dir;
    nodes.sort((a, b) => {
      let r;
      if (k === "label") r = a.kind === "leaf" && b.kind === "leaf" ? parseInt(a.f.num) - parseInt(b.f.num) : N.cmp(a.label, b.label);
      else if (k === "n") r = a.stats.n - b.stats.n;
      else if (k === "nivel") r = a.stats.com - b.stats.com;
      else r = a.stats[k] - b.stats[k];
      return r * d || N.cmp(a.label, b.label);
    });
    nodes.forEach((n) => n.children && sortNodes(n.children));
    return nodes;
  }

  function nivelBadge(nv) { return h("span", { class: "badge " + N.badgeClass(nv) }, nv); }
  function simCell(v, show = true) { return h("div", { class: "pctbar" }, h("div", { class: "tr" }, h("i", { style: { width: Math.min(100, v * 100) + "%" } })), h("span", {}, show ? N.pct(v) : "—")); }
  function distCell(dist, n) {
    const bar = h("div", { class: "dist", title: LEVELS.map((l) => `${l}: ${dist[l]}`).join(" · "), role: "img", "aria-label": LEVELS.map((l) => `${l} ${dist[l]}`).join(", ") });
    LEVELS.forEach((l) => { if (dist[l]) bar.append(h("i", { class: "d-" + (l === "Sin materialización" ? "Sin" : l), style: { flex: dist[l] } })); });
    return bar;
  }

  function addRow(tbody, node, depth) {
    const hasKids = !!node.children;
    const isOpen = state.open.has(node.key);
    const s = node.stats;
    const tr = h("tr", { class: depth === 0 && node.kind !== "leaf" ? "l0" : depth === 1 && node.kind !== "leaf" ? "l1" : "" });
    const nameTd = h("td", { class: "ind" + depth });
    if (hasKids) nameTd.append(h("button", { class: "exp", type: "button", "aria-expanded": isOpen, "aria-label": (isOpen ? "Contraer " : "Expandir ") + node.label, onclick: () => { toggle(node.key); } }, "▶"));
    if (node.kind === "leaf") {
      nameTd.append(h("span", { class: "leaf-title" }, node.label.length > 150 ? node.label.slice(0, 148) + "…" : node.label));
      tr.classList.add("clickable"); tr.tabIndex = 0;
      tr.addEventListener("click", () => toggle(node.key)); tr.addEventListener("keydown", (e) => { if (e.key === "Enter") toggle(node.key); });
    } else {
      nameTd.append(node.kind === "dep" ? h("span", { title: N.DEP_NAMES[node.dep] }, node.label, h("span", { class: "muted", style: { fontWeight: 400 } }, " · " + N.DEP_NAMES[node.dep])) : node.kind === "nivel" ? nivelBadge(node.label) : node.label);
    }
    const noData = s.used === 0;
    tr.append(nameTd,
      h("td", { class: "num" }, node.kind === "leaf" ? "" : String(s.n), !state.incluirSin && s.n !== s.used && node.kind !== "leaf" ? h("span", { class: "muted", style: { fontWeight: 400 }, title: "Funciones consideradas en el promedio (excluye 'Sin materialización')" }, ` (${s.used})`) : null),
      h("td", {}, simCell(s.lex, !noData || node.kind === "leaf")), h("td", {}, simCell(s.sem, !noData || node.kind === "leaf")), h("td", {}, simCell(s.com, !noData || node.kind === "leaf")),
      h("td", {}, nivelBadge(s.nivel)),
      h("td", {}, node.kind === "leaf" ? "" : distCell(s.dist, s.n)));
    tbody.append(tr);
    if (node.kind === "leaf" && isOpen) {
      const f = node.f;
      tbody.append(h("tr", { class: "fn-detail" }, h("td", { colspan: 7 }, h("dl", {},
        h("dt", {}, "Función / obligación"), h("dd", {}, f.funcion),
        h("dt", {}, "Materialización"), h("dd", {}, f.mat || "—"),
        h("dt", {}, "Términos clave"), h("dd", {}, f.terminos || "—"),
        h("dt", {}, "Persona"), h("dd", {}, `${N.persona[f.p].nombre} (${dep(f.p)})`)))));
    }
    if (hasKids && isOpen) node.children.forEach((c) => addRow(tbody, c, depth + 1));
  }

  let T = [], bodyEl, summaryEl;
  function toggle(key) { if (state.open.has(key)) state.open.delete(key); else state.open.add(key); draw(); }
  function openToLevel(k) { // k = número de niveles visibles
    state.open.clear();
    (function walk(nodes, d) { nodes.forEach((n) => { if (n.children && d < k - 1) { state.open.add(n.key); walk(n.children, d + 1); } }); })(T, 0);
    draw();
  }

  function draw() {
    T = sortNodes(tree());
    const all = filtered(), tot = stats(all);
    bodyEl.replaceChildren();
    bodyEl.append(h("tr", { class: "l0", style: { outline: "0" } },
      h("td", {}, h("b", {}, "Total general"), h("span", { class: "muted", style: { fontWeight: 400 } }, ` · ${new Set(all.map((f) => f.p)).size} personas`)),
      h("td", { class: "num" }, String(tot.n), tot.n !== tot.used ? h("span", { class: "muted", style: { fontWeight: 400 } }, ` (${tot.used})`) : null),
      h("td", {}, simCell(tot.lex)), h("td", {}, simCell(tot.sem)), h("td", {}, simCell(tot.com)), h("td", {}, nivelBadge(tot.nivel)), h("td", {}, distCell(tot.dist, tot.n))));
    if (!T.length) bodyEl.append(h("tr", { class: "empty-row" }, h("td", { colspan: 7 }, "Sin resultados con los filtros actuales.")));
    T.forEach((n) => addRow(bodyEl, n, 0));
    summaryEl.textContent = `${all.length} funciones · ${tot.dist.Alta} Alta · ${tot.dist.Media} Media · ${tot.dist.Baja} Baja · ${tot["dist"]["Sin materialización"]} Sin materialización`;
    $$h();
  }
  function $$h() { // actualiza flechas de orden
    N.$$("#fn-table th[data-k]").forEach((th) => {
      const on = th.dataset.k === state.sortKey;
      th.setAttribute("aria-sort", on ? (state.dir > 0 ? "ascending" : "descending") : "none");
      th.querySelector(".arr").textContent = on ? (state.dir > 0 ? "▲" : "▼") : "↕";
    });
  }

  function exportCSV() {
    const rows = [];
    (function walk(nodes, path) {
      nodes.forEach((n) => {
        const s = n.stats, p = [...path, n.kind === "leaf" ? "" : n.label];
        rows.push([n.kind, n.kind === "leaf" ? n.f.p && N.persona[n.f.p].nombre : n.label, n.kind === "leaf" ? n.label : "", s.n, s.used, s.lex.toFixed(4), s.sem.toFixed(4), s.com.toFixed(4), s.nivel]);
        if (n.children) walk(n.children, p);
      });
    })(T, []);
    N.downloadCSV("funciones_similitud.csv", ["Nivel", "Nombre", "Función", "N.º funciones", "N.º en promedio", "Léxica", "Semántica", "Combinada", "Nivel de alineación"], rows);
  }

  N.initFunciones = function () {
    const root = $("#funciones-root");
    const depBox = h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Dependencia"));
    N.depChips(depBox, state, () => { draw(); });
    const nivBox = h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Nivel (función)"));
    LEVELS.forEach((lv) => {
      const c = D.funciones.filter((f) => f.nivel === lv).length;
      const b = h("button", { class: "chip", type: "button", "aria-pressed": "true" }, h("span", { class: "badge " + N.badgeClass(lv), style: { padding: "0 7px", fontSize: "11.5px" } }, lv), h("span", { class: "cnt" }, c));
      b.addEventListener("click", () => { if (state.niveles.has(lv)) state.niveles.delete(lv); else state.niveles.add(lv); b.setAttribute("aria-pressed", state.niveles.has(lv)); draw(); });
      nivBox.append(b);
    });
    const q = h("input", { type: "search", placeholder: "Buscar persona o función…", "aria-label": "Buscar persona o función" });
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value; draw(); if (state.q) openToLevel(9); }, 250); });
    const modeSel = h("select", { "aria-label": "Agrupar por" }, Object.entries(MODES).map(([k, m]) => h("option", { value: k }, m.label)));
    const lvBtns = h("div", { class: "tb-group", id: "fn-levels" });
    function lvButtons() {
      lvBtns.replaceChildren(h("span", { class: "tb-label" }, "Ver hasta"));
      MODES[state.mode].levels.forEach((name, i) => lvBtns.append(h("button", { class: "btn ghost sm", type: "button", onclick: () => openToLevel(i + 1) }, `${i + 1}. ${name}`)));
    }
    modeSel.addEventListener("change", () => { state.mode = modeSel.value; state.open.clear(); lvButtons(); draw(); openToLevel(1); });
    const sinChk = h("input", { type: "checkbox" }); sinChk.addEventListener("change", () => { state.incluirSin = sinChk.checked; draw(); });
    const cols = [["label", "Persona / Función"], ["n", "Funciones", true], ["lex", "Similitud léxica"], ["sem", "Similitud semántica"], ["com", "Similitud combinada"], ["nivel", "Nivel de alineación"]];
    const thead = h("tr", {}, cols.map(([k, l, num]) => {
      const th = h("th", { class: "sortable" + (num ? " num" : ""), scope: "col", "data-k": k, tabindex: 0, style: k === "label" ? { minWidth: "360px" } : null }, l, h("span", { class: "arr" }, "↕"));
      const go = () => { if (state.sortKey === k) state.dir *= -1; else { state.sortKey = k; state.dir = k === "label" ? 1 : -1; } draw(); };
      th.addEventListener("click", go); th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      return th;
    }), h("th", { scope: "col" }, "Distribución por nivel"));
    bodyEl = h("tbody"); summaryEl = h("span", {});
    root.append(
      h("div", { class: "toolbar" }, depBox, nivBox, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Buscar"), q)),
      h("div", { class: "toolbar" }, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Agrupar por"), modeSel), lvBtns,
        h("div", { class: "tb-group" }, h("button", { class: "btn ghost sm", type: "button", onclick: () => { state.open.clear(); draw(); } }, "Contraer todo"), h("button", { class: "btn ghost sm", type: "button", onclick: () => openToLevel(9) }, "Expandir todo"), h("button", { class: "btn ghost sm", type: "button", onclick: exportCSV }, "Descargar CSV")),
        h("label", { class: "check", title: "La hoja fuente promedia solo funciones diligenciadas" }, sinChk, "Incluir «Sin materialización» (0 %) en promedios")),
      h("div", { class: "legend-line" }, summaryEl, h("span", {}, "Los promedios son el promedio simple de las funciones de cada grupo. Entre paréntesis: funciones incluidas en el promedio. Nivel del grupo: Alta ≥ 45 %, Media 25–44,9 %, Baja < 25 % (similitud combinada)."), h("span", {}, "Clic en una función para ver su detalle.")),
      h("div", { class: "tbl-wrap", id: "fn-table", tabindex: 0, role: "region", "aria-label": "Tabla de funciones y similitud" }, h("table", { class: "t" }, h("thead", {}, thead), bodyEl)));
    lvButtons(); draw(); openToLevel(2);
  };
})(window.DNP);
