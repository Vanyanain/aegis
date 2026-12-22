import { useEffect, useRef } from "react";

/* CensusBloom -- the 6,244 assessable disputes as a sunflower seed head.
 *
 * The golden angle is not decoration here. It is the angle a real sunflower head grows by,
 * and it is the only arrangement that packs points at uniform density with no seams, which
 * is exactly what is wanted when every point has to be one dispute and no region may look
 * busier than another for reasons that are not in the data.
 *
 * Seeds are laid centre-out in order of how far each dispute got, so the three that qualify
 * sit at the core and the 5,165 that never had a usable window form the rim. The walk's
 * current wall is lit; everything else recedes. Nothing is sampled or rounded -- the seed
 * count is the census total, so the picture cannot imply a rate the data does not support.
 *
 * Adapted from the sunflowers.html reference, which renders a full 3D point-cloud bloom in
 * WebGL. The spiral is the part that carries meaning, so this keeps that and drops the rest:
 * 2D canvas, one pass, no shader, no geometry build.
 */

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/* Matches the band gradient each wall uses in GapWalk, so a lit ring and the panel beside
 * it are visibly the same subject. */
export const BLOOM_COLORS: Record<string, [number, number, number]> = {
  QUALIFIED: [96, 222, 128],
  MAIN_WITHOUT_PARTNER: [168, 163, 79],
  NO_ELEMENTS_CAPTURED: [176, 126, 68],
  NO_MAIN_ANCHOR: [214, 41, 79],
  ELEMENTS_INSUFFICIENT: [122, 140, 150],
  NO_PRIOR_HISTORY: [97, 106, 163],
  INSUFFICIENT_ELIGIBLE_PRIORS: [130, 80, 112],
};

/* Centre-out: what survived first, the biggest failure at the rim. */
const ORDER = [
  "QUALIFIED",
  "MAIN_WITHOUT_PARTNER",
  "NO_ELEMENTS_CAPTURED",
  "NO_MAIN_ANCHOR",
  "ELEMENTS_INSUFFICIENT",
  "NO_PRIOR_HISTORY",
  "INSUFFICIENT_ELIGIBLE_PRIORS",
];

type Seed = { i: number; key: string; jitter: number };

export default function CensusBloom({
  gaps,
  active,
  qualified = 3,
}: {
  gaps: Record<string, number>;
  active: string;
  qualified?: number;
}) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  /* Rebuilt only when the census itself changes, which is once, when the API lands. */
  const seedsRef = useRef<Seed[]>([]);
  const counts = ORDER.map((k) => (k === "QUALIFIED" ? qualified : gaps[k] ?? 0)).join(",");

  useEffect(() => {
    const seeds: Seed[] = [];
    let i = 0;
    for (const key of ORDER) {
      const n = key === "QUALIFIED" ? qualified : gaps[key] ?? 0;
      for (let k = 0; k < n; k++, i++) seeds.push({ i, key, jitter: 0.75 + Math.random() * 0.5 });
    }
    seedsRef.current = seeds;
  }, [counts, gaps, qualified]);

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0, H = 0, R = 0, dpr = 1;
    const size = () => {
      const r = canvas.parentElement!.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      /* Oversized and pushed right so the rim bleeds off the band rather than sitting in
       * the middle like a logo, and the copy keeps a clean column. */
      R = Math.max(W, H) * 0.62;
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas.parentElement!);

    let live = false;
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let painted = false;

    const draw = (t: number) => {
      const seeds = seedsRef.current;
      const total = seeds.length || 1;
      const scale = 1 / Math.sqrt(total);
      const cx = W * 0.72, cy = H * 0.5;
      const rot = reduce.matches ? 0 : t * 0.00004;
      const act = activeRef.current;

      ctx.clearRect(0, 0, W, H);
      for (const s of seeds) {
        const a = s.i * GOLDEN + rot;
        const rr = R * Math.sqrt(s.i) * scale;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (x < -6 || x > W + 6 || y < -6 || y > H + 6) continue;

        const c = BLOOM_COLORS[s.key] ?? [130, 80, 112];
        const on = s.key === act;
        const d = rr / R;

        if (on) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},0.85)`;
          ctx.arc(x, y, (1.9 + 1.4 * (1 - d)) * s.jitter, 0, 6.2832);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.1 + 0.16 * (1 - d)})`;
          ctx.arc(x, y, (1.3 + 1.1 * (1 - d)) * s.jitter, 0, 6.2832);
          ctx.fill();
        }
      }
      painted = true;
    };

    const loop = (now: number) => {
      /* Same discipline as the walk's clock: a hidden page gets no frames, and a static
       * bloom still has to be on screen at least once or the band looks empty. */
      if ((live && !document.hidden) || !painted) draw(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas className="gw-bloom-cv" ref={cv} aria-hidden="true" />;
}
