import { ageOn, localDate, submitApplication } from './apply.js';

const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));

function navigation() {
  const menu = $('.menu');
  const nav = $('#navigation');
  const theme = $('.theme');
  const links = all('#navigation a');
  const sections = links.map(link => $(link.hash));
  const back = $('.back');
  const bar = $('.topbar');
  const mobile = matchMedia('(max-width: 54rem)');

  function setOpen(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menu.addEventListener('click', () => {
    const opening = !nav.classList.contains('open');
    setOpen(opening);
    if (opening) alignLine();
    if (opening) nav.querySelector("[aria-current]").focus({ preventScroll: true });
  });
  mobile.addEventListener('change', () => setOpen(false));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setOpen(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!bar.contains(event.target)) setOpen(false);
  });

  function updateThemeLabel() {
    const light = document.documentElement.dataset.theme === 'light';
    theme.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    $('meta[name="theme-color"]').content = light ? '#f6f7f9' : '#090a0d';
  }
  updateThemeLabel();
  theme.addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    updateThemeLabel();
    try { localStorage.setItem('offset-theme', next); } catch { /* Storage is optional. */ }
  });

  const line = nav.querySelector('.nav-line');
  function alignLine() {
    const active = nav.querySelector('[aria-current]');
    if (!active || !nav.offsetWidth) return;
    line.style.transform = mobile.matches
      ? 'translateY(' + (active.offsetTop + active.offsetHeight / 2) + 'px)'
      : 'translateX(' + (active.offsetLeft + active.offsetWidth / 2) + 'px)';
  }
  const layout = new ResizeObserver(alignLine);
  for (const element of [nav, ...links]) layout.observe(element);
  let current = -1;
  let pending = false;
  function trackSection() {
    pending = false;
    const threshold = bar.offsetHeight + innerHeight * .25;
    let index = sections.findLastIndex(section => section.getBoundingClientRect().top <= threshold);
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) index = links.length - 1;
    bar.classList.toggle('scrolled', scrollY > 8);
    back.hidden = scrollY < innerHeight * .66 || scrollY + innerHeight >= document.documentElement.scrollHeight - 145;
    if (index === current) return;
    current = index;
    document.title = 'Offset - ' + links[index].textContent.trim();
    links.forEach((link, i) => i === index ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
    alignLine();
  }
  const schedule = () => {
    if (!pending) requestAnimationFrame(trackSection);
    pending = true;
  };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(document.body);
  trackSection();
}

function roster() {
  const filters = all('[data-filter]');
  const people = all('.member');
  const profile = $('#profile');
  const account = $('.profile-link');
  const group = account.href;
  let selection = people;
  let index = 0;
  const layouts = all('[data-layout]');
  for (const button of layouts) {
    button.addEventListener('click', () => {
      const layout = button.dataset.layout;
      if ($('#team').dataset.view === layout) return;
      $('#team').dataset.view = layout;
      layouts.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      filters[0].click();
    });
  }
  for (const button of filters) {
    button.addEventListener('click', () => {
      const role = button.dataset.filter;
      filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      selection = people.filter(card => role === 'all' || role === card.dataset.role);
      people.forEach(card => { card.hidden = !selection.includes(card); });
      $('#filter-result').textContent = selection.length + (selection.length === 1 ? ' member' : ' members') + ' shown';
    });
  }
  function show(position) {
    index = (position + selection.length) % selection.length;
    const card = selection[index];
    const image = card.querySelector('img').cloneNode();
    image.loading = 'eager';
    image.alt = card.querySelector('strong').textContent;
    $('.profile-photo').replaceChildren(image);
    $('#person-name').textContent = image.alt;
    $('#profile .role').textContent = card.dataset.role;
    $('.switch-person').hidden = selection.length === 1;
    const { user, handle } = card.dataset;
    account.href = user ? 'https://www.roblox.com/users/' + user + '/profile' : group;
    account.querySelector('span').textContent = user ? '@' + handle + ' on Roblox' : 'Offset Collective on Roblox';
    if (!profile.open) profile.showModal();
    profile.scrollTop = 0;
  }
  people.forEach(card => card.addEventListener('click', () => show(selection.indexOf(card))));
  $('.close').addEventListener('click', () => profile.close());
  $('.previous').addEventListener('click', () => show(index - 1));
  $('.next').addEventListener('click', () => show(index + 1));
  profile.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  profile.addEventListener('click', event => {
    if (event.target !== profile) return;
    const rect = profile.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) profile.close();
  });
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat('en');
const time = new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit'});
const metric = n => n >= 10000 ? compact.format(n) : exact.format(n);
function showGames(games) {
  const catalog = $('#catalog');
  $('#games-description').textContent = games.length
    ? 'Pick a game below to play on Roblox.'
    : 'No public games yet. Follow Offset on Roblox to hear about our next release.';
  catalog.hidden = games.length === 0;
  const cards = games.map(game => {
    const link = document.createElement('a');
    link.className = 'game';
    link.href = 'https://www.roblox.com/games/' + encodeURIComponent(game.place);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const image = $('.brand img').cloneNode();
    const title = document.createElement('h3');
    title.textContent = game.name;
    const stats = document.createElement('p');
    stats.textContent = metric(game.players) + ' playing · ' + metric(game.visits) + ' visits';
    const label = document.createElement('span');
    label.className = 'button secondary';
    label.append('Play on Roblox', $('.games-copy .icon').cloneNode(true));
    link.append(image, title, stats, label);
    return link;
  });
  catalog.replaceChildren(...cards);
}

