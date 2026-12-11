// "What I'm wearing today": turns a description like "black tank top and white platforms"
// into outfit colors for mini-me. Only the colors of her sweater, its logo and her shoes
// change (scene keys ot, op, os); her pixels never move. Runs offline, no AI download needed.

const COLORS = {
  // pinks + reds
  "hot pink": "FF2FA0", "baby pink": "FFB8D9", "pastel pink": "FFB8D9", "light pink": "FFB8D9",
  "dusty pink": "D98FA8", "bubblegum": "FF8FC8", "pink": "FF9CC8", "fuchsia": "FF2FA0", "magenta": "E0249A", "neon pink": "FF2FA0",
  "rose": "E8708F", "red": "E8303A", "cherry": "C8102E", "burgundy": "7A1F3D", "maroon": "6E1A2C",
  "wine": "722F37", "coral": "FF7F6A", "salmon": "FA8F7A", "peach": "FFB48F",
  // oranges + yellows + browns
  "orange": "FF8A2A", "neon orange": "FF6A00", "rust": "B7471F", "gold": "E6B422", "mustard": "D9A520",
  "yellow": "FFE14D", "neon yellow": "EAFF2E", "lemon": "FFF06A", "butter": "FFE9A0", "cream": "FFF1D2",
  "beige": "E3CBA5", "tan": "C9A27A", "camel": "B8875A", "brown": "7A4E33", "chocolate": "5A3825",
  // greens
  "neon green": "5CFF3B", "lime": "A8F03A", "green": "4CB050", "mint": "9CF2C8", "sage": "A3B898",
  "lime green": "A8F03A", "pastel green": "B8F0B0", "light green": "A8E89A", "olive": "7A7F3A", "forest green": "2E6B3A", "dark green": "2E6B3A", "emerald": "1FA060", "khaki": "A89F6A",
  // blues
  "teal": "1F9A9A", "turquoise": "35D0C8", "aqua": "5AE6E6", "cyan": "3CE0F0", "baby blue": "A8D4FF",
  "light blue": "A8D4FF", "sky blue": "7DC4FF", "pastel blue": "A8D4FF", "neon blue": "1F8FFF", "blue": "3A78E0", "royal blue": "2F4FD0", "cobalt": "1F4FC8",
  "electric blue": "1F8FFF", "navy": "26305E", "dark blue": "26305E", "denim": "4F6F9A",
  // purples
  "purple": "8F4FD8", "dark purple": "4A2370", "lavender": "C9B5FF", "light purple": "C9B5FF", "pastel purple": "C9B5FF", "neon purple": "A040FF", "lilac": "C8A2E8", "violet": "8A4FFF",
  "plum": "6E2D60", "periwinkle": "9CA8F0", "mauve": "B784A7",
  // neutrals
  "white": "F7F5F2", "black": "26222C", "grey": "8A8790", "gray": "8A8790", "light grey": "C4C2C8",
  "light gray": "C4C2C8", "dark grey": "4A4750", "dark gray": "4A4750", "charcoal": "3A3740",
  "silver": "C8CCD4", "chrome": "D8DCE4", "metallic": "C8CCD4",
};
// Clothes words -> which part of mini-me: 1 top, 2 logo, 3 shoes, 0 = mini-me has no such piece
const PIECES = {
  top: 1, shirt: 1, tshirt: 1, "t-shirt": 1, tee: 1, tank: 1, tanktop: 1, crop: 1, croptop: 1, bra: 1,
  bralette: 1, bikini: 1, corset: 1, hoodie: 1, sweater: 1, sweatshirt: 1, jumper: 1, jersey: 1, jacket: 1,
  vest: 1, blouse: 1, cami: 1, bodysuit: 1, dress: 1, fit: 1, outfit: 1, cardigan: 1, coat: 1, mesh: 1,
  logo: 2, print: 2, graphic: 2, writing: 2, patch: 2,
  shoes: 3, shoe: 3, boots: 3, boot: 3, sneakers: 3, kicks: 3, trainers: 3, platforms: 3, heels: 3, docs: 3,
  converse: 3, vans: 3, crocs: 3, sandals: 3, slides: 3, uggs: 3, socks: 3,
  shorts: 0, skirt: 0, pants: 0, jeans: 0, leggings: 0, bottoms: 0, skort: 0, trousers: 0, joggers: 0,
};
const PART_NAMES = { 1: "top", 2: "logo", 3: "shoes" };
const KEYS = { 1: "ot", 2: "op", 3: "os" };

const words = (s) => s.toLowerCase().replace(/[^a-z0-9\- ]/g, " ").split(/\s+/).filter(Boolean)
  .map((w) => w.replace(/^(t-?shirts?)$/, "tshirt").replace(/^(.+[^s])s$/, (m, a) => (PIECES[a] !== undefined || COLORS[a] ? a : m)));

// Finds colors and clothes in a sentence. Returns null if it doesn't talk about clothes.
export function readOutfit(text) {
  const w = words(String(text || ""));
  const colors = [], pieces = [];
  for (let i = 0; i < w.length; i++) {
    const two = w[i] + " " + (w[i + 1] || "");
    if (COLORS[two]) { colors.push({ at: i, hex: COLORS[two], name: two }); i++; continue; }
    if (COLORS[w[i]]) colors.push({ at: i, hex: COLORS[w[i]], name: w[i] });
    else if (PIECES[w[i]] !== undefined) pieces.push({ at: i, part: PIECES[w[i]], word: w[i] });
  }
  const all = w.includes("all") || w.includes("head-to-toe") || w.includes("everything");
  if (!pieces.length && !(all && colors.length)) return null;
  const out = { ot: "", op: "", os: "" }, said = [], skipped = [];
  const put = (part, c) => {
    if (part === 0) return;
    if (part === 1 && out.ot && !out.op) part = 2;      // "pink and white top": second color goes on the logo
    out[KEYS[part]] = c.hex; said.push(`${PART_NAMES[part]}: ${c.name}`);
  };
  for (const c of colors) {
    const between = (a, b) => colors.some((o) => o !== c && o.at > Math.min(a, b) && o.at < Math.max(a, b));
    // "white boots": the clothes word right after the color. "boots in white": the one before it.
    let p = pieces.find((p) => p.at > c.at && p.at - c.at <= 4 && !between(c.at, p.at));
    if (!p) p = [...pieces].reverse().find((p) => p.at < c.at && c.at - p.at <= 3 && !between(p.at, c.at));
    if (p && p.part === 0) { skipped.push(p.word); continue; }
    if (all && !p) { out.ot = out.os = c.hex; said.push(`everything: ${c.name}`); continue; }
    put(p ? p.part : 1, c);
  }
  for (const p of pieces) if (p.part === 0 && !skipped.includes(p.word)) skipped.push(p.word);
  if (!out.ot && !out.op && !out.os) return skipped.length ? { ot: "", op: "", os: "", said, skipped } : null;
  return { ...out, said, skipped };
}

// ---- today's outfit, remembered on this phone ----
const KEY = "raveclip.outfit";
export function todaysOutfit() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
}
export function setTodaysOutfit(o) {
  try { o ? localStorage.setItem(KEY, JSON.stringify(o)) : localStorage.removeItem(KEY); } catch (e) {}
}
// Puts today's outfit on a scene, unless the scene already has its own outfit colors.
export function wear(scene, outfit = todaysOutfit()) {
  if (!outfit || scene.ot || scene.op || scene.os) return scene;
  return { ...scene, ot: outfit.ot || "", op: outfit.op || "", os: outfit.os || "" };
}
