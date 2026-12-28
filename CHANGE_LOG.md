# CHANGELOG

## 0.7.1

- 依赖升级与供应链漏洞修复：`koa`、`eslint`、`typescript-eslint`、`@koa/router`、`@typescript/native` 升至最新范围内版本；新增 `pnpm` overrides 修复 `parse5`、`css-what`、`undici` 传递性漏洞
- 修复：省直辖县级行政区（`XX9000`）汇总块之后的县记录会错误挂到前一个地级市的问题
- 清理：移除未使用的 `periods` / `getTimeString`、`consoleStart` 中不可达的 GraphQL 分支、调试注释与 `serialize` 导出
- 完整发布说明见 [release-notes/0.7.1.md](./release-notes/0.7.1.md)

## 0.7.0

包的发布形态与数据契约调整，集成方需要相应迁移：

- 入口改为声明式 `exports`：`.`（全量）、`/all`、`/province`、`/city/<p_code>`、`/county/<c_code>`，旧深路径 `/out/*` 仍可用
- 新增 `types` 声明，类型从全局 `declare global` 改为模块导出，不再污染使用方全局作用域
- 分层产物 `province.min.json`、`city/<p_code>.json`、`county/<c_code>.json`，两份聚合文档另附 `.gz` / `.br` 预压缩副本
- 数据集新增 `meta`（`version` / `source` / `generatedAt` / `counts`）、省级 `region`（`HK` / `MO` / `TW`）、市级 `synthetic`（省直辖汇总记录）字段
- `files` 白名单收紧：不再随包发布 `dist/`、`src/`、`tests/`；`koa` / `@koa/router` / `fs-extra` 移入 `devDependencies`；`prepare` 钩子改为失败不阻断
- 修复：香港特别行政区的市级记录代码与下辖区县 `c_code` 不一致（`810100` → `810000`）

## 0.3.x

- 西藏自治区
  - 山南市：错那县 -> 错那市
- 新疆维吾尔自治区
  - 阿勒泰地区：白杨市（县级，新设）

## 0.2.x

- 浙江省
  - [杭州市](https://www.hangzhou.gov.cn/art/2021/4/29/art_1229517144_7207.html)
- 福建省
  - [福建省三明市](https://www.fujian.gov.cn/zwgk/zxwj/szfwj/202102/t20210203_5530849.htm)
  - [漳州市](https://fujian.gov.cn/zwgk/zxwj/szfwj/202102/t20210203_5530847.htm)
- 河南省
  - [洛阳市](https://www.henan.gov.cn/2021/03-18/2110990.html)
- 湖南省
  - 永州市：祁阳县 -> 祁阳市
- 广西壮族自治区
  - 南宁市：横县 -> 横州市
- 四川省
  - 凉山彝族自治州：会理县 -> 会理市
- 贵州省
  - 毕节市：黔西县 -> 黔西市
- 云南省
  - 楚雄彝族自治州：禄丰县 -> 禄丰市
- 陕西省
  - 宝鸡市：凤翔县 -> 凤翔区
  - 安康市：旬阳县 -> 旬阳市
- 新疆维吾尔自治区
  - 塔城地区：沙湾县 -> 沙湾市
  - 阿勒泰地区：新星市（县级，新设）
