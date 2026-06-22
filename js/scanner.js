// ============================================================
// SCANNER — lectura de código de barras vía cámara
// Estrategia: BarcodeDetector nativo (rápido, Android/Chrome) con
// fallback a ZXing (compatibilidad con Safari/otros navegadores)
// ============================================================

class BarcodeScanner {
  constructor() {
    this.videoEl = null;
    this.stream = null;
    this.running = false;
    this.mode = null; // "native" | "zxing"
    this.zxingReader = null;
    this.lastCode = null;
    this.lastTime = 0;
    this.rafId = null;
  }

  async start(videoEl, onDetect, onError) {
    this.videoEl = videoEl;
    this.running = true;
    this.lastCode = null;
    this.lastTime = 0;

    try {
      if ("BarcodeDetector" in window) {
        await this._startNative(onDetect, onError);
      } else {
        await this._startZxing(onDetect, onError);
      }
    } catch (err) {
      // Si falla la API nativa por cualquier motivo, intentamos ZXing como respaldo
      if (this.mode === "native") {
        try {
          await this._startZxing(onDetect, onError);
        } catch (err2) {
          onError?.(err2);
        }
      } else {
        onError?.(err);
      }
    }
  }

  async _startNative(onDetect, onError) {
    this.mode = "native";
    const formats = await window.BarcodeDetector.getSupportedFormats().catch(() => [
      "ean_13", "ean_8", "code_128", "code_39", "upc_a", "upc_e", "qr_code",
    ]);
    const detector = new window.BarcodeDetector({ formats });

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    this.videoEl.srcObject = this.stream;
    await this.videoEl.play();

    const loop = async () => {
      if (!this.running) return;
      try {
        const codes = await detector.detect(this.videoEl);
        if (codes && codes.length > 0) {
          this._emit(codes[0].rawValue, onDetect);
        }
      } catch (e) {
        // Frame inválido puntual: lo ignoramos y seguimos
      }
      this.rafId = requestAnimationFrame(loop);
    };
    loop();
  }

  async _startZxing(onDetect, onError) {
    this.mode = "zxing";
    const { BrowserMultiFormatReader } = window.ZXing;
    this.zxingReader = new BrowserMultiFormatReader();

    const devices = await BrowserMultiFormatReader.listVideoInputDevices();
    const backCam = devices.find((d) => /back|rear|trasera|environment/i.test(d.label)) || devices[devices.length - 1];

    await this.zxingReader.decodeFromVideoDevice(
      backCam?.deviceId,
      this.videoEl,
      (result, err) => {
        if (!this.running) return;
        if (result) {
          this._emit(result.getText(), onDetect);
        }
        // err de "no encontrado en este frame" se ignora; es continuo
      }
    );
  }

  _emit(rawCode, onDetect) {
    const now = Date.now();
    const cooldown = window.APP_CONFIG.SCAN_COOLDOWN_MS;
    if (rawCode === this.lastCode && now - this.lastTime < cooldown) return;
    this.lastCode = rawCode;
    this.lastTime = now;
    onDetect(rawCode);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.mode === "zxing" && this.zxingReader) {
      this.zxingReader.reset();
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
  }
}

window.BarcodeScanner = BarcodeScanner;
