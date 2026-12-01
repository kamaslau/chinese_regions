// Regression tests for the source table parser.
// Run with `pnpm test` (node:test + native TypeScript stripping).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseRawHTML } from '../src/processor.ts'

/** Build a source table row, mirroring the 10-cell layout of the MCA export. */
const row = (code: string, name: string, height = 19): string => {
  const cells = ['', code, `   ${name}`, '', '', '', '', '', '', '']
    .map((cell) => `<td>${cell}</td>`)
    .join('')

  return `<tr height="${height}">${cells}</tr>`
}

const table = (...rows: string[]): string => `<table>${rows.join('')}</table>`

test('keeps rows whose height differs from the common 19', () => {
  const html = table(
    row('650000', '新疆维吾尔自治区'),
    row('654200', '塔城地区'),
    row('654202', '乌苏市', 21),
    row('654203', '沙湾市', 21)
  )

  const dataset = parseRawHTML(html)
  const codes = dataset.county.map((item) => item.code)

  assert.deepEqual(codes.sort(), [654202, 654203])
})

test('ignores group header rows instead of emitting a zero code', () => {
  const html = table(
    row('410000', '河南省'),
    row('411700', '驻马店市'),
    row('', '省直辖县级行政单位'),
    row('419001', '济源市*')
  )

  const dataset = parseRawHTML(html)

  assert.equal(dataset.county.length, 1)
  assert.ok(dataset.county.every((item) => item.code !== 0))
  assert.ok(dataset.city.every((item) => item.code !== 0))
})

test('attaches province-administered counties to a synthesized city', () => {
  const html = table(
    row('410000', '河南省'),
    row('411700', '驻马店市'),
    row('411729', '新蔡县'),
    row('', '省直辖县级行政单位'),
    row('419001', '济源市*')
  )

  const dataset = parseRawHTML(html)
  const county = dataset.county.find((item) => item.code === 419001)

  assert.ok(county !== undefined)
  assert.equal(county.c_code, 419000)
  assert.equal(county.c_name, '省直辖县级行政单位')
  assert.equal(county.name, '济源市')

  const city = dataset.city.find((item) => item.code === 419000)
  assert.ok(city !== undefined)
  assert.equal(city.p_code, 410000)

  // The preceding prefecture must not absorb the province-administered county.
  const zhumadianCounties = dataset.county.filter((item) => item.c_code === 411700)
  assert.deepEqual(zhumadianCounties.map((item) => item.code), [411729])
})

test('synthesizes a single city for municipalities', () => {
  const html = table(
    row('110000', '北京市'),
    row('110101', '东城区'),
    row('110102', '西城区'),
    row('120000', '天津市'),
    row('120101', '和平区')
  )

  const dataset = parseRawHTML(html)
  const beijingCities = dataset.city.filter((item) => item.p_code === 110000)
  const beijingCounties = dataset.county.filter((item) => item.p_code === 110000)

  assert.equal(beijingCities.length, 1)
  assert.equal(beijingCities[0].code, 110000)
  assert.equal(beijingCounties.length, 2)
  assert.ok(beijingCounties.every((item) => item.c_code === 110000))
})

test('does not synthesize records for regions whose children come from static data', () => {
  const html = table(
    row('710000', '台湾省'),
    row('810000', '香港特别行政区'),
    row('820000', '澳门特别行政区')
  )

  const dataset = parseRawHTML(html)

  assert.deepEqual(dataset.province.map((item) => item.code), [710000, 810000, 820000])
  assert.equal(dataset.city.length, 0)
  assert.equal(dataset.county.length, 0)
})

test('strips the asterisk marker and collapses whitespace in names', () => {
  const html = table(
    row('460000', '海南省'),
    row('', '省直辖县级行政单位'),
    row('469021', '定安县*')
  )

  const dataset = parseRawHTML(html)
  const county = dataset.county.find((item) => item.code === 469021)

  assert.ok(county !== undefined)
  assert.equal(county.name, '定安县')
})
