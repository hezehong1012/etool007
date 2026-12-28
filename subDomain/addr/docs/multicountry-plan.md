# addr.etool007.com 多国多语言规划

> 版本：v1 · 2026-12-27
> 适用范围：`subDomain/addr` 下的全部单元（hub / jp / us / uk / fr …）
> 前提约束：数据可回溯可抽检、收录页越少越好、每页恰好 1 个 h1、初始 HTML 可读、主题聚焦不稀释

---

## 0. 一页结论

| 项 | 决策 |
| --- | --- |
| 主轴 | **国家（数据域）为主轴，语言为从属**。数据是护城河，语言只是界面 |
| URL | `/{国家}/` = 该国主语言工具页；`/{国家}/{语言}/` = 非主语言变体 |
| 根路径 | `/` = hub 单元，英文国家入口，打「fake address generator」这类通用大词 |
| 部署单元 | 每国一个自包含单元，wrangler 只声明自己的路径前缀；根级文件归 hub |
| hreflang | **只在同一国家的语言变体之间互联**；跨国页面互不挂 hreflang |
| 收录预算 | 新国家一律 2 个索引页（工具页 + 来源页），privacy 一律 `noindex,follow` |
| 首批国家 | Phase 1：US、UK、FR（数据官方免费 + 高 CPM）；Phase 2：DE、AU、TW、CA；Phase 3：BR 及其他 |
| 语言覆盖 | 默认「本国主语言 + 英文」；中文只保留在 JP（已占位且已验证需求） |
| 现有 4 URL | `/en/`→`/jp/en/`、`/zh-cn/`→`/jp/zh-cn/`、`/zh-tw/`→`/jp/zh-tw/`（301），`/jp/` 不动 |

---

## 1. 现状盘点

| 单元 | 路径 | 现状 |
| --- | --- | --- |
| `jp` | `/jp/*`（实为整站） | 4 语言 × 4 视图 = 16 页；`/jp/` `/en/` `/zh-cn/` `/zh-tw/`；sitemap 16 条 canonical；IndexNow key 在根；GSC 已验证、sitemap 成功发现 4 页；BWT 待人工补做 |
| `1` | — | 另一个应用（本次不涉及） |
| `en` | 空 | 占位，**待定用途**（见 §10 决策 1） |
| `usa` | 空 | 占位，美国单元 |

当前 `jp` 的 wrangler 路由是 `addr.etool007.com` + `addr.etool007.com/*`，等于**独占整个 host**。加入任何第二个国家单元前必须先收窄，否则路由互相抢。

数据层（JP）：`KEN_ALL.CSV`（读音假名）、`KEN_ALL_ROME.CSV`（罗马字）、`data/curated` 姓名表；manifest 带 `sha256 / rows / used_rows / excluded_rows / built_at`；每条记录带官方 CSV 物理行号。

---

## 2. 维度模型（本次最关键的决策）

### 2.1 为什么国家做主轴

一条地址工具的需求本质是「**哪个国家的地址**」，语言只是界面翻译。数据单位 = 国家：

- **数据只部署一次**：一国一份数据分片（JP 当前约 12MB JSON）。若按语言拆单元，`/en/` 与 `/zh-cn/` 要各自带一份完全相同的日本数据，体积翻倍、更新要改多处。
- **溯源口径按国家定义**：哈希、行数、加工规则、抽检步骤都是「某国某文件」的属性，与语言无关。按国家组织，sources 页天然一页管一国，多语言只是同一事实的翻译。
- **后续扩国是加单元，不是加维度**：`us`、`uk` 各自独立构建、独立部署、独立回滚，符合「自包含单元」约定。

### 2.2 hreflang 铁律（当前最容易埋雷的地方）

hreflang 表示「**同一内容的不同语言版本**」。

- ✅ `/jp/`、`/jp/en/`（或迁移前的 `/en/`）、`/jp/zh-cn/`、`/jp/zh-tw/` 是同一份日本地址工具的四个语言版本 → 一簇，互挂 hreflang + `x-default`。
- ❌ `/us/`（美国地址，英文）与 `/uk/`（英国地址，英文）**内容不同**，绝不能互挂 hreflang。一旦互挂，Google 会把它们当成彼此的替代版本，只保留一个、另一个被压制。
- 跨国之间的关系用**普通内链 + 国家切换导航**表达，不进 hreflang。

