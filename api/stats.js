import worker from '../worker/index.js';

export default async function handler(req, res) {
  const request = new Request('https://localhost/api/stats' + new URL(req.url, 'https://localhost').search, {
    method: req.method,
  });
  const response = await worker.fetch(request);
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.statusCode = response.status;
  res.end(await response.text());
}
