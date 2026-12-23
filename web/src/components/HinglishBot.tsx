import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

/* A Hinglish guide to the project, for the end of the page.
 *
 * Every reply here is written by hand, not generated. That is the same rule the console's
 * /api/ask endpoint already follows -- it quotes the rulebook verbatim and paraphrases
 * nothing -- and the reason is the same: a fluent, confident, wrong sentence about a card
 * network rule costs a merchant real money. A scripted guide can be checked line by line
 * against the figures on this site. A model's paraphrase of them cannot.
 *
 * So this answers questions about AEGIS, in Hinglish, from a fixed set. It says plainly
 * when a question falls outside that set rather than inventing something. */

type QA = { k: string[]; q: string; a: string; to?: { label: string; href: string } };

const QA_SET: QA[] = [
  {
    k: ["aegis", "kya karta", "ye kya", "project kya", "what is aegis"],
    q: "AEGIS kya karta hai?",
    a: "AEGIS do taraf se chargeback evidence dekhta hai. Side A poochta hai \u2014 hamara apna dispute Visa ke CE 3.0 rule par qualify karta hai ya nahi, aur kaunsa ek field usse flip kar deta. Side B poochta hai \u2014 customer ne jo receipt bheji hai woh asli hai ya tampered. Dono taraf ek saath dekhne wala tool market mein nahi hai, aur isi se detection possible hoti hai.",
    to: { label: "Dekhiye kaise", href: "/method" },
  },
  {
    k: ["ce 3", "ce3", "compelling evidence", "visa ka rule", "rulebook kya"],
    q: "CE 3.0 kya hota hai?",
    a: "Visa ka Compelling Evidence 3.0. Agar aap dikha sakein ki yeh customer pehle bhi aapse 2 baar khareed chuka hai \u2014 120 se 364 din ke andar, settled, bina dispute ke \u2014 toh liability customer ke bank par shift ho jaati hai. Par match tiered hai: kam se kam ek Main element chahiye. Sirf do Secondary element kaafi nahi hain, aur yahi par zyadatar log galti karte hain.",
    to: { label: "Rule khud chalaiye", href: "/rule" },
  },
  {
    k: ["main element", "secondary", "main aur", "anchor", "tiered"],
    q: "Main aur Secondary element mein farak?",
    a: "Main element: purchase IP address ya device fingerprint. Secondary: customer account ID ya shipping address. Qualify karne ke liye kam se kam ek Main chahiye \u2014 do Secondary mil bhi jayein toh Visa accept nahi karta. Hamare run mein 49 disputes sirf isi wajah se ruk gaye, aur ek naive \"koi bhi do\" reading un sabko galti se pass kar deti.",
    to: { label: "Chaaron deewarein", href: "/walk" },
  },
  {
    k: ["qualify karte", "kitne dispute", "kitne qualify", "funnel", "6,244", "6244", "natija"],
    q: "Kitne disputes actually qualify karte hain?",
    a: "590,540 real transactions mein se 20,663 genuine chargeback the. Unmein 6,244 assessable nikle, 146 prior-transaction gate paar kar paye, aur sirf 3 CE 3.0 par qualify kiye \u2014 yaani 0.05%. Yeh number vendors nahi dikhate. Sabse bada blocker 5,165 cases ka tha jahan customer ke paas window ke andar do settled purchases hi nahi the.",
    to: { label: "Poora funnel", href: "/problem" },
  },
  {
    k: ["fake receipt", "receipt kaise", "fake kaise", "tamper", "forensic", "nakli"],
    q: "Fake receipt kaise pakadte ho?",
    a: "Arithmetic integrity, provenance, compression forensics, typography aur sensor noise \u2014 aur sabse important, transaction ledger ke against cross-check, jo koi pure document-forensics tool nahi kar sakta kyunki uske paas ledger hota hi nahi. Real receipt photographs par held-out precision 84% hai, 8.2% false-positive rate par.",
    to: { label: "Numbers dekhiye", href: "/results" },
  },
  {
    k: ["false positive", "galat pakda", "galat nikla", "nuksan", "accuse", "ilzaam"],
    q: "Galat pakda toh kya nuksan?",
    a: "Isiliye false-positive cost har jagah likha gaya hai. Ek honest customer par fraud ka ilzaam lagana mehnga hai \u2014 refund se zyada. Verdicts jaan boojh kar conservative rakhe gaye hain, aur evidence packet kabhi apne aap submit nahi hota; woh sirf ek insaan ke liye case taiyaar karta hai. Naive rule hamare run mein \u20b95.47 L ka peecha karwa deta.",
    to: { label: "Cost ka hisaab", href: "/results" },
  },
  {
    k: ["data real", "real hai", "synthetic", "dataset", "ieee", "vesta", "banaya hua"],
    q: "Data real hai ya banaya hua?",
    a: "Real. IEEE-CIS Fraud Detection, Vesta Corporation \u2014 590,540 asli card-not-present transactions, simulation nahi. Aur jo numbers achhe nahi lage woh bhi site par hain: real photographs par recall 49.4% hai, jo 77.0% human baseline se neeche hai aur hamare apne synthetic fakes ke 97.3% se bahut neeche. Ek prior-chargeback feature PR-AUC 0.847 tak le gaya tha, par woh label leak kar raha tha, toh hata diya.",
    to: { label: "Method", href: "/results" },
  },
  {
    k: ["capture", "device fingerprint", "shuru karu", "shuru karun", "kya capture"],
    q: "Main aaj se kya capture karna shuru karun?",
    a: "Device fingerprint. Woh ek Main element hai, matlab akele hi qualifying pair ko anchor kar deta hai \u2014 poore rulebook ka sabse high-leverage field. Purchase IP uske baad. Dono authorisation ke waqt likhe jaate hain ya kabhi nahi likhe jaate; mahine baad jab chargeback aata hai, tab inhe banaya nahi ja sakta.",
    to: { label: "Kahan ruk jaate hain", href: "/walk" },
  },
  {
    k: ["defence", "defense", "offensive", "misuse", "fraud karne", "galat use"],
    q: "Kya ise fraud karne ke liye use kiya ja sakta hai?",
    a: "Nahi. AEGIS tabhi chalta hai jab transaction, dispute ya return pehle se maujood ho. Koi component yeh predict nahi karta ki fraud kaise kiya jaye ya detection se kaise bacha jaye. Forensic model tampering detect karta hai, generate nahi kar sakta. Packet builder kabhi auto-submit nahi karta \u2014 woh sirf ek insaan ke review ke liye evidence jodta hai.",
  },
  {
    k: ["console", "stripe", "try kar", "demo", "khud chala"],
    q: "Main khud try kar sakta hoon?",
    a: "Haan. Console public data par bina kisi setup ke chalta hai. Apne disputes dekhne hain toh Stripe ko read-only key se connect kijiye \u2014 AEGIS kuch likhta nahi, sirf padhta hai aur rulebook ke against verdict nikaalta hai.",
    to: { label: "Console kholiye", href: "/console" },
  },
];

