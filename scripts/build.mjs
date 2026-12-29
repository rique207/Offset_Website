import { readFile, mkdir, writeFile, copyFile, readdir, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const files = [
  'index.html', 'site.css', 'theme.js', 'site.js', 'apply.js', 'locations.js',
  'brand/rest-dark.webp', 'brand/rest-light.webp',
  'emblem.js', 'brand/offset.glb', 'brand/offset.bin', 'brand/logo.webp', 'brand/mark.svg', 'brand/offset-brand.webp', 'brand/offset-logo.png', 'brand/stars.svg',
  'team/baianoraro.webp', 'team/byte.webp', 'team/cookie.webp', 'team/husky.webp',
  'team/rik.webp', 'team/sleep.webp', 'team/sweetyz.webp', 'team/vyrn.webp',
  'fonts/inter-latin.woff2', 'fonts/OFL.txt',
];
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.txt':'text/plain; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp',
  '.png':'image/png', '.woff2':'font/woff2', '.bin':'application/octet-stream', '.glb':'model/gltf-binary',
};
export async function bundle() {
  const assets = {};
  for (const file of files) {
    const source = new URL('public/' + file, root);
    assert((await lstat(source)).isFile(), 'Expected a regular asset file');
    const data = await readFile(source);
    const ext = extname(file);
    const binary = ['.png', '.webp', '.woff2', '.glb', '.bin'].includes(ext);
    const tag = '"' + createHash('sha256').update(data).digest('hex') + '"';
    assets['/' + file] = [types[ext], data.toString(binary ? 'base64' : 'utf8'), tag, binary];
  }
  const worker = await readFile(new URL('worker/index.js', root), 'utf8');
  const marker = '/* packaged files */ {}';
  assert(worker.includes(marker));
  return worker.replace(marker, () => JSON.stringify(assets));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await bundle();
  const dist = new URL('dist/', root);
  await mkdir(new URL('server/', dist), {recursive: true});
  await mkdir(new URL('.openai/', dist), {recursive: true});
  await writeFile(new URL('server/index.js', dist), code);
  await copyFile(new URL('.openai/hosting.json', root), new URL('.openai/hosting.json', dist));
  const output = (await readdir(dist, {recursive: true})).map(p => p.replaceAll('\\','/')).sort();
  assert.deepEqual(output, ['.openai','.openai/hosting.json','server','server/index.js'], 'Unexpected build files');
  console.log('Offset Worker built with ' + files.length + ' public assets (' + Buffer.byteLength(code) + ' bytes).');
}
