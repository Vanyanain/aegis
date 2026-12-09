import { useEffect, useRef, useState } from "react";

/* A figure that counts up once, the first time it is scrolled into view.
 *
 * FAILS SOFT BY CONSTRUCTION. The initial state is the FINAL value, not zero. If
 * IntersectionObserver is missing, if the visitor asked for reduced motion, or if
 * requestAnimationFrame never fires -- which is exactly what happens in a backgrounded tab,
 * and cost this project a long debugging session once already -- the number is simply
 * correct and still. Nothing has to succeed for the right figure to be on screen; the
 * animation is only ever allowed to take a correct number and replay its arrival.
 *
 * Counting is linear in the VALUE and formatted on every frame by the caller's own
 * formatter, so "84%", "0.475" and "2.0×" all animate without this component knowing
 * anything about percentages, decimals or multipliers.
 */

export default function Tally({
  to,
  format,
  ms = 1100,
  className,
}: {
  to: number;
  format: (v: number) => string;
  ms?: number;
  className?: string;
}) {
  const [v, setV] = useState(to);
  const el = useRef<HTMLSpanElement>(null);
  const ran = useRef(false);

  // Keep the displayed figure honest if the live value arrives after mount.
  useEffect(() => { if (!ran.current) setV(to); }, [to]);

  useEffect(() => {
    const node = el.current;
    if (!node || ran.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof IntersectionObserver === "undefined") return;

    let raf = 0;
    let done = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || ran.current) return;
        ran.current = true;
        io.disconnect();

        // Backstop. Starting the count is not the same as finishing it: if the tab is
        // backgrounded mid-animation, requestAnimationFrame simply stops being called and
        // the figure freezes at whatever partial value it had reached -- a wrong number
        // presented as a real one, which is worse than no animation at all. This lands the
        // true value on a plain timer whatever happens to the frame loop.
        done = window.setTimeout(() => setV(to), ms + 400);

        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / ms);
          // easeOutCubic: fast arrival, soft landing.
          setV(to * (1 - Math.pow(1 - p, 3)));
          if (p < 1) raf = requestAnimationFrame(tick);
          else setV(to);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(node);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.clearTimeout(done); };
  }, [to, ms]);

  return <span ref={el} className={className}>{format(v)}</span>;
}
