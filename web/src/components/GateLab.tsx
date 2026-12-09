import { useEffect, useRef, useState } from "react";
import { get } from "../api";

/* The CE 3.0 gate, made playable.
 *
 * Every page about chargeback evidence asserts its rule and asks to be believed. This one
 * hands the rule over: toggle which data elements your pipeline captured and watch the
 * verdict move, with the common misreading running beside it in the same panel.
 *
 * THE VERDICT IS NOT COMPUTED HERE. Each change calls /api/rules/ce3/evaluate, which runs
 * rules/ce3/v2026_04.py -- the same module that produced the 20,663 -> 3 funnel. Nothing in
 * this file knows what qualifies. That is deliberate: a JavaScript copy of the tier logic
 * written to make the page feel fast is a copy that drifts, and a site demonstrating a rule
 * its engine does not implement is worse than a site with no demo at all.
 *
 * THE CONTRAST IS THE POINT. Switch on email + shipping address -- two Secondary elements,
 * no Main anchor. The naive "any two of four" reading says QUALIFIES. The real rule says
 * BLOCKED. That disagreement is not a toy: it is 49 of the 146 real chargebacks that
 * reached this gate in our run, every one of which a naive implementation would have told
 * the merchant to go and fight.
 */

type Verdict = {
  rule_version: string;
  main_matched: string[];
  secondary_matched: string[];
  qualified: boolean;
  naive_qualified: boolean;
  disagree: boolean;
  reason: string;
  unlock_label: string | null;
  unlock_advice: string | null;
};

const MAIN = [
  { key: "purchase_ip", label: "Customer purchase IP", hint: "Captured at authorisation" },
  { key: "device_fp_or_id", label: "Device fingerprint / ID", hint: "One slot, two spellings" },
];

const SECONDARY = [
  { key: "shipping_address", label: "Shipping address", hint: "Physical goods only" },
  { key: "customer_email", label: "Customer email", hint: "Normalised at purchase" },
  { key: "customer_account_id", label: "Customer account ID", hint: "Including guest checkout" },
];

/* Opens on the Secondary-only pair, because that is the state worth seeing first: both
 * verdicts on screen, disagreeing, before anyone has clicked anything. */
const OPENING = ["customer_email", "shipping_address"];

export default function GateLab() {
  const [on, setOn] = useState<string[]>(OPENING);
  const [v, setV] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const toggle = (key: string) =>
    setOn((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));

  useEffect(() => {
    const mine = ++seq.current;
    setBusy(true);
    const q = on.map((k) => `e=${encodeURIComponent(k)}`).join("&");
    const t = window.setTimeout(() => {
      get<Verdict>(`/api/rules/ce3/evaluate?${q}`)
        .then((d) => {
          // Responses can land out of order when someone clicks quickly. Only the newest
          // request is allowed to paint, or the panel settles on a stale verdict.
          if (mine === seq.current) { setV(d); setBusy(false); }
        })
        .catch(() => { if (mine === seq.current) setBusy(false); });
    }, 90);
    return () => window.clearTimeout(t);
  }, [on]);

  const chip = (e: { key: string; label: string; hint: string }, tier: "main" | "sec") => {
    const isOn = on.includes(e.key);
    return (
      <button
        key={e.key}
        type="button"
        role="switch"
        aria-checked={isOn}
        className={`gl-chip gl-${tier} ${isOn ? "on" : ""}`}
        onClick={() => toggle(e.key)}
      >
        <span className="gl-box" aria-hidden="true" />
        <span className="gl-chip-text">
          <span className="gl-chip-label">{e.label}</span>
          <span className="gl-chip-hint">{e.hint}</span>
        </span>
        <span className="gl-tier">{tier === "main" ? "MAIN" : "SECONDARY"}</span>
      </button>
    );
  };

  const verdictBox = (label: string, note: string, ok: boolean | undefined, tone: string) => (
    <div className={`gl-verdict gl-${tone} ${ok ? "yes" : "no"}`}>
      <div className="gl-v-label">{label}</div>
      <div className="gl-v-state">{ok === undefined ? "—" : ok ? "QUALIFIES" : "BLOCKED"}</div>
      <div className="gl-v-note">{note}</div>
    </div>
  );

  return (
    <div className="gl">
      <div className="gl-panel">
        <div className="gl-head">
          <span className="gl-live"><i />{busy ? "evaluating" : "live rulebook"}</span>
          <span className="gl-ver">{v?.rule_version ?? "ce3/2026.04"}</span>
        </div>

        <div className="gl-body">
          <div className="gl-picks">
            <div className="gl-group">
              <div className="gl-group-h">
                Main elements<span>an anchor is required</span>
              </div>
              {MAIN.map((e) => chip(e, "main"))}
            </div>
            <div className="gl-group">
              <div className="gl-group-h">
                Secondary elements<span>cannot anchor alone</span>
              </div>
              {SECONDARY.map((e) => chip(e, "sec"))}
            </div>
          </div>

          <div className="gl-out">
            <div className="gl-verdicts">
              {verdictBox("AEGIS · the real tier rule", "rules/ce3/v2026_04.py", v?.qualified, "real")}
              {verdictBox("“Any two of four”", "the common misreading", v?.naive_qualified, "naive")}
            </div>

            <p className="gl-reason">{v?.reason ?? "Choose what your pipeline captured."}</p>

            {v?.disagree && (
              <div className="gl-warn" role="status">
                <strong>They disagree, and the naive answer is the dangerous one.</strong>
                It tells a merchant to fight a case they will certainly lose — paying the
                representment fee to be refused. In our run over real chargebacks this exact
                gap accounted for <b>49 of the 146</b> disputes that reached this gate.
              </div>
            )}

            {v?.unlock_label && (
              <div className="gl-unlock">
                <div className="gl-unlock-h">Cheapest single fix · {v.unlock_label}</div>
                <p>{v.unlock_advice}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