### 2.3 URL 规范

```
/                          根：hub（英文），国家入口 + 通用大词
/{cc}/                     该国主语言工具页（频道页 = 中心页）
/{cc}/{lang}/              该国非主语言工具页
/{cc}/sources/             数据来源（含「关于数据」段）
/{cc}/about/               仅存量 JP 保留；新国家不再单独出页
/{cc}/privacy/             noindex,follow
```

- `{cc}` 用 2 字母小写：`jp` `us` `uk` `fr` `de` `au` `ca` `tw` `br`。
  - 惯例：ISO 3166-1 alpha-2，但 `uk` 例外优先于 `gb`（搜索侧「UK」远高于「GB」，且 `/uk/` 对用户更直觉）。
- `{lang}` 用 BCP 47 小写：`en` `zh-cn` `zh-tw` `fr` `de` `es` `pt-br` `ja`。
  - 中文建议 hreflang 用 `zh-Hans` / `zh-Hant`（表达脚本而非地区，避免把简体中文锁死为中国大陆市场）；路径仍用 `zh-cn` / `zh-tw` 保持现状。
- 每个 URL 一个自指 canonical，一个 hreflang 簇，绝不跨簇。

**示例矩阵（Phase 1 后）**

| 簇 | URL | hreflang | x-default |
| --- | --- | --- | --- |
| 日本 | `/jp/` `/jp/en/` `/jp/zh-cn/` `/jp/zh-tw/` | `ja` `en` `zh-Hans` `zh-Hant` | `/jp/en/` |
| 美国 | `/us/` (`/us/es/` 可选) | `en` (`es`) | `/us/` |
| 英国 | `/uk/` | `en-GB` | `/uk/` |
| 法国 | `/fr/` `/fr/en/` | `fr` `en` | `/fr/` |

> 注意：`/uk/` 用 `en-GB` 是**允许的**（同一国家不同语言变体场景里，用它标明地区英语）；但不要为了「抢英国」给 `/us/` 也标 `en-GB`。

---

## 3. 现有 4 个 URL 的迁移

| 现状 | 处理 | 说明 |
| --- | --- | --- |
| `/jp/` | **不变** | 已是「国家 + 主语言」，canonical 不动 |
| `/en/` | **301 → `/jp/en/`** | 内容是日本地址的英文版，应归入日本簇 |
| `/zh-cn/` | **301 → `/jp/zh-cn/`** | 同上 |
| `/zh-tw/` | **301 → `/jp/zh-tw/`** | 同上 |
| `/jp/sources|about|privacy` | 不变 | |

**为什么现在做**：站点上线仅数天、GSC 只发现 4 页、Bing 尚未建立历史。此时调整 URL 的代价最低；等半年后流量起来再搬，301 链与排名波动成本会高一个数量级。

**301 实现方式（按优先级）**

1. Zone 级 Redirect Rules（`/en/*` → `/jp/en/:splat`，301）。纯配置、零代码、最快。
2. Worker 入口拦截（`run_worker_first` 为 true，命中映射表直接返回 301）。
3. ❌ 不用 meta refresh、不用 canonical 代替重定向。

**迁移纪律**

- 迁移前先在 BWT 与 GSC 记录基线：曝光、点击、已索引页数、sitemap 状态（带日期存档）。
- 迁移后 7 天内冻结全站文案与标题，只修缺陷。
- 迁移完成后对新 URL 走一次 IndexNow，旧 URL 也可提交（帮助引擎快速废弃）。
- GSC/BWT 重新提交根 sitemap（见 §4）。

---

## 4. 目录与部署形态

```
subDomain/addr/
  hub/                 根 /：国家入口（英文）+ robots.txt + sitemap-index.xml
                       + IndexNow key 文件 + GSC 验证文件 + 404
  jp/                  /jp/*：日本（ja 主 + en / zh-cn / zh-tw）
  us/                  /us/*：美国（en 主 + es 可选）
  uk/                  /uk/*：英国（en-GB）
  fr/                  /fr/*：法国（fr 主 + en）
  de/ au/ ca/ tw/ ...  同上
```

每个单元自带 `src / data / tests / build.mjs / wrangler.toml / package.json`，可独立 `build → test → deploy`。

