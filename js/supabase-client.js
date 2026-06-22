// ============================================================
// SUPABASE CLIENT — acceso a datos y realtime
// ============================================================

let _supabase = null;

function getSupabase() {
  if (!_supabase) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
    _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return _supabase;
}

async function fetchMapeos() {
  const { data, error } = await getSupabase()
    .from("mapeos")
    .select("id, nombre, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function createMapeo(nombre) {
  const { data, error } = await getSupabase()
    .from("mapeos")
    .insert({ nombre })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function fetchRegistros(mapeoId) {
  const { data, error } = await getSupabase()
    .from("registros")
    .select("id, mapeo_id, referencia, descripcion, cantidad, created_at")
    .eq("mapeo_id", mapeoId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function insertRegistro({ mapeoId, referencia, descripcion, cantidad }) {
  const { data, error } = await getSupabase()
    .from("registros")
    .insert({
      mapeo_id: mapeoId,
      referencia,
      descripcion,
      cantidad,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * Se suscribe a inserciones nuevas en "registros" para un mapeo dado.
 * Devuelve la función para cancelar la suscripción.
 */
function subscribeRegistros(mapeoId, onInsert) {
  const channel = getSupabase()
    .channel(`registros-mapeo-${mapeoId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "registros",
        filter: `mapeo_id=eq.${mapeoId}`,
      },
      (payload) => onInsert(payload.new)
    )
    .subscribe();

  return () => getSupabase().removeChannel(channel);
}

window.fetchMapeos = fetchMapeos;
window.createMapeo = createMapeo;
window.fetchRegistros = fetchRegistros;
window.insertRegistro = insertRegistro;
window.subscribeRegistros = subscribeRegistros;
