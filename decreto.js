/* Sección 4 – Decreto 1893 de 2021: brechas de materialización (todas las columnas desde la fila 5) */
(function (N) {
  const D = window.DATA, { h, $ } = N;
  const state = { q: "", estados: new Set(), ambito: "" };
  let table;
  const estadoBadge = (e) => h("span", { class: "badge " + (e.startsWith("No reflejada") ? "b-nr" : "b-marg") }, e);
  const rows = D.decreto.map((r) => ({ ...r, id: r.n, nNum: parseInt(r.n) }));
  const estados = [...new Set(rows.map((r) => r.estado))];
  state.estados = new Set(estados);

  function filtered() {
    const q = N.norm(state.q);
    return rows.filter((r) => state.estados.has(r.estado) && (!state.ambito || r.ambito === state.ambito)
      && (!q || N.norm(Object.values(r).join(" ")).includes(q)));
  }
  function apply() { const f = filtered(); table.set(f, state.q); $("#dec-count").textContent = `${f.length} de ${rows.length} brechas`; N.$$("#dec-estados .chip").forEach((c) => c.setAttribute("aria-pressed", state.estados.has(c.dataset.e))); }

  N.initDecreto = function () {
    const root = $("#decreto-root");
    const estBox = h("div", { class: "tb-group", id: "dec-estados" }, h("span", { class: "tb-label" }, "Estado de cobertura"));
    estados.forEach((e) => {
      const b = h("button", { class: "chip", type: "button", "data-e": e, "aria-pressed": "true" }, estadoBadge(e), h("span", { class: "cnt" }, rows.filter((r) => r.estado === e).length));
      b.addEventListener("click", () => { if (state.estados.has(e)) state.estados.delete(e); else state.estados.add(e); apply(); });
      estBox.append(b);
    });
    const amb = h("select", { "aria-label": "Ámbito funcional" }, h("option", { value: "" }, "Todos los ámbitos"), [...new Set(rows.map((r) => r.ambito))].map((a) => h("option", { value: a }, a)));
    amb.addEventListener("change", () => { state.ambito = amb.value; apply(); });
    const q = h("input", { type: "search", placeholder: "Buscar en todos los campos…", "aria-label": "Buscar en el decreto" });
    let t; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value; apply(); }, 250); });
    const host = h("div", { id: "dec-table", class: "t-dec" });
    root.append(
      h("div", { class: "toolbar" }, estBox, h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Ámbito"), amb), h("div", { class: "tb-group" }, h("span", { class: "tb-label" }, "Buscar"), q),
        h("button", { class: "btn ghost sm", type: "button", onclick: () => { state.q = ""; state.estados = new Set(estados); state.ambito = ""; q.value = ""; amb.value = ""; apply(); } }, "Restablecer"),
        h("button", { class: "btn ghost sm", type: "button", onclick: () => N.downloadCSV("decreto_brechas.csv", ["N°", "Ubicación en Decreto 1893 de 2021", "Dependencia", "Ámbito funcional", "Función del decreto sin reflejo evidente", "Estado de cobertura", "Hallazgo del contraste"], filtered().map((r) => [r.n, r.ubicacion, r.dependencia, r.ambito, r.funcion, r.estado, r.hallazgo])) }, "Descargar CSV")),
      h("div", { class: "legend-line" }, h("span", { id: "dec-count" }), h("span", {}, "Clic en una fila para leer el texto completo de la función y el hallazgo.")),
      host);
    const clampCell = (key, bold) => (r, qq) => h("div", { class: "clamp" }, bold ? h("b", {}, N.highlight(r[key], qq)) : N.highlight(r[key], qq));
    table = N.makeTable(host, {
      label: "Tabla de brechas del Decreto 1893 de 2021", pageSize: 10, rowId: (r) => r.id, expandInline: true, sortKey: "nNum",
      cols: [
        { key: "nNum", label: "N°", num: true, width: "44px", render: (r) => r.n },
        { key: "ubicacion", label: "Ubicación en Decreto 1893 de 2021", width: "150px", render: clampCell("ubicacion", true) },
        { key: "dependencia", label: "Dependencia", width: "140px", render: clampCell("dependencia") },
        { key: "ambito", label: "Ámbito funcional", width: "140px", render: clampCell("ambito") },
        { key: "funcion", label: "Función del decreto sin reflejo evidente", width: "250px", render: clampCell("funcion") },
        { key: "estado", label: "Estado de cobertura", width: "130px", render: (r) => estadoBadge(r.estado) },
        { key: "hallazgo", label: "Hallazgo del contraste con los 33 archivos", width: "280px", render: clampCell("hallazgo") },
      ],
    });
    const tot = D.decretoTotal;
    if (tot) root.append(h("div", { class: "note", style: { background: "var(--navy-5)", borderLeftColor: "var(--navy)" } }, h("b", {}, tot.titulo + ":"), h("span", {}, `${tot.alcance}. ${tot.nota}.`)));
    apply();
  };
})(window.DNP);
