import { count } from "../api";

/* Three full-bleed video scenes collapsed into one row of cards.
 *
 * The problem, the evidence and the finding were each given a whole screen of their own
 * and each was only text over looping footage, so the reader scrolled three times to be
 * told three things they could have compared side by side. Side by side is also the
 * honest arrangement: the finding is only meaningful next to the problem it answers.
 *
 * Both old section ids are kept so the header links still land -- "The problem" on the
 * section, "Results" on the card that holds the funnel.
 */
export default function TheCase({ q }: { q: any }) {
  const f = q?.funnel;
  const chain = [
    { n: count(q?.n_chargebacks ?? 20663), l: "real chargebacks" },
    { n: count(q?.n_assessable ?? 6244), l: "assessable" },
    { n: String(f?.cleared_prior_gate ?? 146), l: "clear the history gate" },
    { n: String(f?.qualified ?? 3), l: "actually qualify", hot: true },
  ];

  return (
    <section className="case" id="problem">
      <div className="lp-wrap">
        <div className="case-head" data-reveal="rise">
          <div className="eyebrow case-eyebrow">The case</div>
          <h2 className="case-h">What makes this hard, and what we found.</h2>
        </div>

        <div className="case-grid">
          <article className="case-card" data-reveal="rise">
            <div className="case-k">The problem</div>
            <div className="case-big case-big-sm">
              120&ndash;364<span>days</span>
            </div>
            <h3 className="case-t">The only rule that wins is decided months before the fight.</h3>
            <p className="case-p">
              Compelling Evidence 3.0 needs two prior undisputed transactions on the same
              credential, aged 120&ndash;364 days, matching the disputed order on specific
              data elements. Most merchants discover at dispute time that their pipeline
              never stored a device fingerprint. By then it is four months too late to fix.
            </p>
          </article>

          <article className="case-card" data-reveal="rise">
            <div className="case-k">And the evidence itself</div>
            <div className="case-big">70.8%</div>
            <h3 className="case-t">of flagged fake receipts are now AI-generated.</h3>
            <p className="case-p">
              Up from zero in March 2025. When a customer submits a &ldquo;damaged
              item&rdquo; photo or a fabricated receipt, no merchant dispute tool checks
              whether it is real.
            </p>
            <p className="case-p">
              A <strong>recycled receipt</strong> &mdash; genuine, unaltered, from a
              different real order &mdash; is forensically perfect. No pixel-level method
              will ever flag it. AEGIS catches it because it holds the transaction ledger
              and can check the amount, date and merchant against the actual charge.
            </p>
          </article>

          <article className="case-card" id="numbers" data-reveal="rise">
            <div className="case-k">The finding</div>
            <div className="case-chain">
              {chain.map((s) => (
                <div className={`case-rung${s.hot ? " is-hot" : ""}`} key={s.l}>
                  <span className="case-rung-n">{s.n}</span>
                  <span className="case-rung-l">{s.l}</span>
                </div>
              ))}
            </div>
            <h3 className="case-t">We ran Visa&rsquo;s actual gate over real chargebacks.</h3>
            <p className="case-p">
              590,540 real card-not-present transactions from IEEE-CIS, whose fraud label
              the data provider defines as a reported chargeback. This is a rules
              computation, not a model &mdash; the result is a fact about the data.
            </p>
            {q && (
              <p className="case-note">
                <strong>
                  {f?.blocked_no_main_anchor} of the {f?.cleared_prior_gate} that clear the
                  history gate fail for one reason: no IP or device was ever captured.
                </strong>{" "}
                A tool reading the rule as &ldquo;any two of four&rdquo; tells the merchant
                to fight all {q.naive_false_positives} of them. Every one would be filed and
                lost.
              </p>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
