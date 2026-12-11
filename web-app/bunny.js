// The clip's sleepy bunny face (shown when nothing else is on).
// Same pixels as drawBunny() in festival_clip.ino: a 64x34 grid of 5x5 blocks.

const BG = "#F7EEDD", EYE = "#3B2B2E", BLUSH = "#EBA3AE", NOSE = "#D9788A", WHITE = "#FFFFFF";
const P = 5, BLINK_EVERY = 4.2, SLEEPY_EVERY = 24, SLEEPY_FOR = 6;

export function drawBunny(ctx, t) {
  let dy = 0;
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * P, (y + dy) * P, w * P, h * P); };
  const oval = (cx, cy, rx, ry, c) => {
    for (let k = -ry; k <= ry; k++) {
      const f = 1 - (k * k) / ((ry + 0.5) * (ry + 0.5));
      const hw = Math.trunc((rx + 0.5) * Math.sqrt(f < 0 ? 0 : f));
      px(cx - hw, cy + k, hw * 2 + 1, 1, c);
    }
  };
  const eye = (cx, cy, open) => {
    if (open <= 0.05) { px(cx - 3, cy, 1, 1, EYE); px(cx - 2, cy + 1, 5, 1, EYE); px(cx + 3, cy, 1, 1, EYE); return; }
    oval(cx, cy, 3, 4, EYE);
    px(cx - 2, cy - 2, 2, 2, WHITE);
    px(cx + 1, cy + 1, 1, 1, WHITE);
    if (open < 1) {
      const lid = Math.trunc((1 - open) * 9);
      px(cx - 4, cy - 5, 9, lid, BG);
      px(cx - 3, cy - 5 + lid, 7, 1, EYE);
    }
  };

  ctx.fillStyle = BG; ctx.fillRect(0, 0, 320, 170);
  dy = (t % 2.4) < 1.2 ? 0 : 1;
  const sleepyT = t % SLEEPY_EVERY;
  const sleepy = sleepyT > SLEEPY_EVERY - SLEEPY_FOR;
  let open = sleepy ? 0.45 : 1;
  const b = t % BLINK_EVERY, round = Math.trunc(t / BLINK_EVERY);
  if (b < 0.14) open = 0;
  if (round % 3 === 2 && b > 0.28 && b < 0.42) open = 0;
  if (sleepy && sleepyT > SLEEPY_EVERY - 1.5) open = 0;

  oval(13, 21, 4, 2, BLUSH); oval(51, 21, 4, 2, BLUSH);
  eye(20, 15, open); eye(44, 15, open);
  px(31, 19, 3, 1, NOSE); px(32, 20, 1, 1, EYE);
  px(30, 21, 1, 1, EYE); px(31, 22, 1, 1, EYE); px(32, 21, 1, 1, EYE); px(33, 22, 1, 1, EYE); px(34, 21, 1, 1, EYE);

  if (sleepy) {
    const s = sleepyT - (SLEEPY_EVERY - SLEEPY_FOR);
    const save = dy; dy = 0;
    for (let i = 0; i < 2; i++) {
      if (s - i * 1.2 < 0) continue;
      const zt = (s - i * 1.2) % 2.4;
      const zx = 52 + i * 5 + Math.trunc(zt * 2), zy = 12 - Math.trunc(zt * 5);
      px(zx, zy, 4, 1, BLUSH); px(zx + 2, zy + 1, 1, 1, BLUSH); px(zx + 1, zy + 2, 1, 1, BLUSH); px(zx, zy + 3, 4, 1, BLUSH);
    }
    dy = save;
  }
}
