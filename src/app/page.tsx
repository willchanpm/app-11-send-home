"use client";

import confetti from "canvas-confetti";
import { useRef, useState } from "react";

const CURRENCIES = [
  { code: "GBP", name: "British Pound" },
  { code: "INR", name: "Indian Rupee" },
  { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "JPY", name: "Japanese Yen" },
];

type Rate = { rate: number; date: string };
const month = (date: string) =>
  new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    month: "short",

    timeZone: "UTC",
  });
function prior(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - months - 1, Math.min(last, d)))
    .toISOString()
    .slice(0, 10);
}
export default function Home() {
  const [from, setFrom] = useState("GBP"),
    [to, setTo] = useState("AUD");
  const [amount, setAmount] = useState("1000");
  const [rates, setRates] = useState<Rate[]>([]);
  const [busy, loading] = useState(false),
    [error, fail] = useState(false);
  const avg = rates.slice(0, 6).reduce((sum, r) => sum + r.rate, 0) / 6;
  const latest = rates[6];
  const delta = latest ? (latest.rate / avg - 1) * 100 : 0;
  const money = (v: number) =>
    v.toLocaleString("en-GB", {
      style: "currency",
      currency: to,
      currencyDisplay: "code",
    });
  function changePair(source: string, target: string) {
    setRates([]);
    fail(false);
    setFrom(source);
    setTo(target);
  }
  async function compare() {
    loading(true);
    fail(false);
    setRates([]);
    async function fetchRate(date = "") {
      const res = await fetch(
        "/api/exchange-rates?" + new URLSearchParams({ from, to, date }),
        { signal: AbortSignal.timeout(18000) },
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!(data.rates?.[to] > 0) || !data.date) throw Error();
      return { rate: Number(data.rates[to]), date: data.date as string };
    }
    try {
      const current = await fetchRate();
      const history = await Promise.all(
        [6, 5, 4, 3, 2, 1].map((n) => fetchRate(prior(current.date, n))),
      );
      setRates([...history, current]);
      const average =
        history.reduce((sum, r) => sum + r.rate, 0) / history.length;
      if (current.rate >= average * 1.02) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#3156d9", "#46cca9", "#ffbb42", "#87baff"],
          disableForReducedMotion: true,
        });
      }
    } catch {
      fail(true);
    } finally {
      loading(false);
    }
  }
  return (
    <main className="bulletin">
      <header>
        <b>↗ Send Home</b>
        <small>Currency bulletin</small>
      </header>
      <h1>
        How does today’s
        <br /> rate compare?
      </h1>
      <div className="spread">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            compare();
          }}
        >
          <fieldset disabled={busy}>
            <label>
              Amount
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                step="0.01"
                min="0.01"
                required
              />
            </label>
            <div className="pair">
              <CurrencyPicker
                label="From"
                code={from}
                other={to}
                onPick={(v) => changePair(v, to)}
              />
              <div className="divider">
                <button
                  type="button"
                  className="swap"
                  aria-label="Swap currencies"
                  onClick={() => changePair(to, from)}
                >
                  <svg
                    aria-hidden="true"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 20V4L3 8M7 4l4 4M17 4v16l-4-4m4 4 4-4" />
                  </svg>
                </button>
              </div>
              <CurrencyPicker
                label="To"
                code={to}
                other={from}
                onPick={(v) => changePair(from, v)}
              />
            </div>
            <button className="go">
              {busy
                ? "Getting rates…"
                : error
                  ? "Try again →"
                  : "Compare rates →"}
            </button>
          </fieldset>
        </form>
        <section aria-live="polite">
          {latest ? (
            <>
              <small>Reference rate · {latest.date}</small>
              <h2>
                1 {from} = {latest.rate.toFixed(4)} {to}
              </h2>
              {Number(amount) > 0 && (
                <p>
                  Estimated amount before fees{" "}
                  <strong>{money(latest.rate * Number(amount))}</strong>
                </p>
              )}
              <p>
                {Math.abs(delta).toFixed(2)}%{" "}
                {delta < 0 ? "below" : delta > 0 ? "above" : "from"} the
                six-month average of {avg.toFixed(4)}.
              </p>
              <RateChart rates={rates} average={avg} from={from} to={to} />
            </>
          ) : (
            <>
              <small>
                {from} / {to}
              </small>
              <h2>
                {busy
                  ? "Checking seven dates…"
                  : error
                    ? "Rates unavailable"
                    : "Six months in context"}
              </h2>
              <p>
                {error
                  ? "One or more dates couldn’t be loaded. Check your connection and try again."
                  : "Compare the latest published rate with one reading from each of the previous six months. Change the amount to see what you’d receive before fees."}
              </p>
              <div className="notes" aria-hidden="true">
                <b>{from}</b>
                <b>{to}</b>
              </div>
            </>
          )}
        </section>
      </div>
      <footer>
        Source · Fawaz Ahmed’s Currency API. Reference rates exclude provider
        fees and markups. Historical comparisons don’t predict future rates.
      </footer>
    </main>
  );
}

