import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

/* A guide to the project, for the end of the page.
 *
 * Every reply here is written by hand, not generated. That is the same rule the console's
 * /api/ask endpoint already follows -- it quotes the rulebook verbatim and paraphrases
 * nothing -- and the reason is the same: a fluent, confident, wrong sentence about a card
 * network rule costs a merchant real money. A scripted guide can be checked line by line
 * against the figures on this site. A model's paraphrase of them cannot.
 *
 * So this answers questions about AEGIS from a fixed set. It says plainly
 * when a question falls outside that set rather than inventing something. */

type QA = { k: string[]; q: string; a: string; to?: { label: string; href: string } };

const QA_SET: QA[] = [
  {
    k: ["what is aegis", "what does aegis", "what is this", "about this project", "what does this do"],
    q: "What does AEGIS do?",
    a: "AEGIS reads chargeback evidence from both directions. Side A asks whether our own dispute qualifies under Visa's CE 3.0 rule, and which single field would have flipped it. Side B asks whether the receipt the customer submitted is genuine or tampered. No vendor does both, and holding both is what makes the detection possible.",
    to: { label: "See how", href: "/method" },
  },
  {
    k: ["ce 3", "ce3", "compelling evidence", "what is the rule", "visa rule"],
    q: "What is CE 3.0?",
    a: "Visa's Compelling Evidence 3.0. If you can show this customer bought from you twice before \u2014 inside a 120 to 364 day window, settled, never disputed and never reported as fraud \u2014 liability shifts to the issuer. But the match is tiered: you need at least one Main element. Two Secondary elements are not enough, and that is where most tools get it wrong.",
    to: { label: "Run the rule", href: "/rule" },
  },
  {
    k: ["main element", "secondary", "main and secondary", "anchor", "tiered"],
    q: "Main vs Secondary element?",
    a: "Main: the purchase IP address or the device fingerprint. Secondary: the customer account ID or the shipping address. Qualifying needs at least one Main \u2014 two Secondary matches will not do it. In our run 49 disputes were blocked for exactly this reason, and a naive \"any two of four\" reading passes every one of them.",
    to: { label: "All six walls", href: "/walk" },
  },
  {
    k: ["how many qualify", "how many disputes", "qualify", "funnel", "6,244", "6244", "results"],
    q: "How many disputes actually qualify?",
    a: "Of 590,540 real transactions, 20,663 were genuine chargebacks. 6,244 were assessable, 146 cleared the prior-transaction gate, and 3 qualified under CE 3.0 \u2014 0.05%. Vendors do not show that number. The largest blocker was 5,165 cases where the customer simply had no two settled purchases inside the window.",
    to: { label: "The whole funnel", href: "/problem" },
  },
  {
    k: ["fake receipt", "how do you detect", "tampered", "tamper", "forensics", "forged"],
    q: "How do you catch a fake receipt?",
    a: "Arithmetic integrity, provenance, compression forensics, typography and sensor noise \u2014 and, most importantly, a cross-check against the transaction ledger that no pure document-forensics tool can do, because it has no ledger. Held-out precision on real receipt photographs is 84%, at an 8.2% false-positive rate.",
    to: { label: "See the numbers", href: "/results" },
  },
  {
    k: ["false positive", "wrongly accuse", "wrong", "accuse", "what does it cost"],
    q: "What does a false positive cost?",
    a: "That is why false-positive cost is stated everywhere on this site. Accusing an honest customer is more expensive than refunding them. Verdicts are conservative by design, and the evidence packet never auto-submits \u2014 it assembles a case for a human. The naive rule would have chased \u20b95.47 L in our run.",
    to: { label: "The cost side", href: "/results" },
  },
  {
    k: ["real data", "is the data real", "synthetic", "dataset", "ieee", "vesta"],
    q: "Is the data real or synthetic?",
    a: "Real. IEEE-CIS Fraud Detection, Vesta Corporation \u2014 590,540 genuine card-not-present transactions, not a simulation. The disappointing numbers are published too: recall on real photographs is 49.4%, below the 77.0% human baseline and far below the 97.3% our own synthetic fakes produced. A prior-chargeback feature reached 0.847 PR-AUC but leaked the label, so it was removed.",
    to: { label: "Method", href: "/results" },
  },
  {
    k: ["what should i capture", "start capturing", "capture today", "device fingerprint", "what to capture"],
    q: "What should I start capturing today?",
    a: "Device fingerprint. It is a Main element, so it anchors a qualifying pair on its own \u2014 the single highest-leverage field in the rulebook. Purchase IP next. Both are written at authorisation or never; months later, when the chargeback lands, they cannot be reconstructed.",
    to: { label: "Where they stop", href: "/walk" },
  },
  {
    k: ["defence only", "defense only", "offensive", "misuse", "commit fraud", "abuse this"],
    q: "Could this be used to commit fraud?",
    a: "No. AEGIS only runs after a transaction, dispute or return already exists. No component predicts how to commit fraud or evade detection. The forensic model detects tampering and cannot generate it. The packet builder never auto-submits \u2014 it assembles evidence for a human to review.",
  },
  {
    k: ["can i try", "try it", "demo", "stripe", "console"],
    q: "Can I try it myself?",
    a: "Yes. The console runs on public data with no setup. To see your own disputes, connect Stripe with a read-only key \u2014 AEGIS writes nothing, it reads and returns a verdict against the rulebook.",
    to: { label: "Open the console", href: "/console" },
  },
];

