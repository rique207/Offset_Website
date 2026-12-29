// FormSubmit accepts AJAX directly from the page. Never retry a POST automatically.
export async function submitApplication({player, reason, scenario}, send = fetch) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(player) ||
      ![reason, scenario].every(text => text.trim() && text.length <= 350)) return 'fields';

  const response = await send('https://formsubmit.co/ajax/offset.roblox@gmail.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    referrerPolicy: 'origin',
    credentials: 'omit',
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      _subject: 'Offset Staff Application - ' + player,
      'Roblox username': player,
      'Motivation and experience': reason.trim(),
      'Conflict resolution': scenario.trim()
    })
  });
  if (response.status === 429) return 'rate_limit';
  if (response.status === 403) return 'provider_blocked';
  if (!response.ok) return 'http_' + response.status;
  const result = await response.json().catch(() => null);
  if (!result) return 'provider_format';
  if (/needs activation|activate form|confirm your email/i.test(result.message)) return 'activation';
  if (result.success === true || result.success === 'true') return null;
  if (/too many|limit exceeded/i.test(result.message)) return 'rate_limit';
  if (/captcha/i.test(result.message)) return 'verification';
  return 'provider_rejected';
}
