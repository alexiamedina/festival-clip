<p align="center"><img src="docs/media/app-icon.png" width="110" alt="pluri app icon"></p>

<h1 align="center">pluri</h1>

<p align="center"><b>A pixel-screen hair clip for raves, plus an iPhone app with on-device AI.</b><br>
It knows who's playing, shows whatever you type, and works with no signal. No cloud, no accounts.</p>

<p align="center"><img src="docs/media/app-screens.png" width="100%" alt="pluri app: splash, home with clip battery, words, AI and festival screens"></p>

## On the clip

<p>
  <img src="docs/media/bunny-face-preview.gif" height="170" alt="Idle bunny face on the clip">
  <img src="docs/media/scenes-preview.gif" height="170" alt="Text scenes on the clip">
  <img src="docs/media/ai-looks-preview.gif" height="170" alt="AI-generated looks">
  <img src="docs/media/mini-you-on-clip.gif" height="170" alt="Pixel avatar dancing next to text">
</p>

- **Follows the lineup.** Load a festival schedule and the clip switches to each artist's look as their set starts, on its own, even with your phone locked in your pocket.
- **Knows your stage.** The app uses GPS to find the nearest stage and sends that stage's lineup.
- **Shows anything you type.** Type *"ROZ invert colors fast"* and a small AI model on the phone builds the whole scene: words, text effect, speed, colors, background and a pixel avatar of me.
- **Shows its battery.** The clip reports its charge over Bluetooth, and the app shows the percent and a rough time left.
- **Sleeps when nothing's on.** Between sets it shows a blinking, dozing pixel bunny face.

## From prototype to wearable

<table>
<tr>
<td width="25%"><img src="docs/media/prototype/proto-1-first-screen.jpg" alt="First prototype: RØZ animation on the bare board"></td>
<td width="25%"><img src="docs/media/prototype/proto-2-board-battery.jpg" alt="Board running the bunny face from the 1100 mAh battery"></td>
<td width="25%"><img src="docs/media/prototype/proto-3-printed-shell.jpg" alt="First SLS nylon print of the bunny shell"></td>
<td width="25%"><img src="docs/media/prototype/proto-4-assembled.jpg" alt="Board fitted in the printed shell"></td>
</tr>
<tr>
<td><b>1. First light.</b> A hand-drawn RØZ animation on the bare ESP32-S3 board.</td>
<td><b>2. Untethered.</b> On its own 1100 mAh battery, showing the idle bunny face.</td>
<td><b>3. First print.</b> The bunny shell, printed in SLS nylon.</td>
<td><b>4. Fit test.</b> The board in the shell. This print taught me it was too thick and the board slid around, which led to the v5 shell below.</td>
</tr>
</table>

<p><img src="hardware/bunny-shell/Bunny_Slim_v5_preview.png" width="49%" alt="v5 shell render"> <img src="hardware/bunny-shell/Bunny_Slim_v5_cutaways.png" width="49%" alt="v5 shell cutaways"></p>

The **v5 shell** is about 4 mm thinner (20 mm deep), with a centered screen window and the USB-C port on the side. A tray with rails holds the board so it can't slide, and four M2 screws replace the flimsy snap tabs. The ears are hollow to save weight.

## The app

The app is plain HTML, CSS and JavaScript modules with no framework. It runs as an iPhone app (Capacitor, built in the cloud and installed through TestFlight) or as a web app.

**Design.** A silver, editorial look: Fraunces serif headlines, Space Grotesk labels, numbered sections and hairline rules, with a liquid holographic chrome as the one loud accent. The chrome texture isn't a stock image. `tools/make_holo.py` generates it with numpy: it lights a random height field like polished metal and adds a thin-film rainbow where the surface curves. The fonts and texture are bundled, so the app looks the same offline.

**Steady Bluetooth.** One shared connection for every tab, a single write queue (BLE allows one operation at a time), timeouts on every call, three connect attempts, and auto-reconnect with backoff that puts the clip back in the right state. The iPhone app remembers your clip and reconnects when it opens.

## Why offline-first

1. **Festivals have no signal.** Tens of thousands of phones on one cell tower means cloud APIs don't answer. Every feature works in airplane mode.
2. **The clips are gifts.** Friends should be able to use theirs without signing up for anything, paying for API credits, or depending on a server I keep running.

So there is no backend. The schedule logic, the AI and the rendering all run on the phone and the clip.

## How it works

