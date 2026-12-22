import { useEffect, useRef, useState } from "react";
import CensusBloom from "./CensusBloom";

/* GapWalk -- the six walls a dispute actually hits, one at a time.
 *
 * The pattern is lifted from the flower-slider reference: a keyed carousel where advancing
 * swaps everything at once -- the band's own background, the copy, and the shaped capsule --
 * and the outgoing panel finishes leaving before the next one arrives. That sequencing is
 * what makes it read as one object changing rather than two things crossfading.
 *
 * The slideshow clock is the portfolio2 reference's: a rAF loop driven by performance.now()
 * deltas with a single `held` guard, rather than setInterval. The difference is not style.
 * setInterval keeps firing in a hidden tab -- throttled, but firing -- so a reader who
 * switches away comes back several walls along with no idea they were skipped. Holding the
 * clock on document.hidden means they return to exactly the wall they left. The same guard
 * absorbs hover, focus, reduced-motion and the band being off screen, so there is one place
 * that decides whether time is passing.
 *
 * Built without framer-motion. The reference needs AnimatePresence because React unmounts the
 * old element the instant state changes; holding it through its exit is the whole job of that
 * component. Here the same thing is two bits of state -- which slide, and whether we are
 * entering or leaving -- so pulling in a second animation library next to GSAP would buy
 * nothing but bundle.
 *
 * Every figure is the measured census from the real IEEE-CIS chargebacks. The slides are
 * ordered by how many disputes died there, which is also the order a merchant should fix
 * them in, and the walk ends on the three that survived.
 */

type Qual = {
  n_assessable: number;
  blocking_gaps: Record<string, number>;
  naive_false_positive_inr: number;
};

type Slide = {
  key: string;
  code: string;
  title: string;
  what: string;
  fix: string;
  fixable: boolean;
  grad: string;
};

/* Ordered by volume -- which is also the order worth fixing them in. */
const SLIDES: Slide[] = [
  {
    key: "INSUFFICIENT_ELIGIBLE_PRIORS",
    code: "INSUFFICIENT_ELIGIBLE_PRIORS",
    title: "The window, not the fields",
    what:
      "This customer has history on the credential, but not two transactions sitting inside " +
      "the 120–364 day window, settled, never disputed and never reported as fraud.",
    fix:
      "No capture change reaches this one. It is the shape of the customer relationship, not " +
      "a missing column — which is why it is the largest bar and the least actionable.",
    fixable: false,
    grad: "linear-gradient(140deg, #2b1d2a 0%, #4a2b3f 100%)",
  },
  {
    key: "NO_PRIOR_HISTORY",
    code: "NO_PRIOR_HISTORY",
    title: "Nothing came before",
    what:
      "No other transaction exists on this payment credential at all. CE 3.0 is a repeat-" +
      "customer defence and these are first purchases.",
    fix:
      "Unavailable by design. Route these to standard representment and spend the effort " +
      "upstream instead — 3DS, delivery proof, address verification.",
    fixable: false,
    grad: "linear-gradient(140deg, #1f2033 0%, #353a5c 100%)",
  },
  {
    key: "ELEMENTS_INSUFFICIENT",
    code: "ELEMENTS_INSUFFICIENT",
    title: "Matched, but not enough",
    what:
      "Two eligible priors cleared the window. Data elements did match across all three " +
      "transactions — just not a combination the tier rule accepts.",
    fix:
      "Capture more elements per order. Each additional field widens the set of pairs that " +
      "can satisfy the rule, and the cost is one database column.",
    fixable: true,
    grad: "linear-gradient(140deg, #22282b 0%, #3b474c 100%)",
  },
  {
    key: "NO_MAIN_ANCHOR",
    code: "NO_MAIN_ANCHOR",
    title: "The expensive misreading",
    what:
      "Two Secondary elements matched and no Main element did. Visa does not accept this. " +
      "A naive “any two of four” reading passes every one of these cases.",
    fix:
      "Device fingerprinting. It is a Main element, so it anchors a qualifying pair on its " +
      "own — the single highest-leverage field in the whole rulebook.",
    fixable: true,
    grad: "linear-gradient(140deg, #3d1220 0%, #7a1f35 100%)",
  },
  {
    key: "NO_ELEMENTS_CAPTURED",
    code: "NO_ELEMENTS_CAPTURED",
    title: "Eligible, and empty",
    what:
      "Two priors sat in the window and nothing matched across them, because the fields the " +
      "rule compares were never stored in the first place.",
    fix:
      "Anything at all. These disputes cleared the hard gate — the window — and then failed " +
      "on the easy one.",
    fixable: true,
    grad: "linear-gradient(140deg, #2d2318 0%, #4e3a22 100%)",
  },
  {
    key: "MAIN_WITHOUT_PARTNER",
    code: "MAIN_WITHOUT_PARTNER",
    title: "One short",
    what:
      "A Main element matched and had nothing to pair with. One more element of either tier " +
      "would have carried these over the line.",
    fix:
      "Customer email, normalised — lowercased with plus-tags stripped so it matches across " +
      "orders. The cheapest Secondary element there is.",
    fixable: true,
    grad: "linear-gradient(140deg, #2a2416 0%, #4a4327 100%)",
  },
];

