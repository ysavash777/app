// ============================================================
// XLSX LOADER — lee el maestro de artículos y lo indexa por Referencia
// ============================================================

/**
 * Carga el archivo .xlsx configurado y devuelve un Map<referenciaNormalizada, {referencia, descripcion, raw}>
 */
async function loadMaestroArticulos() {
  const path = window.APP_CONFIG.XLSX_PATH;

  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`No se pudo leer ${path} (HTTP ${res.status})`);
  }
  const buffer = await res.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });

  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  if (!rows.length) {
    throw new Error("El maestro de artículos está vacío.");
  }

  const colRef = resolveColumnName(rows[0], window.APP_CONFIG.COL_REFERENCIA, ["Referencia", "referencia", "SKU", "Codigo", "Código"]);
  const colDesc = resolveColumnName(rows[0], window.APP_CONFIG.COL_DESCRIPCION, ["Descripcion", "Descripción", "descripcion", "Detalle"]);

  if (!colRef || !colDesc) {
    throw new Error('El .xlsx debe tener columnas "Referencia" y "Descripcion".');
  }

  const map = new Map();
  for (const row of rows) {
    const refRaw = row[colRef];
    if (refRaw === undefined || refRaw === null || refRaw === "") continue;
    const ref = normalizeCode(refRaw);
    map.set(ref, {
      referencia: String(refRaw).trim(),
      descripcion: String(row[colDesc] ?? "").trim(),
      raw: row,
    });
  }

  return map;
}

/** Intenta resolver el nombre real de columna entre varias variantes posibles */
function resolveColumnName(sampleRow, preferred, alternatives) {
  const keys = Object.keys(sampleRow);
  if (keys.includes(preferred)) return preferred;
  for (const alt of alternatives) {
    if (keys.includes(alt)) return alt;
  }
  // fallback: comparación insensible a acentos/mayúsculas
  const target = stripAccents(preferred).toLowerCase();
  return keys.find((k) => stripAccents(k).toLowerCase() === target) || null;
}

function stripAccents(str) {
  return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Normaliza un código de barras / referencia para comparar de forma robusta */
function normalizeCode(value) {
  return String(value).trim().toLowerCase().replace(/^0+(?=\d)/, "");
}

window.loadMaestroArticulos = loadMaestroArticulos;
window.normalizeCode = normalizeCode;
