import { useEffect, useRef, useState } from "react";
import { count, inrCompact, pct } from "../api";

/* The system as a Mermaid-style flowchart, with real throughput on every node.
 *
 * DRAWN AS SVG, NOT AS CSS BOXES. The previous version was a grid of divs with dashes
 * between them, which reads as a table that happens to have lines near it. A flowchart has
 * specific grammar -- dashed subgraph containers with titles, orthogonally routed edges,
 * solid arrowheads, and labels sitting in their own boxes ON the edge -- and that grammar
 * is what makes a reader parse it as a graph. All of it is one hand-built SVG on a fixed
 * viewBox, so it scales without any measurement, and the live figures drop straight into
 * the text nodes.
 *
 * Hand-built rather than the mermaid package: mermaid renders a static diagram from a text
 * definition, which would mean re-rendering the whole graph whenever the API figures land,
 * and would take the walking pulse with it. The look is the part worth having; the renderer
 * is not.
 *
 * EVERY NODE CARRIES WHAT IT PRODUCED. The ledger's row count, the chargebacks that entered,
 * the three that survived the gate, the forensic precision on real photographs. A node that
 * only names itself is a drawing; these are the measurements. The edge labels carry the
 * funnel, which is where the argument actually lives.
 *
 * IT MOVES, BUT IT DOES NOT PRETEND. A pulse walks the eight nodes in order. What
 * deliberately does NOT move is the figures: they are measurements from a fixed run over a
 * fixed dataset, and a counter ticking upward would imply live traffic that does not exist.
 * On a project whose entire claim is "measured, not marketed", an animated number is the one
 * piece of motion that would be a lie.
 *
 * The two subgraphs are the argument. The top one is the window in which a dispute is won or
 * lost, and all of it happens months before anyone fights anything. The bottom one is
 * everything that can only be done once the dispute already exists. The labelled edge
 * dropping between them is the point the whole project is making.
 *
 * Narrow screens get the same nodes as stacked cards: a 1200-unit viewBox scaled to a phone
 * puts this text at about four pixels.
 */

type Props = {
  q: { n_transactions: number; n_chargebacks: number; n_assessable: number;
       naive_false_positive_inr: number; funnel: { qualified: number } } | null;
  rings: { lift: number } | null;
  sideb: { held_out: { precision: number } } | null;
};

type Node = { k: string; title: string; sub: string; stat: string; statLabel: string; tone: string };

/* Geometry of the chart. One place, so the edges and the boxes cannot drift apart. */
const W = 212;           // node width
const H = 128;           // node height
const GAP = 92;          // room for an edge label to sit clear of both nodes
const XS = [38, 342, 646, 950];
const Y1 = 70;           // top row
const Y2 = 334;          // bottom row
const MID = (y: number) => y + H / 2;
const CX = (x: number) => x + W / 2;

