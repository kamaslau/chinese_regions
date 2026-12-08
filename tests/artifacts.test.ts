// Regression tests for the generated artifact tree.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { test } from 'node:test'

import { writeArtifacts } from '../src/artifacts.ts'
import type { Regions } from '../src/types.ts'

const dataset: Regions = {
  province: [
    { code: 110000, name: '北京市' },
    { code: 410000, name: '河南省' },
    { code: 810000, name: '香港特别行政区', region: 'HK' }
  ],
  city: [
    { p_code: 110000, p_name: '北京市', code: 110000, name: '北京市' },
    { p_code: 410000, p_name: '河南省', code: 410100, name: '郑州市' },
    {
      p_code: 410000,
      p_name: '河南省',
      code: 419000,
      name: '省直辖县级行政单位',
      synthetic: true
    },
    { p_code: 810000, p_name: '香港特别行政区', code: 810000, name: '香港特别行政区' }
  ],
  county: [
    {
      p_code: 110000,
      p_name: '北京市',
      c_code: 110000,
      c_name: '北京市',
      code: 110101,
      name: '东城区'
    },
    {
      p_code: 410000,
      p_name: '河南省',
      c_code: 419000,
      c_name: '省直辖县级行政单位',
      code: 419001,
      name: '济源市'
    }
  ]
}

const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'regions-artifacts-'))

test('writes the aggregate, province, city and county tiers', () => {
  const dir = tempDir()
  const manifest = writeArtifacts(dataset, {
    dir,
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02',
    compress: false
  })

  assert.deepEqual(
    manifest.city.map((file) => path.relative(dir, file)),
    [
      path.join('city', '110000.json'),
      path.join('city', '410000.json'),
      path.join('city', '810000.json')
    ]
  )
  assert.deepEqual(
    manifest.county.map((file) => path.relative(dir, file)),
    [
      path.join('county', '110000.json'),
      path.join('county', '410100.json'),
      path.join('county', '419000.json'),
      path.join('county', '810000.json')
    ]
  )

  const all = JSON.parse(fs.readFileSync(manifest.all, 'utf8'))
  assert.deepEqual(all.meta, {
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02',
    counts: { province: 3, city: 4, county: 2 }
  })
  assert.equal(all.province.length, 3)

  const province = JSON.parse(fs.readFileSync(manifest.province, 'utf8'))
  assert.equal(province.length, 3)
  assert.equal(province.find((item: { region?: string }) => item.region === 'HK').code, 810000)

  const henanCities = JSON.parse(fs.readFileSync(path.join(dir, 'city', '410000.json'), 'utf8'))
  assert.deepEqual(henanCities.map((item: { code: number }) => item.code), [410100, 419000])
  assert.equal(henanCities[1].synthetic, true)

  const syntheticCounties = JSON.parse(fs.readFileSync(path.join(dir, 'county', '419000.json'), 'utf8'))
  assert.deepEqual(syntheticCounties.map((item: { name: string }) => item.name), ['济源市'])

  // Every city code must have a county file, empty when the city has no county.
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(dir, 'county', '110000.json'), 'utf8')).map(
      (item: { code: number }) => item.code
    ),
    [110101]
  )
})

test('precompresses the aggregate documents by default', () => {
  const dir = tempDir()
  const manifest = writeArtifacts(dataset, {
    dir,
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02'
  })

  // 2 aggregate documents tripled + 3 province bundles + 4 city bundles.
  assert.equal(manifest.files.length, 2 * 3 + 3 + 4)

  for (const jsonPath of [manifest.all, manifest.province]) {
    const raw = fs.readFileSync(jsonPath)
    assert.deepEqual(zlib.gunzipSync(fs.readFileSync(`${jsonPath}.gz`)), raw)
    assert.deepEqual(zlib.brotliDecompressSync(fs.readFileSync(`${jsonPath}.br`)), raw)
  }

  // Per-entity files stay uncompressed; CDNs compress them on the fly.
  assert.equal(fs.existsSync(path.join(dir, 'county', '419000.json.gz')), false)
})

test('compresses every document when asked', () => {
  const manifest = writeArtifacts(dataset, {
    dir: tempDir(),
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02',
    compress: 'all'
  })

  assert.equal(manifest.files.length, (2 + 3 + 4) * 3)
})

test('writes plain JSON only when compression is disabled', () => {
  const manifest = writeArtifacts(dataset, {
    dir: tempDir(),
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02',
    compress: 'none'
  })

  assert.equal(manifest.files.length, 2 + 3 + 4)
})

test('produces byte-identical output on repeated runs', () => {
  const options = {
    version: '9.9.9',
    source: 'https://example.com/source',
    generatedAt: '2026-01-02'
  }
  const first = tempDir()
  const second = tempDir()

  writeArtifacts(dataset, { ...options, dir: first })
  writeArtifacts(dataset, { ...options, dir: second })

  for (const relative of ['all.min.json', 'all.min.json.gz', 'all.min.json.br', 'city/410000.json']) {
    assert.deepEqual(
      fs.readFileSync(path.join(first, relative)),
      fs.readFileSync(path.join(second, relative)),
      `${relative} is not deterministic`
    )
  }
})
