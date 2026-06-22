// ============================================================
// CONFIGURACIÓN — editar antes de desplegar
// ============================================================
window.APP_CONFIG = {
  // --- Supabase ---
  // Project Settings → API en tu proyecto de Supabase
  SUPABASE_URL: "https://gvhmdpixroyzboqpdfqu.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd2aG1kcGl4cm95emJvcXBkZnF1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4MjE2MDg0NCwiZXhwIjoyMDk3NzM2ODQ0fQ.HghycK3MR9QtGzC0OHU8YsulHumf0w2cZVTVLF18m5c",

  // --- Maestro de artículos (.xlsx en la misma carpeta que index.html) ---
  XLSX_PATH: "./refencia.xlsx",

  // Nombres de columna esperados dentro del .xlsx (ajustar si el archivo real usa otros encabezados)
  COL_REFERENCIA: "Referencia",
  COL_DESCRIPCION: "Descripcion", // se acepta también "Descripción" automáticamente

  // --- Comportamiento del escáner ---
  SCAN_COOLDOWN_MS: 1200,      // tiempo mínimo entre dos lecturas para evitar duplicados
  TOAST_NOT_FOUND_MS: 2200,    // duración de la burbuja "SKU no existe"
  TOAST_ADDED_MS: 1600,        // duración de la burbuja de confirmación
};
