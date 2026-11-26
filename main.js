(function (N) {
  const D = window.DATA, { h, $ } = N;
  function kpis() {
    const keys = new Set(D.instancias.map((r) => N.norm(r.instancia)));
    const alert = new Set(D.instancias.filter((r) => r.estado === "Con alerta").map((r) => N.norm(r.instancia)));
    const temas = new Set(); D.temas.forEach((t) => t.temaKeys.forEach((k) => temas.add(k)));
    const items = [[D.personas.length, "Personas (DIDE · SDP · SCTI)"], [temas.size, "Temas únicos"], [D.funciones.length, "Funciones analizadas"], [keys.size, "Instancias de participación"], [alert.size, "Instancias con alerta"], [D.decreto.length, "Brechas frente al Decreto 1893/2021"]];
    $("#kpis").append(...items.map(([n, l]) => h("div", { class: "kpi" }, h("b", {}, String(n)), h("span", {}, l))));
  }
  function nav() {
    const links = N.$$(".agenda a"), secs = links.map((a) => $(a.getAttribute("href")));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-30% 0px -60% 0px" });
    secs.forEach((s) => io.observe(s));
  }
  document.addEventListener("DOMContentLoaded", () => {
    kpis(); nav(); N.initTemas(); N.initFunciones(); N.initInstancias(); N.initDecreto();
  });
})(window.DNP);
