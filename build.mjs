import './ui.mjs'
import { cpSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (file) => readFileSync('public/' + file, 'utf8')
const inline = (file, type) => 'data:' + type + ';base64,' + readFileSync('public/' + file).toString('base64')
if (process.argv.includes('--cloud')) {
  if (process.env.VERCEL === '1') await import('./lib/storage-check.mjs')
  cpSync('public', 'dist', { recursive: true })
  writeFileSync(
    'dist/index.html',
    read('index.html').replace('<head>', '<head>\n<meta name="lifeos-cloud" content="vercel">')
  )
  process.exit(0)
}
let css =
  read('style.css') +
  '\n' +
  read('dashboard.css').replace('urbanist.woff2', inline('urbanist.woff2', 'font/woff2'))
css = css.replace('display.woff2', inline('display.woff2', 'font/woff2'))
css = css.replace('ui.woff2', inline('ui.woff2', 'font/woff2'))
const mark = inline('mark.svg', 'image/svg+xml')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="dashboard.css">', '')
  .replace(
    '</head>',
    () => '<!--\n' + read('font-license.txt') + '\n' + read('urbanist-license.txt') + '\n-->\n</head>'
  )
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => '<script>' + read(file) + '</script>')
  .replace("'focus-worker.js'", () => JSON.stringify(inline('focus-worker.js', 'text/javascript')))
  .replaceAll('mark.svg', mark)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
writeFileSync('../index.html', html)
writeFileSync('../LifeOS.html', html)
