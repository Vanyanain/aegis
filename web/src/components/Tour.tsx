import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

/* The tour reads as an investigation in order, not a set of tabs: what you can defend,
 * what the rulebook actually says about real disputes, whether the evidence is real, what
 * it costs to be wrong, and finally the numbers including the ones that disappoint.
 *
 * Each step gets its own card with the explanation beside the screen it describes. The
 * previous version put five cramped buttons in a narrow column against one oversized
 * panel, so the words and the thing they described were never the same size or in the
 * same place.
 *
 * The panels are the RUNNING APPLICATION in an iframe, not recordings -- which is what the
 * section claims above them, so it has to stay true. Five live copies of the console at
 * once would be brutal, so a panel only mounts when its card comes near the viewport and
 * unmounts when it leaves: one or two are ever alive.
 */
const SCREENS = [
  {
    path: "#/console",
    label: "See what you can defend",
    blurb:
      "Portfolio readiness and the value at risk today. Which disputes carry the evidence Visa accepts, and what the rest are worth.",
  },
  {
    path: "#/console/real",
    label: "Run the real rulebook",
    blurb:
      "Visa's CE 3.0 gate over 20,663 actual chargebacks, applied unmodified. The tiered Main/Secondary match rule, not the any-two-of-four misreading.",
  },
  {
    path: "#/console/disputes",
    label: "Open a case",
    blurb:
      "Qualification on one side, evidence forensics on the other. The blocking gap named, and the single field that would have flipped it.",
  },
  {
    path: "#/console/costlab",
    label: "Price the decision",
    blurb:
      "The threshold chosen in rupees, not in accuracy. A false positive has a price, and it belongs in the decision rather than in a footnote.",
  },
  {
    path: "#/console/metrics",
    label: "Check the working",
    blurb:
      "Held-out metrics, including the unflattering ones. Temporal split as well as random, because the random one flatters.",
  },
];

function Panel({ path, live }: { path: string; live: boolean }) {
  const src = `${location.pathname}${path}?embed=1`;

  return (
    <div className="tcard-panel">
      <div className="tcard-chrome">
        <span className="tcard-dot" />
        <span className="tcard-dot" />
        <span className="tcard-dot" />
        <div className="tcard-url">
          <span className="tcard-lock">●</span>
          aegis.run.app/{path.replace("#/", "")}
        </div>
        <span className="tcard-live">● live</span>
      </div>
      <div className="tcard-screen">
        {live ? (
          <iframe
            className="tcard-frame"
            src={src}
            title="AEGIS console, running live"
            loading="lazy"
          />
        ) : (
          <div className="tcard-idle" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

export default function Tour() {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [live, setLive] = useState<boolean[]>(() => SCREENS.map((_, i) => i === 0));

  /* IntersectionObserver cannot help here. The cards are sticky, so a card tucked behind
     the stack is still geometrically intersecting the viewport even though only a 16px
     sliver of it is visible -- every panel reported itself as on-screen and all five
     consoles ran at once. Occlusion has to be measured: a card is covered by the next one,
     which sits above it, so its visible height stops at the next card's top edge. */
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight;
      const next = refs.current.map((el, i) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const cover = refs.current[i + 1]?.getBoundingClientRect().top ?? Infinity;
        const bottom = Math.min(r.bottom, cover, vh);
        return bottom - Math.max(r.top, 0) > 240;
      });
      setLive((prev) => (prev.length === next.length && prev.every((v, i) => v === next[i]) ? prev : next));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="tour-stack">
      {SCREENS.map((sc, i) => (
        <article
          className="tcard"
          key={sc.path}
          ref={(el) => { refs.current[i] = el; }}
          style={{ ["--i" as any]: i, zIndex: i + 1 }}
        >
          <div className="tcard-copy">
            <div className="tcard-n">{String(i + 1).padStart(2, "0")}</div>
            <h3 className="tcard-h">{sc.label}</h3>
            <p className="tcard-blurb">{sc.blurb}</p>
            <Link className="tcard-link" to={sc.path.replace("#", "")}>
              Open this screen &rarr;
            </Link>
          </div>
          <Panel path={sc.path} live={live[i] ?? false} />
        </article>
      ))}
    </div>
  );
}