**路由表**

| 单元 | routes |
| --- | --- |
| `hub` | `addr.etool007.com/`、`/robots.txt`、`/sitemap*.xml`、`/{key}.txt`、`/google*.html`、`/404.html`、`/style.css` |
| `jp` | `addr.etool007.com/jp/*` |
| `us` | `addr.etool007.com/us/*` |
| … | `addr.etool007.com/{cc}/*` |

**要点**

- Cloudflare 路由按「更具体的模式优先」匹配，`/us/*` 不会被 `/*` 吞掉；但 `jp` 现有的 `/*` 必须收窄，否则它会接住所有国家的请求。
- **根级文件只由 hub 提供**：`robots.txt`、`sitemap-index.xml`、IndexNow key、GSC/BWT 验证文件。各国构建不再往自己 dist 根写这几样（当前 `jp/build.mjs` 会写，需改）。
- key 文件必须在**根**：根级 key 文件才能提交该 host 下任意前缀的 URL；放到 `/jp/` 下就只能提交 `/jp/` 前缀。
- sitemap 分层：每国 `/{cc}/sitemap.xml` 只列本国 canonical，根 `sitemap-index.xml` 汇总全部；GSC/BWT 提交根 index（或按国家分别提交，二选一，别重复两套）。
- 每国 `lastmod` 取自该国 manifest 的 `built_at`，不随构建刷新。

**迁移顺序（重要）**

1. `jp` 内部先完成 `/jp/en/` 等新路径生成 + 301 规则（旧路径仍由 jp 接住）。
2. 部署 `hub`，接管根级静态文件与 `/`。
3. 把 `jp` 路由收窄到 `/jp/*`（此时 hub 已就位，根路径不会 404）。
4. 逐个部署国家单元。

---

## 5. 市场优先级与数据源矩阵

排序依据：① 官方数据是否免费可下载、可哈希可溯行；② 广告 CPM 与搜索需求；③ 开发/测试场景的英语用户覆盖。

| 国家 | 阶段 | 官方数据源 | 许可与状态 | 备注 |
| --- | --- | --- | --- | --- |
| JP | ✅ 已上线 | 日本郵便 `KEN_ALL` / `KEN_ALL_ROME` | 公共データ利用規約 | 已带哈希/行号/抽检 |
| US | **P1** | US Census **ZCTA** + Gazetteer（免费官方） | 公有领域 | ⚠ USPS 的 City State / ZIP+4 属 EPF 付费且加密产品，不采用；需在 sources 页明确说明 **ZCTA ≠ USPS ZIP**（ZCTA 只含住宅投递区），这本身就是他人没有的信息增量 |
| UK | **P1** | **ONS Postcode Directory (ONSPD)** | OGL v3.0，季度更新 | 官方免费、全量邮编，最适合做溯源 |
| FR | **P1** | La Poste「Base officielle des codes postaux」 | Licence Ouverte 2.0 | data.gouv.fr 可下载 CSV（约 1.5MB），官方口径 |
| DE | P2 | Destatis **GV-ISys**（市镇 + 邮编，仅行政中心） | 官方免费 | ⚠ 精度有限（一市一邮编）；Deutsche Post 原始全量不公开，BKG 只面向联邦机构 |
| AU | P2 | **G-NAF**（data.gov.au） | CC BY 4.0 | 全量地址含邮编/州/坐标；许可含「禁止用于 mail-out」限制，测试数据生成不受影响 |
| CA | P2 | PCCF（StatsCan + Canada Post） | ❌ 付费授权 | 需另找开放替代（GeoNames 等），若拿不到官方口径则降级或不做 |
| TW | P2 | 中華郵政下载区（3+3 郵遞區號、路街中英對照） | 🔍 待核验具体授权 | 有官方下载档，需确认可否再分发 |
| BR | P3 | Correios **e-DNE** | ❌ 付费（Básico R$ 2,950） | 官方明确只对签约方提供全量库，暂缓 |
| KR / IN / MX / ES / IT / NL / ID / TR / PL / RU | P3 | 待核验 | 🔍 | 逐个核验「官方 + 免费 + 可哈希」三条件，不满足就不做 |

**准入硬门槛**（不满足就不开单元）：

