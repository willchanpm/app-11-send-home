"use client";

import { useState } from "react";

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
    year: "2-digit",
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
  const min = Math.min(...rates.map((v) => v.rate)),
    max = Math.max(...rates.map((v) => v.rate));
  const money = (v: number) =>
    v.toLocaleString("en-GB", {
      style: "currency",
      currency: to,
      currencyDisplay: "code",
    });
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
            {[from, to].map((code, i) => (
              <div key={i}>
                {i === 1 && (
                  <button
                    type="button"
                    aria-label="Swap currencies"
                    className="swap"
                    onClick={() => {
                      setRates([]);
                      fail(false);
                      setFrom(to);
                      setTo(from);
                    }}
                  >
                    ⇅
                  </button>
                )}
                <label>
                  {i ? "To currency" : "From currency"}
                  <select
                    value={code}
                    onChange={(e) => {
                      setRates([]);
                      fail(false);
                      (i ? setTo : setFrom)(e.target.value);
                    }}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
            <button className="go" disabled={from === to}>
              {busy
                ? "Getting rates…"
                : error
                  ? "Try again →"
                  : "Compare rates →"}
            </button>
            {from === to && <p>Choose two different currencies.</p>}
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
              <details open>
                <summary>
                  Monthly rates · {to} per {from}
                </summary>
                {rates.map(({ date, rate }) => (
                  <div className="rate" key={date}>
                    <time dateTime={date}>{month(date)}</time>
                    <span>
                      <i
                        style={{
                          left:
                            5 + (90 * (rate - min)) / (max - min || 1) + "%",
                        }}
                      />
                    </span>
                    <b>{rate.toFixed(4)}</b>
                  </div>
                ))}
              </details>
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
