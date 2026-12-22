import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../api";
import Sunflower from "./Sunflower";

/* The entry.
 *
 * The beats are the real CE 3.0 funnel -- 20,663 reported chargebacks, 6,244 raised late
 * enough to assess, 146 clearing the prior-history gate, 3 that qualify. They used to
 * advance on scroll; now they advance on a clock, so the argument lands without the
 * visitor having to discover that scrolling does something.
 *
 * Figures come from /api/real/metrics and fall back to the published numbers, so a beat is
 * never blank and never invented.
 */
const PERIOD_MS = 4600;

type Beat = { v: string; l: string; small: boolean; s: string };

export default function EntryHero() {
  const [data, setData] = useState<any>(null);
  const [i, setI] = useState(0);

  const wrap = useRef<HTMLDivElement | null>(null);
  const idx = useRef(0);
  const holdRef = useRef(false);

  useEffect(() => {
    get<any>("/api/real/metrics")
      .then((d) => d.qualification && setData(d.qualification))
      .catch(() => {});
  }, []);

  const f = data?.funnel;
  const beats: Beat[] = [
    {
      v: "",
      l: "Most chargebacks are lost months before anyone fights them.",
      small: false,
      s: "We ran Visa's Compelling Evidence 3.0 gate, unmodified, over real reported chargebacks.",
    },
    {
      v: (data?.n_chargebacks ?? 20663).toLocaleString("en-US"),
      l: "real reported chargebacks",
      small: true,
      s: "IEEE-CIS, Vesta Corporation. Every one a genuine dispute, not a simulation.",
    },
    {
      v: (data?.n_assessable ?? 6244).toLocaleString("en-US"),
      l: "raised late enough to assess",
      small: true,
      s: "CE 3.0 needs priors aged 120\u2013364 days. The rest cannot qualify by construction.",
    },
    {
      v: String(f?.cleared_prior_gate ?? 146),
      l: "clear the prior-history gate",
      small: true,
      s: "Two undisputed transactions on the same credential, inside the window.",
    },
    {
      v: String(f?.qualified ?? 3),
      l: "actually qualify",
      small: true,
      s: `${f?.blocked_no_main_anchor ?? 49} of the ${f?.cleared_prior_gate ?? 146} that got this far fail for one reason: no IP or device was ever captured.`,
    },
  ];

  useEffect(() => {
    /* Reduced motion holds on the first beat. Rotating a reader's text out from under them
       is exactly what that preference is asking us not to do. */
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let t0 = performance.now();

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // A hidden tab keeps its place rather than advancing unseen, and hovering the copy
      // holds it so a sentence can be finished.
      if (document.hidden || holdRef.current) {
        t0 = now;
        return;
      }
      if (now - t0 >= PERIOD_MS) {
        t0 = now;
        idx.current = (idx.current + 1) % beats.length;
        setI(idx.current);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // beats is rebuilt each render but its length is fixed, so the loop never needs rebinding
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats.length]);

  return (
    <section className="entry" ref={wrap}>
      <div
        className="entry-copy"
        onMouseEnter={() => (holdRef.current = true)}
        onMouseLeave={() => (holdRef.current = false)}
        onFocusCapture={() => (holdRef.current = true)}
        onBlurCapture={() => (holdRef.current = false)}
      >
        <div className="entry-kicker">Adjudication Evidence &amp; Genuine-Intent Scoring</div>

        <div className="entry-beat" aria-live="polite">
          {beats.map((bb, k) => (
            <div key={k} className={`entry-slide${k === i ? " is-on" : ""}`} aria-hidden={k !== i}>
              {bb.v && <div className="entry-val">{bb.v}</div>}
              <h1 className={`entry-h${bb.small ? " is-small" : ""}`}>{bb.l}</h1>
              <p className="entry-sub">{bb.s}</p>
            </div>
          ))}
        </div>

        <Link className="entry-cta" to="/console">
          Open console
        </Link>

        <div className="entry-dots">
          {beats.map((_, k) => (
            <span key={k} className={`entry-dot${k === i ? " is-on" : ""}`} />
          ))}
        </div>
      </div>

      <div className="entry-stage">
        <Sunflower className="entry-flower" />
      </div>
    </section>
  );
}
