import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { count, get, pct } from "../api";
import EntryHero from "../components/EntryHero";
import Tour from "../components/Tour";
import ScrollFX from "../components/ScrollFX";
import GateLab from "../components/GateLab";
import GapWalk from "../components/GapWalk";
import RayField from "../components/RayField";
import EvidenceCard from "../components/EvidenceCard";
import BloomBackdrop from "../components/BloomBackdrop";
import FlowStory from "../components/FlowStory";
import TheCase from "../components/TheCase";
import AskBot from "../components/AskBot";
import DisputeLine from "../components/DisputeLine";
import Tally from "../components/Tally";

/* The marketing page, built on Mercury's section rhythm: a tall hero with a moving product
 * shot, then alternating feature bands, a statistics band, and a closing call to action over
 * an inverted dark panel, with the honest caveats in the footer where a fintech site puts
 * its disclosures.
 *
 * The product demo is NOT a recorded screencast. It is an iframe of this same deployment
 * cycling through its own routes, so what a visitor watches is the live application against
 * live data. A recording of a dashboard starts lying the moment the dashboard changes, and
 * on a project whose entire argument is "measured, not asserted", shipping a staged video of
 * the product would undercut the thing being claimed.
 */

type Qual = {
  n_transactions: number;
  n_chargebacks: number;
  n_assessable: number;
  funnel: { cleared_prior_gate: number; qualified: number; blocked_no_main_anchor: number };
  naive_false_positives: number;
  naive_false_positive_inr: number;
  blocking_gaps: Record<string, number>;
};
type Rings = { lift: number; n_rings: number };
type SideB = { held_out: { recall: number; precision: number; fpr: number } };

/* The header links are now routes, not scroll targets. Each one is a page of its own, so
 * a link can be opened in a new tab, bookmarked, or sent to somebody and land on the thing
 * it names rather than on a scroll position partway down one very long document.
 *
 * Two of the old links pointed inside the same section: "The problem" at the merged case
 * section and "Results" at a card within it. Splitting those apart again would undo that
 * merge, so "Results" now goes to the evaluation band, which is what the results actually
 * are, and "Method" to the pipeline, which is how they were produced. */
export type PageKey =
  | "home" | "walk" | "rule" | "problem" | "evidence" | "results" | "method";

const NAV: { to: string; page: PageKey; label: string }[] = [
  { to: "/walk", page: "walk", label: "Where they stop" },
  { to: "/rule", page: "rule", label: "Try the rule" },
  { to: "/problem", page: "problem", label: "The problem" },
  { to: "/evidence", page: "evidence", label: "Evidence" },
  { to: "/results", page: "results", label: "Results" },
  { to: "/method", page: "method", label: "Method" },
];

/* A full-bleed footage section. Scrolling moves through a scene rather than past a card.
 * The video is a background: muted, looping, inert, and always behind a grade heavy enough
 * to keep type readable. */
function Scene({ id, src, kicker, stat, heading, children }: {
  id?: string; src: string; kicker?: string; stat?: string; heading: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="scene" id={id}>
      <video className="scene-media" src={src} muted loop autoPlay playsInline
             preload="metadata" aria-hidden="true" />
      <div className="scene-glow" aria-hidden="true" />
      <div className="scene-inner">
        {kicker && <div className="scene-kicker">{kicker}</div>}
        {stat && <div className="scene-stat" data-reveal="rise">{stat}</div>}
        <h2 className="scene-h" data-reveal="rise">{heading}</h2>
        {children}
      </div>
    </section>
  );
}

