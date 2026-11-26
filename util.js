/* Utilidades comunes del tablero. Todo el texto de los Excel se inserta con textContent (sin innerHTML). */
window.DNP = window.DNP || {};
(function (N) {
  const D = window.DATA;
  N.DEP_COLORS = { DIDE: "#2D2E5A", SDP: "#F2B705", SCTI: "#0F9ED5" };
  N.DEP_NAMES = {
    DIDE: "Dirección de Innovación y Desarrollo Empresarial",
    SDP: "Subdirección de Desarrollo Productivo",
    SCTI: "Subdirección de Ciencia, Tecnología e Innovación",
  };
  N.DEPS = ["DIDE", "SDP", "SCTI"];
  N.persona = Object.fromEntries(D.personas.map((p) => [p.id, p]));

  N.$ = (s, r = document) => r.querySelector(s);
  N.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /** Crea elementos: h('div',{class:'x',onclick:fn},'texto',hijo) */
  N.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  };

  N.norm = (s) =>
    String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

  N.pct = (v) => (v * 100).toFixed(1).replace(".", ",") + "%";
  N.mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  N.cmp = (a, b) => String(a).localeCompare(String(b), "es", { sensitivity: "base", numeric: true });

  /** Nombre corto para etiquetas de red: primer nombre + primer apellido (penúltima palabra). */
  N.shortName = function (n) {
    const w = n.split(" ");
    return w.length >= 3 ? w[0] + " " + w[w.length - 2] : n;
  };

  /** Resalta coincidencias de búsqueda sin innerHTML. */
  N.highlight = function (text, q) {
    const frag = document.createDocumentFragment();
    if (!q) { frag.append(text); return frag; }
    const nt = N.norm(text), nq = N.norm(q);
    // normalización 1:1 solo si no cambia longitud (acentos simples); si no, sin resaltar
    if (nt.length !== text.length) { frag.append(text); return frag; }
    let i = 0, j;
    while ((j = nt.indexOf(nq, i)) !== -1) {
      frag.append(text.slice(i, j), N.h("mark", { class: "hl" }, text.slice(j, j + nq.length)));
      i = j + nq.length;
    }
    frag.append(text.slice(i));
    return frag;
  };

  /** Niveles de alineación (mismos umbrales que la hoja Metodologia_y_Validacion). */
  N.nivelFromCom = (v) => (v >= 0.45 ? "Alta" : v >= 0.25 ? "Media" : "Baja");
  N.badgeClass = (n) => "b-" + (n === "Sin materialización" ? "Sin" : n);

  N.downloadCSV = function (name, header, rows) {
    const esc = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const csv = "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const a = N.h("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: name });
    document.body.append(a); a.click(); a.remove();
  };

  /** Control reutilizable: chips de dependencia. */
  N.depChips = function (container, state, onChange) {
    N.DEPS.forEach((d) => {
      const n = D.personas.filter((p) => p.dependencia === d).length;
      const b = N.h("button", { class: "chip", type: "button", "aria-pressed": "true", title: N.DEP_NAMES[d] },
        N.h("span", { class: "dot", style: { background: N.DEP_COLORS[d] } }), d, N.h("span", { class: "cnt" }, n));
      b.addEventListener("click", () => {
        if (state.deps.has(d)) state.deps.delete(d); else state.deps.add(d);
        b.setAttribute("aria-pressed", state.deps.has(d));
        onChange();
      });
      container.append(b);
    });
  };

  /** Control reutilizable: selector de personas (datalist + chips). */
  N.personPicker = function (container, state, onChange, options, uid) {
    const list = N.h("datalist", { id: "dl-" + uid });
    options.forEach((p) => list.append(N.h("option", { value: p.nombre })));
    const input = N.h("input", { type: "text", list: "dl-" + uid, placeholder: "Agregar persona…", "aria-label": "Agregar persona al filtro", autocomplete: "off" });
    const chips = N.h("div", { class: "sel-chips" });
    function render() {
      chips.replaceChildren();
      state.personas.forEach((id) => {
        chips.append(N.h("span", { class: "chip person" }, N.persona[id].nombre,
          N.h("button", { type: "button", "aria-label": "Quitar " + N.persona[id].nombre, onclick: () => { state.personas.delete(id); render(); onChange(); } }, "×")));
      });
    }
    function add() {
      const v = N.norm(input.value);
      const p = options.find((x) => N.norm(x.nombre) === v);
      if (p) { state.personas.add(p.id); input.value = ""; render(); onChange(); }
    }
    input.addEventListener("change", add);
    input.addEventListener("input", add);
    container.append(input, list, chips);
    return { render };
  };

  /**
   * Tabla genérica: columnas {key,label,num,sortable,render(row,q)->Node|string, value(row)}
   * opciones: pageSize, rowDetail(row)->Node (fila expandible), onRowClick(row)
   */
  N.makeTable = function (host, cfg) {
    const st = { sortKey: cfg.sortKey || null, dir: cfg.sortDir || 1, page: 0, pageSize: cfg.pageSize || 25, rows: [], q: "", open: new Set() };
    const table = N.h("table", { class: "t" });
    const thead = N.h("thead"), tbody = N.h("tbody");
    table.append(thead, tbody);
    const wrap = N.h("div", { class: "tbl-wrap", tabindex: "0", role: "region", "aria-label": cfg.label });
    wrap.append(table);
    const pager = N.h("div", { class: "pager" });
    host.append(wrap, pager);

    function head() {
      const tr = N.h("tr");
      cfg.cols.forEach((c) => {
        const th = N.h("th", { class: (c.num ? "num " : "") + (c.sortable === false ? "" : "sortable"), scope: "col", style: c.width ? { minWidth: c.width } : null },
          c.label, c.sortable === false ? null : N.h("span", { class: "arr" }, st.sortKey === c.key ? (st.dir > 0 ? "▲" : "▼") : "↕"));
        if (c.sortable !== false) {
          th.setAttribute("aria-sort", st.sortKey === c.key ? (st.dir > 0 ? "ascending" : "descending") : "none");
          th.tabIndex = 0;
          const go = () => { if (st.sortKey === c.key) st.dir *= -1; else { st.sortKey = c.key; st.dir = 1; } st.page = 0; head(); body(); };
          th.addEventListener("click", go);
          th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
        }
        tr.append(th);
      });
      thead.replaceChildren(tr);
    }
    function sorted() {
      const c = cfg.cols.find((x) => x.key === st.sortKey);
      if (!c) return st.rows;
      const val = c.value || ((r) => r[c.key]);
      return [...st.rows].sort((a, b) => {
        const x = val(a), y = val(b);
        const r = typeof x === "number" && typeof y === "number" ? x - y : N.cmp(x, y);
        return r * st.dir;
      });
    }
    function body() {
      const all = sorted();
      const ps = st.pageSize === 0 ? all.length || 1 : st.pageSize;
      const pages = Math.max(1, Math.ceil(all.length / ps));
      st.page = Math.min(st.page, pages - 1);
      const slice = all.slice(st.page * ps, st.page * ps + ps);
      tbody.replaceChildren();
      if (!slice.length) tbody.append(N.h("tr", { class: "empty-row" }, N.h("td", { colspan: cfg.cols.length }, "Sin resultados con los filtros actuales.")));
      slice.forEach((r) => {
        const id = cfg.rowId ? cfg.rowId(r) : null;
        const open = id != null && st.open.has(id);
        const tr = N.h("tr", { class: (cfg.rowDetail || cfg.onRowClick || cfg.expandInline ? "clickable " : "") + (open ? "open" : ""), tabindex: cfg.rowDetail || cfg.onRowClick || cfg.expandInline ? 0 : null });
        cfg.cols.forEach((c) => tr.append(N.h("td", { class: c.num ? "num" : "" }, c.render ? c.render(r, st.q) : String(r[c.key] ?? ""))));
        const toggle = () => {
          if ((cfg.rowDetail || cfg.expandInline) && id != null) { if (st.open.has(id)) st.open.delete(id); else st.open.add(id); body(); }
          if (cfg.onRowClick) cfg.onRowClick(r);
        };
        if (cfg.rowDetail || cfg.onRowClick || cfg.expandInline) {
          tr.addEventListener("click", (e) => { if (!e.target.closest("button,a,input")) toggle(); });
          tr.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target === tr) toggle(); });
        }
        tbody.append(tr);
        if (open && cfg.rowDetail) tbody.append(N.h("tr", { class: "fn-detail" }, N.h("td", { colspan: cfg.cols.length }, cfg.rowDetail(r))));
      });
      // pager
      pager.replaceChildren();
      const from = all.length ? st.page * ps + 1 : 0, to = Math.min(all.length, st.page * ps + ps);
      const sizeSel = N.h("select", { "aria-label": "Filas por página" }, [10, 25, 50, 0].map((n) => N.h("option", { value: n, selected: n === st.pageSize }, n === 0 ? "Todas" : n + " filas")));
      sizeSel.addEventListener("change", () => { st.pageSize = +sizeSel.value; st.page = 0; body(); });
      pager.append(N.h("span", {}, `Mostrando ${from}–${to} de ${all.length}`),
        N.h("div", { class: "btns" }, sizeSel,
          N.h("button", { class: "btn ghost sm", type: "button", disabled: st.page === 0, onclick: () => { st.page--; body(); } }, "‹ Anterior"),
          N.h("span", {}, `${st.page + 1}/${pages}`),
          N.h("button", { class: "btn ghost sm", type: "button", disabled: st.page >= pages - 1, onclick: () => { st.page++; body(); } }, "Siguiente ›")));
    }
    head(); body();
    return {
      set(rows, q) { st.rows = rows; st.q = q || ""; st.page = 0; body(); },
      sortedRows: sorted,
      focusRow(pred) { // lleva la tabla a la página de la fila
        const all = sorted(); const i = all.findIndex(pred);
        if (i < 0) return;
        const ps = st.pageSize === 0 ? all.length : st.pageSize;
        st.page = Math.floor(i / ps); body();
      },
      openRow(id) { st.open.add(id); body(); },
    };
  };
})(window.DNP);
