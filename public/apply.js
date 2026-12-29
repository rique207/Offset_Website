// Calendar dates stay in the applicant's local time zone, including near midnight.
export function localDate(now = new Date()) {
  const pad = number => String(number).padStart(2, '0');
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
}

export function ageOn(birthdate, today = localDate()) {
  if (typeof birthdate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate) || birthdate > today) return null;
  const [year, month, day] = birthdate.split('-').map(Number);
  const date = new Date(birthdate + 'T00:00:00Z');
  if (!year || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== birthdate) return null;
  const [currentYear, currentMonth, currentDay] = today.split('-').map(Number);
  const birthdayAhead = month > currentMonth || (month === currentMonth && day > currentDay);
  return currentYear - year - Number(birthdayAhead);
}

// FormSubmit accepts AJAX directly from the page. Never retry a POST automatically.
export async function submitApplication({player, discord, birthdate, period, reason, strength, scenario}, send = fetch, today = localDate()) {
  const age = ageOn(birthdate, today);
  if (age === null) return 'birthdate';
  if (typeof player !== 'string' || typeof discord !== 'string' ||
      !/^[A-Za-z0-9_]{3,20}$/.test(player) ||
      !/^@?[a-zA-Z0-9_.]{2,32}$/.test(discord) ||
      !['Late night', 'Morning', 'Afternoon', 'Evening'].includes(period) ||
      ![reason, strength, scenario].every(text => typeof text === 'string' && text.trim() && text.length <= 350)) return 'fields';

  const response = await send('https://formsubmit.co/ajax/offset.roblox@gmail.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    referrerPolicy: 'origin',
    credentials: 'omit',
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      _subject: 'Offset Staff Application - ' + player,
      'Roblox username': player,
      'Discord username': discord.replace(/^@/, ''),
      'Date of birth (YYYY-MM-DD)': birthdate,
      'Current age': String(age),
      'Most active (local time)': period,
      'Motivation': reason.trim(),
      'What sets me apart': strength.trim(),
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
