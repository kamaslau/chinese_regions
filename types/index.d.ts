/**
 * Type declarations of the published package.
 *
 * The entry point is a JSON document, so the default export is typed here
 * instead of being generated. Nothing in this file is declared globally:
 * consumers import the types they need from the module.
 *
 * https://www.typescriptlang.org/docs/handbook/declaration-files/templates/module-d-ts.html
 */

declare module 'chinese_regions' {
  /** Region tag for the areas whose data is not published by the MCA. */
  export type RegionCode = 'HK' | 'MO' | 'TW'

  /** Provenance of the dataset. */
  export interface RegionMeta {
    /** Version of the package that produced the dataset. */
    version: string
    /** Source page the mainland records were parsed from. */
    source: string
    /** Generation date in ISO 8601 calendar form (UTC), e.g. `2026-12-09`. */
    generatedAt: string
    /** Record counts, mirroring the arrays of the dataset. */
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
    p_code: Province['code']
    p_name: Province['name']
    /** `true` on the synthesized `XX9000` container of province-administered counties. */
    synthetic?: boolean
  }

  /** County-level division. */
  export interface County extends RegionItem {
    p_code: Province['code']
    p_name: Province['name']
    c_code: City['code']
    c_name: City['name']
  }

  /** Full dataset. */
  export interface Regions {
    meta?: RegionMeta
    province: Province[]
    city: City[]
    county: County[]
  }

  const regions: Regions

  export default regions
}
