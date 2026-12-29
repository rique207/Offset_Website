import test from 'node:test';
import assert from 'node:assert/strict';
import { getStats, cachedStats } from '../worker/index.js';
import { bundle } from '../scripts/build.mjs';

const group = 244968556;
const result = value => Response.json(value);
const sample = {id: 44, rootPlaceId: 5678, creator: {type: 'Group', id: group}, visits: 942, playing: 8, name: 'Offset & Co.'};
function fixture(games, change = data => data) {
  return async function (url, options) {
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    const parsed = new URL(url);
    if (parsed.href === 'https://groups.roblox.com/v1/groups/' + group) return result({id: group, memberCount: 15, owner: {displayName:'unused'}});
    assert.equal(parsed.origin, 'https://games.roblox.com');
    if (parsed.pathname.endsWith('/gamesV2')) {
      assert.equal(parsed.searchParams.get('accessFilter'), 'Public');
      return result({data: games.map(({id}) => ({id})), nextPageCursor: null});
    }
    assert.equal(parsed.searchParams.get('universeIds'), games.map(g => g.id).join(','));
    return result({data: change(games)});
  };
}

test('a public group with no games has real zero totals', async () => {
  const {updated, ...values} = await getStats(fixture([]));
  assert.ok(updated > 0);
  assert.deepEqual(values, {members:15, visits:0, players:0, experiences:0, games:[]});
});
test('only selected aggregate and public game fields reach the browser', async () => {
  const other = { ...sample, id:81, rootPlaceId:910, playing:1, visits:58 };
  const data = await getStats(fixture([sample,other]));
  assert.deepEqual([data.experiences,data.players,data.visits],[2,9,1000]);
  assert.deepEqual(data.games[0], {place:5678, players:8, visits:942, name:'Offset & Co.'});
  assert.equal(data.owner, undefined);
});
test('inconsistent game data is discarded instead of showing incorrect numbers', async () => {
  for (const invalid of [{playing:-1},{visits:'100'},{rootPlaceId:0},{creator:{id:group,type:'User'}},{creator:{id:999,type:'Group'}},{id:87}]) {
    await assert.rejects(getStats(fixture([sample], () => [{...sample,...invalid}])));
  }
  await assert.rejects(getStats(fixture([sample], () => [])));
  await assert.rejects(getStats(fixture([sample,sample])));
});
test('network and content failures are not rendered as an empty catalog', async () => {
  await assert.rejects(getStats(async () => new Response('Unavailable', {status:503})));
  await assert.rejects(getStats(async () => new Response('<html></html>')));
  await assert.rejects(getStats(async () => result({id:group,memberCount:15,data:[],nextPageCursor:'next'})));
  await assert.rejects(getStats(async () => result('a'.repeat(800000))));
});
test('short cache, concurrent requests, retry cooldown and stale data window', async () => {
  let now = 0, calls = 0;
  const read = cachedStats(async () => {
    calls++;
    if (calls > 1) throw new Error('offline');
    return {updated:now,members:15};
  }, () => now);
  await Promise.all([read(),read(),read()]);
  assert.equal(calls,1);
  now = 59000;
  assert.equal((await read()).members,15);
  assert.equal(calls,1);
  now = 61000;
  assert.deepEqual(await read(), {updated:0,members:15,stale:true});
  now += 1000;
  await read();
  assert.equal(calls,2);
  now = 31*60000;
  assert.equal(await read(),null);
  assert.equal(calls,3);
});

