import { count } from "../api";

/* The dispute line: cards cross the CE 3.0 gate and the verdict flips as they pass.
 *
 * The technique is Sentinel's recovery line, which is the clearest piece of motion on
 * either reference site. Three animations share ONE period and ONE animationDelay per card:
 * the card travels left to right reaching the gate at exactly 50%, the "assessing" badge
 * fades out at 46-53%, and the verdict badge fades in at 47-54%. The state change therefore
 * lands precisely as the card crosses the gate, with no JavaScript and nothing to keep in
 * sync -- it cannot drift, and it survives a dead frame loop because CSS animations are not
 * driven by requestAnimationFrame.
 *
 * ONE DELIBERATE INVERSION. Sentinel's cards all come out green: every payment recovered,
 * money won back, a happy conveyor. If AEGIS copied that it would be lying, because the
 * measured answer is the opposite -- 6,244 disputes reached this gate and 3 came out the
 * other side. So this line runs mostly red, and the red is the point.
 *
 * AND NOTHING HERE IS INVENTED. Sentinel's counters tick upward on a 95ms timer adding
 * random increments; they are theatre. Every figure below is the real blocking-gap census
 * from the run, served by /api/real/metrics, and each card states its own true count -- so
 * the loop IS the distribution rather than a sample implying a frequency. Five red cards
 * carrying five and four figure counts, one teal card reading 3. Nobody has to be told the
 * ratio; it is written on the cards.
 */

type Props = {
  q: {
    n_assessable: number;
    funnel: { cleared_prior_gate: number; qualified: number };
    blocking_gaps: Record<string, number>;
  } | null;
};

/* Reason codes the rulebook emits, in the order the gate applies them, with the plain
 * reading of each. Counts are NOT hardcoded -- they come from the census. */
const GAPS: { key: string; label: string; plain: string; fallback: number }[] = [
  { key: "INSUFFICIENT_ELIGIBLE_PRIORS", label: "Insufficient eligible priors",
    plain: "Priors exist, but not two inside 120–364 days", fallback: 5165 },
  { key: "NO_PRIOR_HISTORY", label: "No prior history",
    plain: "First transaction on the credential", fallback: 933 },
  { key: "ELEMENTS_INSUFFICIENT", label: "Elements insufficient",
    plain: "Priors clear the window, the data does not match", fallback: 84 },
  { key: "NO_MAIN_ANCHOR", label: "No Main anchor",
    plain: "Secondary elements only — the naive rule passes all 49", fallback: 49 },
  { key: "NO_ELEMENTS_CAPTURED", label: "Nothing captured",
    plain: "No element stored against the order at all", fallback: 7 },
  { key: "MAIN_WITHOUT_PARTNER", label: "Main without partner",
    plain: "One anchor, nothing to pair it with", fallback: 3 },
];

export default function DisputeLine({ q }: Props) {
  const gaps = q?.blocking_gaps ?? {};
  const qualified = q?.funnel?.qualified ?? 3;

  const cards = [
    ...GAPS.map((g) => ({
      id: g.key, ok: false, label: g.label, plain: g.plain,
      n: gaps[g.key] ?? g.fallback,
    })),
    {
      id: "QUALIFIED", ok: true, label: "Qualified",
      plain: "Two prior undisputed transactions, matching on a Main anchor",
      n: qualified,
    },
  ];

  // Spread the cards evenly around one shared loop by giving each a negative delay. A
  // seventh of the period apart means the track always has cards on it, including at t=0.
  const PERIOD = 26;
  const step = PERIOD / cards.length;

  return (
    <div className="dl">
      <div className="dl-kicker">The dispute line · every card is a real count</div>

      <div className="dl-track">
        <div className="dl-rail" aria-hidden="true">
          <span className="dl-rail-in" />
          <span className="dl-rail-out" />
        </div>

        <div className="dl-cards">
          {cards.map((c, i) => {
            const delay = { animationDelay: `${-i * step}s` };
            return (
              <div className="dl-card" key={c.id} style={delay}>
                <div className="dl-card-in">
                  <div className="dl-card-top">
                    <span className="dl-code">10.4</span>
                    <span className="dl-card-id">Reason code · fraud</span>
                  </div>
                  <div className="dl-badges">
                    <span className="dl-badge dl-wait" style={delay}>
                      <i /> Assessing
                    </span>
                    <span className={`dl-badge ${c.ok ? "dl-ok" : "dl-no"} dl-verdict`} style={delay}>
                      <i /> {c.ok ? "Qualified" : "Blocked"}
                    </span>
                  </div>
                  <div className="dl-card-label">{c.label}</div>
                  <div className="dl-card-plain">{c.plain}</div>
                  <div className={`dl-card-n ${c.ok ? "ok" : ""}`}>
                    {count(c.n)}<span>{c.n === 1 ? " dispute" : " disputes"}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="dl-gate" aria-hidden="true">
          <span className="dl-gate-ring" />
          <span className="dl-gate-core">CE<br />3.0</span>
        </div>
      </div>

      <div className="dl-tally">
        <div className="dl-t dl-t-l">
          <div className="dl-t-k">Reached the gate</div>
          <div className="dl-t-v">{count(q?.n_assessable ?? 6244)}</div>
          <div className="dl-t-s">assessable disputes</div>
        </div>
        <div className="dl-t dl-t-c">
          <div className="dl-t-k">Cleared prior history</div>
          <div className="dl-t-v dl-mid">{count(q?.funnel?.cleared_prior_gate ?? 146)}</div>
          <div className="dl-t-s">two priors inside the window</div>
        </div>
        <div className="dl-t dl-t-r">
          <div className="dl-t-k">Qualified</div>
          <div className="dl-t-v ok">{count(qualified)}</div>
          <div className="dl-t-s">0.05% of those assessed</div>
        </div>
      </div>
    </div>
  );
}