1. 有**官方或权威**的可下载数据文件（不是抓取第三方站点）；
2. 许可允许再分发（或至少允许基于它生成衍生结果）；
3. 能算出 SHA-256、能给出记录数、每条数据能定位到源文件物理行。

> 这三个条件同时满足才叫「数据护城河」。只靠第三方聚合站拼出来的国家，宁可不开——那会变成薄内容，且违反「可信可回溯」。

---

## 6. 单国单元交付清单（复用 JP 模板）

新建 `us/` 照抄 `jp/` 的骨架，替换数据与字典：

```
us/
  data/raw/<官方原文件>         原始档（不入 dist）
  data/build/{manifest.json, regions.json, names.json, addr/*.json}
  scripts/fetch.py build_data.py    抓取 + 清洗（记 sha256/rows/line）
  src/i18n/{index.js, en.js, es.js} 语言字典（LANGS 里只放本国语言）
  src/pages/{home,trust}.mjs        工具页 + 来源页
  src/tools/{gen-core,card-view,address-gen}.js   生成逻辑（本地化）
  src/{layout.html,style.css}
  build.mjs  tests/check.mjs  wrangler.toml  package.json
```

**生成逻辑本地化**（`gen-core.js` 按国家改）：

| 项 | JP | US | UK | FR |
| --- | --- | --- | --- | --- |
| 邮编 | `NNN-NNNN` | `NNNNN`（+ZIP+4 可选） | `A9 9AA` 风格 | `NNNNN` |
| 行政层级 | 都道府県/市区町村/町名 | State / City / ZIP | Postcode area / Locality | Département / Commune |
| 门牌 | 丁目-番-号 | 街号 + 街名 | 房号 + 街名 | 号 + 街名 |
| 姓名 | 日本姓名（汉字+假名+罗马字） | 英文名（First Last） | 英文名 | 法文名 |
| 电话 | 090/080/070 | 区号 + 7 位（避开真实号段规则，用 555 段） | 07xxx | 06/07 |
| ⚠ 禁止 | — | 不生成 SSN/EIN 等敏感编号 | 不生成 NI number | 不生成 INSEE/NIR |

**必测项**（照 `tests/check.mjs` 扩）：

- 每页恰好 1 个 h1、title/description 唯一、无 noindex（privacy 除外）
- 自指 canonical、hreflang 簇内完整且**不含跨簇**
- 初始 HTML 含 ≥3 张带源行号的样例卡
- 原始文件 sha256 == manifest、记录数 == 分片合计
- 按行号抽检（每区首行 + 中间行）
- sitemap 只列本国 canonical，条数与页面数一致

---

## 7. 数据护城河规范

**manifest（每国一份，字段统一）**

```json
{
  "file": "KEN_ALL.CSV",
  "title": "…",
  "url": "官方说明页",
  "download": "官方直链",
  "license": "…",
  "note": "编码/分隔符/表头/行号口径",
  "bytes": 0,
  "sha256": "…",
  "rows": 0,
  "used_rows": 0,
  "excluded_rows": 0,
  "built_at": "YYYY-MM-DD"
}
```

**sources 页必含**（这是置信度页，也是差异化页）：

1. 文件表：文件名、内容、行数（采用/排除）、SHA-256；
2. 官方 URL（说明页 + 直链）；
3. 加工规则逐条（排除了什么、为什么、改写了什么）；
4. **抽检步骤**：下载 → 定位第 N 行 → 核对字段 → 验证哈希；
5. 该口径与「另一个常见口径」的差异说明（例：US 的 ZCTA vs USPS ZIP、UK 的 ONSPD vs Royal Mail 口径），这是竞品普遍不写、又能自证专业度的部分。

**抽检脚本**（每国一份 `tests/check.mjs` 内）：解析原始档 → 按 2 个采样点比对邮编/一级行政区/二级行政区 → 全量校验 sha256。

---

## 8. 收录预算

原则：**每新增一国，只多 2 个索引页**；信任页不重复造。

| 阶段 | 单元 | 生成页 | 索引页 | 累计索引 |
| --- | --- | --- | --- | --- |
| 现状 | jp | 16 | 16 | 16 |
| Phase 0 | hub + jp | 17 | hub 1 + jp 12（privacy×4 转 noindex） | **13** |
| Phase 1 | +us +uk +fr | +14 | +2(us) +2(uk) +4(fr/en) | **~21** |
| Phase 2 | +de +au +tw +ca | +8~16 | +2~4 每国 | ~31–37 |
| Phase 3 | +P3 国家 | 按需 | 每国 2 | 视情况 |