function CurrencyPicker({
  label,
  code,
  other,
  onPick,
}: {
  label: string;
  code: string;
  other: string;
  onPick: (code: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = label + " currency";
  const name = CURRENCIES.find((c) => c.code === code)!.name;
  return (
    <>
      <button
        type="button"
        className="currency"
        aria-haspopup="dialog"
        aria-label={title + " " + code + " " + name}
        onClick={() => {
          const dialog = ref.current!;
          dialog.showModal();
          dialog
            .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
            ?.focus();
        }}
      >
        <span>{label}</span>
        <b>{code}</b>
        <span>{name}</span>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
          <path
            d="m5 8 5 5 5-5"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
      >
        <div className="menu">
          <div className="menuTitle">
            <b>{title}</b>
            <button
              type="button"
              aria-label="Close"
              onClick={() => ref.current?.close()}
            >
              ×
            </button>
          </div>
          <div
            onKeyDown={(e) => {
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  "button:enabled",
                ),
              );
              const index = items.indexOf(e.target as HTMLButtonElement);
              const next =
                e.key === "ArrowUp"
                  ? index - 1
                  : e.key === "ArrowDown"
                    ? index + 1
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? items.length - 1
                        : null;
              if (next !== null) {
                e.preventDefault();
                items[(next + items.length) % items.length].focus();
              }
            }}
          >
            {CURRENCIES.map((c) => (
              <button
                type="button"
                key={c.code}
                disabled={c.code === other}
                aria-pressed={code === c.code}
                onClick={() => {
                  ref.current?.close();
                  if (c.code !== code) onPick(c.code);
                }}
              >
                <b>{c.code}</b>
                <span>{c.name}</span>
                {code === c.code ? (
                  <b aria-hidden="true">✓</b>
                ) : other === c.code ? (
                  <span>{label === "From" ? "To" : "From"}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}

function RateChart({
  rates,
  average,
  from,
  to,
}: {
  rates: Rate[];
  average: number;
  from: string;
  to: string;
}) {
  const values = rates.map((r) => r.rate);
  const low = Math.min(...values),
    high = Math.max(...values);
  const pad = Math.max((high - low) * 0.16, average * 0.001);
  const top = high + pad,
    bottom = Math.max(0, low - pad);
  const y = (v: number) => (100 * (top - v)) / (top - bottom);
  const x = (i: number) => (100 * i) / (rates.length - 1);
  const digits = average < 0.1 ? 6 : 4;
  const [index, select] = useState(rates.length - 1);
  const active = rates[index];
  return (
    <figure>
      <figcaption>
        {to} per {from}
        <span>Average</span>
      </figcaption>
      <div className="chart">
        {[top, (top + bottom) / 2, bottom].map((v, i) => (
          <div key={i} className="gridline" style={{ top: i * 50 + "%" }}>
            <span>{v.toFixed(digits)}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1="0"
            x2="100"
            y1={y(average)}
            y2={y(average)}
            stroke="#577381"
            strokeDasharray="5 4"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={values.map((v, i) => x(i) + "," + y(v)).join(" ")}
            fill="none"
            stroke="#3156d9"
            strokeWidth="3"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {rates.map((r, i) => (
          <div className="point" key={r.date} style={{ left: x(i) + "%" }}>
            <button
              type="button"
              style={{ top: y(r.rate) + "%" }}
              aria-label={r.date + " " + r.rate.toFixed(digits)}
              aria-pressed={i === index}
              onFocus={() => select(i)}
              onClick={() => select(i)}
              onMouseEnter={() => select(i)}
            />
            <span>{month(r.date)}</span>
          </div>
        ))}
      </div>
      <div className="readout">
        <time dateTime={active.date}>{active.date}</time>
        <b>
          {active.rate.toFixed(digits)} {to}
        </b>
      </div>
      <details>
        <summary>View all seven rates</summary>
        {rates.map((r) => (
          <div className="rate" key={r.date}>
            <time dateTime={r.date}>{r.date}</time>
            <b>{r.rate.toFixed(digits)}</b>
          </div>
        ))}
      </details>
    </figure>
  );
}
