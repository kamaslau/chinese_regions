/**
 * Data model of the region dataset.
 *
 * These interfaces are the internal source of truth. The published declaration
 * lives in `types/index.d.ts`, which mirrors them as an ambient module so that
 * consumers never inherit global declarations.
 */

/** Region tag for the areas whose data is not published by the MCA. */
export type RegionCode = 'HK' | 'MO' | 'TW'

/** Provenance of a generated dataset. */
export interface RegionMeta {
  /** Version of the package that produced the dataset. */
  version: string
  /** Source page the mainland records were parsed from. */
  source: string
  /** Generation date in ISO 8601 calendar form (UTC), e.g. `2026-12-09`. */
  generatedAt: string
  /** Record counts, mirroring the arrays of the enclosing document. */
  counts: {
    province: number
    city: number
    county: number
  }
}

/** A single administrative division. */
export interface RegionItem {
  /** Six-digit administrative division code, e.g. `110101`. */
  code: number
  name: string
}

/** Province-level division. */
export interface Province extends RegionItem {
  /** Present only on Hong Kong, Macao and Taiwan. */
  region?: RegionCode
}

/** City-level division. */
export interface City extends RegionItem {
  /** Code of the parent province. */
  p_code: Province['code']
  /** Name of the parent province. */
  p_name: Province['name']
  /**
   * `true` when the record has no matching row in the source data, i.e. the
   * `XX9000` container that holds province-administered counties.
   */
  synthetic?: boolean
}

/** County-level division. */
export interface County extends RegionItem {
  /** Code of the parent province. */
  p_code: Province['code']
  /** Name of the parent province. */
  p_name: Province['name']
  /** Code of the parent city. */
  c_code: City['code']
  /** Name of the parent city. */
  c_name: City['name']
}

/** Full dataset. */
export interface Regions {
  /** Present in the generated documents, absent in freshly parsed datasets. */
  meta?: RegionMeta
  province: Province[]
  city: City[]
  county: County[]
}

/** Process memory sample, emitted by the development-only API instrumentation. */
export interface MemoryUsage {
  rss: number
  heapTotal: number
  heapUsed: number
}

/** Envelope of the `/api/province/:id` response. */
export interface APIResponse {
  metadata: unknown
  data: Province[]
  memory?: {
    before: MemoryUsage | undefined
    afterRead: MemoryUsage | undefined
    afterFilter: MemoryUsage | undefined
  }
}
