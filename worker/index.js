// Only the build script can populate this allowlist. No filesystem access at runtime.
const assets = /* packaged files */ {};
const groupId = 244968556;
const apiBase = 'https://games.roblox.com';
// Leave margin for network latency between the client's 30-second polls.
const maxAge = 25_000;
const staleWindow = 30 * 60_000;
const responseHeaders = {
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self' https://formsubmit.co; object-src 'none'; worker-src 'none'; require-trusted-types-for 'script'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=(), accelerometer=(), gyroscope=(), browsing-topics=()',
};

function check(condition) {
  if (!condition) throw new Error('Invalid upstream response');
}
const count = n => Number.isSafeInteger(n) && n >= 0;
const validId = n => count(n) && n > 0;

async function readJSON(url, send, signal) {
  const response = await send(url, { redirect: 'error', credentials: 'omit', signal, headers: { Accept: 'application/json' } });
  check(response.ok && response.headers.get('content-type')?.includes('application/json'));
  check(Number(response.headers.get('content-length')) <= 768 * 1024);
  let length = 0;
  let text = '';
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    length += chunk.length;
    check(length <= 768 * 1024);
    text += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

// Public endpoints only. No browser-provided IDs, URLs, cookies or tokens.
export async function getStats(send = fetch) {
  const signal = AbortSignal.timeout(6500);
  const read = url => readJSON(url, send, signal);
  const [group, catalog] = await Promise.all([
    read('https://groups.roblox.com/v1/groups/' + groupId),
    read(apiBase + '/v2/groups/' + groupId + '/gamesV2?accessFilter=Public&limit=50&sortOrder=Desc'),
  ]);
  check(group.id === groupId && count(group.memberCount));
  check(Array.isArray(catalog.data) && catalog.data.length <= 50 && catalog.nextPageCursor === null);
  const ids = new Set(catalog.data.map(game => game.id));
  check(ids.size === catalog.data.length && [...ids].every(validId));
  const games = [];
  if (ids.size) {
    const details = await read(apiBase + '/v1/games?universeIds=' + [...ids].join(','));
    check(Array.isArray(details.data) && details.data.length === ids.size);
    for (const game of details.data) {
      check(ids.delete(game.id) && game.creator?.type === 'Group' && game.creator.id === groupId);
      check(validId(game.rootPlaceId) && count(game.playing) && count(game.visits));
      check(typeof game.name === 'string' && game.name.trim().length > 0 && game.name.length <= 200);
      games.push({ place: game.rootPlaceId, name: game.name.trim(), players: game.playing, visits: game.visits });
    }
  }
  const players = games.reduce((sum, game) => sum + game.players, 0);
  const visits = games.reduce((sum, game) => sum + game.visits, 0);
  check(count(players) && count(visits));
  return { members: group.memberCount, visits, players, experiences: games.length, games, updated: Date.now() };
}

export function cachedStats(load = getStats, now = Date.now) {
  let lastGood, running, retryAfter = 0;
  return async function () {
    if (lastGood && now() - lastGood.updated < maxAge) return lastGood;
    if (running) return running;
    const backup = () => lastGood && now() - lastGood.updated < staleWindow ? { ...lastGood, stale: true } : null;
    if (now() < retryAfter) return backup();
    running = Promise.resolve().then(load).then(result => {
      lastGood = result;
      return result;
    }).catch(() => {
      retryAfter = now() + 15_000;
      return backup();
    }).finally(() => { running = undefined; });
    return running;
  };
}
const stats = cachedStats();

function decode(encoded) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(encoded);
  return Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const headers = new Headers(responseHeaders);
    if (url.protocol === 'https:') headers.set('Strict-Transport-Security', 'max-age=31536000');
    headers.set('Cache-Control', 'no-store');
    const respond = (body, status, type = 'text/plain; charset=utf-8') => {
      headers.set('Content-Type', type);
      return new Response(request.method === 'HEAD' ? null : body, { status, headers });
    };
    if (!['GET','HEAD'].includes(request.method)) {
      headers.set('Allow', 'GET, HEAD');
      return respond('Method not allowed', 405);
    }
    if (url.pathname === '/api/stats') {
      if (url.search) return respond('Unexpected parameters', 400);
      const result = await stats();
      if (!result) headers.set('Retry-After', '15');
      return respond(JSON.stringify(result ?? { error: 'Statistics unavailable' }), result ? 200 : 503, 'application/json; charset=utf-8');
    }
    const path = url.pathname === '/' ? '/index.html'
      : url.pathname === '/assets/offset-brand.webp' ? '/brand/offset-brand.webp' : url.pathname;
    if (!Object.hasOwn(assets, path)) return respond('Not found', 404);
    const [type, data, tag, binary] = assets[path];
    headers.set('Cache-Control', binary ? 'public, max-age=3600, must-revalidate' : 'no-cache');
    headers.set('ETag', tag);
    if (request.headers.get('If-None-Match') === tag) return new Response(null, { headers, status: 304 });
    return respond(binary && request.method !== 'HEAD' ? decode(data) : data, 200, type);
  },
};