**收敛手段（按性价比排序）**

1. `privacy` 一律 `noindex,follow`（法律页不需要靠自然搜索拿流量，但保留给用户与质量评估者看）。
2. 新国家**不再单独出 about 页**，把「关于数据」并入 sources（存量 JP 的 about 已收录，不折腾、不删）。
3. 非主语言变体**只在有真实需求时生成**；没有需求就不生成，而不是生成一堆 noindex 页——noindex 页仍占抓取预算、还要维护。
4. 不做「每国 × 每语言 × 每行政区」的孪生页（JP 早期就定过这条：无 prefecture 孪生页），保持每国 1 个工具页。

---

## 9. 实施阶段

### Phase 0：结构迁移（与 SEO 无损改造同时做）

1. 记录 BWT/GSC 基线（曝光、点击、索引页数、sitemap 状态）。
2. `jp` 生成 `/jp/en/`、`/jp/zh-cn/`、`/jp/zh-tw/`，hreflang 簇改为 `ja / en / zh-Hans / zh-Hant / x-default`。
3. 配置 301：`/en/*`→`/jp/en/:splat` 等。
4. 新建 `hub` 单元（根 `/` + robots + sitemap-index + key + GSC 验证文件），部署。
5. `jp` 路由收窄到 `/jp/*`，部署。
6. 重建各国 sitemap，提交根 `sitemap-index.xml`；新旧 URL 各推一次 IndexNow。
7. 验收：全部旧 URL 301 落点 200、无链式跳转；16 页各 1 个 h1；hreflang 簇内完整；sitemap 无跨簇混入。

### Phase 1：US / UK / FR

按 §6 清单逐国建单元；每国顺序固定为 **抓数据 → 建 manifest → 生成页面 → 测试 → 部署 → IndexNow → 观察**。一国一提交，避免大批量同时上线。

### Phase 2：DE / AU / TW / CA

先解决数据门槛：DE 用 GV-ISys 需在 sources 明示「一市一邮编」的精度限制；CA 在拿到开放替代前不做；TW 先核验授权。

### Phase 3：按「官方 + 免费 + 可哈希」逐国核验后增量

---

## 10. 风险与待你拍板的决策

**风险**

| 风险 | 处理 |
| --- | --- |
| 路由打架（`jp` 仍占 `/*`） | 严格按 §4 顺序：先 hub 上线，再收窄 jp |
| 301 链或落点 404 | 上线后逐条 curl 验收，只允许一跳 |
| hreflang 跨簇误挂 | 构建期断言：每页 alternates 只含同 `{cc}` 的 URL |
| 各国数据许可差异 | sources 页逐国写明许可与限制（如 AU 的 mail-out 限制） |
| 索引页数膨胀 | 按 §8 预算执行，新增前先算预算 |

**需要你决策**

1. `en` 目录怎么处置？
   - **A（推荐）** 改造为 `hub`，承担根 `/` 与国家入口——它本来就是「英文界面的入口」，语义最贴合。
   - B 删除，另建 `hub`。
   - C 保留为独立英文站（我不建议：会与 `/jp/en/`、`/us/` 内容重叠）。
2. 国家路径用 `us` 还是 `usa`？我推荐 `/us/`（ISO 简洁、与 `jp` 一致）；`/usa/` 也可，但需全站统一。
3. `privacy` 是否统一转 `noindex,follow`（可省 4–8 个收录页）？
4. Phase 1 是否就定为 **US / UK / FR**，DE 提前还是留 P2？
5. 是否需要我先只做 Phase 0（迁移 + hub），确认无损后再开 Phase 1？

---

## 附：口径速查

- 收录越少越好 ≠ 越少内容越好：少的是「重复/薄页」，不是「国家」。
- 出词 ≠ 流量：排名 70 名开外约 0.3% 点击，先用 GSC/BWT 真实数据判断某国是否值得做第二个语言变体。
- 站侧信号 = 200 / 无重定向链 / 自指 canonical / 单一 h1 / 初始 HTML 可读 / sitemap 只列 canonical。
