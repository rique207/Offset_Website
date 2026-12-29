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
    if (nav.classList.contains('open') === open) return;
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  menu.addEventListener('click', () => {
    const opening = !nav.classList.contains('open');
    setOpen(opening);
    if (opening) {
      alignLine();
      const active = nav.querySelector('[aria-current]');
      active.focus({ preventScroll: true });
      nav.scrollTop = active.offsetTop - (nav.clientHeight - active.offsetHeight) / 2;
    }
  });
  mobile.addEventListener('change', () => setOpen(false));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && (!nav.contains(event.target) || event.target.closest('a'))) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setOpen(false);
      menu.focus();
    } else if (nav.classList.contains('open') && nav.contains(event.target) &&
               ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const index = links.indexOf(event.target);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1
        : (index + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links[next].focus();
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
    if (!active || (mobile.matches && !nav.classList.contains('open'))) return;
    line.style.transform = mobile.matches
      ? 'translate(' + (active.offsetLeft + active.offsetWidth) + 'px,' + (active.offsetTop + active.offsetHeight / 2) + 'px)'
      : 'translateX(' + (active.offsetLeft + active.offsetWidth / 2) + 'px)';
  }
  const layout = new ResizeObserver(alignLine);
  for (const element of [nav, ...links]) layout.observe(element);
  let current = -1;
  let pending = false;
  let destination = null;
  let settleTimer;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function select(index) {
    if (index === current) return;
    current = index;
    links.forEach((link, i) => i === index ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
    alignLine();
  }
  function updateTitle() {
    const title = 'Offset - ' + links[current].textContent.trim();
    if (document.title !== title) document.title = title;
  }
  function trackSection() {
    pending = false;
    const remaining = document.documentElement.scrollHeight - scrollY - innerHeight;
    bar.classList.toggle('scrolled', scrollY > 8);
    back.hidden = scrollY < innerHeight * .66 || remaining <= 145;
    // During a link jump the indicator already points to the destination.
    if (destination) return;
    const threshold = bar.offsetHeight + innerHeight * .25;
    const index = remaining <= 2 ? links.length - 1 :
      sections.findLastIndex(section => section.getBoundingClientRect().top <= threshold);
    if (index >= 0 && current !== index) {
      select(index);
      updateTitle();
    }
  }
  function schedule() {
    if (!pending) requestAnimationFrame(trackSection);
    pending = true;
  }
  function interrupt() {
    if (!destination) return;
    destination = null;
    clearTimeout(settleTimer);
    trackSection();
    updateTitle();
  }
  async function settle(jump) {
    if (destination !== jump) return;
    if (Math.abs(scrollY - jump.top) > 2 && performance.now() < jump.deadline) {
      waitForRest();
      return;
    }
    // A short scroll can finish before the line reaches its new position.
    if (!mobile.matches) await Promise.allSettled(line.getAnimations().map(animation => animation.finished));
    if (destination !== jump) return;
    destination = null;
    if (Math.abs(scrollY - jump.top) > 2) trackSection();
    updateTitle();
  }
  function waitForRest() {
    clearTimeout(settleTimer);
    const jump = destination;
    settleTimer = setTimeout(() => settle(jump), 120);
  }
  function navigate(event) {
    const anchor = event.target.closest('a[href]');
    if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || anchor.target ||
        anchor.origin !== location.origin || anchor.pathname !== location.pathname) return;
    const index = links.findIndex(link => link.hash === anchor.hash);
    if (index < 0) return;
    event.preventDefault();
    const section = sections[index];
    const max = document.documentElement.scrollHeight - innerHeight;
    const top = Math.round(Math.max(0, Math.min(max, section.getBoundingClientRect().top + scrollY - bar.offsetHeight)));
    const distance = top - scrollY;
    if (location.hash !== anchor.hash) history.pushState(null, '', anchor.hash);
    const jump = {top, deadline: performance.now() + 1600};
    clearTimeout(settleTimer);
    destination = jump;
    select(index);
    if (!section.hasAttribute('tabindex')) section.tabIndex = -1;
    section.focus({preventScroll:true});
    const smooth = !reduced.matches && Math.abs(distance) > 1;
    // Skip distant content in one step and let the browser animate just the arrival.
    if (smooth && Math.abs(distance) > innerHeight * .85) {
      const travel = Math.min(160, innerHeight * .2);
      window.scrollTo({top:top - Math.sign(distance) * travel, behavior:'instant'});
    }
    window.scrollTo({top, behavior:smooth ? 'smooth' : 'instant'});
    if (smooth) {
      if ('onscrollend' in window) settleTimer = setTimeout(() => settle(jump), 1650);
      else waitForRest();
    }
    else settle(jump);
  }
  document.addEventListener('click', navigate);
  addEventListener('scroll', () => {
    if (destination && !('onscrollend' in window)) waitForRest();
    schedule();
  }, {passive:true});
  addEventListener('scrollend', () => {
    if (destination && Math.abs(scrollY - destination.top) <= 2) {
      clearTimeout(settleTimer);
      settle(destination);
    }
  });
  for (const type of ['wheel','touchstart','popstate','hashchange']) {
    addEventListener(type, interrupt, {passive:true});
  }
  addEventListener('keydown', event => {
    if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)) interrupt();
  });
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
    profile.querySelector('.profile-card').scrollTop = 0;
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
const time = new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit', second: '2-digit'});
const metric = n => n >= 10000 ? compact.format(n) : exact.format(n);
function showGames(games) {
  const catalog = $('#catalog');
  if (!games.length) {
    $('#games-description').textContent = 'No public games yet. Follow Offset on Roblox to hear about our next release.';
  }
  $('.games-empty').hidden = games.length > 0;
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
    label.append('Play on Roblox', $('#games a .icon').cloneNode(true));
    link.append(image, title, stats, label);
    return link;
  });
  catalog.replaceChildren(...cards);
}

