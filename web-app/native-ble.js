// In the iPhone app there is no Web Bluetooth, so this gives the app the same
// navigator.bluetooth shape on top of the Bluetooth LE plugin. clip-ble.js
// works unchanged in the app, in Bluefy and in Chrome.
//
// It also remembers your clip, so the app can reconnect on its own when it opens.

const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
const SAVED = "raveclip.deviceId";

if (native) {
  const ble = cap.Plugins.BluetoothLe;
  let ready = null;
  const init = () => (ready ||= ble.initialize({}));

  const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

  function makeDevice(id, name) {
    const device = new EventTarget();
    device.id = id;
    device.name = name || "RAVE CLIP";
    let listener = null;
    const gatt = {
      connected: false,
      device,
      async connect() {
        await init();
        if (listener) { listener.remove(); listener = null; }
        listener = await ble.addListener(`disconnected|${id}`, () => {
          gatt.connected = false;
          device.dispatchEvent(new Event("gattserverdisconnected"));
        });
        await ble.connect({ deviceId: id, timeout: 10000 });
        gatt.connected = true;
        return gatt;
      },
      disconnect() {
        ble.disconnect({ deviceId: id }).catch(() => {});
      },
      async getPrimaryService(uuid) {
        const { services } = await ble.getServices({ deviceId: id });
        const s = services.find((x) => x.uuid.toLowerCase() === uuid.toLowerCase());
        if (!s) throw new Error("service not found");
        const chars = s.characteristics.map((c) => ({
          uuid: c.uuid.toLowerCase(),
          async writeValueWithResponse(bytes) {
            const value = toHex(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes.buffer || bytes));
            await ble.write({ deviceId: id, service: s.uuid, characteristic: c.uuid, value });
          },
          async readValue() {
            const { value } = await ble.read({ deviceId: id, service: s.uuid, characteristic: c.uuid });
            const hex = String(value || "").replace(/[^0-9a-f]/gi, "");
            const bytes = new Uint8Array(hex.length >> 1);
            for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
            return new DataView(bytes.buffer);
          },
        }));
        return {
          uuid: s.uuid,
          async getCharacteristics() { return chars; },
          async getCharacteristic(u) {
            const c = chars.find((x) => x.uuid === u.toLowerCase());
            if (!c) throw new Error("characteristic not found");
            return c;
          },
        };
      },
    };
    device.gatt = gatt;
    return device;
  }

  navigator.bluetooth = {
    // Shows the phone's list of nearby clips.
    async requestDevice({ filters = [], optionalServices = [] } = {}) {
      await init();
      const services = [...new Set([...filters.flatMap((f) => f.services || []), ...optionalServices])];
      const d = await ble.requestDevice({ services, displayMode: "list" });
      try { localStorage.setItem(SAVED, JSON.stringify({ id: d.deviceId, name: d.name })); } catch (e) {}
      return makeDevice(d.deviceId, d.name);
    },
    // The clip you picked before (so the app can reconnect without asking).
    async getDevices() {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(SAVED)); } catch (e) {}
      if (!saved) return [];
      await init();
      try { await ble.getDevices({ deviceIds: [saved.id] }); } catch (e) { /* still try */ }
      return [makeDevice(saved.id, saved.name)];
    },
  };
}

export const isNativeApp = native;
