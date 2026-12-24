/* eBay.com (US) — the market this page is about.
   Everything a market can differ on lives here: currency, the per-order rule, the extra fee
   layers, the good-standing discount, the international rule and the category schedules.
   Adding a market means adding a sibling file, not touching the engine.

   Source: https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees
   Checked: 2026-12-24
*/
import { INF, marginal, step, flat } from "./builders.js";

/* Without a Store subscription most categories share one schedule; a Store changes it. */
const MOST_NO_STORE = marginal([7500, 0.136], [INF, 0.0235]);

export const US = {
  id: "us",
  label: "United States",
  domain: "ebay.com",
  currency: { code: "USD", symbol: "$", locale: "en-US" },
  checked: "2026-12-24",
  source: "https://www.ebay.com/sellercenter/selling/start-selling-on-ebay/seller-fees",

  /* $0.30 at $10.00 or less, $0.40 above — charged once per order. */
  perOrder: { low: 0.3, high: 0.4, threshold: 10 },

  /* Top Rated Plus: 10% off the final value fee, and only that — the per-order portion is
     excluded. US-resident sellers only.
     https://www.ebay.com/help/policies/selling-policies/seller-performance-policy?id=4347 */
  topRated: { discount: 0.1 },

  /* 1.65% of the total amount of the sale, when the buyer's delivery or registered address is
     outside the US, unless the sale goes through eBay International Shipping.
     https://www.ebay.com/help/selling/fees-and-credits/selling-fees?id=4822 */
  international: { rate: 0.0165, label: "International fee" },

  /* No regulatory operating fee, and eBay's US fees are quoted without a VAT/GST layer. */
  regulatory: null,
  vatOnFees: null,

  categories: [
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
  ],
};