function dashboard() {
  const status = $('#status');
  const interval = 30_000;
  let timer;
  let updated = 0;
  let nextAttempt = 0;
  let loading = false;
  let lastCatalog = '';

  function schedule() {
    clearTimeout(timer);
    if (!document.hidden && !loading) {
      timer = setTimeout(refresh, Math.max(0, nextAttempt - Date.now()));
    }
  }
  async function refresh() {
    if (loading || document.hidden) return;
    loading = true;
    nextAttempt = Date.now() + interval;
    try {
      const response = await fetch('/api/stats', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error('Statistics unavailable');
      const data = await response.json();
      if (!Array.isArray(data.games) || !Number.isFinite(data.updated)) throw new Error('Missing data');
      for (const id of ['visits','players','members','experiences']) {
        const field = $('#' + id);
        const value = metric(data[id]);
        if (field.textContent !== value) field.textContent = value;
        field.title = exact.format(data[id]);
      }
      const catalog = JSON.stringify(data.games);
      if (catalog !== lastCatalog) {
        showGames(data.games);
        const primary = $('.intro .actions a');
        primary.hash = data.games.length ? 'games' : 'team';
        primary.firstChild.textContent = data.games.length ? 'Our games ' : 'Meet the team ';
        lastCatalog = catalog;
      }
      updated = data.updated;
      status.dataset.live = String(!data.stale);
      status.textContent = (data.stale ? 'Last available ' : 'Updated ') + time.format(updated) + ' · Roblox';
    } catch {
      status.dataset.live = 'false';
      if (!updated) {
        status.textContent = 'Roblox data unavailable';
        $('#games-description').textContent = 'We couldn’t load the games. We’ll check again automatically.';
      } else {
        status.textContent = 'Offline · Last update ' + time.format(updated);
      }
    } finally {
      loading = false;
      schedule();
    }
  }
  document.addEventListener('visibilitychange', schedule);
  schedule();
}

navigation();
roster();
dashboard();

const application = $('#application');
const submissionStatus = application.querySelector('output');
const submitButton = application.querySelector('button[type="submit"]');
const { position, portfolio, scenario, project } = application.elements;
function updatePosition() {
  const developer = position.value === 'Developer';
  for (const [field, enabled] of [[portfolio, developer], [project, developer], [scenario, !developer]]) {
    field.closest('label').hidden = !enabled;
    field.required = enabled;
    field.disabled = !enabled;
  }
}
application.querySelector('.roles').addEventListener('change', updatePosition);
window.addEventListener('pageshow', updatePosition);
updatePosition();

// Keep the menu interactive even on a slow connection to the form modules.
let loadingForm = false;
async function prepareApplication() {
  if (loadingForm) return;
  loadingForm = true;
  try {
    const [helpers, data] = await Promise.all([import('./apply.js'), import('./locations.js')]);
    connectApplication(helpers, data.locations);
    formObserver.disconnect();
    application.removeEventListener('focusin', prepareApplication);
  } catch {
    loadingForm = false;
    submissionStatus.dataset.error = '';
    submissionStatus.textContent = 'The form could not load. Check your connection and reload the page.';
  }
}
const formObserver = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) prepareApplication();
}, {rootMargin:'700px 0px'});
formObserver.observe(application);
application.addEventListener('focusin', prepareApplication);

