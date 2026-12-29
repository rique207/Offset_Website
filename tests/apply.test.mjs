import test from 'node:test';
import assert from 'node:assert/strict';
import { ageOn, localDate, submitApplication, zoneOffset } from '../public/apply.js';
import { locations } from '../public/locations.js';

const fields = { position:'Staff', player:'Test123', discord:'@test.user', birthdate:'2003-10-25', period:'Evening', reason:'Motivation', strength:'Experience', scenario:'Solution', country:'BR', timezone:'America/Sao_Paulo' };

test('staff form accepts confirmed responses and sends only application fields', async () => {
  for (const success of [true, 'true']) {
    let calls = 0;
    const code = await submitApplication({...fields, age:999, extra:'ignored', portfolio:'https://example.org/', project:'unused'}, async (url, opts) => {
      calls++;
      assert.equal(url, 'https://formsubmit.co/ajax/offset.roblox@gmail.com');
      assert.equal(opts.method, 'POST');
      assert.equal(opts.credentials, 'omit');
      assert.equal(opts.referrerPolicy, 'origin');
      assert.deepEqual(JSON.parse(opts.body), {
        _subject: 'Offset Staff Application - Test123',
        Role: 'Staff',
        'Roblox username': fields.player,
        'Discord username': 'test.user',
        'Date of birth (YYYY-MM-DD)': fields.birthdate,
        'Current age': '22',
        'Country or region': 'Brazil',
        'Time zone': 'America/Sao_Paulo (UTC-03:00)',
        'Most active (local time)': fields.period,
        'Motivation': fields.reason,
        'What sets me apart': fields.strength,
        'Conflict resolution': fields.scenario
      });
      return Response.json({success});
    }, '2026-10-24');
    assert.equal(calls, 1);
    assert.equal(code, null);
  }
});

test('developer applications include the portfolio and project instead of the staff scenario', async () => {
  const portfolio = 'https://example.org/profile?case=one&lang=en#work';
  const code = await submitApplication({...fields, position:'Developer', portfolio, project:'My project'}, async (_, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(body._subject, 'Offset Developer Application - Test123');
    assert.equal(body.Role, 'Developer');
    assert.equal(body.Portfolio, portfolio);
    assert.equal(body['Project contribution'], 'My project');
    assert.ok(!('Conflict resolution' in body));
    return Response.json({success:true});
  });
  assert.equal(code, null);
});

test('rejects unknown roles, missing projects and invalid developer links before submission', async () => {
  const never = () => assert.fail('Unexpected request');
  for (const position of ['', 'Owner', undefined]) {
    assert.equal(await submitApplication({...fields,position},never), 'position');
  }
  const dev = {...fields,position:'Developer',portfolio:'https://example.org'};
  assert.equal(await submitApplication(dev,never), 'fields');
  for (const portfolio of [undefined, '', 'not a URL', 'file:///path', 'https://', 'https://a:b@example.org', 'https://site.test/a b']) {
    assert.equal(await submitApplication({...dev,portfolio,project:'Example'},never), 'portfolio');
  }
});

test('only a time zone listed for the selected country may be submitted', async () => {
  for (const invalid of [{country:''}, {country:'__proto__'}, {country:'PT'}, {timezone:undefined}, {timezone:'Europe/Lisbon'}]) {
    assert.equal(await submitApplication({...fields, ...invalid}, () => assert.fail()), 'location');
  }
  assert.ok(locations.PT.zones.includes('Atlantic/Azores'));
  for (const place of Object.values(locations)) {
    assert.ok(place.name && place.zones.length);
    assert.equal(new Set(place.zones).size, place.zones.length);
  }
});

test('time zone offsets include daylight saving and fractional hours', () => {
  const winter = new Date('2026-01-15T12:00Z');
  const summer = new Date('2026-07-15T12:00Z');
  assert.equal(zoneOffset('Europe/Lisbon',winter), 'UTC+00:00');
  assert.equal(zoneOffset('Europe/Lisbon',summer), 'UTC+01:00');
  assert.equal(zoneOffset('Asia/Kathmandu',summer), 'UTC+05:45');
  assert.equal(zoneOffset('Invalid/Zone',winter), '');
});

test('staff form distinguishes activation, rejection and service failures', async () => {
  for (const [response, code] of [
    [Response.json({success:'false', message:'This form needs Activation.'}), 'activation'],
    [Response.json({success:false, message:'private'}), 'provider_rejected'],
    [Response.json({success:'false', message:'captcha'}), 'verification'],
    [new Response('private', {status:403}), 'provider_blocked'],
    [new Response('private', {status:429}), 'rate_limit'],
    [new Response('private', {status:503}), 'http_503'],
    [new Response('private'), 'provider_format']
  ]) {
    assert.equal(await submitApplication(fields, async () => response), code);
  }
});

test('invalid answers never leave the browser', async () => {
  for (const invalid of [{player:'a b'}, {discord:undefined}, {player:undefined}, {discord:''}, {discord:'@a b'}, {strength:'  '}, {period:'unknown'}, {reason:'  '}, {scenario:'a'.repeat(351)}]) {
    assert.equal(await submitApplication({...fields,...invalid}, () => assert.fail()), 'fields');
  }
});

test('each local activity period is included in the application', async () => {
  for (const period of ['Late night', 'Morning', 'Afternoon', 'Evening']) {
    const code = await submitApplication({...fields, period, discord:'example.user'}, async (_, opts) => {
      const body = JSON.parse(opts.body);
      assert.equal(body['Most active (local time)'], period);
      assert.equal(body['Discord username'], 'example.user');
      return Response.json({success:true});
    });
    assert.equal(code, null);
  }
});

test('age counts completed years on the local calendar including leap days', () => {
  assert.equal(localDate(new Date(2026, 0, 1, 0, 5)), '2026-01-01');
  assert.equal(localDate(new Date(2026, 11, 31, 23, 55)), '2026-12-31');
  assert.equal(ageOn('2003-10-25','2026-10-24'),22);
  assert.equal(ageOn('2003-10-25','2026-10-25'),23);
  assert.equal(ageOn('2003-10-25','2026-10-26'),23);
  assert.equal(ageOn('2004-02-29','2024-02-29'),20);
  assert.equal(ageOn('2004-02-29','2025-02-28'),20);
  assert.equal(ageOn('2004-02-29','2025-03-01'),21);
  assert.equal(ageOn('2026-01-01','2026-01-01'),0);
});

test('missing, future and impossible birth dates are rejected before sending', async () => {
  for (const birthdate of [undefined, '', 'not-a-date', '2026-12-30', '2001-02-29', '2000-04-31', '0000-01-01']) {
    assert.equal(await submitApplication({...fields, birthdate}, () => assert.fail(), '2026-12-29'), 'birthdate');
  }
});
