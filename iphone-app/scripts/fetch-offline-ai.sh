#!/usr/bin/env bash
# Packs the on-phone AI into the app, so it never needs the internet:
#   ../web-app/vendor/  transformers.js + its wasm engine (from npm)
#   ../web-app/models/  the MiniLM model (from Hugging Face)
# Runs on the build machine before every build. These files are not kept in git.
set -euo pipefail
cd "$(dirname "$0")/.."
TF=4.3.2
ORT=$(npm view @huggingface/transformers@$TF dependencies.onnxruntime-web)
tmp=$(mktemp -d)
(cd "$tmp" && npm pack "@huggingface/transformers@$TF" "onnxruntime-web@$ORT" >/dev/null)
mkdir -p "$tmp/tf" "$tmp/ort" ../web-app/vendor
tar xzf "$tmp"/huggingface-transformers-*.tgz -C "$tmp/tf"
tar xzf "$tmp"/onnxruntime-web-*.tgz -C "$tmp/ort"
cp "$tmp/tf/package/dist/transformers.min.js" ../web-app/vendor/
cp "$tmp/ort/package/dist/ort-wasm-simd-threaded.asyncify.mjs" "$tmp/ort/package/dist/ort-wasm-simd-threaded.asyncify.wasm" ../web-app/vendor/

M=../web-app/models/Xenova/all-MiniLM-L6-v2
mkdir -p "$M/onnx"
base=https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main
for f in config.json tokenizer.json tokenizer_config.json special_tokens_map.json onnx/model_quantized.onnx; do
  curl -fsSL "$base/$f" -o "$M/$f"
done
echo "Offline AI packed:"; du -sh ../web-app/vendor ../web-app/models