export default function Landing({ page = "home" }: { page?: PageKey }) {
  /* Home is the whole story in one scroll, as it always was. The header routes are focused
     views of the same sections for anyone who wants to link to, or land on, just one of
     them -- they are not meant to take the content off the front page. */
  const on = (k: PageKey) => page === "home" || page === k;

  /* Switching route keeps the window's old scroll offset, so arriving from halfway down a
     long page would start the next one already scrolled past its heading. */
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  const [q, setQ] = useState<Qual | null>(null);
  const [rings, setRings] = useState<Rings | null>(null);
  const [sideb, setSideb] = useState<SideB | null>(null);
  const [a, setA] = useState<any>(null);

  useEffect(() => {
    get<any>("/api/real/metrics")
      .then((d) => {
        setQ(d.qualification ?? null);
        setRings(d.rings ?? null);
        setSideb(d.side_b ?? null);
        setA(d.side_a ?? null);
      })
      .catch(() => {});
  }, []);

  // HashRouter reads its query string from inside the hash, so ?embed=1 goes after the route.

  return (
    <div className={on("home") ? "lp" : "lp lp-page"}>
      {/* Keyed by page. ScrollFX registers every [data-reveal] element once, when it mounts,
          and the reveal tween starts them at opacity 0. On a click-through to another route
          the new sections had never been registered, so nothing ever un-hid them and the
          page arrived blank -- only a full reload looked right, which is why this survived
          testing. Remounting re-registers them; its cleanup reverts the gsap context. */}
      <ScrollFX key={page} />

      <header className="lp-nav">
        <div className="lp-wrap lp-nav-inner">
          <Link to="/" className="lp-logo">AEGIS</Link>
          <nav className="lp-nav-links">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className={page === n.page ? "on" : ""}>
                {n.label}
              </Link>
            ))}
          </nav>
          <Link to="/console" className="lp-btn lp-btn-primary">Open console</Link>
        </div>
      </header>

      {on("home") && <EntryHero />}

      {/* ---------------- live product frame ---------------- */}
      {on("home") && (
      <section className="sec" id="tour">
        <div className="lp-wrap">
          <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">See it in action</div>
            <h2 className="sec-h">Five steps, from what you can defend to what it costs.</h2>
            <p className="sec-sub">
              Every panel below is the running application against live data — not a
              screen recording. Each step sits beside the screen it describes.
            </p>
          </div>

          <Tour />
        </div>
      </section>
      )}

      {/* ---------------- the system as a flow ---------------- */}
      {on("method") && (
      <section className="sec" id="pipeline">
        <div className="lp-wrap">
          <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">The pipeline</div>
            <h2 className="sec-h">Half of this runs before a dispute exists.</h2>
          </div>
          <FlowStory q={q} rings={rings} sideb={sideb} />
        </div>
      </section>
      )}

      {/* ---------------- the gate, running ---------------- */}
      {on("method") && (
      <section className="sec-tint" id="line">
        <div className="lp-wrap">
          <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">Watch it run</div>
            <h2 className="sec-h">Six thousand disputes go in. Three come out.</h2>
            <p className="sec-sub">
              Every card is one of the real reasons the gate gave, carrying the number of
              disputes it actually gave it to. The verdict flips at the moment the card
              crosses — which is the moment, months earlier, that the outcome was already
              decided.
            </p>
          </div>
          <DisputeLine q={q} />
        </div>
      </section>
      )}

      {/* ---------------- each wall, one at a time ---------------- */}
      {on("walk") && (
      <section className="sec-flush" id="walk">
        <div className="lp-wrap">
          <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">Where they stop</div>
            <h2 className="sec-h">Six walls, in the order they cost you.</h2>
            <p className="sec-sub">
              The conveyor shows the volume. This is what it broke against — every count is
              the real census, and each wall carries the one capture change that moves it.
              Two of them no field can fix, and those are the two largest.
            </p>
          </div>
        </div>
        <GapWalk q={q} />
      </section>
      )}

      {/* ---------------- the rule, made playable ---------------- */}
      {on("rule") && (
      <section className="sec" id="gate">
        <div className="lp-wrap">
          <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">Try the rule</div>
            <h2 className="sec-h">Don't take the rulebook on trust. Operate it.</h2>
            <p className="sec-sub">
              Switch on whatever your checkout actually captured. The verdict comes back from
              the same module that produced the funnel above — and the common misreading runs
              beside it, so you can see exactly where it would have lied to you.
            </p>
          </div>
          <GateLab />
        </div>
      </section>
      )}

      {/* ---------------- the problem, as a scene ---------------- */}
      {on("problem") && <TheCase q={q} />}

      {/* ---------------- the two sides ---------------- */}
      {on("evidence") && (
      <section className="sec" id="evidence" data-parallax="0.06">
        <div className="lp-wrap">
          <div className="ev-split">
            <div className="sec-head" data-reveal="rise">
            <div className="eyebrow">How it works</div>
            <h2 className="sec-h">Both directions of the evidence war.</h2>
            <p className="sec-sub">
              Incumbents auto-fight chargebacks and treat CE 3.0 as a checkbox.
              Document-forensics vendors serve internal expense fraud and never see a
              customer dispute. Owning both sides is what makes the detection possible.
            </p>
          </div>
          <EvidenceCard />
          </div>
          <div className="lp-two">
            <article className="lp-side" data-reveal="swing">
              <span className="lp-side-badge">Side A</span>
              <h3>Can we defend this?</h3>
              <p>
                The CE 3.0 criteria as a versioned rulebook, not a checkbox. Every dispute gets a
                qualification verdict, the exact blocking gap, and the single field that would
                have flipped it — plus a portfolio view of what to start capturing now.
              </p>
              <ul>
                <li>The real tiered Main/Secondary match rule</li>
                <li>Gap diagnosis with single-field counterfactuals</li>
                <li>Calibrated win probability and per-case break-even</li>
              </ul>
            </article>
            <article className="lp-side" data-reveal="tilt">
              <span className="lp-side-badge alt">Side B</span>
              <h3>Is their evidence real?</h3>
              <p>
                Arithmetic integrity, provenance, compression forensics, typography, sensor
                noise — and a cross-check against the transaction record that no
                document-forensics tool can perform, because it has no ledger.
              </p>
              <ul>
                <li>Deterministic tamper rules plus a calibrated model</li>
                <li>Verdicts conservative by design — accusing a customer is costly</li>
                <li>Hash-chained log shaped for Section 63 BSA, 2023</li>
              </ul>
            </article>
          </div>
        </div>
      </section>
      )}

      {/* ---------------- method / honesty ---------------- */}
      {on("results") && (
      <section className="lp-band lp-band-dark has-rays" id="honesty" data-parallax="0.05">
        <RayField />
        <div className="lp-wrap">
          <div className="sec-head center" data-reveal="rise">
            <div className="eyebrow eyebrow-inv">Evaluation</div>
            <h2 className="sec-h sec-h-inv">Measured, not marketed.</h2>
            <p className="sec-sub sec-sub-inv">
              These are held-out results on public datasets, including the ones that
              disappoint us. They stay on the Metrics page permanently.
            </p>
          </div>

          <div className="evals">
            <div data-reveal="rise">
              <div className="eval-n eval-n-inv">
                <Tally to={sideb?.held_out.precision ?? 0.844} format={(x) => pct(x, 0)} />
              </div>
              <div className="eval-l eval-l-inv">
                forensic precision on real receipt photographs, at a{" "}
                {sideb ? pct(sideb.held_out.fpr, 1) : "8.2%"} false-positive rate
              </div>
            </div>
            <div data-reveal="rise">
              <div className="eval-n eval-n-inv">
                <Tally to={a?.temporal?.pr_auc ?? 0.475} format={(x) => x.toFixed(3)} />
              </div>
              <div className="eval-l eval-l-inv">
                PR-AUC predicting chargebacks forward in time. A random split would report{" "}
                {a?.random_split ? a.random_split.pr_auc.toFixed(3) : "0.703"}.
              </div>
            </div>
            <div data-reveal="rise">
              <div className="eval-n eval-n-inv">
                <Tally to={rings?.lift ?? 1.98} format={(x) => x.toFixed(1) + "×"} />
              </div>
              <div className="eval-l eval-l-inv">
                chargeback lift inside abuse rings found by shared device fingerprint
              </div>
            </div>
          </div>

          <div className="eval-note eval-note-inv" data-reveal="rise">
            <strong style={{ color: "#e3d2da" }}>What we removed.</strong> A
            prior-chargeback feature lifted PR-AUC to 0.847. Vesta propagates the fraud label
            across an account's transactions, so it restated the answer rather than predicting
            it. Excluded, and the honest number reported instead. Forensics on real
            photographs reaches {sideb ? pct(sideb.held_out.recall, 1) : "49.4%"} recall —
            below the 77.0% human baseline, and far below the 97.3% our own synthetic fakes
            produced.
          </div>
        </div>
      </section>
      )}

      {on("home") && <AskBot />}

      {/* ---------------- final CTA, as the closing scene ---------------- */}
      <section className="scene scene-final">
        <BloomBackdrop />
        <div className="scene-glow" aria-hidden="true" />
        <div className="scene-inner">
          <div className="scene-kicker">Get started</div>
          <h2 className="scene-h" data-reveal="rise">
            See which of your disputes are actually defensible.
          </h2>
          <p className="scene-p" data-reveal="rise">
            The console runs on public data out of the box. Connect Stripe with a read-only
            key to check its native CE&nbsp;3.0 verdict against the rulebook on your own disputes.
          </p>
          <div className="lp-cta-row" data-reveal="rise" style={{ marginTop: 32 }}>
            <Link to="/console" className="lp-btn lp-btn-primary lp-btn-lg">Open the console</Link>
            <Link to="/console/connections" className="lp-btn lp-btn-glass lp-btn-lg">Connect Stripe</Link>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-footer-top">
            <Link to="/" className="lp-logo">AEGIS</Link>
            <div className="lp-footer-links">
              <Link to="/console">Console</Link>
              <Link to="/console/metrics">Metrics</Link>
              <Link to="/console/rules">Rulebook</Link>
              <Link to="/console/assistant">Assistant</Link>
            </div>
          </div>
          <div className="lp-disclaimer">
            <p>
              <strong>Defence-only.</strong> AEGIS acts only after a transaction, dispute or return
              exists. No component predicts how to commit, evade or fabricate fraud. The forensic
              model detects tampering and cannot generate it. The packet builder never
              auto-submits — it assembles evidence for a human to review and file.
            </p>
            <p>
              <strong>Data.</strong> Transaction results are computed on IEEE-CIS Fraud Detection
              (Vesta Corporation). Evidence results use real receipt photographs from CORD
              (Naver Clova) and SROIE (ICDAR 2019 Robust Reading Challenge), with manipulations
              applied programmatically following the methodology of DocTamper (CVPR 2023) and
              AIForge-Doc (2026). Amounts are USD in the source and shown in ₹ at a stated rate.
            </p>
            <p>
              <strong>What remains modelled.</strong> No public dataset carries a “won the
              representment” outcome, so the win-probability model and the Cost Lab that consumes
              it are driven by a documented structural model and labelled as such throughout.
              Card-network rules are encoded as of April 2026 and change; the rulebook is
              versioned with effective dates. Not legal advice.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
