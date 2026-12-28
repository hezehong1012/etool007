/* card-view.js —— 地址卡片的 HTML 渲染（构建期与浏览器共用）。
   t: 词典的 card 段；addr: gen-core 生成的结构化对象。 */

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function renderCard(addr, i, altVisible, t) {
  const card = t || {
    badge: "ZCTA file line {n}",
    badgeCounty: "County file line {n}",
    copy: "Copy",
    tooltip: "Physical line in the official Census relationship file.",
  };
  const tpl = addr.sourceFile === "county" ? (card.badgeCounty || card.badge) : card.badge;
  const badge = tpl.replace("{n}", addr.sourceLine);
  const main = addr.addrLines.map((l) => "<p>" + esc(l) + "</p>").join("");
  const alt = "<p>" + esc(addr.oneLine) + "</p>";
  const contact = addr.contactLines.length
    ? '<p class="card-contact">' + addr.contactLines.map(esc).join(" · ") + "</p>"
    : "";
  return (
    '<article class="addr-card" data-idx="' + i + '">' +
    '<div class="addr-card-head">' +
    '<span class="card-no">#' + (i + 1) + "</span>" +
    '<span class="src-badge" title="' + esc(card.tooltip) + '">' + esc(badge) + "</span>" +
    '<button type="button" class="copy-one btn btn-ghost btn-sm">' + esc(card.copy) + "</button>" +
    "</div>" +
    '<div class="addr-main">' + main + "</div>" +
    '<div class="addr-alt"' + (altVisible ? "" : " hidden") + ">" + alt + "</div>" +
    contact +
    "</article>"
  );
}