```
 ┌────────────── iPhone app (Capacitor) ──────────────┐          ┌──── Clip (ESP32-S3) ────┐
 │                                                    │          │                         │
 │  schedule.js   festival JSON/CSV → current set ────┼── BLE ──▶│  auto mode: own clock,  │
 │  geolocation   nearest stage (20 s dwell, 150 m)   │          │  switches sets itself   │
 │                                                    │          │                         │
 │  "ROZ invert colors fast"                          │          │  scene.h renders:       │
 │     │ MiniLM-L6 (int8, wasm) → word vectors        │          │  text fx, backgrounds,  │
 │     │ scene model (my trained head, pure JS)       │          │  avatar sprites         │
 │     ▼                                              │          │                         │
 │  fx=invert;sp=3;fg=FFFFFF;bg=000000;…;t=ROZ  ──────┼── BLE ──▶│  same pixels as the     │
 │  scene.js draws a pixel-exact preview              │          │  phone preview          │
 │                                                    │          │                         │
 │  battery: 72%, about 7 h left  ◀───────────────────┼── BLE ───│  GPIO 4 → LiPo percent  │
 └────────────────────────────────────────────────────┘          └─────────────────────────┘
```

### Bluetooth protocol

There is one GATT service with a characteristic for each feature: artist, schedule, AI look, scene and battery. Payloads are short UTF-8 text lines, for example `S|<start>|<end>|<artist>` for a set, a `key=value;…` scene line up to 200 bytes, or `82|3985|0` for the battery. That makes them easy to debug with any BLE app. Full spec: [docs/PROTOCOL.md](docs/PROTOCOL.md).

The schedule is pushed once along with the current time. After that the clip keeps its own clock and switches sets by itself, so it keeps working while iOS has the app suspended.

### Scene engine

The clip and the app share one scene format and draw it the same way: 9 text effects (scroll, wave, glitch, invert, rainbow, typewriter and more), 3 letter styles, 10 background patterns, and an animated pixel avatar with two hairstyles. During development I checked the JavaScript preview against the C++ renderer, and they drew identical pixels for every test scene. Flashing is capped at 3 times a second for photosensitivity safety.

The avatar uses my own hand-made retro sprites. `ai/avatar/extract_gif_sprites.py` pulls them out of the GIF sheets pixel-exact, and `ai/make_scene_assets.py` run-length-encodes them into `festival_clip/scene_assets.h` and `web-app/scene-assets.js`.

### On-device AI

**Version 1, embedding matcher** (`web-app/ai-designer.js`): MiniLM sentence embeddings compared against descriptions of every character, effect, motion and color mood. Words it never saw still work by meaning (*kitty* → cat, *strawberry* → cherry).

**Version 2, trained scene model** (`ai/scene_ai/`): a model I train myself that reads a sentence and fills in every scene setting.

- **Encoder:** frozen all-MiniLM-L6-v2 (the same 23 MB int8 model the app already loads), one vector per word.
- **Head:** a small 2-layer transformer (d=128, 4 heads) written by hand in PyTorch, with
  - a per-word tagging output that picks which words to put on screen, and
  - one attention-pooled classifier per setting (effect, speed, style, colors, background, avatar, hair).
- **Data:** 40,000 synthetic prompt → scene pairs from `scene_data.py`, plus my own examples in `my_examples.py`, weighted 30×.
- **Export:** int8-quantized weights, about 0.4 MB (`scene-ai.bin`).
- **Inference:** a hand-written JavaScript engine (`web-app/scene-ai.js`) that runs the same math as the Python model, so no ML runtime is needed for the head.

Results from a test training run: **96% fully correct on 30 hand-written test prompts** that are phrased differently from the training data, and the JavaScript inference matched PyTorch on all 330 checked outputs. These are from one test run, not a formal benchmark. The trained `scene-ai.bin` isn't committed. You make your own with the notebook (see below).

**Retrieval (offline RAG):** before the model's answer is used, `web-app/scene-ai.js` embeds the sentence with MiniLM and finds the 3 closest entries in my design library (`web-app/my-examples.json` plus designs saved in the app, cosine similarity ≥ 0.55). Those neighbors fill in only the settings the model left at their defaults, so the AI picks up my own style as I save more designs. Everything runs on the phone.

## Tech stack

