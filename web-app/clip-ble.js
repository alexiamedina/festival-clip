// Talks to the bunny clip over Bluetooth.
// Matches PROTOCOL.md. Kept separate from the screens so a real
// App Store app later can swap just this file.
//
// One Clip is shared by every part of the app (Words, AI, Festival),
// so the connection is never dropped when you switch sections.

const SERVICE_UUID = "f3a1c0de-5a7e-4b1d-9c00-000000000001";
const ARTIST_UUID  = "f3a1c0de-5a7e-4b1d-9c00-000000000002";
const SCHEDULE_UUID = "f3a1c0de-5a7e-4b1d-9c00-000000000003";
const AI_UUID = "f3a1c0de-5a7e-4b1d-9c00-000000000004";
const SCENE_UUID = "f3a1c0de-5a7e-4b1d-9c00-000000000005";
const BATTERY_UUID = "f3a1c0de-5a7e-4b1d-9c00-000000000007";   // "percent|millivolts|usb"

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// iPhone Bluetooth calls can hang forever when the clip is out of reach.
function withTimeout(p, ms, what) {
  return Promise.race([p, sleep(ms).then(() => { throw new Error(what + " timed out"); })]);
}

export class Clip {
  constructor() {
    this.device = null;
    this.artistChar = this.scheduleChar = this.aiChar = this.sceneChar = null;
    this.batteryChar = null;
    this.battery = null;    // { pct, mv, usb } once the clip tells us
    this._battery = [];     // listeners: (battery) whenever it changes
    this._status = [];      // listeners: (state, name) with state "connected" | "connecting" | "disconnected"
    this._ready = [];       // listeners: async () after every (re)connect, to resend state
    this._queue = Promise.resolve();   // Bluetooth allows one write at a time
    this._gen = 0;          // bumps on every new connection, so old retry loops stop
    this.state = "disconnected";
    // Let go of the clip cleanly if the page closes, so it shows up again right away.
    addEventListener("pagehide", () => { try { this.device?.gatt.disconnect(); } catch (e) {} });
  }

  // Older code set these directly; now each one adds a listener.
  set onStatus(fn) { this._status.push(fn); }
  set onReady(fn) { this._ready.push(fn); }
  set onBattery(fn) { this._battery.push(fn); }
  _setStatus(state, name) {
    this.state = state;
    for (const fn of this._status) { try { fn(state, name); } catch (e) { console.error(e); } }
  }

  static supported() {
    return !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  }

  get connected() {
    return !!(this.device && this.device.gatt.connected && this.artistChar);
  }

