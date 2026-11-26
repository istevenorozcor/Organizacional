/* Sección 3 – Instancias: red instancia–personas + tabla de alertas */
(function (N) {
  const D = window.DATA, { h, $ } = N;
  const dep = (id) => N.persona[id].dependencia;
  const ESTADOS = ["Con alerta", "Sin alerta", "Sin diligenciar"];
  const BORDER = { DIDE: "#171833", SDP: "#A87C00", SCTI: "#0A6E96" };
  const BLANK = new Set(["no aplica", "no aplica.", "na", "n/a", "[sin diligenciar]", ""]);
  const recs = D.instancias.map((r, i) => ({ ...r, id: i, key: N.norm(r.instancia) }));
  const state = { deps: new Set(N.DEPS), personas: new Set(), q: "", estados: new Set(ESTADOS), view: "instancia" };
  let network, nodesDS, edgesDS, table, view = { recs: [], groups: [] };
  const pos = new Map();

  const aggEstado = (rs) => (rs.some((r) => r.estado === "Con alerta") ? "Con alerta" : rs.some((r) => r.estado === "Sin alerta") ? "Sin alerta" : "Sin diligenciar");
  function badge(e) {
    const m = { "Con alerta": ["b-alerta", "▲ "], "Sin alerta": ["b-ok", "✓ "], "Sin diligenciar": ["b-pend", "○ "] }[e] || ["b-pend", "○ "];
    return h("span", { class: "badge " + m[0] }, m[1] + e);
  }
  const detalleNode = (t) => (BLANK.has(N.norm(t)) ? h("span", { class: "muted" }, t || "—") : h("span", {}, t));

  function filtered() {
    const q = N.norm(state.q);
    return recs.filter((r) => state.deps.has(dep(r.p)) && (!state.personas.size || state.personas.has(r.p)) && state.estados.has(r.estado)
      && (!q || N.norm(r.instancia + " " + r.detalle + " " + N.persona[r.p].nombre).includes(q)));
  }
  function groups(rs) {
    const m = new Map();
    rs.forEach((r) => { if (!m.has(r.key)) m.set(r.key, []); m.get(r.key).push(r); });
    return [...m].map(([key, rr]) => ({ key, instancia: rr[0].instancia, recs: rr, estado: aggEstado(rr), n: new Set(rr.map((r) => r.p)).size }));
  }

  /* ---------- red ---------- */
  const tip = (title, sub) => h("div", { style: { fontFamily: "Space Grotesk,sans-serif", fontSize: "13px", maxWidth: "280px" } }, h("b", {}, title), sub ? h("div", {}, sub) : null);
  function buildGraph() {
    const nodes = [], edges = [], labels = view.groups.length <= 45;
    const pcount = new Map();
    view.recs.forEach((r) => pcount.set(r.p, new Set([...(pcount.get(r.p) || []), r.key])));
    pcount.forEach((set, pid) => {
      const p = N.persona[pid], d = p.dependencia;
      nodes.push({ id: "p:" + pid, label: N.shortName(p.nombre), shape: "dot", size: 10 + set.size * 2.2, mass: 2,
        color: { background: N.DEP_COLORS[d], border: BORDER[d], highlight: { background: N.DEP_COLORS[d], border: "#000" } }, borderWidth: 2,
        font: { size: 13, face: "Space Grotesk", color: "#1F2037", strokeWidth: 4, strokeColor: "#fff" }, title: tip(p.nombre, `${d} · ${set.size} instancia${set.size === 1 ? "" : "s"}`) });
    });
    view.groups.forEach((g) => {
      const st = g.estado;
      const base = st === "Con alerta" ? { shape: "triangle", bg: "#AB0029", bd: "#6E0019" } : st === "Sin alerta" ? { shape: "square", bg: "#2E7D4F", bd: "#1B4F31" } : { shape: "hexagon", bg: "#FFFFFF", bd: "#69717E" };
      nodes.push({ id: "i:" + g.key, label: labels ? (g.instancia.length > 30 ? g.instancia.slice(0, 28) + "…" : g.instancia) : undefined, shape: base.shape, size: 8 + g.n * 3, mass: 1.5,
        color: { background: base.bg, border: base.bd, highlight: { background: "#FFCA00", border: "#2D2E5A" } }, borderWidth: 2, shapeProperties: { borderDashes: st === "Sin diligenciar" ? [4, 3] : false },
        font: { size: 11, face: "Space Grotesk", color: "#4A4F5B", strokeWidth: 3, strokeColor: "#fff" }, title: tip(g.instancia, `${st} · ${g.n} persona${g.n === 1 ? "" : "s"}`) });
    });
    const seen = new Set();
    view.recs.forEach((r) => {
      const id = `e:${r.p}:${r.key}`; if (seen.has(id)) return; seen.add(id);
      const al = r.estado === "Con alerta";
      edges.push({ id, from: "p:" + r.p, to: "i:" + r.key, width: al ? 2 : 1.2, dashes: r.estado === "Sin diligenciar", color: { color: al ? "#AB0029" : "#B7BCC7", opacity: al ? 0.7 : 0.9 }, length: 90 });
    });
    nodes.forEach((n) => { const p = pos.get(n.id); if (p) { n.x = p.x; n.y = p.y; } });
    return { nodes, edges };
  }
  function renderNet(fit = true) {
    const { nodes, edges } = buildGraph();
    $("#inst-empty").classList.toggle("show", nodes.length === 0);
    nodesDS = new vis.DataSet(nodes); edgesDS = new vis.DataSet(edges);
    network.setOptions({ physics: { enabled: true } });
    network.setData({ nodes: nodesDS, edges: edgesDS });
    const nP = nodes.filter((n) => n.id[0] === "p").length;
    $("#inst-status").textContent = `Mostrando ${view.groups.length} instancia${view.groups.length === 1 ? "" : "s"}, ${nP} persona${nP === 1 ? "" : "s"} y ${edges.length} relaciones.` + (view.groups.length > 45 ? " Los nombres de las instancias aparecen al filtrar (≤45) o al pasar el cursor." : "");
    network.once("stabilizationIterationsDone", () => {
      nodesDS.forEach((n) => pos.set(n.id, network.getPosition(n.id)));
      network.setOptions({ physics: { enabled: false } }); if (fit) network.fit({ animation: { duration: 400 } });
    });
  }
  function highlight(id) {
    const keep = new Set([id]); if (id) network.getConnectedNodes(id).forEach((n) => keep.add(n));
    nodesDS.update(nodesDS.getIds().map((n) => ({ id: n, opacity: !id || keep.has(n) ? 1 : 0.1 })));
    edgesDS.update(edgesDS.get().map((e) => ({ id: e.id, color: { ...(e.color || {}), opacity: !id || e.from === id || e.to === id ? 0.9 : 0.05 } })));
  }
  function setDetail(id) {
    const box = $("#inst-detail"); box.replaceChildren();
    if (!id) { box.append(h("div", { class: "muted" }, "Haz clic en una instancia o persona del grafo (o en una fila de la tabla) para ver el detalle de sus alertas.")); return; }
    const key = id.slice(2);
    if (id[0] === "i") {
      const rs = recs.filter((r) => r.key === key);
      box.append(h("h4", {}, rs[0].instancia), h("div", {}, badge(aggEstado(rs)), h("span", { class: "muted" }, `  ${new Set(rs.map((r) => r.p)).size} persona(s) relacionada(s)`)),
        h("div", { style: { marginTop: "8px", display: "grid", gap: "8px" } }, rs.map((r) => h("div", {}, h("b", {}, N.persona[r.p].nombre), h("span", { class: "muted" }, ` · ${dep(r.p)} · ${r.tipo}`), h("div", {}, badge(r.estado), " ", detalleNode(r.detalle)), r.dest ? h("div", { class: "muted", style: { fontSize: "12.5px" } }, "Destinatario: " + r.dest) : null))));
    } else {
      const rs = recs.filter((r) => r.p === key);
      box.append(h("h4", {}, N.persona[key].nombre), h("div", { class: "muted" }, `${dep(key)} · ${rs.length} instancia(s) · ${rs.filter((r) => r.estado === "Con alerta").length} con alerta`),
        h("div", { class: "tags" }, rs.map((r) => h("button", { class: "tag", type: "button", onclick: () => select("i:" + r.key) }, (r.estado === "Con alerta" ? "▲ " : "") + r.instancia))));
    }
  }
  function select(id) {
    if (!nodesDS.get(id)) { state.q = ""; $("#inst-q").value = ""; state.deps = new Set(N.DEPS); state.estados = new Set(ESTADOS); state.personas.clear(); syncChips(); apply(); }
    setTimeout(() => { network.selectNodes([id]); highlight(id); setDetail(id); network.focus(id, { scale: 1.0, animation: true }); }, 400);
  }

  /* ---------- tabla ---------- */
  function tableRows() {
    return state.view === "instancia"
      ? view.groups.map((g) => ({ ...g, id: g.key, persona: g.recs.map((r) => N.persona[r.p].nombre).join("; ") }))
      : view.recs.map((r) => ({ ...r, persona: N.persona[r.p].nombre }));
  }
  function setTableCols() {
    const byInst = state.view === "instancia";
    const cols = [
      { key: "instancia", label: "Instancia", width: "240px", render: (r, q) => h("b", {}, N.highlight(r.instancia, q)) },
      { key: "estado", label: "Estado de alerta", width: "150px", render: (r) => badge(r.estado) },
      { key: "detalle", label: "Detalle de la alerta", width: "380px", sortable: !byInst, value: (r) => r.detalle || "",
        render: (r, q) => {
          if (!byInst) return h("div", { class: "clamp" }, detalleNode(r.detalle));
          const rel = r.recs.filter((x) => x.estado === r.estado);
          if (r.recs.length === 1) return h("div", {}, detalleNode(r.recs[0].detalle));
          return h("div", { style: { display: "grid", gap: "5px" } }, rel.map((x) => h("div", {}, h("span", { class: "tag" }, N.shortName(N.persona[x.p].nombre)), " ", detalleNode(x.detalle))));
        } },
      byInst ? { key: "n", label: "Personas", num: true, render: (r) => String(r.n) } : { key: "persona", label: "Persona", width: "200px", render: (r) => r.persona },
    ];
    return cols;
  }
  function buildTable() {
    const host = $("#inst-table"); host.replaceChildren();
    table = N.makeTable(host, { cols: setTableCols(), pageSize: 10, label: "Tabla de instancias y alertas", sortKey: "estado", sortDir: 1,
      onRowClick: (r) => select("i:" + (r.key)) });
    table.set(tableRows(), state.q);
  }

  /* ---------- aplicar filtros ---------- */
  function apply(fit = true) {
    const rs = filtered(); view = { recs: rs, groups: groups(rs) };
    renderNet(fit); setDetail(null);
    table.set(tableRows(), state.q);
    updateCounts();
  }
  function updateCounts() {
    const base = recs.filter((r) => state.deps.has(dep(r.p)) && (!state.personas.size || state.personas.has(r.p)));
    N.$$("#inst-estados .chip").forEach((c) => { c.querySelector(".cnt").textContent = base.filter((r) => r.estado === c.dataset.e).length; });
  }
  function syncChips() {
    N.$$("#inst-deps .chip").forEach((c, i) => c.setAttribute("aria-pressed", state.deps.has(N.DEPS[i])));
    N.$$("#inst-estados .chip").forEach((c) => c.setAttribute("aria-pressed", state.estados.has(c.dataset.e)));
    picker.render();
  }
  let picker;
  N.initInstancias = function () {
    const root = $("#instancias-root");
    const depBox = h("div", { class: "tb-group", id: "inst-deps" }, h("span", { class: "tb-label" }, "Dependencia"));
    N.depChips(depBox, state, () => apply());
    const pickBox = h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Persona"));
    const ids = new Set(recs.map((r) => r.p));
    picker = N.personPicker(pickBox, state, () => apply(), D.personas.filter((p) => ids.has(p.id)).sort((a, b) => N.cmp(a.nombre, b.nombre)), "ip");
    const q = h("input", { type: "search", id: "inst-q", placeholder: "Buscar instancia, alerta o persona…", "aria-label": "Buscar instancia" });
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value; apply(); }, 250); });
    const estBox = h("div", { class: "tb-group", id: "inst-estados" }, h("span", { class: "tb-label" }, "Estado de alerta"));
    ESTADOS.forEach((e) => {
      const b = h("button", { class: "chip", type: "button", "data-e": e, "aria-pressed": "true" }, badge(e), h("span", { class: "cnt" }, 0));
      b.addEventListener("click", () => { if (state.estados.has(e)) state.estados.delete(e); else state.estados.add(e); b.setAttribute("aria-pressed", state.estados.has(e)); apply(); });
      estBox.append(b);
    });
    const reset = h("button", { class: "btn ghost sm", type: "button", onclick: () => { state.deps = new Set(N.DEPS); state.personas.clear(); state.estados = new Set(ESTADOS); state.q = ""; q.value = ""; syncChips(); apply(); } }, "Restablecer");
    const viewSel = h("select", { "aria-label": "Vista de la tabla" }, h("option", { value: "instancia" }, "Una fila por instancia"), h("option", { value: "registro" }, "Una fila por registro (instancia + persona)"));
    viewSel.addEventListener("change", () => { state.view = viewSel.value; buildTable(); });

    root.append(
      h("div", { class: "toolbar" }, depBox, pickBox, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Buscar"), q), estBox, reset),
      h("h3", { class: "sub" }, "Red de instancias y personas", h("small", {}, "cada instancia conectada con todas las personas que la reportan")),
      h("div", { class: "net-wrap" },
        h("div", { class: "net-tools" }, h("button", { class: "btn ghost sm", type: "button", onclick: () => network.fit({ animation: true }) }, "Ajustar vista"),
          h("button", { class: "btn ghost sm", type: "button", onclick: () => { network.setOptions({ physics: { enabled: true } }); network.stabilize(150); setTimeout(() => network.setOptions({ physics: { enabled: false } }), 3000); } }, "Reorganizar")),
        h("div", { class: "net", id: "inst-net", role: "img", "aria-label": "Red interactiva de instancias y personas" }),
        h("div", { class: "net-empty", id: "inst-empty" }, h("div", {}, h("b", {}, "Sin resultados"), h("div", {}, "Ninguna instancia cumple los filtros actuales."))),
        h("div", { class: "net-legend" },
          h("div", {}, h("span", { style: { color: "#AB0029", fontWeight: 700 } }, "▲"), "Instancia con alerta", h("span", { style: { color: "#2E7D4F", fontWeight: 700 } }, "■"), "Sin alerta", h("span", { style: { color: "#69717E", fontWeight: 700 } }, "⬡"), "Sin diligenciar"),
          h("div", {}, h("span", { class: "lg cir", style: { background: N.DEP_COLORS.DIDE } }), "DIDE", h("span", { class: "lg cir", style: { background: N.DEP_COLORS.SDP } }), "SDP", h("span", { class: "lg cir", style: { background: N.DEP_COLORS.SCTI } }), "SCTI (persona; tamaño = n.º de instancias)"))),
      h("div", { class: "net-status", id: "inst-status", "aria-live": "polite" }),
      h("div", { class: "detail", id: "inst-detail" }),
      h("div", { class: "divider" }),
      h("h3", { class: "sub" }, "Estado de alerta por instancia", h("small", {}, "ordena con los encabezados; clic en una fila para resaltarla en la red")),
      h("div", { class: "toolbar" }, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Vista"), viewSel, h("button", { class: "btn ghost sm", type: "button", onclick: () => N.downloadCSV("instancias_alertas.csv", ["Instancia", "Estado", "Detalle de la alerta", "Persona"], view.recs.map((r) => [r.instancia, r.estado, r.detalle, N.persona[r.p].nombre])) }, "Descargar CSV")),
        h("span", { class: "muted", style: { fontSize: "12.5px" } }, "La tabla respeta los filtros de arriba. En la vista por instancia, el estado es «Con alerta» si al menos una persona reporta alerta.")),
      h("div", { id: "inst-table" }));

    network = new vis.Network($("#inst-net"), { nodes: [], edges: [] }, {
      physics: { solver: "forceAtlas2Based", forceAtlas2Based: { gravitationalConstant: -60, centralGravity: 0.05, springLength: 90, springConstant: 0.05, damping: 0.55, avoidOverlap: 0.5 }, stabilization: { iterations: 260, updateInterval: 40 } },
      interaction: { hover: true, tooltipDelay: 120, hideEdgesOnDrag: true, keyboard: true },
      edges: { smooth: false },
    });
    network.on("click", (p) => { if (p.nodes.length) { highlight(p.nodes[0]); setDetail(p.nodes[0]); } else { highlight(null); setDetail(null); network.unselectAll(); } });
    buildTable(); apply();
  };
  N.instView = () => view; N.instNet = () => network;
})(window.DNP);
