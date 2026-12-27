import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
execFileSync(
  process.execPath,
  [
    'node_modules/@tailwindcss/cli/dist/index.mjs',
    '-i',
    'styles/globals.css',
    '-o',
    'public/dashboard.css',
    '--minify',
  ],
  { stdio: 'inherit' }
)
copyFileSync(
  'node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2',
  'public/urbanist.woff2'
)
copyFileSync('node_modules/@fontsource-variable/urbanist/LICENSE', 'public/urbanist-license.txt')
await build({
  entryPoints: ['demo.tsx'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  outfile: 'public/dashboard.js',
  legalComments: 'inline',
})
