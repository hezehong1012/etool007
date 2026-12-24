/* card-view.js —— 住所カードの HTML 描画（ビルド時・ブラウザ共通）。
   t: 言語辞書の card セクション。 */

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function renderCard(addr, i, romajiVisible, t) {
  const card = t || {
    badge: "KEN_ALL.CSV line {n}",
    copy: "Copy",
    tooltip: "Physical line in the official CSV.",
  };
  const badge = card.badge.replace("{n}", addr.sourceLine);
  const ja = addr.jpLines.map((l) => "<p>" + esc(l) + "</p>").join("");
  const rm = addr.rmLines.map((l) => "<p>" + esc(l) + "</p>").join("");
  return (
    '<article class="addr-card" data-idx="' + i + '">' +
    '<div class="addr-card-head">' +
    '<span class="card-no">#' + (i + 1) + "</span>" +
    '<span class="src-badge" title="' + esc(card.tooltip) + '">' + esc(badge) + "</span>" +
    '<button type="button" class="copy-one btn btn-ghost btn-sm">' + esc(card.copy) + "</button>" +
    "</div>" +
    '<div class="addr-ja">' + ja + "</div>" +
    '<div class="addr-rm"' + (romajiVisible ? "" : " hidden") + ">" + rm + "</div>" +
    "</article>"
  );
}