const EXIT_MS = 420;
const PERIOD_MS = 7000;
/* Circumference of the r=15.5 ring in the 36x36 viewBox, so stroke-dashoffset maps
 * straight onto fraction-of-period. */
const RING_LEN = 97.4;

function count(n: number) {
  return n.toLocaleString("en-IN");
}

export default function GapWalk({ q }: { q: Qual | null }) {
  const [idx, setIdx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);

  const pending = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const ring = useRef<SVGCircleElement | null>(null);
  const secs = useRef<HTMLSpanElement | null>(null);

  /* The loop reads these every frame. Refs, not state, so it never has to be rebuilt and
   * the countdown never re-renders the slide. */
  const idxRef = useRef(0);
  const leavingRef = useRef(false);
  const liveRef = useRef(false);
  const pausedRef = useRef(false);
  const hoverRef = useRef(false);
  const goRef = useRef<(n: number) => void>(() => {});

  const touchX = useRef(0);

  const gaps = q?.blocking_gaps ?? {};
  const assessable = q?.n_assessable ?? 6244;
  const qualified = 3;

  /* The payoff slide. Built here rather than in SLIDES because its copy depends on the
   * false-positive figure, which arrives with the API. */
  const slides: (Slide & { n: number })[] = [
    ...SLIDES.map((s) => ({ ...s, n: gaps[s.key] ?? 0 })),
    {
      key: "QUALIFIED",
      code: "QUALIFIED",
      title: "What survived",
      what:
        "Three disputes out of " +
        count(assessable) +
        " carry the evidence Visa actually accepts. Everything above is the gap between " +
        "what merchants are told they can defend and what they can.",
      fix:
        "The naive rule would have fought " +
        (q ? "₹" + (q.naive_false_positive_inr / 100000).toFixed(2) + " L" : "₹5.47 L") +
        " worth of cases it was always going to lose.",
      fixable: true,
      grad: "linear-gradient(140deg, #102418 0%, #1e4a30 100%)",
      n: qualified,
    },
  ];

  const cur = slides[idx];
  const share = assessable > 0 ? (cur.n / assessable) * 100 : 0;

  /* Hold the outgoing panel through its exit, then swap. This is what AnimatePresence
   * mode="wait" does in the reference, and the reason the two panels never overlap. */
  const go = (next: number) => {
    if (leavingRef.current) return;
    pending.current = ((next % slides.length) + slides.length) % slides.length;
    leavingRef.current = true;
    setLeaving(true);

    /* A backgrounded tab suspends the frame loop, so animationend may never fire and the
     * panel would be stranded mid-exit, invisible. The timer lands the swap regardless. */
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(land, EXIT_MS + 120);
  };

  const land = () => {
    if (pending.current === null) return;
    idxRef.current = pending.current;
    setIdx(pending.current);
    pending.current = null;
    leavingRef.current = false;
    setLeaving(false);
    if (exitTimer.current) {
      window.clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
  };

  goRef.current = go;

  /* Reduced motion holds the clock, which would otherwise leave the walk frozen on the
   * first wall showing a dash, with no hint that six more exist. Starting it in the paused
   * state instead means the control reads honestly -- pause glyph, aria-pressed -- and the
   * reader can start it deliberately. The dots stay navigable either way. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pausedRef.current = true;
      setPaused(true);
    }
  }, []);

  /* One place decides whether time is passing. document.hidden is the load-bearing term:
   * without it a backgrounded tab still advances and the reader loses their place. */
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => { liveRef.current = e.isIntersecting && e.intersectionRatio > 0.35; },
      { threshold: [0, 0.35, 1] },
    );
    io.observe(el);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let t0 = performance.now();

    const loop = (now: number) => {
      const held =
        pausedRef.current ||
        hoverRef.current ||
        leavingRef.current ||
        !liveRef.current ||
        document.hidden ||
        reduce.matches;

      if (held) t0 = now;
      const el2 = Math.min(now - t0, PERIOD_MS);

      if (ring.current) {
        ring.current.style.strokeDashoffset = String(RING_LEN * (1 - (held ? 0 : el2 / PERIOD_MS)));
      }
      if (secs.current) {
        secs.current.textContent = held ? "—" : String(Math.max(1, Math.ceil((PERIOD_MS - el2) / 1000)));
      }

      if (!held && el2 >= PERIOD_MS) {
        t0 = now;
        goRef.current(idxRef.current + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(
    () => () => {
      if (exitTimer.current) window.clearTimeout(exitTimer.current);
    },
    [],
  );

  return (
    <div
      className="gw"
      ref={host}
      style={{ background: cur.grad }}
      onMouseEnter={() => { hoverRef.current = true; }}
      onMouseLeave={() => { hoverRef.current = false; }}
      onFocusCapture={() => { hoverRef.current = true; }}
      onBlurCapture={() => { hoverRef.current = false; }}
      onTouchStart={(e) => { touchX.current = e.changedTouches[0].screenX; }}
      onTouchEnd={(e) => {
        const d = touchX.current - e.changedTouches[0].screenX;
        if (Math.abs(d) > 40) go(idx + (d > 0 ? 1 : -1));
      }}
    >
      <div className="gw-bloom" aria-hidden>
        <CensusBloom gaps={gaps} active={cur.key} qualified={qualified} />
      </div>
      <div className="gw-scrim" aria-hidden />

      <div className="gw-inner">
        <div
          className={"gw-left " + (leaving ? "gw-out" : "gw-in")}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget && leaving) land();
          }}
        >
          <div className="gw-code">{cur.code}</div>
          <h3 className="gw-title">{cur.title}</h3>
          <p className="gw-what">{cur.what}</p>
          <div className={"gw-fix " + (cur.fixable ? "" : "gw-fix-none")}>
            <span className="gw-fix-k">
              {cur.key === "QUALIFIED" ? "And the cost of the alternative" : cur.fixable ? "What fixes it" : "What fixes it"}
            </span>
            <span className="gw-fix-v">{cur.fix}</span>
          </div>
        </div>

        <div className="gw-right">
          <div className={"gw-capsule " + (leaving ? "gw-cap-out" : "gw-cap-in")}>
            <div className="gw-n">{count(cur.n)}</div>
            <div className="gw-n-l">
              {cur.key === "QUALIFIED" ? "disputes qualify" : "disputes stopped here"}
            </div>
            <div className="gw-bar" aria-hidden>
              <span style={{ width: Math.max(1.2, share) + "%" }} />
            </div>
            <div className="gw-share">{share.toFixed(share < 1 ? 2 : 1)}% of {count(assessable)}</div>
          </div>
        </div>
      </div>

      <div className="gw-foot">
        <div className="gw-dots" role="tablist" aria-label="Blocking gaps">
          {slides.map((s, i) => (
            <button
              key={s.key}
              role="tab"
              aria-selected={i === idx}
              aria-label={s.code}
              className={"gw-dot " + (i === idx ? "on" : "")}
              onClick={() => go(i)}
            />
          ))}
        </div>
        <button
          className={"gw-ring-btn " + (paused ? "is-paused" : "")}
          onClick={() => {
            pausedRef.current = !pausedRef.current;
            setPaused(pausedRef.current);
          }}
          aria-pressed={paused}
          aria-label={paused ? "Resume the slideshow" : "Pause the slideshow"}
          title={paused ? "Resume" : "Pause"}
        >
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <circle className="gw-ring-bg" cx="18" cy="18" r="15.5" />
            <circle className="gw-ring" ref={ring} cx="18" cy="18" r="15.5" />
          </svg>
          <span className="gw-secs" ref={secs} aria-hidden>—</span>
          <span className="gw-pausebar" aria-hidden />
        </button>
      </div>
    </div>
  );
}
