import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, copyFileSync, readFileSync, writeFileSync, globSync } from 'node:fs'
const out = 'outputs/android/'
mkdirSync(out, { recursive: true })
for (const f of ['favicon.svg', 'inter.woff2', 'tigre.webp', 'tigre192.png', 'inter-license.txt'])
  copyFileSync('public/' + f, out + f)
copyFileSync('app/globals.css', out + 'style.css')
for (const f of [
  'LICENSE',
  'native/Firebase-Android-Apache.txt',
  'node_modules/@capacitor/core/LICENSE',
  'node_modules/@capacitor/app/LICENSE',
  'node_modules/react/LICENSE',
  'node_modules/react-dom/LICENSE',
  'node_modules/lucide-react/LICENSE',
  'node_modules/pdf-lib/LICENSE.md',
  'node_modules/zod/LICENSE',
]) {
  if (existsSync(f)) copyFileSync(f, out + f.replaceAll('/', '-') + '.txt')
}
writeFileSync(
  out + 'index.html',
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com; object-src 'none'; base-uri 'none'; form-action 'none'"><title>Tigre Financeiro</title><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script></head><body><div id="root">Abrindo o Tigre…</div></body></html>`,
)
await build({
  entryPoints: ['native/android.tsx'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  minify: true,
  legalComments: 'inline',
  target: 'chrome110',
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: out + 'app.js',
})
const cap = (...args) =>
  execFileSync(
    process.execPath,
    ['node_modules/@capacitor/cli/bin/capacitor', ...args, 'android'],
    { stdio: 'inherit' },
  )
if (!existsSync('android')) cap('add')
const root = 'android/app/src/main/'
function patch(file, transform) {
  writeFileSync(file, transform(readFileSync(file, 'utf8')))
}
patch(root + 'AndroidManifest.xml', (s) =>
  s.replace(
    'android:allowBackup="true"',
    'android:allowBackup="false" android:usesCleartextTraffic="false"',
  ),
)
patch('android/app/build.gradle', (s) =>
  s
    .replace(/versionCode \d+/, 'versionCode 30001')
    .replace(/versionName "[^"]+"/, 'versionName "3.0.0-beta.1"'),
)
for (const file of ['MainActivity.java', 'TigreFiles.java'])
  copyFileSync('native/' + file, root + 'java/io/github/kaiquesandel/tigre/preview/' + file)
for (const file of globSync(root + 'res/mipmap-*/*.png')) copyFileSync('public/tigre192.png', file)
for (const file of globSync(root + 'res/drawable*/splash.png'))
  copyFileSync('public/tigre512.png', file)
cap('sync')
