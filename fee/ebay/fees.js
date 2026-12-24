/* eBay fee model — pure calculation. No rates live in this file; they live in ./rates/<market>.js
   so a market can be added without touching the engine.

   A sale comes back split into layers by what the money actually is:
     platform   — eBay's commission: final value fee, per-order fee, international fee, ad fee
     compliance — regulatory operating fee (UK, FR), charged on the sale, not on the fee
     tax        — VAT or GST charged on eBay's own fees (UK, FR; AU quotes fees tax-inclusive)
     payment    — anything you pay to take or move the money yourself, outside eBay
     other      — whatever the seller typed in the one free-text bucket
   On eBay.com the last three are zero, which is why the US page shows only the first and last.
*/
import { US } from "./rates/us.js";

export const market = US;
export const CHECKED = US.checked;
export const SOURCE_URL = US.source;
export const CATEGORIES = US.categories;
export const PER_ORDER = US.perOrder;
export const TOP_RATED = US.topRated;
export const INTERNATIONAL = US.international;

export function getCategory(id, m = market) {
  return m.categories.find((c) => c.id === id) || m.categories[0];
}

/* Final value fee for an amount, given a schedule. Nothing is charged on a zero sale. */
export function scheduleFee(amount, schedule) {
  if (!schedule || !(amount > 0)) return 0;
  if (schedule.type === "flat") return amount * schedule.rate;
  if (schedule.type === "step") {
    for (const [upTo, rate] of schedule.steps) {
      if (amount <= upTo) return amount * rate;
    }
    return amount * schedule.steps[schedule.steps.length - 1][1];
  }
  let fee = 0;
  let floor = 0;
  for (const [upTo, rate] of schedule.tiers) {
    const slice = Math.min(amount, upTo) - floor;
    if (slice > 0) fee += slice * rate;
    floor = upTo;
    if (amount <= upTo) break;
  }
  return fee;
}

export function perOrderFee(amount, category, m = market) {
  if (!(amount > 0)) return 0;
  if (category && category.noPerOrderFee) return 0;
  const rule = m.perOrder;
  if (rule.flat) return rule.high;
  return amount <= rule.threshold ? rule.low : rule.high;
}

/* The single rate that applies to the first dollar of this sale, for labelling. */
export function headlineRate(amount, schedule) {
  if (!schedule) return 0;
  if (schedule.type === "flat") return schedule.rate;
  if (schedule.type === "step") {
    for (const [upTo, rate] of schedule.steps) if (amount <= upTo) return rate;
    return schedule.steps[schedule.steps.length - 1][1];
  }
  for (const [upTo, rate] of schedule.tiers) if (amount <= upTo) return rate;
  return schedule.tiers[schedule.tiers.length - 1][1];
}

const num = (v) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/* One sale. The final value fee is charged on item price + shipping + sales tax, but the tax
   itself is remitted, so it is not part of what the seller keeps.

   quantity is units of the same item in one order: the price, the shipping and the costs are
   per unit, the percentage bands are applied per unit, and the per-order fee is charged once. */
export function quote(input = {}, m = market) {
  const item = Math.max(0, num(input.item));
  const ship = Math.max(0, num(input.ship));
  const tax = Math.max(0, num(input.tax));
  const cost = Math.max(0, num(input.cost));
  const myShip = Math.max(0, num(input.myShip));
  const other = Math.max(0, num(input.other));
  const adRate = Math.max(0, num(input.adRate)) / 100;
  const payRate = Math.max(0, num(input.payRate)) / 100;
  const payFixed = Math.max(0, num(input.payFixed));
  const quantity = Math.max(1, Math.round(num(input.quantity) || 1));
  const topRated = Boolean(input.topRated);
  const international = Boolean(input.international);
  const category = getCategory(input.category, m);
  const store = Boolean(input.store) && Boolean(category.store);
  const schedule = store ? category.store : category.noStore;

  const unitBase = item + ship + tax;
  const feeBase = unitBase * quantity;
  const fvfFull = scheduleFee(unitBase, schedule) * quantity;
  const fvf = topRated ? fvfFull * (1 - m.topRated.discount) : fvfFull;
  const perOrder = perOrderFee(feeBase, category, m);
  const intl = international ? feeBase * m.international.rate : 0;
  const ad = feeBase * adRate;

  const platform = fvf + perOrder + intl + ad;
  const compliance = m.regulatory ? feeBase * m.regulatory.rate : 0;
  const taxOnFees = m.vatOnFees ? (platform + compliance) * m.vatOnFees : 0;
  const payment = feeBase * payRate + (feeBase > 0 ? payFixed : 0);

  const totalFees = platform + compliance + taxOnFees + payment + other;

  const sellerRevenue = (item + ship) * quantity;
  const proceeds = sellerRevenue - totalFees;
  const profit = proceeds - (cost + myShip) * quantity;

  return {
    market: m,
    category,
    store,
    schedule,
    quantity,
    unitBase,
    feeBase,
    sellerRevenue,
    fvf,
    fvfFull,
    topRated,
    international,
    intl,
    perOrder,
    ad,
    other,
    layers: { platform, compliance, tax: taxOnFees, payment, other },
    totalFees,
    proceeds,
    profit,
    effectiveRate: feeBase > 0 ? totalFees / feeBase : 0,
    margin: sellerRevenue > 0 ? profit / sellerRevenue : 0,
    headline: headlineRate(feeBase, schedule),
  };
}

/* The rows shown in the result card. Shared by the page builder and the browser so the
   server-rendered numbers and the interactive numbers can never drift apart. */
