import { useEffect, useRef, useState } from "react";
import { count, inrCompact, pct } from "../api";

/* The pipeline as a journey the data takes, rather than a diagram you are left to read.
 *
 * The Mermaid-style chart this replaces drew the right boxes but said nothing about
 * MOVEMENT: eight nodes sat there at equal weight and the reader had to work out which way
 * the data went and where it fell away. Here the copy advances on scroll and the diagram
 * lights only the part being talked about, so the collapse at the gate is something you
 * watch happen instead of something you infer from a number.
 *
 * Light page, dark panel -- the panel is the one dark surface, which is what makes the lit
 * nodes read as lit rather than merely coloured.
 */
type Q = any;

const NW = 180;
const NH = 104;
const GAPX = 40;
const X0 = 20;
const Y_TOP = 56;
const Y_BOT = 330;
const VB_W = 880;
const VB_H = 470;
const X = (i: number) => X0 + i * (NW + GAPX);
const PERIOD_MS = 5000;
const STEP_COUNT = 5;

type N = { k: string; title: string; stat: string; label: string; row: 0 | 1; i: number };

export default function FlowStory({ q, rings, sideb }: { q: Q; rings: any; sideb: any }) {
  const [active, setActive] = useState(0);
  const idx = useRef(0);
  const holdRef = useRef(false);
  const figure = useRef<HTMLDivElement | null>(null);
  const seen = useRef(false);

  const nodes: N[] = [
    { k: "capture", title: "Checkout capture", stat: "2 fields", label: "decide everything", row: 0, i: 0 },
    { k: "ledger", title: "Transaction ledger", stat: count(q?.n_transactions ?? 590540), label: "real transactions", row: 0, i: 1 },
    { k: "intake", title: "Dispute intake", stat: count(q?.n_chargebacks ?? 20663), label: "genuine disputes", row: 0, i: 2 },
    { k: "gate", title: "CE 3.0 gate", stat: String(q?.funnel?.qualified ?? 3), label: "qualify", row: 0, i: 3 },
    { k: "forensics", title: "Evidence forensics", stat: sideb ? pct(sideb.held_out.precision, 0) : "84%", label: "precision, held out", row: 1, i: 0 },
    { k: "rings", title: "Abuse-ring linkage", stat: (rings?.lift ?? 1.98).toFixed(1) + "\u00d7", label: "chargeback lift", row: 1, i: 1 },
    { k: "cost", title: "False-positive cost", stat: inrCompact(q?.naive_false_positive_inr ?? 546515), label: "the naive rule would have chased", row: 1, i: 2 },
    { k: "packet", title: "Evidence packet", stat: "0", label: "auto-filed, ever", row: 1, i: 3 },
  ];

  const txns = q?.n_transactions ?? 590540;
  const cbs = q?.n_chargebacks ?? 20663;

  const steps = [
    {
      t: "It starts at checkout, not at the dispute",
      b: "Two fields \u2014 the purchase IP and the device \u2014 are written at authorisation or they are never written at all. Months later they are what Visa asks for.",
      on: ["capture"],
      edge: "cap-led",
    },
    {
      t: `${count(txns)} transactions become the ledger`,
      b: "IEEE-CIS, Vesta Corporation. Real card-not-present transactions, not a simulation, and the only record that still exists when a dispute arrives.",
      on: ["ledger"],
      edge: "led-int",
    },
    {
      t: `${count(cbs)} come back as disputes`,
      b: `${((cbs / txns) * 100).toFixed(1)}% of the ledger. Every one a genuine reported chargeback, which is where most tools start \u2014 and by then the evidence is already fixed.`,
      on: ["intake"],
      edge: "int-gate",
    },
    {
      t: `Of those, ${q?.funnel?.qualified ?? 3} qualify`,
      b: "The real tiered Main/Secondary rule, unmodified. This is the collapse: not a scoring problem, a capture problem that happened months earlier.",
      on: ["gate"],
      edge: "drop",
    },
    {
      t: "Everything after this point is damage control",
      b: "Forensics on the evidence they filed, linkage across shared devices, the threshold priced in rupees, and a packet a human signs. Useful \u2014 but none of it can go back and capture a field.",
      on: ["forensics", "rings", "cost", "packet"],
      edge: "bottom",
    },
  ];

  /* The steps advance on their own. Scroll-driving them meant the diagram only moved
     while the reader was moving, and at full width there is no longer a tall column of
     copy beside it to scroll through -- so the loop runs, and hovering holds it. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    /* Held until the figure is actually on screen, so somebody scrolling down to it finds
       it at step one rather than wherever an unwatched loop had got to. */
    const io = new IntersectionObserver(
      (es) => { seen.current = es.some((e) => e.isIntersecting); },
      { threshold: 0.25 }
    );
    if (figure.current) io.observe(figure.current);

    let raf = 0;
    let t0 = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // A hidden tab keeps its place instead of advancing unseen, and hovering the figure
      // or the caption holds it so a step can be finished.
      if (document.hidden || holdRef.current || !seen.current) {
        t0 = now;
        return;
      }
      if (now - t0 >= PERIOD_MS) {
        t0 = now;
        idx.current = (idx.current + 1) % STEP_COUNT;
        setActive(idx.current);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);

  const step = steps[active];
  const lit = (k: string) => step.on.includes(k);
  const edgeOn = (id: string) => step.edge === id;

  return (
    <div className="flow">
      <div
        className="flow-figure"
        ref={figure}
        onMouseEnter={() => (holdRef.current = true)}
        onMouseLeave={() => (holdRef.current = false)}
      >
        <div className="flow-panel">
          <div className="flow-panel-head">
            <span className="flow-tag">The data path</span>
            <span className="flow-count">{active + 1} / {steps.length}</span>
          </div>
          <div className="flow-scroll">
          <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="flow-svg" role="img"
               aria-label="How the data moves through the pipeline">
            <defs>
              <marker id="fsArrow" viewBox="0 0 10 10" refX="9" refY="5"
                      markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
              </marker>
            </defs>

            {/* bands */}
            <rect className="flow-band" x="8" y="18" width={VB_W - 16} height="158" rx="12" />
            <rect className={`flow-band${active === 4 ? " is-on" : ""}`} x="8" y="292" width={VB_W - 16} height="160" rx="12" />
            <text className="flow-bandlabel" x="22" y="36">BEFORE THE DISPUTE EXISTS</text>
            <text className={`flow-bandlabel${active === 4 ? " is-on" : ""}`} x="22" y="310">AFTER IT ARRIVES</text>

            {/* top-row edges */}
            {([["cap-led", 0], ["led-int", 1], ["int-gate", 2]] as [string, number][]).map(([id, i]) => (
              <g key={id} className={`flow-edge${edgeOn(id) ? " is-on" : ""}`}>
                <line x1={X(i) + NW} y1={Y_TOP + NH / 2} x2={X(i + 1) - 6} y2={Y_TOP + NH / 2}
                      markerEnd="url(#fsArrow)" />
              </g>
            ))}

            {/* the drop: gate down and back to the start of the lower band */}
            <g className={`flow-edge flow-drop${edgeOn("drop") || edgeOn("bottom") ? " is-on" : ""}`}>
              <path d={`M ${X(3) + NW / 2} ${Y_TOP + NH} V 232 H ${X(0) + NW / 2} V ${Y_BOT - 6}`}
                    fill="none" markerEnd="url(#fsArrow)" />
            </g>
            <rect className={`flow-pillbox${edgeOn("drop") ? " is-on" : ""}`} x="330" y="218" width="236" height="28" rx="14" />
            <text className={`flow-pill${edgeOn("drop") ? " is-on" : ""}`} x="448" y="236">BY NOW THE WINDOW HAS CLOSED</text>

            {/* bottom-row edges */}
            {[0, 1, 2].map((i) => (
              <g key={`b${i}`} className={`flow-edge${edgeOn("bottom") ? " is-on" : ""}`}>
                <line x1={X(i) + NW} y1={Y_BOT + NH / 2} x2={X(i + 1) - 6} y2={Y_BOT + NH / 2}
                      markerEnd="url(#fsArrow)" />
              </g>
            ))}

            {/* nodes */}
            {nodes.map((n) => {
              const x = X(n.i);
              const y = n.row === 0 ? Y_TOP : Y_BOT;
              return (
                <g key={n.k} className={`flow-node${lit(n.k) ? " is-on" : ""}`}>
                  <rect x={x} y={y} width={NW} height={NH} rx="11" />
                  <text className="flow-node-t" x={x + 16} y={y + 28}>{n.title}</text>
                  <text className="flow-node-s" x={x + 16} y={y + 64}>{n.stat}</text>
                  <text className="flow-node-l" x={x + 16} y={y + 84}>{n.label}</text>
                </g>
              );
            })}
          </svg>
        </div>
        </div>

        <div className="flow-caption" aria-live="polite">
          {steps.map((s2, i) => (
            <div className={`flow-cap${i === active ? " is-on" : ""}`} key={s2.t} aria-hidden={i !== active}>
              <div className="flow-n">{String(i + 1).padStart(2, "0")}</div>
              <h3 className="flow-t">{s2.t}</h3>
              <p className="flow-b">{s2.b}</p>
            </div>
          ))}
        </div>

        <div className="flow-dots">
          {steps.map((s2, i) => (
            <button
              key={s2.t}
              className={`flow-dot${i === active ? " is-on" : ""}`}
              aria-label={`Step ${i + 1}: ${s2.t}`}
              aria-current={i === active}
              onClick={() => { idx.current = i; setActive(i); }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
