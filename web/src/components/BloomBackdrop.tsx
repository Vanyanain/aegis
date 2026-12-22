import { useEffect, useRef, useState } from "react";

/* BloomBackdrop -- the recoloured sunflower closing the page, in place of stock sky footage.
 *
 * Carried in an iframe rather than ported into the bundle. The reference is one self-
 * contained WebGL page that builds its geometry at load; lifting ~700 lines of point-cloud
 * maths into a component would mean maintaining a fork of it for no gain. An iframe keeps
 * it byte-for-byte the reference, isolates its GL context, and lets the whole thing be
 * thrown away when it scrolls off.
 *
 * It is decoration and is treated as such: nothing loads until the footer is near, and it
 * is skipped entirely under reduced motion and on narrow screens, where its ~95MB of
 * geometry buys a phone nothing. The section reads the same without it.
 */
export default function BloomBackdrop() {
  const host = useRef<HTMLDivElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.innerWidth < 900) return;

    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSrc("/bloom.html");
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="scene-media bloom-host" ref={host} aria-hidden="true">
      {src && <iframe className="bloom-frame" src={src} title="" tabIndex={-1} loading="lazy" />}
    </div>
  );
}
