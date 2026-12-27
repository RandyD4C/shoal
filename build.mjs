import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

process.chdir(import.meta.dirname)
const read = (file) => readFile(file, 'utf8')
const pack = async (file) => gzipSync(await readFile(file), { level: 3 }).toString('base64')
const font = async (name) => {
  const data = await readFile(
    `node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`
  )
  return 'data:font/woff2;base64,' + data.toString('base64')
}
async function compile(file, format) {
  const js = await build({
    absWorkingDir: import.meta.dirname,
    entryPoints: [file],
    bundle: true,
    write: false,
    format,
    define: { 'import.meta.url': 'self.location.href' },
    loader: { '.glsl': 'text' },
    minify: true,
    legalComments: 'none',
    target: ['chrome110', 'firefox115', 'safari16.4']
  })
  return js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
}

const names = [
  'node_modules/twgl.js/LICENSE.md',
  'node_modules/@fontsource-variable/geist/LICENSE',
  'node_modules/@fontsource-variable/bricolage-grotesque/LICENSE',
  'model/README.md',
  'model/APACHE-2.0.txt',
  'model/onnxruntime-LICENSE.txt',
  'model/onnxruntime-NOTICES.txt'
]
const licenses = await Promise.all(names.map(async (name) => name + '\n' + (await read(name))))
const creditBlock = (list) =>
  '<script type="text/plain" id="credits">\n' +
  list.join('\n\n').replace(/<\/script/gi, '<\\/script') +
  '\n</script>'
const style = (await read('src/style.css'))
  .replace(/@import ['"]\.\.\/tokens\.css['"];/, await read('tokens.css'))
  .replace('GEIST_URL', await font('geist'))
  .replace('BRICOLAGE_URL', await font('bricolage-grotesque'))
const main = await compile('src/main.js', 'iife')
const worker = await compile('src/estimate.js', 'iife')
const runtime = await pack('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')
const segment = await pack('model/segment.onnx')
const weights = await pack('model/depth.onnx')

const markup = await read('src/shell.html')
const mark = markup.match(/<svg[^>]*id="mark"[^>]*>([\s\S]*?)<\/svg>/)[1]
const favicon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="#edf8fc"><rect width="48" height="48" rx="12" fill="#03131f"/><g transform="translate(2 5)">' +
  mark +
  '</g></svg>'
const shell = markup
  .replace('/*ICON*/', 'data:image/svg+xml;base64,' + Buffer.from(favicon).toString('base64'))
  .replace('/*STYLE*/', () => style)
  .replace('/*APP*/', () => main)
const player =
  shell
    .slice(0, shell.indexOf('<!--PLAYER-->'))
    .replace(
      '<script id="seed" type="application/octet-stream"></script>',
      '<script id="seed" type="application/octet-stream">/*PLAYBACK*/</script>'
    ) +
  creditBlock(licenses.slice(0, 3)) +
  '\n</body>\n</html>'
const html = shell
  .replace(
    '<!--PLAYER-->',
    () =>
      '<script type="application/octet-stream" id="player">' +
      Buffer.from(player).toString('base64') +
      '</script>'
  )
  .replace('/*WORKER*/', () => worker)
  .replace('<!--LICENSES-->', () => creditBlock(licenses))
  .replace('/*RUNTIME*/', () => runtime)
  .replace('/*SEGMENT*/', () => segment)
  .replace('/*WEIGHTS*/', () => weights)
await writeFile('Shoal.html', html)
console.log('Shoal.html · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
