/* card-view.js —— 住所カードの HTML 描画（ビルド時・ブラウザ共通）。 */

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function renderCard(addr, i, romajiVisible) {
  const ja = addr.jpLines.map((l) => "<p>" + esc(l) + "</p>").join("");
  const rm = addr.rmLines.map((l) => "<p>" + esc(l) + "</p>").join("");
  return (
    '<article class="addr-card" data-idx="' + i + '">' +
    '<div class="addr-card-head">' +
    '<span class="card-no">#' + (i + 1) + "</span>" +
    '<span class="src-badge" title="公式CSVの物理行。出典ページから原ファイルを取得して照合できます">' +
    "KEN_ALL.CSV 行 " + addr.sourceLine + "</span>" +
    '<button type="button" class="copy-one btn btn-ghost btn-sm">コピー</button>' +
    "</div>" +
    '<div class="addr-ja">' + ja + "</div>" +
    '<div class="addr-rm"' + (romajiVisible ? "" : " hidden") + ">" + rm + "</div>" +
    "</article>"
  );
}