const GREETING =
  "Ask me about this project \u2014 CE 3.0, the numbers behind it, or how fake receipts get caught. Pick a question below, or write your own.";

const MISS =
  "That is outside the answers written here, and I will not guess \u2014 a confident wrong answer about a card network rule is expensive. Try one of the questions below, or ask the console's Assistant, which quotes the rulebook directly.";

type Msg = { who: "bot" | "you"; text: string; to?: { label: string; href: string } };

/* Substring matching on short keys answered the wrong question with full confidence:
   "aaj mausam kaisa hai delhi mein" hit the key "aaj" inside "aaj" and came back with the
   device-fingerprint answer. Keys are matched on word boundaries now, and every key is
   long enough to be deliberate, so an unrelated sentence falls through to MISS. */
const esc = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function match(text: string): QA | null {
  const t = text.toLowerCase();
  let best: QA | null = null;
  let bestScore = 0;
  for (const qa of QA_SET) {
    const score = qa.k.reduce((n, key) => {
      const re = new RegExp(`(^|[^a-z0-9])${esc(key)}([^a-z0-9]|$)`, "i");
      return re.test(t) ? n + key.length : n;
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      best = qa;
    }
  }
  return bestScore >= 4 ? best : null;
}

export default function AskBot() {
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "bot", text: GREETING }]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const log = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Keep the newest message in view without dragging the whole page with it.
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, thinking]);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || thinking) return;
    setDraft("");
    setMsgs((m) => [...m, { who: "you", text: q }]);
    setThinking(true);
    // A short pause so the reply does not appear before the question has been read.
    timer.current = window.setTimeout(() => {
      const hit = match(q);
      setMsgs((m) => [...m, hit ? { who: "bot", text: hit.a, to: hit.to } : { who: "bot", text: MISS }]);
      setThinking(false);
    }, 420);
  };

  return (
    <section className="bot" id="ask">
      <div className="lp-wrap">
        <div className="bot-head">
          <div className="eyebrow">Ask</div>
          <h2 className="sec-h">Questions about this?</h2>
          <p className="sec-sub">
            Answers here are written by hand, not generated by a model &mdash; so every line
            matches the figures on this site.
          </p>
        </div>

        <div className="bot-box">
          <div className="bot-log" ref={log} role="log" aria-live="polite" aria-label="Chat">
            {msgs.map((m, i) => (
              <div key={i} className={`bot-row bot-row-${m.who}`}>
                <div className={`bot-bubble bot-bubble-${m.who}`}>
                  {m.text}
                  {m.to && (
                    <Link className="bot-link" to={m.to.href}>
                      {m.to.label} &rarr;
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="bot-row bot-row-bot">
                <div className="bot-bubble bot-bubble-bot bot-typing" aria-label="Typing">
                  <i /><i /><i />
                </div>
              </div>
            )}
          </div>

          <div className="bot-chips">
            {QA_SET.slice(0, 5).map((qa) => (
              <button key={qa.q} className="bot-chip" onClick={() => send(qa.q)} disabled={thinking}>
                {qa.q}
              </button>
            ))}
          </div>

          <form
            className="bot-form"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <input
              className="bot-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask a question&hellip;"
              aria-label="Ask a question"
            />
            <button className="bot-send" type="submit" disabled={!draft.trim() || thinking}>
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