export default function Pipeline({ q, rings, sideb }: Props) {
  const [step, setStep] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  // Walk the nodes, but only while someone can actually see it.
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer = 0;
    const start = () => {
      if (timer) return;
      timer = window.setInterval(() => setStep((s) => (s + 1) % 8), 1250);
    };
    const stop = () => { window.clearInterval(timer); timer = 0; };

    if (typeof IntersectionObserver === "undefined") { start(); return stop; }
    const io = new IntersectionObserver(
      (es) => (es.some((e) => e.isIntersecting) ? start() : stop()),
      { threshold: 0.15 }
    );
    io.observe(node);
    return () => { io.disconnect(); stop(); };
  }, []);

  const upstream: Node[] = [
    { k: "capture", title: "Checkout capture", sub: "IP and device at authorisation",
      stat: "2 fields", statLabel: "decide everything", tone: "rose" },
    { k: "ledger", title: "Transaction ledger", sub: "IEEE-CIS, Vesta Corporation",
      stat: count(q?.n_transactions ?? 590540), statLabel: "real transactions", tone: "slate" },
    { k: "intake", title: "Dispute intake", sub: "Reported chargebacks",
      stat: count(q?.n_chargebacks ?? 20663), statLabel: "genuine disputes", tone: "slate" },
    { k: "gate", title: "CE 3.0 gate", sub: "Tier rule, unmodified",
      stat: String(q?.funnel?.qualified ?? 3), statLabel: "qualify", tone: "red" },
  ];

  const downstream: Node[] = [
    { k: "forensics", title: "Evidence forensics", sub: "Real receipt photographs",
      stat: sideb ? pct(sideb.held_out.precision, 0) : "84%", statLabel: "precision, held out",
      tone: "slate" },
    { k: "rings", title: "Abuse-ring linkage", sub: "Shared device and address",
      stat: (rings?.lift ?? 1.98).toFixed(1) + "×", statLabel: "chargeback lift", tone: "slate" },
    { k: "cost", title: "False-positive cost", sub: "The threshold priced in rupees",
      stat: inrCompact(q?.naive_false_positive_inr ?? 546515),
      statLabel: "the naive rule would have chased", tone: "amber" },
    { k: "packet", title: "Evidence packet", sub: "Assembled for a human",
      stat: "0", statLabel: "auto-filed, ever", tone: "teal" },
  ];

  // Edge labels on the top row carry the funnel: this is where the narrowing happens.
  const txns = q?.n_transactions ?? 590540;
  const cbs = q?.n_chargebacks ?? 20663;
  const upLabels = [
    "IP + device",
    ((cbs / txns) * 100).toFixed(1) + "% disputed",
    count(q?.n_assessable ?? 6244) + " in",
  ];

  /* --- one node, drawn --- */
  const gNode = (n: Node, x: number, y: number, i: number) => (
    <g key={n.k} className={`mm-node mm-${n.tone} ${step === i ? "on" : ""}`}>
      <rect className="mm-box" x={x} y={y} width={W} height={H} rx={8} />
      <circle className="mm-dot" cx={x + 17} cy={y + 24} r={4} />
      <text className="mm-title" x={x + 29} y={y + 28}>{n.title}</text>
      <text className="mm-sub-t" x={x + 17} y={y + 50}>{n.sub}</text>
      <text className="mm-stat" x={x + 17} y={y + 88}>{n.stat}</text>
      <text className="mm-stat-l" x={x + 17} y={y + 108}>{n.statLabel}</text>
    </g>
  );

  /* --- an edge between two nodes on the same row, with a label box on it --- */
  const gEdge = (fromX: number, y: number, label?: string) => {
    const x1 = fromX + W, x2 = fromX + W + GAP;
    const mx = (x1 + x2) / 2;
    const bw = label ? Math.max(40, label.length * 5.4 + 12) : 0;
    return (
      <g key={`e${fromX}-${y}`} className="mm-edge-g">
        <path className="mm-edge" d={`M ${x1} ${y} L ${x2 - 7} ${y}`} markerEnd="url(#mm-arrow)" />
        {label && (
          <>
            <rect className="mm-elabel-box" x={mx - bw / 2} y={y - 9} width={bw} height={18} rx={3} />
            <text className="mm-elabel" x={mx} y={y + 4}>{label}</text>
          </>
        )}
      </g>
    );
  };

  const gateCx = CX(XS[3]);
  const firstCx = CX(XS[0]);
  const dropY = 254;

  return (
    <div className="pl" ref={box} role="img"
         aria-label="The AEGIS pipeline: checkout capture, transaction ledger, dispute intake and the CE 3.0 gate happen before a dispute is filed; evidence forensics, abuse-ring linkage, cost thresholding and packet assembly happen afterwards.">

      {/* ---- flowchart, wide screens ---- */}
      <svg className="mm" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <marker id="mm-arrow" viewBox="0 0 10 10" refX="8" refY="5"
                  markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path className="mm-arrowhead" d="M 0 1 L 9 5 L 0 9 z" />
          </marker>
        </defs>

        {/* subgraph containers -- the dashed box with a title is the clearest mermaid tell */}
        <g className="mm-sub">
          <rect x={12} y={28} width={1176} height={200} rx={9} />
          <text className="mm-sub-title" x={28} y={50}>Before the dispute exists · where it is won or lost</text>
        </g>
        <g className="mm-sub">
          <rect x={12} y={292} width={1176} height={200} rx={9} />
          <text className="mm-sub-title" x={28} y={314}>After it arrives · everything you can still do</text>
        </g>

        {/* top row and its edges */}
        {XS.slice(0, 3).map((x, i) => gEdge(x, MID(Y1), upLabels[i]))}
        {upstream.map((n, i) => gNode(n, XS[i], Y1, i))}

        {/* the drop: routed orthogonally, the way a flowchart routes a long edge */}
        <g className="mm-edge-g mm-drop">
          <path
            className="mm-edge mm-edge-strong"
            d={`M ${gateCx} ${Y1 + H} L ${gateCx} ${dropY} L ${firstCx} ${dropY} L ${firstCx} ${Y2 - 7}`}
            markerEnd="url(#mm-arrow)"
          />
          <rect className="mm-elabel-box mm-drop-box" x={(gateCx + firstCx) / 2 - 118} y={dropY - 11}
                width={236} height={22} rx={11} />
          <text className="mm-elabel mm-drop-label" x={(gateCx + firstCx) / 2} y={dropY + 4}>
            by now the window has closed
          </text>
        </g>

        {/* bottom row and its edges */}
        {XS.slice(0, 3).map((x) => gEdge(x, MID(Y2)))}
        {downstream.map((n, i) => gNode(n, XS[i], Y2, i + 4))}
      </svg>

      {/* ---- same nodes, stacked, for narrow screens ---- */}
      <div className="pl-stack">
        <div className="pl-band"><span className="pl-band-l">Before the dispute exists</span></div>
        {upstream.map((n, i) => (
          <div className={`pl-node pl-${n.tone} ${step === i ? "on" : ""}`} key={n.k}>
            <div className="pl-node-h"><span className="pl-dot" /><span className="pl-title">{n.title}</span></div>
            <div className="pl-sub">{n.sub}</div>
            <div className="pl-stat">{n.stat}</div>
            <div className="pl-stat-l">{n.statLabel}</div>
          </div>
        ))}
        <div className="pl-drop"><span className="pl-drop-line" />
          <span className="pl-drop-note">by now the window has closed</span></div>
        {downstream.map((n, i) => (
          <div className={`pl-node pl-${n.tone} ${step === i + 4 ? "on" : ""}`} key={n.k}>
            <div className="pl-node-h"><span className="pl-dot" /><span className="pl-title">{n.title}</span></div>
            <div className="pl-sub">{n.sub}</div>
            <div className="pl-stat">{n.stat}</div>
            <div className="pl-stat-l">{n.statLabel}</div>
          </div>
        ))}
        <div className="pl-band pl-band-b"><span className="pl-band-l">After it arrives</span></div>
      </div>
    </div>
  );
}
