#!/usr/bin/env python3
"""Genera site/data/data.js a partir de los 4 Excel fuente.
Uso: python3 -I build_data.py <dir_excels> <salida_data.js>
Las filas de datos se leen desde la fila 5 (como indicó el usuario).
"""
import sys, json, re, unicodedata, collections
import openpyxl

SRC, OUT = sys.argv[1], sys.argv[2]
FILES = {
    "temas": ("Temas.xlsx", "Consolidado", 4),
    "funciones": ("Funciones.xlsx", "Matriz_Funciones_Similitud", 9),
    "instancias": ("Instancias.xlsx", "Consolidado_Instancias", 7),
    "decreto": ("Decreto.xlsx", "Brechas_Decreto_1893_2021", 7),
}


def load(k):
    f, sh, n = FILES[k]
    ws = openpyxl.load_workbook(f"{SRC}/{f}", data_only=True)[sh]
    return [r for r in ws.iter_rows(min_row=5, max_col=n, values_only=True)
            if any(c not in (None, "") for c in r)]


def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()


PART = {"de", "del", "la", "las", "los", "y", "e"}


def title(name):
    out = []
    for i, w in enumerate(re.sub(r"\s+", " ", name.strip()).split(" ")):
        lw = w.lower()
        out.append(lw if (i > 0 and lw in PART) else lw[:1].upper() + lw[1:])
    return " ".join(out)


def clean(v):
    return re.sub(r"\s+", " ", str(v)).strip() if v is not None else ""


T, F, I, D = load("temas"), load("funciones"), load("instancias"), load("decreto")

# ---------- Personas (fuente canónica de nombre: Temas) ----------
people = {}  # key -> dict
for r in T:
    k = norm(r[0])
    people[k] = {"id": k, "nombre": title(r[0]), "dependencia": clean(r[1]).replace("Tema ", "")}
# correcciones de ortografía entre archivos (Ernesot -> Ernesto)
ALIAS = {"ernesot andrade sastoque": "ernesto andrade sastoque"}
# Temas trae "ErnestO Andrade Sastoque": se corrige a "Ernesto" (consistente en los 3 archivos)
for k, p in people.items():
    p["nombre"] = p["nombre"]
if "ernesto andrade sastoque" not in people:
    raise SystemExit("No se encontró Ernesto en Temas")


def pid(raw):
    k = norm(raw)
    k = ALIAS.get(k, k)
    if k not in people:
        raise SystemExit(f"Persona sin correspondencia en Temas: {raw!r}")
    return k


# ---------- Temas ----------
temas_personas, tema_variants, tema_people = [], collections.defaultdict(collections.Counter), collections.defaultdict(set)
issues = []
for r in T:
    p = pid(r[0])
    items = [clean(x) for x in (r[2] or "").split(";")]
    items = [x for x in items if x]
    seen, uniq = set(), []
    for x in items:
        kx = norm(x)
        if kx in seen:
            continue
        seen.add(kx)
        uniq.append(x)
        tema_variants[kx][x] += 1
        tema_people[kx].add(p)
    n_d = int(r[3])
    if n_d != len(items) or len(uniq) != len(items):
        issues.append({"persona": people[p]["nombre"], "columnaD": n_d, "listados": len(items), "unicos": len(uniq)})
    temas_personas.append({"id": p, "n": n_d, "temas": [tema_variants[norm(x)].most_common(1)[0][0] for x in uniq]})
# etiquetas definitivas (variante más frecuente)
label = {k: v.most_common(1)[0][0] for k, v in tema_variants.items()}
for tp in temas_personas:
    tp["temas"] = [label[norm(x)] for x in tp["temas"]]
    tp["temaKeys"] = [norm(x) for x in tp["temas"]]

# ---------- Funciones ----------
funciones = []
for r in F:
    if not r[1] or str(r[1]).strip() == "PROMEDIO" or "funciones vinculadas" in str(r[0]):
        continue  # fila de promedio con #REF!
    p = pid(r[0])
    sin = clean(r[7]) == "Sin materialización"
    funciones.append({
        "p": p, "num": clean(r[1]), "funcion": clean(r[2]), "mat": clean(r[3]),
        "lex": float(r[4] or 0), "sem": float(r[5] or 0), "com": float(r[6] or 0),
        "nivel": clean(r[7]), "terminos": clean(r[8]), "sin": sin,
    })

# ---------- Instancias ----------
inst_rows = []
for r in I:
    p = pid(r[0])
    det = clean(r[5])
    inst_rows.append({
        "p": p, "num": clean(r[1]), "instancia": clean(r[2]), "tipo": clean(r[3]),
        "dest": clean(r[4]), "detalle": det, "estado": clean(r[6]),
    })

# ---------- Decreto ----------
decreto, decreto_total = [], None
for r in D:
    if r[0] in (None, "") or "TOTAL" in clean(r[1]).upper():
        decreto_total = {"titulo": clean(r[1]), "alcance": clean(r[2]), "nota": clean(r[6])}
        continue
    decreto.append({"n": clean(r[0]), "ubicacion": clean(r[1]), "dependencia": clean(r[2]),
                    "ambito": clean(r[3]), "funcion": clean(r[4]), "estado": clean(r[5]),
                    "hallazgo": clean(r[6])})

data = {
    "personas": list(people.values()),
    "temas": temas_personas,
    "temaLabels": label,
    "funciones": funciones,
    "instancias": inst_rows,
    "decreto": decreto,
    "decretoTotal": decreto_total,
    "calidad": {"temasDiscrepancias": issues},
}
with open(OUT, "w", encoding="utf-8") as fh:
    fh.write("window.DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")

# ---------- Resumen de verificación ----------
print("personas", len(people), "| con temas", len(temas_personas), "| funciones", len(funciones),
      "| instancias(filas)", len(inst_rows), "| instancias únicas", len({norm(x['instancia']) for x in inst_rows}),
      "| decreto", len(decreto))
print("temas únicos (normalizados)", len(label), "| enlaces", sum(len(t['temas']) for t in temas_personas),
      "| suma col D", sum(t['n'] for t in temas_personas))
print("discrepancias D vs listados:", issues)
