// External
import fs from 'fs-extra';
import * as cheerio from 'cheerio';
import path from 'node:path';
/** Length of a full administrative division code, e.g. `110101`. */
const CODE_LENGTH = 6;
/** Suffix digits that identify a province-level code, e.g. `110000`. */
const PROVINCE_SUFFIX = 10000;
/** Suffix digits that identify a city-level code, e.g. `110100`. */
const CITY_SUFFIX = 100;
/** Digits 3-4 of `[province][city][county]` marking a province-administered county, e.g. `419001`. */
const PROVINCE_ADMINISTERED_MARKER = 90;
/** Name used when the source does not provide a label for the synthesized city. */
const DEFAULT_PROVINCE_ADMINISTERED_NAME = '省直辖县级行政区划';
/**
 * Normalize a table cell: collapse whitespace, drop the `*` marker that the
 * source appends to province-administered units (e.g. `济源市*`), then trim.
 */
const normalizeText = (text) => text.replace(/\s+/g, ' ').replace(/\*+$/, '').trim();
/** Whether the code addresses a province-level division. */
const isProvinceCode = (code) => code % PROVINCE_SUFFIX === 0;
/** Whether the code addresses a city-level division. */
const isCityCode = (code) => code % CITY_SUFFIX === 0 && !isProvinceCode(code);
/** Whether the code belongs to a county governed directly by its province. */
const isProvinceAdministeredCounty = (code) => Math.floor(code / CITY_SUFFIX) % CITY_SUFFIX === PROVINCE_ADMINISTERED_MARKER;
/**
 * Return the synthesized city that carries province-administered counties,
 * creating it on first use. Codes such as `419001` (济源市) have no
 * prefecture-level row in the source table, hence the `419000` container.
 */
const upsertProvinceAdministeredCity = (cities, province, countyCode, label) => {
    const code = Math.floor(countyCode / CITY_SUFFIX) * CITY_SUFFIX;
    const existing = cities.find((item) => item.code === code);
    if (existing !== undefined)
        return existing;
    const created = {
        p_code: province.code,
        p_name: province.name,
        code,
        name: label ?? DEFAULT_PROVINCE_ADMINISTERED_NAME
    };
    cities.push(created);
    return created;
};
/**
 * Fetch the source page.
 * @param {URL} url
 * @returns {string} Raw HTML, or an empty string when the request fails.
 */
const fetchSource = async (url) => {
    const result = await fetch(url)
        .then(async (res) => {
        if (!res.ok) {
            throw new Error(`Source responded with ${res.status} ${res.statusText}`);
        }
        return await res.text();
    })
        .catch((error) => console.error(error));
    return result ?? '';
};
/**
 * Parse the raw HTML into the dataset.
 *
 * The source table is an Excel export: every data row carries the code in the
 * second cell and the name in the third one, while group headers (e.g.
 * "省直辖县级行政单位") carry no code at all. Row height is NOT a reliable
 * data marker — a handful of rows use other heights.
 *
 * @param {string} payload Raw HTML of the source page.
 * @returns {Regions} Normalized dataset.
 */
const parseRawHTML = (payload) => {
    const $ = cheerio.load(payload, null, false);
    const dataset = {
        province: [],
        city: [],
        county: []
    };
    /** Province currently being processed. */
    let province;
    /** City currently being processed, including the one synthesized for municipalities. */
    let city;
    /** Label of the most recent group header, reused for synthesized cities. */
    let groupName;
    $('tr').each(function () {
        const tds = $(this).find('td');
        if (tds.length < 3)
            return;
        const rawCode = tds.eq(1).text().trim();
        const name = normalizeText(tds.eq(2).text());
        // Group header: no code, but a name that labels the following block.
        if (rawCode.length === 0) {
            if (name.length > 0)
                groupName = name;
            return;
        }
        const digits = rawCode.replace(/\D/g, '');
        if (digits.length !== CODE_LENGTH || name.length === 0)
            return;
        const code = Number(digits);
        if (isProvinceCode(code)) {
            province = { code, name };
            dataset.province.push(province);
            city = undefined;
            groupName = undefined;
            return;
        }
        if (province === undefined) {
            console.error('Province not resolved for item: ', { code, name });
            return;
        }
        if (isCityCode(code)) {
            city = {
                p_code: province.code,
                p_name: province.name,
                code,
                name
            };
            dataset.city.push(city);
            return;
        }
        // County level. Municipalities (北京/天津/上海/重庆) list counties directly
        // under the province row, so a city record is synthesized once.
        let targetCity;
        if (isProvinceAdministeredCounty(code)) {
            targetCity = upsertProvinceAdministeredCity(dataset.city, province, code, groupName);
        }
        else if (city !== undefined && city.p_code === province.code) {
            targetCity = city;
        }
        else {
            targetCity = {
                p_code: province.code,
                p_name: province.name,
                code: province.code,
                name: province.name
            };
            dataset.city.push(targetCity);
            city = targetCity;
        }
        dataset.county.push({
            p_code: province.code,
            p_name: province.name,
            c_code: targetCity.code,
            c_name: targetCity.name,
            code,
            name
        });
    });
    return dataset;
};
/**
 * Write the dataset to `<dir>/<fileName>.min.json`.
 *
 * @param payload Dataset to write.
 * @param dir Absolute directory, or a path resolved against the working directory.
 * @param fileName Base name without extension.
 * @returns Paths of the generated files.
 */
const generateJSON = (payload, dir = path.resolve('out'), fileName = 'all') => {
    const targetDir = path.isAbsolute(dir) ? dir : path.resolve(dir);
    const paths = {
        minified: path.join(targetDir, `${fileName}.min.json`)
    };
    fs.ensureDirSync(targetDir);
    fs.writeJSONSync(paths.minified, payload);
    return paths;
};
export { fetchSource, parseRawHTML, generateJSON };
