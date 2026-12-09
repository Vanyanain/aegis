import { count, inrCompact, pct } from "../api";

/* The system as a flow, with real throughput on every node.
 *
 * An architecture diagram that only names its boxes is a drawing. Each node here carries the
 * figure it actually produced in our run -- the ledger's row count, the chargebacks that
 * entered, the three that survived the gate, the forensic precision on real photographs --
 * so the diagram doubles as the result. Numbers come from /api/real/metrics via the page,
 * not from a second fetch, and fall back to the published figures if the API is unreachable
 * rather than rendering empty boxes.
 *
 * The two rows are not decoration. The top row is the window in which a dispute is won or
 * lost -- capture, ledger, intake, gate -- and all of it happens months before anyone fights
 * anything. The bottom row is everything that can only be done once the dispute already
 * exists. The vertical drop between them is the point the whole project is making.
 */

type Props = {
  q: { n_transactions: number; n_chargebacks: number; n_assessable: number;
       naive_false_positive_inr: number; funnel: { qualified: number } } | null;
  rings: { lift: number } | null;
  sideb: { held_out: { precision: number } } | null;
};

type Node = { k: string; title: string; sub: string; stat: string; statLabel: string; tone: string };

export default function Pipeline({ q, rings, sideb }: Props) {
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

  const row = (nodes: Node[], cls: string) => (
    <div className={`pl-row ${cls}`}>
      {nodes.map((n, i) => (
        <div className={`pl-node pl-${n.tone}`} key={n.k} data-reveal="rise">
          <div className="pl-node-h">
            <span className="pl-dot" aria-hidden="true" />
            <span className="pl-title">{n.title}</span>
          </div>
          <div className="pl-sub">{n.sub}</div>
          <div className="pl-stat">{n.stat}</div>
          <div className="pl-stat-l">{n.statLabel}</div>
          {i < nodes.length - 1 && <span className="pl-link" aria-hidden="true" />}
        </div>
      ))}
    </div>
  );

  return (
    <div className="pl" role="img"
         aria-label="The AEGIS pipeline: checkout capture, transaction ledger, dispute intake and the CE 3.0 gate happen before a dispute is filed; evidence forensics, abuse-ring linkage, cost thresholding and packet assembly happen afterwards.">
      <div className="pl-band">
        <span className="pl-band-l">Before the dispute exists · where it is won or lost</span>
      </div>
      {row(upstream, "pl-up")}

      <div className="pl-drop" aria-hidden="true">
        <span className="pl-drop-line" />
        <span className="pl-drop-note">by now the window has closed</span>
      </div>

      {row(downstream, "pl-down")}
      <div className="pl-band pl-band-b">
        <span className="pl-band-l">After it arrives · everything you can still do</span>
      </div>
    </div>
  );
}
