// External
import fs from 'fs-extra'
import path from 'node:path'
import zlib from 'node:zlib'

// Local
import type { RegionMeta, Regions } from './types.ts'

/**
 * Which documents get precompressed siblings.
 *
 * `aggregate` keeps the package small: per-entity files are a few hundred bytes
 * each and every CDN or static server compresses them on the fly, while
 * shipping a `.gz` and `.br` copy of each one triples the file count.
 */
export type CompressMode = 'aggregate' | 'all' | 'none'

/** Options accepted by {@link writeArtifacts}. */
export interface ArtifactOptions {
  /** Target directory, resolved against the working directory when relative. */
  dir: string
  /** Package version stamped into `meta.version`. */
  version: string
  /** Source page stamped into `meta.source`. */
  source: string
  /** Overrides the generation date, mainly for tests. */
  generatedAt?: string
  /** Precompression policy. Defaults to `aggregate`. */
  compress?: CompressMode
}

/** Files produced by {@link writeArtifacts}, as absolute paths. */
export interface ArtifactManifest {
  all: string
  province: string
  city: string[]
  county: string[]
  /** Every file written, including the compressed siblings. */
  files: string[]
}

/** Current date in UTC and ISO 8601 calendar form, e.g. `2026-12-09`. */
const todayISO = (): string => new Date().toISOString().slice(0, 10)

/** Serialize with the trailing newline used by `fs-extra`. */
const serialize = (value: unknown): string => `${JSON.stringify(value)}\n`

/** gzip at maximum level; the header carries no timestamp, so output is stable. */
const gzip = (buffer: Buffer): Buffer => zlib.gzipSync(buffer, { level: 9 })

/** Brotli at maximum quality, in text mode. */
const brotli = (buffer: Buffer): Buffer =>
  zlib.brotliCompressSync(buffer, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT
    }
  })

/**
 * Write a JSON document plus its precompressed siblings.
 *
 * @returns Every path written, the JSON file first.
 */
const writeDocument = (filePath: string, value: unknown, compress: boolean): string[] => {
  const buffer = Buffer.from(serialize(value), 'utf8')
  fs.ensureDirSync(path.dirname(filePath))
  fs.writeFileSync(filePath, buffer)

  if (!compress) return [filePath]

  const gzipPath = `${filePath}.gz`
  const brotliPath = `${filePath}.br`
  fs.writeFileSync(gzipPath, gzip(buffer))
  fs.writeFileSync(brotliPath, brotli(buffer))

  return [filePath, gzipPath, brotliPath]
}

/**
 * Attach provenance to a dataset.
 */
const withMeta = (dataset: Regions, meta: RegionMeta): Regions => ({
  meta,
  province: dataset.province,
  city: dataset.city,
  county: dataset.county
})

/**
 * Write the full dataset, the province tier, and one file per province
 * (its cities) and per city (its counties), so consumers can fetch only the
 * branch they render instead of the whole 387 kB document.
 *
 * @param dataset Dataset to write; `meta` is added or replaced.
 * @param options Target directory, version and source.
 * @returns Absolute paths of every file written.
 */
const writeArtifacts = (dataset: Regions, options: ArtifactOptions): ArtifactManifest => {
  const targetDir = path.isAbsolute(options.dir) ? options.dir : path.resolve(options.dir)
  const mode: CompressMode = options.compress ?? 'aggregate'
  const compressAggregate = mode !== 'none'
  const compressEntities = mode === 'all'

  const meta: RegionMeta = {
    version: options.version,
    source: options.source,
    generatedAt: options.generatedAt ?? todayISO(),
    counts: {
      province: dataset.province.length,
      city: dataset.city.length,
      county: dataset.county.length
    }
  }

  const allPath = path.join(targetDir, 'all.min.json')
  const provincePath = path.join(targetDir, 'province.min.json')

  const files: string[] = [
    ...writeDocument(allPath, withMeta(dataset, meta), compressAggregate),
    ...writeDocument(provincePath, dataset.province, compressAggregate)
  ]

  const cityFiles: string[] = []
  for (const province of dataset.province) {
    const items = dataset.city.filter((item) => item.p_code === province.code)
    const filePath = path.join(targetDir, 'city', `${province.code}.json`)
    cityFiles.push(filePath)
    files.push(...writeDocument(filePath, items, compressEntities))
  }

  const countyFiles: string[] = []
  for (const city of dataset.city) {
    const items = dataset.county.filter((item) => item.c_code === city.code)
    const filePath = path.join(targetDir, 'county', `${city.code}.json`)
    countyFiles.push(filePath)
    files.push(...writeDocument(filePath, items, compressEntities))
  }

  return {
    all: allPath,
    province: provincePath,
    city: cityFiles,
    county: countyFiles,
    files
  }
}

export { writeArtifacts, serialize }
