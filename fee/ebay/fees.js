/* eBay fee model — US (eBay.com), rates as published on the eBay seller-fee page.
   Source: https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees
   Checked: 2026-12-24

   Two schedule shapes are used, because eBay publishes two:
     marginal — "13.6% up to $7,500, 2.35% on the portion over $7,500"
                each tier applies only to the slice of the sale that falls in it
     step     — "15% if the total is $5,000 or less, 9% if it is over"
                one rate applies to the whole amount, chosen by where the total lands
     flat     — a single rate on the whole amount
*/

export const CHECKED = "2026-12-24";
export const SOURCE_URL =
  "https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees";

const INF = Infinity;

const marginal = (...tiers) => ({ type: "marginal", tiers });
const step = (...steps) => ({ type: "step", steps });
const flat = (rate) => ({ type: "flat", rate });

/* Without a Store subscription most categories share one schedule; a Store changes it. */
const MOST_NO_STORE = marginal([7500, 0.136], [INF, 0.0235]);

export const CATEGORIES = [
  {
    id: "most",
    label: "Most categories",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.127], [INF, 0.0235]),
  },
  {
    id: "electronics",
    label: "Cameras, cell phones, most consumer electronics",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.0935], [INF, 0.0235]),
  },
  {
    id: "auto",
    label: "Most auto parts & accessories",
    noStore: MOST_NO_STORE,
    store: marginal([1000, 0.115], [INF, 0.0235]),
  },
  {
    id: "coins",
    label: "Coins & paper money (except bullion)",
    noStore: MOST_NO_STORE,
    store: marginal([4000, 0.09], [INF, 0.0235]),
  },
  {
    id: "instruments",
    label: "Most musical instruments & gear",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.1035], [INF, 0.0235]),
  },
  {
    id: "dj",
    label: "DJ & pro audio equipment",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.0935], [INF, 0.0235]),
  },
  {
    id: "stamps",
    label: "Stamps",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.097], [INF, 0.0235]),
  },
  {
    id: "consoles",
    label: "Video game consoles",
    noStore: MOST_NO_STORE,
    store: marginal([2500, 0.0735], [INF, 0.0235]),
  },
  {
    id: "books",
    label: "Books & magazines, movies & TV, music (except vinyl)",
    noStore: marginal([7500, 0.153], [INF, 0.0235]),
    store: marginal([2500, 0.153], [INF, 0.0235]),
  },
  {
    id: "guitars",
    label: "Guitars & basses",
    noStore: marginal([7500, 0.067], [INF, 0.0235]),
    store: marginal([2500, 0.067], [INF, 0.0235]),
  },
  {
    id: "jewelry",
    label: "Most jewelry & watches",
    noStore: step([5000, 0.15], [INF, 0.09]),
    store: step([5000, 0.13], [INF, 0.07]),
  },
  {
    id: "watches",
    label: "Watches, parts & accessories",
    noStore: marginal([1000, 0.15], [7500, 0.065], [INF, 0.03]),
    store: marginal([1000, 0.125], [5000, 0.04], [INF, 0.03]),
  },
  {
    id: "sneakers",
    label: "Sneakers over $150",
    noStore: flat(0.08),
    store: null,
    noPerOrderFee: true,
  },
  {
    id: "cards",
    label: "Trading cards",
    noStore: marginal([7500, 0.1325], [INF, 0.0235]),
    store: null,
  },
  {
    id: "bullion",
    label: "Bullion",
    noStore: step([7500, 0.136], [INF, 0.07]),
    store: null,
  },
  {
    id: "handbags",
    label: "Women's bags & handbags",
    noStore: step([2000, 0.15], [INF, 0.09]),
    store: null,
  },
  {
    id: "heavy",
    label: "Heavy equipment",
    noStore: marginal([15000, 0.03], [INF, 0.005]),
    store: null,
  },
  {
    id: "nft",
    label: "NFTs",
    noStore: flat(0.05),
    store: null,
  },
];

export const PER_ORDER = { low: 0.3, high: 0.4, threshold: 10 };

/* Top Rated Plus: 10% off the final value fee, and only the final value fee — the per-order
   portion is excluded. US-resident sellers only.
   https://www.ebay.com/help/policies/selling-policies/seller-performance-policy?id=4347 */
export const TOP_RATED = { discount: 0.1 };

/* International fee for a US-registered seller: 1.65% of the total amount of the sale, charged
   when the buyer's delivery or registered address is outside the US, unless the sale goes
   through eBay International Shipping, which removes it.
   https://www.ebay.com/help/selling/fees-and-credits/selling-fees?id=4822 */
export const INTERNATIONAL = { rate: 0.0165 };

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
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