function connectApplication({ageOn, localDate, submitApplication, validPortfolio, zoneOffset}, locations) {
  const { birthdate, country, timezone } = application.elements;
  country.append(...Object.entries(locations).map(([code, place]) => new Option(place.name, code)));
  country.disabled = false;

  function updateTimeZones() {
    const zones = locations[country.value]?.zones ?? [];
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const prompt = new Option(zones.length ? 'Select your time zone' : 'Select a country first', '');
    prompt.disabled = true;
    timezone.replaceChildren(prompt);
    for (const zone of zones) {
      const city = zone.split('/').pop().replaceAll('_', ' ');
      const offset = zoneOffset(zone);
      timezone.add(new Option(offset ? city + ' (' + offset + ')' : city, zone));
    }
    timezone.disabled = !zones.length;
    timezone.value = zones.length === 1 ? zones[0] : zones.includes(deviceZone) ? deviceZone : '';
  }
  country.addEventListener('change', updateTimeZones);
  updateTimeZones();
  function updateAge() {
    birthdate.max = localDate();
    const age = ageOn(birthdate.value, birthdate.max);
    $('#age-preview').textContent = age === null ? '—' : age + (age === 1 ? ' year' : ' years');
    birthdate.setCustomValidity(birthdate.value && age === null ? 'Choose a valid date of birth that is not in the future.' : '');
  }
  updateAge();
  application.querySelectorAll('textarea').forEach(countAnswer);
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
    updatePosition();
    updateTimeZones();
    application.querySelectorAll('textarea').forEach(countAnswer);
  }));
  application.addEventListener('submit', async event => {
    event.preventDefault();
    updateAge();
    if (!birthdate.reportValidity()) return;
    const { player, discord, reason, strength } = application.elements;
    const developer = position.value === 'Developer';
    if (developer && !validPortfolio(portfolio.value.trim())) {
      portfolio.setCustomValidity('Enter a portfolio link starting with https:// or http://.');
      portfolio.reportValidity();
      return;
    }
    if (!/^@?[a-zA-Z0-9_.]{2,32}$/.test(discord.value.trim())) {
      discord.setCustomValidity('Enter your Discord username, with or without @. Use letters, numbers, periods or underscores.');
      discord.reportValidity();
      return;
    }
    for (const field of [reason, strength, developer ? project : scenario]) {
      if (!field.value.trim()) {
        field.setCustomValidity('Please write a response.');
        field.reportValidity();
        return;
      }
    }
    const button = submitButton;
    const status = submissionStatus;
    const groups = application.querySelectorAll('fieldset');
    if (button.disabled || application.elements._honey.value) return;
    button.disabled = true;
    button.querySelector('span').textContent = 'Submitting…';
    status.textContent = '';
    status.removeAttribute('data-error');
    const values = Object.fromEntries(new FormData(application));
    values.discord = discord.value.trim();
    if (developer) values.portfolio = portfolio.value.trim();
    const fields = [player, discord, birthdate, reason, strength, scenario, portfolio, project];
    groups.forEach(group => group.disabled = true);
    country.disabled = timezone.disabled = true;
    fields.forEach(field => field.readOnly = true);
    try {
      const code = await submitApplication(values);
      if (code) {
        const messages = {
          position: 'Choose Staff or Developer.',
          portfolio: 'Enter a portfolio link starting with https:// or http://.',
          birthdate: 'Check your date of birth.',
          location: 'Choose your country and a matching time zone.',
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
      groups.forEach(group => group.disabled = false);
      country.disabled = false;
      timezone.disabled = !country.value;
      button.querySelector('span').textContent = 'Submit application';
    }
  });
  // Do not allow the browser to POST the form to the page before the handler is ready.
  submitButton.disabled = false;
}

// Only pointer-driven desktops need a live model. The same pose is already in the page.
const stage = $('.emblem');
const pointer = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 54.01rem)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const constrained = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType) ||
  navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
if (!constrained && pointer.matches && !motion.matches) {
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    view.disconnect();
    const load = () => {
      if (pointer.matches && !motion.matches) import('./emblem.js').catch(() => {});
    };
    if ('requestIdleCallback' in window) requestIdleCallback(load, {timeout: 2000});
    else setTimeout(load, 180);
  });
  view.observe(stage);
}
