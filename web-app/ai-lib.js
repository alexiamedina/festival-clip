// Loads the small on-phone AI library.
// In the iPhone app the library, its engine and the MiniLM model are packed
// inside the app (vendor/ and models/), so the AI works with no signal ever.
// In a browser it comes from the internet once and is then kept on the phone.

const CDN = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const LOCAL = new URL("vendor/transformers.min.js", import.meta.url).href;
let lib = null;

async function hasLocal() {
  try { const r = await fetch(LOCAL, { method: "HEAD" }); return r.ok; } catch (e) { return false; }
}

export async function loadLib() {
  if (lib) return lib;
  if (await hasLocal()) {
    lib = await import(LOCAL);
    lib.env.allowRemoteModels = false;
    lib.env.allowLocalModels = true;
    lib.env.localModelPath = new URL("models/", import.meta.url).href;
    lib.env.backends.onnx.wasm.wasmPaths = new URL("vendor/", import.meta.url).href;
  } else {
    lib = await import(CDN);
  }
  return lib;
}
