import test from 'node:test';
import assert from 'node:assert/strict';
import { submitApplication } from '../public/apply.js';

const fields = { player:'Test123', discord:'@test.user', period:'Evening', reason:'Motivation', strength:'Experience', scenario:'Solution' };

test('staff form accepts confirmed responses and sends only application fields', async () => {
  for (const success of [true, 'true']) {
    let calls = 0;
    const code = await submitApplication({...fields, extra:'ignored'}, async (url, opts) => {
      calls++;
      assert.equal(url, 'https://formsubmit.co/ajax/offset.roblox@gmail.com');
      assert.equal(opts.method, 'POST');
      assert.equal(opts.credentials, 'omit');
      assert.equal(opts.referrerPolicy, 'origin');
      assert.deepEqual(JSON.parse(opts.body), {
        _subject: 'Offset Staff Application - Test123',
        'Roblox username': fields.player,
        'Discord username': 'test.user',
        'Most active (local time)': fields.period,
        'Motivation': fields.reason,
        'What sets me apart': fields.strength,
        'Conflict resolution': fields.scenario
      });
      return Response.json({success});
    });
    assert.equal(calls, 1);
    assert.equal(code, null);
  }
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
