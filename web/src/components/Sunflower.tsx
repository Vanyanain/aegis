import { useEffect, useRef } from "react";

/* The flower is stored as a 328x340 index image plus a 166-entry palette: one byte per
 * pixel saying which region owns it, nothing else. The source drawing shipped its regions
 * as explicit coordinate lists, which came to 619 KB of JSON -- far too much for the first
 * thing on the page. Every pixel was verified to belong to exactly one region, so the index
 * image loses nothing and costs 22 KB.
 *
 * The original redrew every one of its 64,406 points as a separate fillRect on every
 * frame. Here each region is painted ONCE onto an offscreen canvas as it is revealed, and
 * a frame costs a single rotated drawImage.
 */
const MINX = 14;
const MINY = 46;
const W = 328;
const H = 340;
const REVEAL_EVERY = 4;      // frames per region, as in the source
const SPIN = 0.0015;         // radians per frame, as in the source

export default function Sunflower({ className }: { className?: string }) {
  const host = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = host.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let dead = false;
    let raf = 0;
    let cleanupExtra: (() => void) | null = null;
    const off = document.createElement("canvas");
    const octx = off.getContext("2d")!;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let scale = 1;
    let drawn = 0;
    let revealed = 0;
    let angle = 0;
    let frame = 0;

    // Region pixels, flattened: xs/ys hold every pixel grouped by region, `start` indexes
    // into them. One typed array beats 166 arrays of pairs for both memory and decode time.
    let xs = new Int16Array(0);
    let ys = new Int16Array(0);
    let start = new Int32Array(0);
    let colours: string[] = [];

    function layout() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = cv!.clientWidth;
      const ch = cv!.clientHeight;
      if (!cw || !ch) return;
      cv!.width = Math.round(cw * dpr);
      cv!.height = Math.round(ch * dpr);
      // 0.74 leaves room for the corners to swing through as it turns without clipping.
      scale = Math.min(cv!.width / W, cv!.height / H) * 0.74;
      off.width = Math.ceil(W * scale) + 4;
      off.height = Math.ceil(H * scale) + 4;
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, off.width, off.height);
      drawn = 0;               // geometry changed: repaint whatever is already revealed
    }

    function paintTo(n: number) {
      const cx = (MINX + MINX + W - 1) / 2;
      const cy = (MINY + MINY + H - 1) / 2;
      const ox = off.width / 2;
      const oy = off.height / 2;
      const dot = Math.max(1, scale);
      for (let i = drawn; i < n; i++) {
        octx.fillStyle = colours[i];
        for (let k = start[i]; k < start[i + 1]; k++) {
          octx.fillRect(
            (xs[k] - cx) * scale + ox - dot / 2,
            (cy - ys[k]) * scale + oy - dot / 2,
            dot,
            dot
          );
        }
      }
      drawn = n;
    }

    function frameDraw() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.clearRect(0, 0, cv!.width, cv!.height);
      ctx!.translate(cv!.width / 2, cv!.height / 2);
      ctx!.rotate(angle);
      ctx!.drawImage(off, -off.width / 2, -off.height / 2);
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
    }

    const onResize = () => {
      layout();
      paintTo(revealed);
      frameDraw();
    };

    (async () => {
      const [pal, bmp] = await Promise.all([
        fetch("/sunflower_pal.json").then((r) => r.json()) as Promise<number[][]>,
        fetch("/sunflower.png")
          .then((r) => r.blob())
          .then((b) => createImageBitmap(b)),
      ]);
      if (dead) return;

      colours = pal.map((c) => `rgb(${c[0]},${c[1]},${c[2]})`);

      const dec = document.createElement("canvas");
      dec.width = W;
      dec.height = H;
      const dctx = dec.getContext("2d", { willReadFrequently: true })!;
      dctx.drawImage(bmp, 0, 0);
      const px = dctx.getImageData(0, 0, W, H).data;
      bmp.close?.();

      // Two passes: count per region, then fill. Avoids growing 166 arrays.
      const n = pal.length;
      const counts = new Int32Array(n);
      for (let p = 0; p < W * H; p++) {
        const v = px[p * 4];
        if (v > 0 && v <= n) counts[v - 1]++;
      }
      start = new Int32Array(n + 1);
      for (let i = 0; i < n; i++) start[i + 1] = start[i] + counts[i];
      xs = new Int16Array(start[n]);
      ys = new Int16Array(start[n]);
      const cur = start.slice(0, n);
      for (let p = 0; p < W * H; p++) {
        const v = px[p * 4];
        if (v === 0 || v > n) continue;
        const i = cur[v - 1]++;
        xs[i] = MINX + (p % W);
        ys[i] = MINY + ((p / W) | 0);
      }

      layout();
      window.addEventListener("resize", onResize);

      /* Reduced motion gets the finished flower: all of the picture, none of the paint-on
         or the turning. */
      if (reduce) {
        revealed = n;
        paintTo(n);
        frameDraw();
        return;
      }

      let live = true;
      const io = new IntersectionObserver((es) => {
        live = es.some((e) => e.isIntersecting);
      });
      io.observe(cv!);

      const tick = () => {
        if (dead) return;
        raf = requestAnimationFrame(tick);
        // Nothing to see off-screen or in a background tab, and no reason to spend a frame.
        if (!live || document.hidden) return;
        frame++;
        if (revealed < n && frame % REVEAL_EVERY === 0) revealed++;
        angle += SPIN;
        if (drawn < revealed) paintTo(revealed);
        frameDraw();
      };
      raf = requestAnimationFrame(tick);

      cleanupExtra = () => io.disconnect();
    })();

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      cleanupExtra?.();
    };
  }, []);

  return <canvas ref={host} className={className} aria-hidden="true" />;
}