| Part | Tech |
|---|---|
| Clip hardware | LILYGO T-Display S3 (ESP32-S3, 1.9" 170×320 color LCD), 1100 mAh LiPo |
| Firmware | Arduino C++, esp32 core 3.2.0, GFX Library for Arduino, ESP32 BLE |
| App | Vanilla JS (ES modules), Canvas, Web Bluetooth API, Geolocation, service worker |
| iPhone | Capacitor 8 (Swift Package Manager), @capacitor-community/bluetooth-le, Codemagic cloud build → TestFlight |
| AI on the phone | transformers.js (MiniLM-L6-v2, int8, wasm) + hand-written JS transformer inference |
| Training | PyTorch, ONNX Runtime, Hugging Face tokenizers, Kaggle notebook (CPU) |
| Design | Fraunces + Space Grotesk (bundled), procedural holo chrome texture (numpy) |
| Asset pipeline | Python + Pillow, sprites run-length-encoded into C headers and JS |
| Enclosure | OpenSCAD, printed in SLS nylon, hand-painted |

## Build it

### 1. Flash the clip

1. Install the [Arduino IDE](https://www.arduino.cc/en/software), add the ESP32 boards package, and pick version **3.2.0**. Newer versions break GFX Library for Arduino with `gpio_num_t` errors.
2. In Library Manager, install **GFX Library for Arduino**.
3. Open `festival_clip/festival_clip.ino`. Keep the `.h` files in the same folder.
4. Under Tools, set board **ESP32S3 Dev Module** and PSRAM **OPI PSRAM**, then upload.

The clip advertises as `RAVE CLIP`. You can test it with any BLE app, such as nRF Connect, by writing an artist name to the artist characteristic.

### 2. Run the app

**Web:** it's static files with no build step. Web Bluetooth needs HTTPS or `localhost`:

```bash
cd web-app
python -m http.server 8000      # then open http://localhost:8000 in Chrome
```

On iPhone, Safari doesn't support Web Bluetooth, so use the iPhone app or the Bluefy browser.

**iPhone app:** `iphone-app/` wraps the same `web-app/` folder with Capacitor. `web-app/native-ble.js` maps Web Bluetooth calls onto the native Bluetooth LE plugin, so `clip-ble.js` runs unchanged. `iphone-app/scripts/fetch-offline-ai.sh` packs transformers.js, its wasm engine and MiniLM into the app, so the AI never needs a network. `iphone-app/codemagic.yaml` builds it on a cloud Mac and uploads it to TestFlight, so no Mac is needed.

Festival schedules go in `web-app/schedules/` (see `example-fest.json`), or you can upload a CSV in the app (`schedule-template.csv`).

### 3. Train the scene AI (optional)

1. On [Kaggle](https://www.kaggle.com), import `ai/scene_ai/train-scene-ai.ipynb`, turn on internet access (CPU is enough), and Run All. It takes about 20 minutes.
2. Add your own phrasing in the "Your own examples" cell first if you want.
3. Download `scene-ai.bin` and put it next to `web-app/index.html`. The app switches to the trained model automatically.

To train locally instead: `python ai/scene_ai/train.py --minilm <path to MiniLM ONNX folder>`. The notebook is generated from the `.py` files by `make_notebook.py`.

### 4. Print the shell

`hardware/bunny-shell/` has the OpenSCAD source and the front, back and tray STLs for v5. It's sized for the T-Display S3 and a 49×28×7.8 mm 1100 mAh battery with a 1.25 mm connector, and closes with four M2×8 self-tapping screws. SLS nylon is the recommended material: it holds paint and survives a hot rave.

## Project structure

```
festival_clip/          ESP32-S3 firmware (Arduino sketch)
  festival_clip.ino       BLE service, schedule/auto mode, battery, bunny face
  scene.h                 scene renderer: text effects, backgrounds, avatar
  ai_look.h               v1 AI "look" renderer (characters + effects)
  scene_assets.h          generated: font + avatar sprites (RLE)
  sprites.h               generated: 24×24 character sprites
web-app/                The app (plain HTML/CSS/JS modules, no framework)
  index.html, app.js      splash + Home / Words / AI / Festival tabs, battery
  style.css, fonts/, img/ silver editorial design, bundled fonts, holo texture
  clip-ble.js             Bluetooth: one shared connection, write queue, auto-reconnect, battery
  native-ble.js           Web Bluetooth shape on top of the native plugin (iPhone app)
  bunny.js                the clip's bunny face, drawn the same way as the firmware
  schedule.js             schedule parsing (JSON/CSV), current set, stage by GPS
  scene.js, scene-ui.js   scene format + pixel-exact preview + designer
  scene-ai.js             trained model inference in plain JS + offline retrieval
  ai-designer.js, ai-ui.js  embedding matcher + AI tab
  ai-lib.js               loads the bundled offline AI in the app, or the CDN copy on the web
  outfit.js               "what I'm wearing today" → avatar outfit colors
ai/
  scene_ai/               model, synthetic data, training script, Kaggle notebook, test prompts
  avatar/                 my sprite sheets + extraction tools
  make_scene_assets.py    builds scene_assets.h + scene-assets.js
  make_sprites.py         builds sprites.h + sprites.js
iphone-app/             Capacitor iOS project, offline-AI packing script, Codemagic → TestFlight
hardware/bunny-shell/   v5 OpenSCAD source, STLs and renders
tools/make_holo.py      generates the holographic chrome texture
docs/                   protocol spec, screenshots, prototype photos
```

## Roadmap

- Low-battery warning on the clip itself.
- More shell shapes beyond the bunny (star, cloud, kitty, devil concepts are in progress).
- TestFlight builds for friends who get a clip as a gift.