export function resultRows(q) {
  const m = q.market || market;
  const qty = q.quantity || 1;
  const cur = (n) => money(n, m);
  const rows = [
    {
      label: "Total sale (the fee base)",
      value: cur(q.feeBase),
      why:
        qty > 1
          ? `${qty} × (${cur(q.unitBase)} per unit: price + shipping + tax)`
          : "item price + buyer-paid shipping + sales tax",
    },
    {
      label: "Final value fee",
      value: cur(q.fvf),
      why:
        `${percent(q.headline, 2)} on the first band for this category` +
        (q.topRated ? `, less the ${percent(m.topRated.discount, 0)} good-standing discount` : ""),
    },
  ];
  if (q.intl > 0) {
    rows.push({
      label: m.international.label,
      value: cur(q.intl),
      why: `${percent(m.international.rate, 2)} of the fee base — your address is in ${m.label}, the buyer's is not`,
    });
  }
  const orderRule = m.perOrder;
  rows.push({
    label: "Per-order fee",
    value: cur(q.perOrder),
    why: q.feeBase <= 0
      ? "no sale, no fee"
      : q.category.noPerOrderFee
        ? "not charged for this category"
        : orderRule.flat
          ? `${cur(orderRule.high)} on every order, whatever the amount`
          : q.feeBase <= orderRule.threshold
            ? `${cur(orderRule.low)}, because the sale is ${cur(orderRule.threshold)} or less`
            : `${cur(orderRule.high)}, because the sale is over ${cur(orderRule.threshold)}`,
  });
  if (q.ad > 0) {
    rows.push({ label: "Promoted Listings ad fee", value: cur(q.ad), why: "your ad rate × the fee base" });
  }
  if (q.layers.compliance > 0) {
    rows.push({
      label: m.regulatory.label,
      value: cur(q.layers.compliance),
      why: `${percent(m.regulatory.rate, 2)} of the fee base — a percentage, and the good-standing discount does not touch it`,
    });
  }
  if (q.layers.tax > 0) {
    rows.push({
      label: `VAT on eBay's fees`,
      value: cur(q.layers.tax),
      why: `${percent(m.vatOnFees, 0)} on the fees above — reclaimable if you are VAT-registered`,
    });
  }
  if (q.layers.payment > 0) {
    rows.push({
      label: "Payment you take yourself",
      value: cur(q.layers.payment),
      why: "outside eBay — a processor percentage plus any fixed charge",
    });
  }
  if (q.other > 0) {
    rows.push({ label: "Other fees you entered", value: cur(q.other), why: "payment, regulatory or handling fees" });
  }
  rows.push({
    label: "Total eBay fees",
    value: cur(q.totalFees),
    cls: "sum",
    why: `${percent(q.effectiveRate, 2)} of the fee base`,
  });
  rows.push({
    label: "You keep from the sale",
    value: cur(q.proceeds),
    why: "sale minus fees; the sales tax you collected is remitted, not kept",
  });
  rows.push({
    label: "Item cost + your shipping",
    value: cur(q.proceeds - q.profit),
    why: "what the sale cost you",
  });
  return rows;
}

/* Bisection over the item price, with every other input held fixed. All three solvers below use
   the same shape: monotone in the item price, so the answer is unique when it exists. */
function solvePrice(input, m, reaches, limit = 5e6) {
  if (reaches(0)) return 0;
  let hi = 1;
  while (!reaches(hi)) {
    hi *= 2;
    if (hi > limit) return null;
  }
  let lo = 0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (reaches(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/* The item price at which profit reaches the target (0 = break-even). */
export function priceForProfit(input = {}, target = 0, m = market) {
  const goal = num(target);
  return solvePrice(input, m, (p) => quote({ ...input, item: p }, m).profit >= goal);
}

export function breakEvenItemPrice(input = {}, m = market) {
  return priceForProfit(input, 0, m);
}

/* The item price at which profit is the target share of what the buyer pays. Margin approaches a
   ceiling as the price grows, so a target above that ceiling has no answer and returns null. */
export function priceForMargin(input = {}, targetMargin = 0.2, m = market) {
  const goal = num(targetMargin) / 100;
  return solvePrice(input, m, (p) => quote({ ...input, item: p }, m).margin >= goal);
}

export function salesToCoverSubscription(monthlyFee, profitPerSale) {
  const fee = Math.max(0, num(monthlyFee));
  if (fee === 0) return 0;
  if (!(profitPerSale > 0)) return null;
  return Math.ceil(fee / profitPerSale);
}

/* ---------- display formatting ---------- */

export const money = (n, m = market) => {
  const { symbol = "$", locale = "en-US" } = m.currency || {};
  return (
    (n < 0 ? "-" : "") +
    symbol +
    Math.abs(n).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
};

export const percent = (n, digits = 1) => (n * 100).toFixed(digits) + "%";

/* Human-readable description of a schedule, used in the rate table. */
export function describeSchedule(schedule, currency = "$") {
  if (!schedule) return null;
  const c = (n) => currency + n.toLocaleString("en-US");
  if (schedule.type === "flat") return percent(schedule.rate, 2) + " on the total";
  if (schedule.type === "step") {
    return schedule.steps
      .map(([upTo, rate]) =>
        upTo === Infinity
          ? `${percent(rate, 2)} when the total is over ${c(schedule.steps[schedule.steps.length - 2][0])}`
          : `${percent(rate, 2)} when the total is ${c(upTo)} or less`
      )
      .join("; ");
  }
  const parts = [];
  let floor = 0;
  for (const [upTo, rate] of schedule.tiers) {
    if (upTo === Infinity) parts.push(`${percent(rate, 2)} on the portion over ${c(floor)}`);
    else if (floor === 0) parts.push(`${percent(rate, 2)} up to ${c(upTo)}`);
    else parts.push(`${percent(rate, 2)} on ${c(floor)}–${c(upTo)}`);
    floor = upTo;
  }
  return parts.join("; ");
}