  // Opens the phone's "pick a device" list. Must be called from a tap.
  async connect() {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [SERVICE_UUID] }, { name: "RAVE CLIP" }],
      optionalServices: [SERVICE_UUID],
    });
    if (this.device && this.device !== device) {
      this._manual = true;
      try { this.device.gatt.disconnect(); } catch (e) {}
    }
    if (this.device !== device) {
      device.addEventListener("gattserverdisconnected", () => this._lost(device));
    }
    this.device = device;
    this._manual = false;
    const gen = ++this._gen;
    // The first try right after picking often fails on iPhone. Try a few times.
    let err;
    for (let i = 0; i < 3; i++) {
      try { await this._attach(gen); return; }
      catch (e) { err = e; if (gen !== this._gen) return; await sleep(600 * (i + 1)); }
    }
    this._setStatus("disconnected");
    throw err;
  }

  // Reconnect to the clip you used last time, without the picker (iPhone app).
  async reconnectSaved() {
    if (!navigator.bluetooth?.getDevices || this.connected) return false;
    try {
      const [device] = await navigator.bluetooth.getDevices();
      if (!device) return false;
      if (this.device !== device) device.addEventListener("gattserverdisconnected", () => this._lost(device));
      this.device = device; this._manual = false;
      await this._attach(++this._gen);
      return true;
    } catch (e) { this._setStatus("disconnected"); return false; }
  }

  async _attach(gen) {
    this._setStatus("connecting", this.device.name);
    this.artistChar = null;
    this._queue = Promise.resolve();
    const server = this.device.gatt.connected
      ? this.device.gatt
      : await withTimeout(this.device.gatt.connect(), 10000, "connect");
    const service = await withTimeout(server.getPrimaryService(SERVICE_UUID), 8000, "service");
    const chars = {};
    // Ask for all of them at once (faster, and one call is less likely to fail).
    try {
      for (const c of await withTimeout(service.getCharacteristics(), 8000, "characteristics")) chars[c.uuid] = c;
    } catch (e) {
      chars[ARTIST_UUID] = await service.getCharacteristic(ARTIST_UUID);
      for (const u of [SCHEDULE_UUID, AI_UUID, SCENE_UUID, BATTERY_UUID]) {
        try { chars[u] = await service.getCharacteristic(u); } catch (e2) { /* older clip code */ }
      }
    }
    if (gen !== this._gen) return;
    if (!chars[ARTIST_UUID]) throw new Error("not a rave clip");
    this.scheduleChar = chars[SCHEDULE_UUID] || null;
    this.aiChar = chars[AI_UUID] || null;
    this.sceneChar = chars[SCENE_UUID] || null;
    this.batteryChar = chars[BATTERY_UUID] || null;   // older clip code has none
    this.artistChar = chars[ARTIST_UUID];
    this._setStatus("connected", this.device.name);
    this._watchBattery(gen);
    for (const fn of this._ready) { try { await fn(); } catch (e) { console.error(e); } }
  }

  // Battery: read it now, then every 30 s while connected.
  async _watchBattery(gen) {
    clearInterval(this._batTimer);
    if (!this.batteryChar) { this._gotBattery(null); return; }
    const read = async () => {
      if (gen !== this._gen || !this.connected) { clearInterval(this._batTimer); return; }
      try {
        const c = this.batteryChar;
        const job = this._queue.then(() => withTimeout(c.readValue(), 5000, "battery"));
        this._queue = job.catch(() => {});
        const v = await job;
        const text = new TextDecoder().decode(v.buffer ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : v);
        const [pct, mv, usb] = text.split("|").map(Number);
        if (mv > 0) this._gotBattery({ pct: Math.max(0, Math.min(100, pct)), mv, usb: usb === 1 });
      } catch (e) { /* try again next time */ }
    };
    await read();
    this._batTimer = setInterval(read, 30000);
  }
  _gotBattery(b) {
    this.battery = b;
    for (const fn of this._battery) { try { fn(b); } catch (e) { console.error(e); } }
  }

  // If the clip drops out (walked too far, crowd), keep trying to come back.
  async _lost(device) {
    if (device !== this.device) return;
    this.artistChar = null;
    if (this._manual) { this._manual = false; this._setStatus("disconnected"); return; }
    const gen = ++this._gen;
    for (let attempt = 0; attempt < 40; attempt++) {
      this._setStatus("connecting", device.name);
      await sleep(Math.min(800 * 2 ** attempt, 10000));
      if (gen !== this._gen || this._manual) return;
      try { await this._attach(gen); return; } catch (e) { /* try again */ }
    }
    if (gen === this._gen) this._setStatus("disconnected");
  }

  disconnect() {
    this._manual = true;
    this._gen++;
    this.artistChar = null;
    if (this.device && this.device.gatt.connected) this.device.gatt.disconnect();
    else { this._manual = false; this._setStatus("disconnected"); }
  }

  // Every write goes through one line, so two parts of the app never
  // talk over each other ("GATT operation already in progress").
  _write(c, text, max = 120) {
    let bytes = new TextEncoder().encode(text);
    if (bytes.length > max) bytes = bytes.slice(0, max);
    const job = this._queue.then(() => withTimeout(
      c.writeValueWithResponse ? c.writeValueWithResponse(bytes) : c.writeValue(bytes), 5000, "write"));
    this._queue = job.catch(() => {});
    return job;
  }

  // Send an artist name. "" or "-" = no artist (bunny face).
  // This also turns the clip's auto mode off.
  async send(artist) {
    if (!this.connected) return false;
    await this._write(this.artistChar, (artist || "-").slice(0, 40));
    return true;
  }

  get canAuto() { return this.connected && !!this.scheduleChar; }

  // Hand the clip a list of sets [{artist, start: Date, end: Date}].
  // The clip then switches by itself, even while the phone sleeps.
  async sendSchedule(sets) {
    if (!this.canAuto) return false;
    const sec = (d) => Math.floor(d.getTime() / 1000);
    const c = this.scheduleChar;
    await this._write(c, "C");
    await this._write(c, "T|" + sec(new Date()));
    const upcoming = sets
      .filter((s) => s.end > new Date())
      .sort((a, b) => a.start - b.start)
      .slice(0, 80);
    for (const s of upcoming) {
      await this._write(c, `S|${sec(s.start)}|${sec(s.end)}|${s.artist.slice(0, 40)}`);
    }
    await this._write(c, "GO");
    return true;
  }

  get canAI() { return this.connected && !!this.aiChar; }

  // Send an AI look recipe line, like "bunny|FF9CC8|FFFFFF|2A0F3D|hearts|bounce|".
  // Like tapping an artist, this turns the clip's auto mode off.
  async sendLook(line) {
    if (!this.canAI) return false;
    await this._write(this.aiChar, line);
    return true;
  }

  get canScene() { return this.connected && !!this.sceneChar; }

  // Send a scene line (words + effect + background + mini-me). See PROTOCOL.md.
  async sendScene(line) {
    if (!this.canScene) return false;
    await this._write(this.sceneChar, line, 200);
    return true;
  }
}
