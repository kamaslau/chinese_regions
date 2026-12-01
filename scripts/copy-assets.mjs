// Copies non-TypeScript assets that `tsc` does not emit into the build output.
// Run by `pnpm build` right after compilation.
import { cpSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const assets = ['static']

for (const asset of assets) {
  const source = join(projectRoot, 'src', asset)
  const target = join(projectRoot, 'dist', asset)

  if (!existsSync(source)) {
    console.error(`[copy-assets] missing source directory: ${source}`)
    process.exitCode = 1
    continue
  }

  cpSync(source, target, { recursive: true })
  console.log(`[copy-assets] ${source} -> ${target}`)
}
