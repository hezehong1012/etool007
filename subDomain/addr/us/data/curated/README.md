# 策展素材（curated）

本目录是美国住所生成器用到的**人名与街区素材**，由运营者手工整理，不是抓取的官方文件。

## 文件

- `surnames.json` —— 常见英文姓氏
- `given_male.json` / `given_female.json` —— 常见英文名
- `streets.json` —— 街道名词干（`streets`）、街道类型后缀（`types`）、单元前缀（`unitPrefixes`）、各州区号（`stateAreaCodes`）

## 与地址数据的边界（重要）

地理部分是护城河：ZIP / 市 / 州 / 县全部来自美国人口普查局（Census Bureau）的
2020 ZCTA5 × Place / County 关系表，每条记录带官方文件物理行号，可下载原文件逐行抽检。

人名、街道名、门牌号、单元号、电话、邮箱都是**素材随机组合**，只用于测试与演示，
不代表任何真实住户：

- 电话一律落在北美保留给影视与测试的 `555-0100` ～ `555-0199`，不对应真实线路；
- 邮箱一律使用保留域名 `example.com` / `example.net` / `example.org`；
- 门牌号与街道名组合不指向任何真实建筑。

`stateAreaCodes` 只收录每州 1～3 个代表性区号，用途是让号码看起来符合该州习惯，
不追求区号全覆盖。
