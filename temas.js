/* Sección 1 – Temas: red persona–dependencia–tema + ranking por número de temas */
(function (N) {
  const D = window.DATA, { h, $ } = N;
  const tp = D.temas;
  const dep = (id) => N.persona[id].dependencia;
  const temaPeople = new Map();
  tp.forEach((t) => t.temaKeys.forEach((k) => { if (!temaPeople.has(k)) temaPeople.set(k, new Set()); temaPeople.get(k).add(t.id); }));
  const BORDER = { DIDE: "#171833", SDP: "#A87C00", SCTI: "#0A6E96" };
  const BINS = [
    { id: "31+", label: "31 o más", min: 31, max: 999 },
    { id: "21-30", label: "21 – 30", min: 21, max: 30 },
    { id: "11-20", label: "11 – 20", min: 11, max: 20 },
    { id: "1-10", label: "1 – 10", min: 1, max: 10 },
  ];
  const inBin = (n, b) => n >= b.min && n <= b.max;
  const state = { deps: new Set(N.DEPS), personas: new Set(), tema: "", shared: false, expand: false, bin: null, hideTemas: false };
  const pos = new Map();
  let network, nodesDS, edgesDS, view = { personIds: new Set(), themes: new Set() }, selected = null;

  /* ---------- filtrado ---------- */
  function compute() {
    const q = N.norm(state.tema);
    const keysOf = (t) => (q ? t.temaKeys.filter((k) => N.norm(D.temaLabels[k]).includes(q)) : t.temaKeys);
    let P = tp.filter((t) => state.deps.has(dep(t.id)) && (!state.bin || inBin(t.n, state.bin)));
    if (state.personas.size) P = P.filter((t) => state.personas.has(t.id));
    if (q) P = P.filter((t) => keysOf(t).length);
    const personIds = new Set(P.map((t) => t.id));
    const themes = new Set();
    P.forEach((t) => keysOf(t).forEach((k) => themes.add(k)));
    if (state.expand && state.personas.size) {
      tp.forEach((t) => { if (!personIds.has(t.id) && state.deps.has(dep(t.id)) && t.temaKeys.some((k) => themes.has(k))) personIds.add(t.id); });
    }
    if (state.shared) {
      [...themes].forEach((k) => { let c = 0; temaPeople.get(k).forEach((p) => { if (personIds.has(p)) c++; }); if (c < 2) themes.delete(k); });
    }
    if (state.hideTemas) themes.clear();
    return { personIds, themes };
  }

  /* ---------- red ---------- */
  const tip = (title, sub) => h("div", { style: { fontFamily: "Space Grotesk,sans-serif", fontSize: "13px", maxWidth: "260px" } }, h("b", {}, title), sub ? h("div", {}, sub) : null);

  function buildGraph() {
    const nodes = [], edges = [];
    const showLabels = view.themes.size <= 70;
    const deps = new Set();
    view.personIds.forEach((id) => deps.add(dep(id)));
    deps.forEach((d) => nodes.push({
      id: "d:" + d, label: d, shape: "diamond", size: 30, mass: 4,
      color: { background: N.DEP_COLORS[d], border: BORDER[d], highlight: { background: N.DEP_COLORS[d], border: "#000" } }, borderWidth: 2.5,
      font: { size: 18, bold: { size: 18 }, color: "#2D2E5A", face: "Space Grotesk", strokeWidth: 4, strokeColor: "#fff", vadjust: -4 },
      title: tip(d, N.DEP_NAMES[d]),
    }));
    tp.filter((t) => view.personIds.has(t.id)).forEach((t) => {
      const p = N.persona[t.id], d = p.dependencia;
      nodes.push({
        id: "p:" + t.id, label: N.shortName(p.nombre), shape: "dot", size: 9 + t.n * 0.45, mass: 2,
        color: { background: N.DEP_COLORS[d], border: BORDER[d], highlight: { background: N.DEP_COLORS[d], border: "#000" } }, borderWidth: 2,
        font: { size: 13, color: "#1F2037", face: "Space Grotesk", strokeWidth: 4, strokeColor: "#fff" },
        title: tip(p.nombre, `${d} · ${t.n} temas`),
      });
      edges.push({ id: `e:d:${t.id}`, from: "d:" + d, to: "p:" + t.id, color: { color: N.DEP_COLORS[d], opacity: 0.75 }, width: 2.2, length: 150 });
      t.temaKeys.forEach((k) => {
        if (view.themes.has(k)) edges.push({ id: `e:${t.id}:${k}`, from: "p:" + t.id, to: "t:" + k, color: { color: "#B7BCC7", opacity: 0.9 }, width: 1, length: 70 });
      });
    });
    view.themes.forEach((k) => {
      let c = 0; temaPeople.get(k).forEach((p) => { if (view.personIds.has(p)) c++; });
      const lbl = D.temaLabels[k];
      nodes.push({
        id: "t:" + k, shape: "dot", size: c > 1 ? 7 + c * 1.5 : 5,
        label: showLabels ? (lbl.length > 36 ? lbl.slice(0, 34) + "…" : lbl) : undefined,
        color: { background: c > 1 ? "#69717E" : "#B7BCC7", border: c > 1 ? "#3F4551" : "#9AA0AC", highlight: { background: "#FFCA00", border: "#2D2E5A" } }, borderWidth: 1,
        font: { size: 11, color: "#4A4F5B", face: "Space Grotesk", strokeWidth: 3, strokeColor: "#fff" },
        title: tip(lbl, c > 1 ? `Compartido por ${c} personas` : "1 persona"), shared: c,
      });
    });
    nodes.forEach((n) => { const p = pos.get(n.id); if (p) { n.x = p.x; n.y = p.y; } });
    return { nodes, edges };
  }

  function render(fit = true) {
    view = compute();
    const { nodes, edges } = buildGraph();
    $("#temas-empty").classList.toggle("show", nodes.length === 0);
    nodesDS = new vis.DataSet(nodes); edgesDS = new vis.DataSet(edges);
    network.setOptions({ physics: { enabled: true } });
    network.setData({ nodes: nodesDS, edges: edgesDS });
    const nT = view.themes.size, nP = view.personIds.size;
    $("#temas-status").textContent = `Mostrando ${nP} persona${nP === 1 ? "" : "s"}, ${nT} tema${nT === 1 ? "" : "s"} y ${edges.length} relaciones.` + (nT > 70 ? " Los nombres de los temas aparecen al filtrar (≤70 temas) o al pasar el cursor." : "");
    selected = null; setDetail(null); renderRank();
    network.once("stabilizationIterationsDone", () => {
      network.storePositions(); nodesDS.forEach((n) => { const p = network.getPosition(n.id); pos.set(n.id, p); });
      network.setOptions({ physics: { enabled: false } }); if (fit) network.fit({ animation: { duration: 400 } });
    });
  }

  function highlight(id) {
    selected = id;
    const keep = new Set([id]);
    if (id) {
      network.getConnectedNodes(id).forEach((n) => keep.add(n));
      if (id.startsWith("t:")) network.getConnectedNodes(id).forEach((p) => keep.add("d:" + dep(p.slice(2))));
    }
    nodesDS.update(nodesDS.getIds().map((n) => ({ id: n, opacity: !id || keep.has(n) ? 1 : 0.1 })));
    edgesDS.update(edgesDS.get().map((e) => ({ id: e.id, color: { ...(e.color || {}), opacity: !id || (keep.has(e.from) && keep.has(e.to) && (e.from === id || e.to === id)) ? 0.9 : 0.05 } })));
  }

  function focusPersona(pid) {
    if (!view.personIds.has(pid)) { state.personas.add(pid); picker.render(); render(); }
    setTimeout(() => { network.selectNodes(["p:" + pid]); highlight("p:" + pid); setDetail("p:" + pid); network.focus("p:" + pid, { scale: 1.1, animation: true }); }, 450);
  }

  /* ---------- panel de detalle ---------- */
  function setDetail(id) {
    const box = $("#temas-detail"); box.replaceChildren();
    if (!id) { box.append(h("div", { class: "muted" }, "Haz clic en una persona, dependencia o tema del grafo (o en una barra del ranking) para ver su detalle y resaltar sus relaciones.")); return; }
    const [kind, key] = [id[0], id.slice(2)];
    if (kind === "p") {
      const t = tp.find((x) => x.id === key), p = N.persona[key];
      box.append(h("h4", {}, p.nombre), h("div", { class: "muted" }, `${p.dependencia} · ${t.n} temas (columna D del Excel)`),
        h("div", { class: "tags" }, t.temas.map((lbl) => h("button", { class: "tag", type: "button", title: "Filtrar por este tema", onclick: () => { state.tema = lbl; $("#temas-q").value = lbl; render(); } }, lbl))));
    } else if (kind === "t") {
      const ppl = [...temaPeople.get(key)];
      box.append(h("h4", {}, D.temaLabels[key]), h("div", { class: "muted" }, ppl.length > 1 ? `Compartido por ${ppl.length} personas` : "Tema de 1 persona"),
        h("div", { class: "tags" }, ppl.map((p) => h("button", { class: "tag", type: "button", onclick: () => focusPersona(p) }, N.persona[p].nombre + " · " + dep(p)))));
    } else {
      const ppl = tp.filter((t) => dep(t.id) === key);
      const uniq = new Set(); ppl.forEach((t) => t.temaKeys.forEach((k) => uniq.add(k)));
      box.append(h("h4", {}, `${key} – ${N.DEP_NAMES[key]}`), h("div", { class: "muted" }, `${ppl.length} personas · ${uniq.size} temas únicos · ${ppl.reduce((s, t) => s + t.n, 0)} temas en total`),
        h("div", { class: "tags" }, ppl.sort((a, b) => b.n - a.n).map((t) => h("button", { class: "tag", type: "button", onclick: () => focusPersona(t.id) }, `${N.persona[t.id].nombre} (${t.n})`))));
    }
  }

  /* ---------- ranking ---------- */
  function renderRank() {
    const list = $("#rank-list"), chips = $("#rank-chips");
    const base = tp.filter((t) => state.deps.has(dep(t.id)));
    const max = Math.max(...tp.map((t) => t.n));
    chips.replaceChildren();
    const mk = (label, bin, n) => {
      const b = h("button", { class: "chip", type: "button", "aria-pressed": state.bin === bin }, label, h("span", { class: "cnt" }, n));
      b.addEventListener("click", () => { state.bin = bin; render(); });
      chips.append(b);
    };
    mk("Todos", null, base.length);
    BINS.forEach((b) => mk(b.label + " temas", b, base.filter((t) => inBin(t.n, b)).length));
    list.replaceChildren();
    const sorted = [...base].sort((a, b) => b.n - a.n || N.cmp(N.persona[a.id].nombre, N.persona[b.id].nombre));
    (state.bin ? [state.bin] : BINS).forEach((b) => {
      const rows = sorted.filter((t) => inBin(t.n, b));
      if (!rows.length) return;
      list.append(h("div", { class: "rank-band" }, h("span", {}, b.label + " temas"), h("span", {}, rows.length + " pers.")));
      rows.forEach((t, i) => {
        const p = N.persona[t.id];
        list.append(h("button", { class: "rank-row", type: "button", "aria-pressed": state.personas.has(t.id), title: `${p.nombre} · ${p.dependencia} · ${t.n} temas`, onclick: () => togglePersona(t.id) },
          h("span", { class: "n" }, p.nombre), h("span", { class: "v" }, t.n),
          h("span", { class: "b" }, h("i", { style: { width: (t.n / max) * 100 + "%", background: N.DEP_COLORS[p.dependencia] } }))));
      });
    });
    if (!list.children.length) list.append(h("div", { class: "muted", style: { padding: "16px" } }, "Sin personas en este rango para las dependencias seleccionadas."));
  }

  function togglePersona(id) {
    if (state.personas.has(id)) state.personas.delete(id); else state.personas.add(id);
    picker.render(); render();
    if (state.personas.has(id)) setTimeout(() => { network.selectNodes(["p:" + id]); highlight("p:" + id); setDetail("p:" + id); }, 450);
  }

  /* ---------- UI ---------- */
  let picker;
  N.initTemas = function () {
    const root = $("#temas-root");
    const depBox = h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Dependencia"));
    N.depChips(depBox, state, () => render());
    const pickBox = h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Persona"));
    picker = N.personPicker(pickBox, state, () => render(), D.personas.slice().sort((a, b) => N.cmp(a.nombre, b.nombre)), "tp");
    const q = h("input", { type: "search", id: "temas-q", placeholder: "Buscar tema…", "aria-label": "Buscar tema" });
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.tema = q.value; render(); }, 250); });
    const chk = (label, key) => { const i = h("input", { type: "checkbox" }); i.addEventListener("change", () => { state[key] = i.checked; render(); }); return h("label", { class: "check" }, i, label); };
    const reset = h("button", { class: "btn ghost sm", type: "button", onclick: () => {
      state.deps = new Set(N.DEPS); state.personas.clear(); state.tema = ""; state.shared = state.expand = state.hideTemas = false; state.bin = null; q.value = "";
      $$("#temas-root .check input").forEach((i) => (i.checked = false)); $$("#temas-root .tb-group .chip[aria-pressed]").forEach((c) => c.setAttribute("aria-pressed", "true")); picker.render(); render();
    } }, "Restablecer");
    const $$ = N.$$;
    root.append(
      h("div", { class: "toolbar" }, depBox, pickBox, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Tema"), q),
        h("div", { class: "tb-group" }, chk("Solo temas compartidos (≥2 personas)", "shared"), chk("Incluir personas que comparten los temas de la selección", "expand"), chk("Ocultar temas", "hideTemas"), reset)),
      h("div", { class: "net-grid" },
        h("div", {},
          h("div", { class: "net-wrap" },
            h("div", { class: "net-tools" }, h("button", { class: "btn ghost sm", type: "button", onclick: () => network.fit({ animation: true }) }, "Ajustar vista"),
              h("button", { class: "btn ghost sm", type: "button", onclick: () => { network.setOptions({ physics: { enabled: true } }); network.stabilize(150); setTimeout(() => network.setOptions({ physics: { enabled: false } }), 3000); } }, "Reorganizar")),
            h("div", { class: "net", id: "temas-net", role: "img", "aria-label": "Red interactiva de personas, dependencias y temas" }),
            h("div", { class: "net-empty", id: "temas-empty" }, h("div", {}, h("b", {}, "Sin resultados"), h("div", {}, "Ninguna persona cumple los filtros actuales."))),
            h("div", { class: "net-legend" },
              h("div", {}, h("span", { class: "lg dia", style: { background: N.DEP_COLORS.DIDE } }), "DIDE", h("span", { class: "lg dia", style: { background: N.DEP_COLORS.SDP } }), "SDP", h("span", { class: "lg dia", style: { background: N.DEP_COLORS.SCTI } }), "SCTI (dependencia)"),
              h("div", {}, h("span", { class: "lg cir", style: { background: "#2D2E5A", width: "15px", height: "15px" } }), "Persona (tamaño = n.º de temas)"),
              h("div", {}, h("span", { class: "lg cir", style: { background: "#B7BCC7" } }), "Tema de 1 persona", h("span", { class: "lg cir", style: { background: "#69717E" } }), "Tema compartido"))),
          h("div", { class: "net-status", id: "temas-status", "aria-live": "polite" }),
          h("div", { class: "detail", id: "temas-detail" })),
        h("div", { class: "rank" },
          h("h3", { class: "sub" }, "Número de temas por persona", h("small", {}, "de mayor a menor")),
          h("div", { class: "rank-chips", id: "rank-chips", role: "group", "aria-label": "Rangos de número de temas" }),
          h("div", { class: "rank-list", id: "rank-list" }),
          h("div", { class: "muted", style: { fontSize: "12.5px", marginTop: "6px" } }, "El rango elegido filtra el ranking y la red. Clic en una barra para aislar a esa persona en el grafo."))),
      h("div", { class: "note" }, h("b", {}, "Nota:"), h("span", {}, "El número de temas no implica necesariamente una mayor carga, pues no se tienen medidas de peso relativo por actividad.")));

    network = new vis.Network($("#temas-net"), { nodes: [], edges: [] }, {
      physics: { solver: "forceAtlas2Based", forceAtlas2Based: { gravitationalConstant: -60, centralGravity: 0.012, springLength: 80, springConstant: 0.05, damping: 0.55, avoidOverlap: 0.4 }, stabilization: { iterations: 260, updateInterval: 40 } },
      interaction: { hover: true, tooltipDelay: 120, hideEdgesOnDrag: true, navigationButtons: false, keyboard: true, zoomView: true },
      nodes: { chosen: true }, edges: { smooth: false, selectionWidth: 1 },
    });
    network.on("click", (p) => {
      if (p.nodes.length) { highlight(p.nodes[0]); setDetail(p.nodes[0]); } else { highlight(null); setDetail(null); network.unselectAll(); }
    });
    render();
  };
  N.temasView = () => view; N.temasNet = () => network;
})(window.DNP);
