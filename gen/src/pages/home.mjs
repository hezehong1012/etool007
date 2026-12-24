/* 首页：日本住所生成ツール（中心ページ）。
   buildHome(sampleHtml) に、ビルド時に生成した実データのサンプルカードを受け取る。 */

export function buildHome(sampleHtml) {
  const content = `
<section class="tool-hero">
  <div class="tool-hero-text">
    <h1>日本住所ジェネレーター｜テスト用の日本住所を無料生成</h1>
    <p class="lead">日本郵便が公開する郵便番号データ（KEN_ALL）をもとに、郵便番号・都道府県・市区町村・町名が整合した日本住所をその場で生成します。氏名・電話番号・メール・建物名の付与、ローマ字表記、JSON/CSV 書き出しに対応。すべてブラウザ内で処理され、入力は外部に送信されません。</p>
  </div>

  <div class="tool-panel" aria-label="住所生成オプション">
    <div class="control-grid">
      <div class="control">
        <label for="pref-select">都道府県</label>
        <select id="pref-select"><option value="random">ランダム（全国）</option></select>
      </div>
      <div class="control">
        <label for="gender-select">性別</label>
        <select id="gender-select">
          <option value="random">ランダム</option>
          <option value="male">男性</option>
          <option value="female">女性</option>
        </select>
      </div>
      <div class="control">
        <label for="count-select">生成件数</label>
        <select id="count-select">
          <option value="1">1件</option>
          <option value="5" selected>5件</option>
          <option value="10">10件</option>
          <option value="20">20件</option>
        </select>
      </div>
    </div>

    <fieldset class="toggle-row">
      <legend>含める項目</legend>
      <label class="switch"><input type="checkbox" id="opt-name" checked><span>氏名</span></label>
      <label class="switch"><input type="checkbox" id="opt-phone" checked><span>電話番号</span></label>
      <label class="switch"><input type="checkbox" id="opt-email"><span>メール</span></label>
      <label class="switch"><input type="checkbox" id="opt-building"><span>建物名・部屋番号</span></label>
      <label class="switch"><input type="checkbox" id="opt-romaji"><span>ローマ字表記</span></label>
    </fieldset>

    <div class="action-row">
      <button type="button" id="gen-btn" class="btn btn-primary btn-lg">住所を生成する</button>
      <button type="button" id="copy-all" class="btn btn-secondary">すべてコピー</button>
      <button type="button" id="download-json" class="btn btn-ghost">JSON</button>
      <button type="button" id="download-csv" class="btn btn-ghost">CSV</button>
    </div>
  </div>
</section>

<section class="results-section" aria-label="生成結果">
  <div id="results" class="addr-grid" hidden></div>
  <div id="sample-region">
    <h2 class="section-title">サンプル生成結果（実データ・行番号付き）</h2>
    <p class="muted">ページ公開時にビルドした再現可能なサンプルです。各カードの「KEN_ALL.CSV 行 N」は、日本郵便の公式ファイルの物理行を指します。<a href="/jp/sources/">データ出典</a>ページから原ファイルを取得して同じ行を照合できます。</p>
    <div class="addr-grid">${sampleHtml}</div>
  </div>
</section>

<section class="prose">
  <h2>日本の住所形式と書き方の順番</h2>
  <p>日本の住所は「広い範囲から狭い範囲へ」記載するのが基本です。郵便番号を先頭に、都道府県 → 市区町村 → 町名 → 丁目・番地・号の順で並べ、最後に建物名と部屋番号、受取人の氏名を置きます。</p>
  <div class="example-box">
    <p>〒100-0001</p>
    <p>東京都千代田区千代田1-2-3</p>
    <p>サンシャインハイツ 305号室</p>
    <p>山田 太郎 様</p>
  </div>
  <ul>
    <li><strong>郵便番号</strong>：7 桁を 3 桁と 4 桁にハイフンで区切ります（例：100-0001）。</li>
    <li><strong>都道府県</strong>：全国 47 の広域行政区画です（東京都・北海道・大阪府・京都府のほかは「県」）。</li>
    <li><strong>市区町村</strong>：政令指定都市の区（〇〇区）、市、町、村が含まれます。</li>
    <li><strong>丁目・番地・号</strong>：「1-2-3」は 1 丁目 2 番 3 号を意味します。町名にすでに「丁目」が含まれる場合は番地・号のみを付けます。</li>
  </ul>
  <p>英語表記では順番が逆になり、番地・号から始めて市区町村、都道府県、郵便番号、国名を末尾に置きます。本ツールの「ローマ字表記」をオンにすると、この英語順の出力も同時に確認できます。</p>

  <h2>このジェネレーターでできること</h2>
  <ul>
    <li>47 都道府県から選択、または全国ランダム（町名件数に応じた重み付け）で生成</li>
    <li>1 件から最大 20 件までまとめて生成し、カードごとにワンクリックコピー</li>
    <li>氏名・携帯電話番号・メールアドレス・建物名と部屋番号を任意に付与</li>
    <li>日本語形式とローマ字（英語）形式の両方を出力</li>
    <li>全体のコピー、JSON / CSV ファイルのダウンロード</li>
  </ul>

  <h2>データの出典と信頼性</h2>
  <p>住所の地理部分（郵便番号・都道府県・市区町村・町名）は、日本郵便株式会社が公開する公式の郵便番号データ <strong>KEN_ALL.CSV</strong>（読み仮名版）と <strong>KEN_ALL_ROME.CSV</strong>（ローマ字版）をそのまま利用しています。生成のたびに公式データ行を 1 行選び、丁目・番地・号や氏名などのテスト用の可変部分を組み合わせる構造のため、郵便番号と町名が食い違うことはありません。</p>
  <p>原ファイルのダウンロード URL、ハッシュ値（SHA-256）、行数、各レコードの物理行番号は <a href="/jp/sources/">データ出典ページ</a>とサイト内の manifest に記載しており、どの行でも抜き取りで照合できます。</p>

  <h2>テストデータとしての利用上の注意</h2>
  <p>生成される住所・氏名・電話番号・メールアドレスは、ソフトウェアの動作確認やフォームの入力テスト、デモ画面の表示などに使うための<strong>架空のテストデータ</strong>です。実在する個人や世帯を示すものではなく、実際の郵送・電話・契約・本人確認などに使用することはできません。町名は実在しても、丁目・番地・号はランダム生成のため、その番号に実際の建物があるとは限りません。</p>

  <h2>よくある質問</h2>
  <h3>生成した住所は実在しますか？</h3>
  <p>都道府県・市区町村・町名と郵便番号は日本郵便の公式データ上の実在の組み合わせですが、丁目・番地・号と氏名はランダムに生成した架空の部分です。実在の住所そのものを保証するものではありません。</p>
  <h3>料金はかかりますか？会員登録は必要ですか？</h3>
  <p>無料で、会員登録やログインは不要です。生成はすべてお使いのブラウザ内で完了し、入力内容をサーバーに送信しません。</p>
  <h3>なぜメールアドレスに example.com を使うのですか？</h3>
  <p>example.com / example.net / example.org / test.jp は、文書や試験用に予約されたドメインで実際のメール送受信に使われないため、実在の第三者に迷惑をかけない安全なテストデータになります。</p>
  <h3>フォームの入力テストにそのまま使えますか？</h3>
  <p>はい。郵便番号や各項目を個別にコピーできるほか、JSON / CSV で書き出せるため、開発時のテストデータセットとしてそのまま利用できます。実在の人物情報を扱わないダミーデータとして適しています。</p>
</section>
`;

  return {
    path: "/jp/",
    title: "日本住所ジェネレーター｜テスト用の日本住所を無料生成（郵便番号・ローマ字対応）",
    description:
      "日本郵便の公式郵便番号データをもとに、郵便番号・都道府県・市区町村・町名が整合した日本住所を無料生成。氏名・電話・メール・建物名の付与、ローマ字表記、JSON/CSV書き出しに対応。行番号で出典を照合できます。",
    content,
    scripts: ["/tools/gen-core.js", "/tools/card-view.js", "/tools/address-gen.js"],
    jsonld: {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "日本住所ジェネレーター",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "JPY" },
      description:
        "日本郵便の公式郵便番号データをもとにテスト用の日本住所を生成する無料ツール。",
    },
  };
}
