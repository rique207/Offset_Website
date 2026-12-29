import { apply } from '../worker/index.js';

export default async function handler(req, res) {
  const body = req.method === 'POST' ? JSON.stringify(req.body) : undefined;
  const response = await apply(new Request('https://offsetroblox.com/api/apply', {
    method: req.method, headers: req.headers, body
  }));
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.statusCode = response.status;
  res.end(await response.text());
}