function dashboard() {
  const status = $('#status');
  const button = $('#refresh');
  let updated = 0;
  let lastAttempt = 0;
  async function refresh() {
    if (button.disabled) return;
    lastAttempt = Date.now();
    button.disabled = true;
    if (!updated) status.textContent = 'Checking Roblox…';
    try {
      const response = await fetch('/api/stats', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error('Statistics unavailable');
      const data = await response.json();
      if (!Array.isArray(data.games) || !Number.isFinite(data.updated)) throw new Error('Missing data');
      for (const id of ['visits','players','members','experiences']) {
        const field = $('#' + id);
        field.textContent = metric(data[id]);
        field.title = exact.format(data[id]);
      }
      showGames(data.games);
      const primary = $('.intro .actions a');
      primary.hash = data.games.length ? 'games' : 'team';
      primary.firstChild.textContent = data.games.length ? 'Our games ' : 'Meet the team ';
      updated = data.updated;
      status.textContent = (data.stale ? 'Last available ' : 'Updated ') + time.format(updated) + ' · Roblox';
    } catch {
      if (!updated) {
        status.textContent = 'Roblox data unavailable';
        $('#games-description').textContent = 'We couldn’t load the games right now. Visit the group or refresh the stats to try again.';
      } else {
        status.textContent = 'Offline · Last update ' + time.format(updated);
      }
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener('click', refresh);
  const maybeUpdate = () => {
    if (!document.hidden && Date.now() - lastAttempt >= 120000) refresh();
  };
  document.addEventListener('visibilitychange', maybeUpdate);
  setInterval(maybeUpdate, 120000);
  refresh();
}

navigation();
roster();
dashboard();

const application = $('#application');
const submissionStatus = application.querySelector('output');
const submitButton = application.querySelector('button[type="submit"]');
const birthdate = application.elements.birthdate;
function updateAge() {
  birthdate.max = localDate();
  const age = ageOn(birthdate.value, birthdate.max);
  $('#age-preview').textContent = age === null ? '—' : age + (age === 1 ? ' year' : ' years');
  birthdate.setCustomValidity(birthdate.value && age === null ? 'Choose a valid date of birth that is not in the future.' : '');
}
updateAge();
birthdate.addEventListener('focus', updateAge);
window.addEventListener('pageshow', updateAge);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateAge(); });
function countAnswer(field) {
  field.nextElementSibling.textContent = field.value.length + ' / ' + field.maxLength;
  field.classList.toggle('near-limit', field.value.length >= field.maxLength - 30);
}
application.addEventListener('input', ({target}) => {
  target.setCustomValidity('');
  submissionStatus.textContent = '';
  if (target === birthdate) updateAge();
  if (target.matches('textarea')) countAnswer(target);
});
application.addEventListener('reset', () => requestAnimationFrame(() => {
  updateAge();
  application.querySelectorAll('textarea').forEach(countAnswer);
}));
application.addEventListener('submit', async event => {
  event.preventDefault();
  updateAge();
  if (!birthdate.reportValidity()) return;
  const { player, discord, period, reason, strength, scenario } = application.elements;
  if (!/^@?[a-zA-Z0-9_.]{2,32}$/.test(discord.value.trim())) {
    discord.setCustomValidity('Enter your Discord username, with or without @. Use letters, numbers, periods or underscores.');
    discord.reportValidity();
    return;
  }
  for (const field of [reason, strength, scenario]) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please write a response.');
      field.reportValidity();
      return;
    }
  }
  const button = submitButton;
  const status = submissionStatus;
  const availability = application.querySelector('fieldset');
  if (button.disabled || application.elements._honey.value) return;
  button.disabled = true;
  button.querySelector('span').textContent = 'Submitting…';
  status.textContent = '';
  status.removeAttribute('data-error');
  const fields = [player, discord, birthdate, reason, strength, scenario];
  const periodValue = period.value;
  availability.disabled = true;
  fields.forEach(field => field.readOnly = true);
  try {
    const code = await submitApplication({
      player: player.value, discord: discord.value.trim(), birthdate: birthdate.value, period: periodValue,
      reason: reason.value, strength: strength.value, scenario: scenario.value
    });
    if (code) {
      const messages = {
        birthdate: 'Check your date of birth.',
        activation: 'Offset needs to activate this form before it can receive applications.',
        fields: 'Check both usernames, your activity period and your answers.',
        rate_limit: 'Too many applications were submitted recently. Please wait before trying again.',
        provider_blocked: 'The email service blocked this request.',
        provider_rejected: 'The email service declined this application.',
        verification: 'The email service requested additional verification.'
      };
      status.setAttribute('data-error', '');
      status.textContent = (messages[code] || 'The email service could not confirm submission.') +
        ' Your answers are still here. Reference: ' + code + '.';
      return;
    }
    application.reset();
    status.textContent = 'Thank you. Your application has been submitted for review.';
  } catch (error) {
    status.setAttribute('data-error', '');
    status.textContent = error.name === 'TimeoutError'
      ? 'The request timed out. Your answers are still here.'
      : 'Unable to reach the application service. Check your connection and try again. Your answers are still here.';
  } finally {
    fields.forEach(field => field.readOnly = false);
    button.disabled = false;
    availability.disabled = false;
    button.querySelector('span').textContent = 'Submit application';
  }
});
// Do not allow the browser to POST the form to the page before the handler is ready.
submitButton.disabled = false;
