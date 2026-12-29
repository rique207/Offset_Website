import { createServer } from 'node:http';
import { bundle } from './build.mjs';
import { watch } from 'node:fs';

async function load() {
  const source = await bundle();
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  return module.default;
}
let worker = await load();
const port = Number(process.env.PORT || 4173);
const host = '127.0.0.1';
const origin = 'http://' + host + ':' + port;
const server = createServer(async (req, res) => {
  try {
    if (![host + ':' + port, 'localhost:' + port].includes(req.headers.host)) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url, origin);
    if (url.origin !== origin) { res.writeHead(400).end(); return; }
    const request = new Request(url, { method: req.method, headers: req.headers, ...(req.method === "POST" ? {body: req, duplex: "half"} : {}) });
    const result = await worker.fetch(request);
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    res.writeHead(500, {'Content-Type': 'text/plain'}).end('Local server error');
  }
});
server.listen(port, host, () => console.log('Offset · ' + origin));
if (process.env.npm_lifecycle_event === 'dev') {
  let timer;
  for (const directory of ['public', 'worker']) {
    watch(new URL('../' + directory, import.meta.url), {recursive:true}, () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try { worker = await load(); console.log('Updated. Refresh the page.'); }
        catch (error) { console.error(error.message.slice(0, 200)); }
      }, 150);
    });
  }
}
