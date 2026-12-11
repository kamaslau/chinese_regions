# chinese_regions

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![GitHub top language](https://img.shields.io/github/languages/top/kamaslau/chinese_regions)
![Node Current](https://img.shields.io/node/v/chinese_regions)
![GitHub Issues or Pull Requests](https://img.shields.io/github/issues/kamaslau/chinese_regions)
![Last Github Commit](https://img.shields.io/github/last-commit/kamaslau/chinese_regions)
![Repository size](https://img.shields.io/github/repo-size/kamaslau/chinese_regions?color=56BEB8)
![npm](https://img.shields.io/npm/v/chinese_regions)
![NPM Downloads](https://img.shields.io/npm/d18m/chinese_regions)
![GitHub Repo stars](https://img.shields.io/github/stars/kamaslau/chinese_regions)

中华人民共和国民政部区划地名司官方公布的行政区划信息数据，含省/直辖市/特别行政区、市、区/县级行政区划代码及名称；[香港、澳门、台湾等地区](#关于港澳台地区)数据均已精确到区/县级别。

当前数据集根据[中华人民共和国民政部于 2025 年 04 月 25 日最新发布的数据](https://www.mca.gov.cn/mzsj/xzqh/2025/202401xzqh.html)生成，一般为发生某地（或数地）行政区划调整后进行相应更新，如撤并、县改区、市直辖等。具体版本、来源与记录数以数据集内的 `meta` 字段为准，行政区划变更情况可参见[更新日志](./CHANGE_LOG.md)。

## 应用场景

为提高全栈开发效率，可考虑将此库部署到自建 NPM 注册源，或 monorepo 的公共 lib。

### 前端开发

适用于级联选择器等组件，推荐部署到 CDN。TypeScript 已适配 v7 编译，v6 ESLint

1. 输出并选择 province 键下的省级行政区
2. 根据 province 值输出 city 键下的市级行政区
3. 根据 city 值输出 county 键下的区/县级行政区

### 后端开发

适用于查询构建器等业务

1. 保存数据到缓存层、持久层，或部署到组件库进行调用

## 使用说明

以使用 PNPM 作为包管理器为例：

### A. 数据包模式

```bash
pnpm add chinese_regions
```

包提供以下入口，均已在 `package.json#exports` 中声明，可直接被 TypeScript 识别，无需手写 `declare module`：

| 入口                              | 内容                                | 大小（gzip）  |
| --------------------------------- | ----------------------------------- | ------------- |
| `chinese_regions`                 | 全量文档（`meta` + 省 + 市 + 区县） | 约 38 KB      |
| `chinese_regions/province`        | 34 条省级行政区                     | 约 0.6 KB     |
| `chinese_regions/city/<p_code>`   | 某省下辖的市级列表                  | 约 0.3–1.5 KB |
| `chinese_regions/county/<c_code>` | 某市下辖的区县列表                  | 约 0.2–4 KB   |

`all.min.json` 与 `province.min.json` 附带预压缩的 `.gz` / `.br` 文件（如 `chinese_regions/out/all.min.json.br`），供不开启压缩的静态主机直接命中；`city/` 与 `county/` 下的单文件仅数百字节至数 KB，交由服务器或 CDN 实时压缩（如 jsDelivr、nginx `gzip on`），以免单包体积翻三倍。

```typescript
// 打包器（Next.js / Vite / webpack / Turbopack）：直接默认导入，无需 import attribute
import regions from "chinese_regions";
import provinces from "chinese_regions/province";

// Node.js 原生 ESM：JSON 模块必须声明类型，否则抛 ERR_IMPORT_ATTRIBUTE_MISSING
// import regions from "chinese_regions" with { type: "json" };

// CommonJS：require 无需额外声明
// const regions = require("chinese_regions");

console.log(
  `${regions.meta.version} / ${regions.meta.generatedAt}`,
  `${regions.province.length} provinces, ${regions.city.length} cities, ${regions.county.length} counties`,
);
```

按需加载（级联选择器推荐用法，只拉取当前分支）：

```typescript
const cities = await import(`chinese_regions/city/${provinceCode}.json`, {
  with: { type: "json" },
}).then((module) => module.default);
```

#### Next.js/React.js 组件示例

```json title="./package.json"
{
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "tailwindcss": "^4.3.5",
    "typescript": "^6"
  }
}
```

```typescript title="./src/components/RegionSelector.tsx"
// RegionSelector.tsx
// Author: Lau, Kamas
// CreatedAt: 2026-12-11
// Use with:
// import RegionSelector from "@/components/RegionSelector";
// <RegionSelector />

"use client";

import { useState, useMemo } from "react";
import regions from "chinese_regions"; // https://www.npmjs.com/package/chinese_regions
import type { City, County, Province } from "chinese_regions";

const { province, city, county } = regions;

export default function RegionSelector() {
  console.log(
    `${province.length} provinces, `,
    `${city.length} cities, `,
    `${county.length} counties, `,
    "loaded from package chinese_regions",
  );

  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedCounty, setSelectedCounty] = useState("");

  // 市选项：根据省筛选
  const cityOptions = useMemo(() => {
    if (!selectedProvince) return [] as City[];
    const code = Number(selectedProvince);
    return city.filter((item: City) => item.p_code === code);
  }, [selectedProvince]);

  // 县选项：根据市筛选，没有选市时返回空数组；
  // 东莞、中山、儋州、嘉峪关等不设区县的地级市，此处即为空数组
  const countyOptions = useMemo(() => {
    if (!selectedCity) return [] as County[];
    const code = Number(selectedCity);
    const filtered = county.filter((item: County) => item.c_code === code);
    // 排序：区 → 市 → 县 → 旗
    return filtered.sort((a, b) => {
      const order: Record<string, number> = { 区: 1, 市: 2, 县: 3, 旗: 4 };
      return (order[a.name.slice(-1)] || 99) - (order[b.name.slice(-1)] || 99);
    });
  }, [selectedCity]);

  const handleProvinceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedProvince(value);
    setSelectedCity("");
    setSelectedCounty("");
    console.log("province selected: ", value);
  };

  const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedCity(value);
    setSelectedCounty("");
    console.log("city selected: ", value);
  };

  const handleCountyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelectedCounty(value);
    console.log("county selected: ", value);
  };

  if (!province.length || !city.length || !county.length) {
    return <div className="text-red-500">Failed to load region data.</div>;
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">选择地区</legend>

      <div className="w-full md:w-1/2 flex items-center justify-between gap-4">
        <div className="input-group flex-1 my-0!">
          <label htmlFor="province">省</label>

          <select
            name="province"
            id="province"
            className="w-full border rounded px-2 py-1"
            required
            onChange={handleProvinceChange}
          >
            <option key="province-default" selected={selectedProvince === ""}>
              请选择
            </option>

            {province.map((item, index) => {
              return (
                <option key={`province-${index}`} value={item.code}>
                  {item.name}
                </option>
              );
            })}
          </select>
        </div>

        <div className="input-group flex-1 my-0!">
          <label htmlFor="city">市</label>

          <select
            name="city"
            id="city"
            className="w-full border rounded px-2 py-1"
            required
            disabled={!selectedProvince}
            onChange={handleCityChange}
          >
            <option key="city-default" selected={selectedCity === ""}>
              请选择
            </option>

            {cityOptions.map((item, index) => {
              return (
                <option key={`city-${index}`} value={item.code}>
                  {item.name}
                </option>
              );
            })}
          </select>
        </div>

        <div className="input-group flex-1 my-0!">
          <label htmlFor="county">区/县</label>

          <select
            name="county"
            id="county"
            className="w-full border rounded px-2 py-1"
            required
            disabled={!selectedCity}
            onChange={handleCountyChange}
          >
            <option key="county-default" selected={selectedCounty === ""}>
              请选择
            </option>

            {countyOptions.map((item, index) => {
              return (
                <option key={`county-${index}`} value={item.code}>
                  {item.name}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="input-group">
        <label htmlFor="street">详细地址</label>

        <textarea
          name="street"
          id="street"
          className="border rounded px-2 py-1"
          placeholder="街道、路名、小区名、楼号、单元号、门牌号等"
          rows={3}
          required
          autoComplete="street-address"
          disabled={!selectedProvince || !selectedCity || !selectedCounty}
        />
      </div>
    </fieldset>
  );
}

```

### B. API 服务模式

```bash
git clone https://github.com/kamaslau/chinese_regions.git
cd chinese_regions
cp .env.example .env.local # 可选：配置服务端口与源数据地址；缺省时以 3000 端口启动
pnpm i
pnpm start
```

`.env.local` 必须位于项目根目录（与 `package.json` 同级），子目录中的同名文件不会被读取。缺少该文件时服务仍可启动，仅 `SOURCE_URL` 相关的 `/parse` 接口会返回 `400`。

以通过 **3000** 端口（即 `.env.example` 中既有的默认配置）进行服务为例，可相应路径如下：

- **GET /api** http://localhost:3000/api 全量数据，可用于数据导入等ETL场景
  - **GET /province** http://localhost:3000/api/province 全部省级行政区列表（含省、自治区、直辖市、特别行政区等）
    - **GET /:id/city** http://localhost:3000/api/province/370000/city 特定省级行政区（id 为该行政区代码）下辖的市级行政区列表
  - **GET /city** http://localhost:3000/api/city 全部市级行政区列表
    - **GET /:id/county** http://localhost:3000/api/city/370200/county 特定市级行政区（id 为该行政区代码）下辖的区县级行政区列表
  - **GET /county** http://localhost:3000/api/county 全部区县级行政区列表

## 数据结构

`Regions` 对象包含 3 个数组及一份元信息：

```ts
interface Regions {
  meta?: RegionMeta; // 版本、来源、生成日期与记录数；仅全量文档包含
  province: Province[]; // 省级行政区数组
  city: City[]; // 市级行政区数组
  county: County[]; // 区县级行政区数组
}
```

### 元信息 `meta`

```ts
interface RegionMeta {
  version: string; // 生成该数据集的包版本，如 "0.7.0"
  source: string; // 源数据页面地址
  generatedAt: string; // 生成日期（UTC），ISO 8601 日历日期，如 "2026-12-08"
  counts: { province: number; city: number; county: number };
}
```

`meta` 只在 `chinese_regions` 与 `chinese_regions/all` 两个入口中提供；`province` / `city` / `county` 分层入口为纯数组，便于直接遍历。

### 省级 `province`

```ts
interface Province {
  code: number; // 当前行政区划代码
  name: string; // 当前行政区划名称
  region?: "HK" | "MO" | "TW"; // 仅香港、澳门、台湾三个省级记录携带
}
```

| 字段     | 类型                                | 说明                                     |
| -------- | ----------------------------------- | ---------------------------------------- |
| `code`   | `number`                            | 当前行政区划代码                         |
| `name`   | `string`                            | 当前行政区划名称                         |
| `region` | `"HK" \| "MO" \| "TW" \| undefined` | 港澳台标记；其下辖记录通过 `p_code` 继承 |

### 市级 `city`

```ts
interface City {
  p_code: number; // 所属省级行政区划代码
  p_name: string; // 所属省级行政区划名称
  code: number; // 当前行政区划代码
  name: string; // 当前行政区划名称
  synthetic?: boolean; // 仅省直辖县级单位的汇总记录为 true
}
```

| 字段        | 类型      | 说明                                                                 |
| ----------- | --------- | -------------------------------------------------------------------- |
| `p_code`    | `number`  | 所属省级行政区划代码                                                 |
| `p_name`    | `string`  | 所属省级行政区划名称                                                 |
| `code`      | `number`  | 当前行政区划代码                                                     |
| `name`      | `string`  | 当前行政区划名称                                                     |
| `synthetic` | `boolean` | 可选。源数据无对应市级记录时由解析器合成，即 `XX9000` 汇总码（4 条） |

### 区县级 `county`

```ts
interface County {
  p_code: number; // 所属省级行政区划代码
  p_name: string; // 所属省级行政区划名称
  c_code: number; // 所属市级行政区划代码
  c_name: string; // 所属市级行政区划名称
  code: number; // 当前行政区划代码
  name: string; // 当前行政区划名称
}
```

| 字段     | 类型     | 说明                 |
| -------- | -------- | -------------------- |
| `p_code` | `number` | 所属省级行政区划代码 |
| `p_name` | `string` | 所属省级行政区划名称 |
| `c_code` | `number` | 所属市级行政区划代码 |
| `c_name` | `string` | 所属市级行政区划名称 |
| `code`   | `number` | 当前行政区划代码     |
| `name`   | `string` | 当前行政区划名称     |

### 数据样例

以山东省青岛市相关的部分数据为例：

```json
{
  "province": [
    {
      "code": 370000,
      "name": "山东省"
    }
  ],
  "city": [
    {
      "p_code": 370000,
      "p_name": "山东省",
      "code": 371300,
      "name": "临沂市"
    },
    {
      "p_code": 370000,
      "p_name": "山东省",
      "code": 370200,
      "name": "青岛市"
    },
    {
      "p_code": 370000,
      "p_name": "山东省",
      "code": 370700,
      "name": "潍坊市"
    }
  ],
  "county": [
    {
      "p_code": 370000,
      "p_name": "山东省",
      "c_code": 370200,
      "c_name": "青岛市",
      "code": 370211,
      "name": "黄岛区"
    },
    {
      "p_code": 370000,
      "p_name": "山东省",
      "c_code": 370200,
      "c_name": "青岛市",
      "code": 370283,
      "name": "平度市"
    },
    {
      "p_code": 370000,
      "p_name": "山东省",
      "c_code": 370200,
      "c_name": "青岛市",
      "code": 370215,
      "name": "即墨区"
    }
  ]
}
```

特殊情形（集成时不可做“三级齐全、名称唯一”的假设）：

- 对于北京、天津、上海、重庆等直辖市，以及香港、澳门等特别行政区，省、市信息是相同的（`code` 与 `p_code` 一致），共 6 组；
- 对于省（自治区）直辖的县级行政区（区划代码第 3、4 位为 `90`，如 `419001` 济源市），其所属市级行政区为汇总码 `XX9000`（如 `419000`），名称取自源数据中的「省直辖县级行政单位」，并带 `synthetic: true`；这 4 条记录名称重复，按名称渲染需自行区分；
- 东莞市（`441900`）、中山市（`442000`）、儋州市（`460400`）、嘉峪关市（`620200`）不设区县，其 `county` 列表为空数组，级联选择器需允许市级即终止；
- 台湾省屏东县（`711600`）下辖来义乡、牡丹乡、车城乡、满州乡各有两条同名记录（代码不同），以名称为 key 建立映射会丢数据，应以 `code` 为 key；
- `code` / `p_code` / `c_code` 均为 `number`，统一为 6 位数字；`<select>` 的 `value` 是字符串，比较前需 `Number()` 转换；
- 对于澳门特别行政区，由于民政部未发布正式数据，而“澳门、氹仔、路环”的地理分区略显粗放，因而采用约定俗成的“堂区”这一教源分区。

此外，一些经济概念上的区域并非行政区划。例如，[成都市天府新区](https://cdstfxq.sczwfw.gov.cn/)作为四川省成都市的直管区（如华阳街道、万安街道、兴隆街道等），虽然经济和社会事务由四川省天府新区管理委员会（省级派出机构）直接进行管理，但在行政区划上仍属于成都市双流区。

## 关于港澳台地区

以下为民政部原始公示数据中未包含的行政区数据来源。

- 澳门特别行政区
  - [澳門特別行政區政府入口網站 – 澳門特別行政區政府入口網站](https://www.gov.mo/zh-hant/)
  - [中央政府驻澳门联络办公室](https://www.zlb.gov.cn/)
- 香港特别行政区
  - [GovHK 香港政府一站通：本港居民(主页)](https://www.gov.hk/sc/residents/)
  - [中央政府驻港联络办 - 中央人民政府驻香港特别行政区联络办公室](http://www.locpg.gov.cn/)
- 台湾省
  - [台湾基本情况\_中国政府网](https://www.gov.cn/guoqing/2020-07/28/content_5530577.htm)
  - [我的 E 政府](https://www.gov.tw/)
  - [中華民國 內政部戶政司 全球資訊網](https://www.ris.gov.tw/)
