/* Schedule shapes. eBay does not publish every market the same way:
     marginal — "13.6% up to $7,500, 2.35% on the portion over $7,500"
                each tier applies only to the slice of the sale that falls in it
     step     — "15% if the total is $5,000 or less, 9% if it is over"
                one rate applies to the whole amount, chosen by where the total lands
     flat     — a single rate on the whole amount
*/
export const INF = Infinity;

export const marginal = (...tiers) => ({ type: "marginal", tiers });
export const step = (...steps) => ({ type: "step", steps });
export const flat = (rate) => ({ type: "flat", rate });
