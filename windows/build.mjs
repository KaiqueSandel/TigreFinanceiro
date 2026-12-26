// Execute from the root. WEBVIEW2_SDK is an extracted Microsoft.Web.WebView2 NuGet 1.0.2903.40.
import { build } from 'esbuild'
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'
const {version} = JSON.parse(readFileSync('package.json','utf8'))
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Versão numérica inválida')
const winVersion = version + '.0'
const sdk = resolve(process.env.WEBVIEW2_SDK || 'windows/sdk')
const zig = process.env.ZIG || 'zig'
const out = resolve('outputs/win')
mkdirSync(out, { recursive: true })
const output = (file) => join(out, file)
const include = join(sdk, 'build/native/include')
const licenseList = [
  'LICENSE',
  join(sdk, 'LICENSE.txt'),
  join(sdk, 'NOTICE.txt'),
  'public/inter-license.txt',
  'native/Firebase-Android-Apache.txt',
  ...[
    'react/LICENSE',
    'react-dom/LICENSE',
    'scheduler/LICENSE',
    'zod/LICENSE',
    'lucide-react/LICENSE',
    'pdf-lib/LICENSE.md',
    '@pdf-lib/upng/LICENSE',
    '@pdf-lib/standard-fonts/LICENSE.md',
    'pako/LICENSE',
    'tslib/LICENSE.txt',
    'pdf-lib/node_modules/pako/LICENSE',
    'pdf-lib/node_modules/tslib/LICENSE.txt',
  ].map((s) => 'node_modules/' + s),
]
writeFileSync(
  output('licencas.txt'),
  licenseList
    .filter(existsSync)
    .map((f) => (f.startsWith(sdk) ? 'Microsoft WebView2' : f) + '\n' + readFileSync(f, 'utf8'))
    .join('\n\n'),
)
copyFileSync(join(sdk, 'build/native/x64/WebView2Loader.dll'), output('loader.dll'))
writeFileSync(output('manifest.xml'), readFileSync('windows/manifest.xml', 'utf8').replace(/version="[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+"/, 'version="' + winVersion + '"'))
for (const name of ['tigre192.png', 'inter.woff2', 'tigre.webp', 'favicon.svg'])
  copyFileSync('public/' + name, output(name))
copyFileSync('app/globals.css', output('style.css'))
const png = readFileSync(output('tigre192.png'))
const header = Buffer.alloc(22)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(1, 4)
header[6] = 192
header[7] = 192
header.writeUInt16LE(1, 10)
header.writeUInt16LE(32, 12)
header.writeUInt32LE(png.length, 14)
header.writeUInt32LE(22, 18)
writeFileSync(output('tigre.ico'), Buffer.concat([header, png]))
writeFileSync(
  output('index.html'),
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Tigre Financeiro</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script></head><body><div id="root"><main class="loading">Abrindo o Tigre Financeiro…</main></div></body></html>`,
)
await build({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';import App from './app/page';const root=document.getElementById('root');if(location.origin!=='https://tigre.invalid'||!window.chrome?.webview)root.innerText='Abra o aplicativo pelo executável do Tigre.';else createRoot(root).render(<App/>);`,
    loader: 'tsx',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  format: 'iife',
  jsx: 'automatic',
  minify: true,
  legalComments: 'inline',
  target: 'chrome110',
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: output('app.js'),
})
writeFileSync(
  output('app.rc'),
  `
1 24 "manifest.xml"
101 ICON "tigre.ico"
200 RCDATA "loader.dll"
201 RCDATA "index.html"
202 RCDATA "app.js"
203 RCDATA "style.css"
204 RCDATA "inter.woff2"
205 RCDATA "tigre.webp"
206 RCDATA "favicon.svg"
207 RCDATA "tigre192.png"
208 RCDATA "licencas.txt"
1 VERSIONINFO
FILEVERSION ${winVersion.replaceAll('.', ',')}
PRODUCTVERSION ${winVersion.replaceAll('.', ',')}
FILEOS 0x40004
FILETYPE 1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "041604b0"
  BEGIN
    VALUE "FileDescription", "Tigre Financeiro"
    VALUE "ProductName", "Tigre Financeiro"
    VALUE "InternalName", "TigreFinanceiro"
    VALUE "OriginalFilename", "TigreFinanceiro.exe"
    VALUE "FileVersion", "${winVersion}"
    VALUE "ProductVersion", "${version}"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
   VALUE "Translation", 0x416, 1200
 END
END
`,
)
execFileSync(zig, ['rc', '/fo', 'app.res', 'app.rc'], { cwd: out, stdio: 'inherit' })
execFileSync(
  zig,
  [
    'cc',
    '-target',
    'x86_64-windows-gnu',
    '-municode',
    '-Wl,--subsystem,windows',
    '-Os',
    '-s',
    '-I' + include,
    'windows/tigre.c',
    output('app.res'),
    '-luser32',
    '-lgdi32',
    '-lole32',
    '-lshlwapi',
    '-lcomdlg32',
    '-lcrypt32',
    '-lshell32',
    '-luuid',
    '-o',
    output('TigreFinanceiro.exe'),
  ],
  { stdio: 'inherit' },
)