const GREETING =
  "Namaste. Main is project ke baare mein Hinglish mein bata sakta hoon \u2014 CE 3.0, hamare numbers, ya fake receipts kaise pakde jaate hain. Neeche se koi sawaal chuniye, ya khud likhiye.";

const MISS =
  "Yeh sawaal mere likhe hue jawaabon mein nahi hai, aur main andaaza nahi lagaunga \u2014 card network rules par confident galat jawaab mehnga padta hai. Neeche diye gaye sawaalon mein se koi try kijiye, ya console ke Assistant se poochiye, jo rulebook se seedha quote karta hai.";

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

export default function HinglishBot() {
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
    <section className="bot" id="poochho">
      <div className="lp-wrap">
        <div className="bot-head">
          <div className="eyebrow">Poochho</div>
          <h2 className="sec-h">Hinglish mein samajhna hai?</h2>
          <p className="sec-sub">
            Is project ke baare mein poochiye. Jawaab haath se likhe gaye hain, kisi model se
            banaye nahi gaye &mdash; isliye har line site ke numbers se milti hai.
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
                <div className="bot-bubble bot-bubble-bot bot-typing" aria-label="Likh raha hai">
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
              placeholder="Apna sawaal likhiye&hellip;"
              aria-label="Apna sawaal likhiye"
            />
            <button className="bot-send" type="submit" disabled={!draft.trim() || thinking}>
              Bhejo
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