const code = await bundle();
const {default: worker} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const request = (path,init) => worker.fetch(new Request('https://offset.example'+path,init));
test('page, files and errors enforce the security headers', async () => {
  for (const path of ['/','/site.js','/brand/offset.glb','/unknown']) {
    const response = await request(path);
    const headers = response.headers;
    assert.equal(response.status, path === '/unknown' ? 404 : 200);
    assert.equal(headers.get('x-content-type-options'),'nosniff');
    assert.equal(headers.get('referrer-policy'),'no-referrer');
    assert.equal(headers.get('x-frame-options'),'DENY');
    assert.equal(headers.get('strict-transport-security'),'max-age=31536000');
    assert.ok(!headers.has('set-cookie'));
    assert.ok(!headers.has('access-control-allow-origin'));
    const policy = headers.get('content-security-policy');
    for (const rule of ["default-src 'none'", "frame-ancestors 'none'", "script-src 'self'", "connect-src 'self'"]) assert.ok(policy.includes(rule));
    assert.doesNotMatch(policy,/unsafe-inline|unsafe-eval/);
  }
});
test('only allowlisted public files, methods and API parameters are served', async () => {
  for (const path of ['/package.json','/worker/index.js','/.openai/hosting.json','/AGENTS.md']) assert.equal((await request(path)).status,404);
  assert.equal((await request('/api/stats?group=1')).status,400);
  assert.equal((await request('/',{method:'POST'})).status,405);
  const head = await request('/site.css',{method:'HEAD'});
  assert.equal(await head.text(),'');
  const unchanged = await request('/site.css',{headers:{'if-none-match':head.headers.get('etag')}});
  assert.equal(unchanged.status,304);
});
test('every local image, script, style and fragment resolves to its own target', async () => {
  const html = await (await request('/')).text();
  const css = await (await request('/site.css')).text();
  const paths = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g), ...css.matchAll(/url\((\/[^)]+)\)/g)];
  for (const [,path] of paths) assert.equal((await request(path)).status,200,path);
  for (const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="' + id + '"'), id);
  assert.doesNotMatch(html,/<script(?! src="\/)|\son[a-z]+\s*=|style=/i);
});
test('five categories, eight members and four official destinations', async () => {
  const html = await (await request('/')).text();
  for (const id of ['home','games','about','team','community']) assert.ok(html.includes('id="'+id+'"'));
  assert.deepEqual([...html.matchAll(/class="role">([^<]+)<\/span><strong>([^<]+)/g)].map(([,role,name])=>name+'/'+role),[
    'Vyrn/Founder','Rik/Co-Owner','Husky/Developer','Byte/Developer','Sweetyz/Developer','Sleep/Developer','BaianoRaro/Staff','Cookie/Staff'
  ]);
  const links = new Set();
  for (const [tag,url] of html.matchAll(/<a [^>]*href="(https:[^"]+)"[^>]*>/g)) {
    assert.ok(tag.includes('rel="noopener noreferrer"'));
    links.add(url);
  }
  assert.deepEqual(links,new Set([
    'https://discord.com/invite/xj4cC2yajq','https://www.youtube.com/@offsetroblox','https://x.com/offsetroblox',
    'https://www.roblox.com/communities/244968556/Offset-Collective#!/about'
  ]));
});
import { apply } from '../worker/index.js';

test('staff applications distinguish pending activation, failed delivery and acceptance', async () => {
  const request = () => new Request('https://offsetroblox.com/api/apply', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({ player:'Test123', reason:'Example', scenario:'Example' })
  });
  const pending = await apply(request(), async () => Response.json({
    success:'false', message:"This form needs Activation. We've sent you an email containing an 'Activate Form' link."
  }));
  assert.equal(pending.status,503);
  assert.equal((await pending.json()).error,'activation');
  assert.equal((await apply(request(), async () => new Response('unavailable'))).status,502);
  const sent = await apply(request(), async (url, opts) => {
    assert.equal(url,'https://formsubmit.co/ajax/offset.roblox@gmail.com');
    assert.equal(JSON.parse(opts.body)['Roblox username'],'Test123');
    return Response.json({success:'true'});
  });
  assert.deepEqual(await sent.json(),{success:true});
});

test('staff form reports distinct provider failures without leaking responses', async () => {
  for (const [send, error] of [
    [async () => new Response('private', {status:403}), 'provider_blocked'],
    [async () => new Response('private', {status:429}), 'rate_limit'],
    [async () => new Response('private', {status:503}), 'provider_http_503'],
    [async () => new Response('private'), 'provider_format'],
    [async () => Response.json({success:false,message:'private'}), 'provider_rejected'],
    [async () => { throw new DOMException('private','TimeoutError'); }, 'timeout'],
    [async () => { throw new Error('private'); }, 'provider_connection'],
  ]) {
    const req = new Request('https://offsetroblox.com/api/apply', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({player:'Test123', reason:'Example', scenario:'Example'})
    });
    const answer = await apply(req, send);
    assert.ok(!answer.ok);
    assert.deepEqual(await answer.json(),{error});
  }
});
