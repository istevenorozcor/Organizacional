# Tablero de control – Funciones, temas e instancias (DNP)

Tablero estático (HTML + CSS + JavaScript). Versión **plana**: todos los archivos van en la raíz del repositorio, sin subcarpetas.

Secciones: 1) Temas (red + ranking), 2) Funciones (tabla jerárquica de similitud), 3) Instancias (red + alertas), 4) Decreto 1893 de 2021.

## Publicar en GitHub Pages
1. Crea un repositorio público (p. ej. `tablero-dnp`).
2. "Add file → Upload files" y sube TODOS los archivos de esta carpeta (se pueden seleccionar todos a la vez; son 17, sin carpetas; `.nojekyll` es opcional).
3. Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save.
4. Queda en `https://<usuario>.github.io/<repositorio>/`.

## Archivos
index.html · styles.css · main.js, util.js, temas.js, funciones.js, instancias.js, decreto.js · data.js (datos de los Excel) · vis-network.min.js (librería de redes) · space-grotesk-*.woff2 (fuente) · logo-dnp.png, bandera.png · build_data.py (regenera data.js desde los Excel)

## Actualizar datos
    pip install openpyxl
    python build_data.py <carpeta_con_Temas.xlsx_Funciones.xlsx_Instancias.xlsx_Decreto.xlsx> data.js