export function perOrderFee(amount, category) {
  if (!(amount > 0)) return 0;
  if (category && category.noPerOrderFee) return 0;
  return amount <= PER_ORDER.threshold ? PER_ORDER.low : PER_ORDER.high;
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
export function quote(input = {}) {
  const item = Math.max(0, num(input.item));
  const ship = Math.max(0, num(input.ship));
  const tax = Math.max(0, num(input.tax));
  const cost = Math.max(0, num(input.cost));
  const myShip = Math.max(0, num(input.myShip));
  const other = Math.max(0, num(input.other));
  const adRate = Math.max(0, num(input.adRate)) / 100;
  const quantity = Math.max(1, Math.round(num(input.quantity) || 1));
  const topRated = Boolean(input.topRated);
  const international = Boolean(input.international);
  const category = getCategory(input.category);
  const store = Boolean(input.store) && Boolean(category.store);
  const schedule = store ? category.store : category.noStore;

  const unitBase = item + ship + tax;
  const feeBase = unitBase * quantity;
  const fvfFull = scheduleFee(unitBase, schedule) * quantity;
  const fvf = topRated ? fvfFull * (1 - TOP_RATED.discount) : fvfFull;
  const perOrder = perOrderFee(feeBase, category);
  const intl = international ? feeBase * INTERNATIONAL.rate : 0;
  const ad = feeBase * adRate;
  const totalFees = fvf + perOrder + intl + ad + other;

  const sellerRevenue = (item + ship) * quantity;
  const proceeds = sellerRevenue - totalFees;
  const profit = proceeds - (cost + myShip) * quantity;

  return {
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
  const qty = q.quantity || 1;
  const rows = [
    {
      label: "Total sale (the fee base)",
      value: money(q.feeBase),
      why:
        qty > 1
          ? `${qty} × (${money(q.unitBase)} per unit: price + shipping + tax)`
          : "item price + buyer-paid shipping + sales tax",
    },
    {
      label: "Final value fee",
      value: money(q.fvf),
      why:
        `${percent(q.headline, 2)} on the first band for this category` +
        (q.topRated ? ", less the 10% Top Rated Plus discount" : ""),
    },
  ];
  if (q.intl > 0) {
    rows.push({
      label: "International fee",
      value: money(q.intl),
      why: "1.65% of the fee base — US seller, buyer or delivery address abroad",
    });
  }
  rows.push({
    label: "Per-order fee",
    value: money(q.perOrder),
    why: q.feeBase <= 0
      ? "no sale, no fee"
      : q.category.noPerOrderFee
        ? "not charged for this category"
        : q.feeBase <= PER_ORDER.threshold
          ? "$0.30, because the sale is $10.00 or less"
          : "$0.40, because the sale is over $10.00",
  });
  if (q.ad > 0) {
    rows.push({ label: "Promoted Listings ad fee", value: money(q.ad), why: "your ad rate × the fee base" });
  }
  if (q.other > 0) {
    rows.push({ label: "Other fees you entered", value: money(q.other), why: "payment, regulatory or handling fees" });
  }
  rows.push({ label: "Total eBay fees", value: money(q.totalFees), cls: "sum", why: `${percent(q.effectiveRate, 2)} of the fee base` });
  rows.push({
    label: "You keep from the sale",
    value: money(q.proceeds),
    why: "sale minus fees; the sales tax you collected is remitted, not kept",
  });
  rows.push({
    label: "Item cost + your shipping",
    value: money(q.proceeds - q.profit),
    why: "what the sale cost you",
  });
  return rows;
}

/* The item price at which the sale stops losing money, with every other input held fixed. */
export function breakEvenItemPrice(input = {}) {
  const at = (p) => quote({ ...input, item: p }).profit;
  if (at(0) >= 0) return 0;
  let hi = 1;
  while (at(hi) < 0) {
    hi *= 2;
    if (hi > 5e6) return null;
  }
  let lo = 0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) < 0) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function salesToCoverSubscription(monthlyFee, profitPerSale) {
  const fee = Math.max(0, num(monthlyFee));
  if (fee === 0) return 0;
  if (!(profitPerSale > 0)) return null;
  return Math.ceil(fee / profitPerSale);
}

/* ---------- display formatting ---------- */

export const money = (n) =>
  (n < 0 ? "-$" : "$") +
  Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const percent = (n, digits = 1) => (n * 100).toFixed(digits) + "%";

/* Human-readable description of a schedule, used in the rate table. */
export function describeSchedule(schedule, currency = "$") {
  if (!schedule) return null;
  const c = (n) => currency + n.toLocaleString("en-US");
  if (schedule.type === "flat") return percent(schedule.rate, 2) + " on the total";
  if (schedule.type === "step") {
    return schedule.steps
      .map(([upTo, rate]) =>
        upTo === INF
          ? `${percent(rate, 2)} when the total is over ${c(schedule.steps[schedule.steps.length - 2][0])}`
          : `${percent(rate, 2)} when the total is ${c(upTo)} or less`
      )
      .join("; ");
  }
  const parts = [];
  let floor = 0;
  for (const [upTo, rate] of schedule.tiers) {
    if (upTo === INF) parts.push(`${percent(rate, 2)} on the portion over ${c(floor)}`);
    else if (floor === 0) parts.push(`${percent(rate, 2)} up to ${c(upTo)}`);
    else parts.push(`${percent(rate, 2)} on ${c(floor)}–${c(upTo)}`);
    floor = upTo;
  }
  return parts.join("; ");
}
