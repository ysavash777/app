// ============================================================
// APP — controlador principal
// ============================================================

const state = {
  maestro: null,        // Map<refNormalizada, {referencia, descripcion}>
  mapeos: [],
  mapeoActual: null,     // {id, nombre}
  registros: [],
  unsubscribe: null,     // cancelar realtime
  scanner: null,
  uiBusy: false,         // true mientras el bottom-sheet de confirmación está abierto
  pendingItem: null,     // {referencia, descripcion} candidato a confirmar
  toastTimer: null,
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function showView(name) {
  $$(".view").forEach((v) => v.classList.remove("active"));
  $(`#view-${name}`).classList.add("active");
}

// ------------------------------------------------------------
// INICIO
// ------------------------------------------------------------
async function init() {
  try {
    state.maestro = await loadMaestroArticulos();
    $("#loading-text").textContent = `Maestro cargado · ${state.maestro.size} artículos`;
  } catch (err) {
    console.error(err);
    $("#loading-spinner").style.display = "none";
    $("#loading-text").textContent = "No se pudo cargar el maestro de artículos";
    $("#loading-error").style.display = "block";
    $("#loading-error").textContent = err.message;
    return; // no continuamos sin maestro
  }

  try {
    state.mapeos = await fetchMapeos();
  } catch (err) {
    console.error(err);
    $("#loading-spinner").style.display = "none";
    $("#loading-text").textContent = "No se pudo conectar con la base de datos";
    $("#loading-error").style.display = "block";
    $("#loading-error").textContent = err.message ?? String(err);
    return;
  }

  renderMapeos();
  showView("mapeos");
}

// ------------------------------------------------------------
// VISTA: LISTA DE MAPEOS
// ------------------------------------------------------------
function renderMapeos() {
  $("#mapeos-subtitle").textContent = `${state.maestro.size} artículos en el maestro`;
  const list = $("#mapeos-list");
  list.innerHTML = "";

  if (!state.mapeos.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="big">Todavía no hay mapeos</div>
        <div class="small">Creá el primero con el botón "Nuevo"</div>
      </div>`;
    return;
  }

  for (const mapeo of state.mapeos) {
    const card = document.createElement("button");
    card.className = "mapeo-card";
    card.style = "border:none;width:100%;text-align:left;";
    card.innerHTML = `
      <div class="badge">${escapeHtml(mapeo.nombre.slice(0, 1).toUpperCase())}</div>
      <div class="info">
        <div class="name">${escapeHtml(mapeo.nombre)}</div>
        <div class="meta">${formatDate(mapeo.created_at)}</div>
      </div>
      <div class="chevron">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
      </div>`;
    card.addEventListener("click", () => abrirMapeo(mapeo));
    list.appendChild(card);
  }
}

async function abrirMapeo(mapeo) {
  state.mapeoActual = mapeo;
  $("#scan-mapeo-nombre").textContent = mapeo.nombre;
  $("#scan-mapeo-label").textContent = mapeo.nombre;
  $("#registros-list").innerHTML = "";
  $("#scan-count").textContent = "0";

  showView("scan");

  try {
    state.registros = await fetchRegistros(mapeo.id);
    renderRegistros();
  } catch (err) {
    console.error(err);
  }

  if (state.unsubscribe) state.unsubscribe();
  state.unsubscribe = subscribeRegistros(mapeo.id, (nuevo) => {
    // evita duplicar si por alguna razón ya está
    if (state.registros.some((r) => r.id === nuevo.id)) return;
    state.registros.unshift(nuevo);
    renderRegistros();
  });
}

function volverAMapeos() {
  if (state.unsubscribe) {
    state.unsubscribe();
    state.unsubscribe = null;
  }
  cerrarScanner();
  state.mapeoActual = null;
  showView("mapeos");
}

// ------------------------------------------------------------
// VISTA: REGISTROS
// ------------------------------------------------------------
function renderRegistros() {
  const list = $("#registros-list");
  $("#scan-count").textContent = String(state.registros.length);

  if (!state.registros.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="big">Sin registros todavía</div>
        <div class="small">Tocá el botón de la cámara para empezar a escanear</div>
      </div>`;
    return;
  }

  list.innerHTML = state.registros
    .map(
      (r) => `
      <div class="registro-row">
        <div class="qty">${escapeHtml(String(r.cantidad))}</div>
        <div class="info">
          <div class="desc">${escapeHtml(r.descripcion)}</div>
          <div class="ref">${escapeHtml(r.referencia)}</div>
        </div>
        <div class="time">${formatTime(r.created_at)}</div>
      </div>`
    )
    .join("");
}

// ------------------------------------------------------------
// MODAL: NUEVO MAPEO
// ------------------------------------------------------------
function abrirModalNuevoMapeo() {
  $("#input-nombre-mapeo").value = "";
  $("#modal-nuevo-mapeo").classList.add("active");
  setTimeout(() => $("#input-nombre-mapeo").focus(), 50);
}
function cerrarModalNuevoMapeo() {
  $("#modal-nuevo-mapeo").classList.remove("active");
}
async function confirmarNuevoMapeo() {
  const nombre = $("#input-nombre-mapeo").value.trim();
  if (!nombre) return;
  const btn = $("#btn-crear-mapeo");
  btn.disabled = true;
  try {
    const mapeo = await createMapeo(nombre);
    state.mapeos.unshift(mapeo);
    cerrarModalNuevoMapeo();
    renderMapeos();
    abrirMapeo(mapeo);
  } catch (err) {
    alert("No se pudo crear el mapeo: " + (err.message ?? err));
  } finally {
    btn.disabled = false;
  }
}

// ------------------------------------------------------------
// OVERLAY: ESCÁNER
// ------------------------------------------------------------
async function abrirScanner() {
  $("#scan-overlay").classList.add("active");
  state.uiBusy = false;
  hideSheet();
  state.scanner = new BarcodeScanner();
  await state.scanner.start(
    $("#scan-video"),
    onBarcodeDetected,
    (err) => {
      console.error(err);
      showToast("danger", "No se pudo acceder a la cámara");
    }
  );
}

function cerrarScanner() {
  if (state.scanner) {
    state.scanner.stop();
    state.scanner = null;
  }
  $("#scan-overlay").classList.remove("active");
  hideSheet();
  state.uiBusy = false;
}

function onBarcodeDetected(rawCode) {
  if (state.uiBusy) return;
  const ref = normalizeCode(rawCode);
  const item = state.maestro.get(ref);

  if (!item) {
    showToast("danger", `SKU no existe: ${rawCode}`);
    return;
  }

  state.pendingItem = item;
  state.uiBusy = true;
  $("#sheet-ref").textContent = item.referencia;
  $("#sheet-desc").textContent = item.descripcion || "(sin descripción)";
  $("#qty-input").value = 1;
  showSheet();
}

function showSheet() { $("#sheet").classList.add("show"); }
function hideSheet() { $("#sheet").classList.remove("show"); state.pendingItem = null; }

function cancelarItem() {
  hideSheet();
  state.uiBusy = false;
}

async function confirmarItem() {
  if (!state.pendingItem || !state.mapeoActual) return;
  const cantidad = Number($("#qty-input").value);
  if (!cantidad || cantidad <= 0) {
    $("#qty-input").focus();
    return;
  }

  const btn = $("#btn-confirmar-item");
  btn.disabled = true;
  try {
    await insertRegistro({
      mapeoId: state.mapeoActual.id,
      referencia: state.pendingItem.referencia,
      descripcion: state.pendingItem.descripcion,
      cantidad,
    });
    showToast("success", `Agregado: ${state.pendingItem.descripcion}`, 1600);
    hideSheet();
  } catch (err) {
    console.error(err);
    alert("No se pudo guardar el registro: " + (err.message ?? err));
  } finally {
    btn.disabled = false;
    state.uiBusy = false;
  }
}

// ------------------------------------------------------------
// TOAST
// ------------------------------------------------------------
function showToast(type, message) {
  const el = $("#toast");
  clearTimeout(state.toastTimer);
  el.className = `toast ${type}`;
  el.textContent = message;
  requestAnimationFrame(() => el.classList.add("show"));
  const dur = type === "danger" ? window.APP_CONFIG.TOAST_NOT_FOUND_MS : window.APP_CONFIG.TOAST_ADDED_MS;
  state.toastTimer = setTimeout(() => el.classList.remove("show"), dur);
}

// ------------------------------------------------------------
// UTILS
// ------------------------------------------------------------
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
}

// ------------------------------------------------------------
// EVENTOS
// ------------------------------------------------------------
$("#btn-nuevo-mapeo").addEventListener("click", abrirModalNuevoMapeo);
$("#btn-cancelar-mapeo").addEventListener("click", cerrarModalNuevoMapeo);
$("#btn-crear-mapeo").addEventListener("click", confirmarNuevoMapeo);
$("#input-nombre-mapeo").addEventListener("keydown", (e) => { if (e.key === "Enter") confirmarNuevoMapeo(); });

$("#btn-back-mapeos").addEventListener("click", volverAMapeos);
$("#btn-abrir-scanner").addEventListener("click", abrirScanner);
$("#btn-cerrar-scanner").addEventListener("click", cerrarScanner);

$("#btn-cancelar-item").addEventListener("click", cancelarItem);
$("#btn-confirmar-item").addEventListener("click", confirmarItem);
$("#qty-minus").addEventListener("click", () => {
  const input = $("#qty-input");
  input.value = Math.max(1, Number(input.value || 1) - 1);
});
$("#qty-plus").addEventListener("click", () => {
  const input = $("#qty-input");
  input.value = Number(input.value || 1) + 1;
});

init();
