import { layoutStrip, holesBetween, indexAt, longestRest, ROWS, SPEED } from './strip.js';
import { MusicBoxSound } from './sound.js';
import { drawRibbon, drawStrip, fitCanvas } from './draw.js';
import { fingerprint, readSeal } from './seal.js';

const UNITS_PER_TURN = 480; // strip pulled through by one turn of the crank
const KIND = { commit: 'Commit', pr: 'Pull request', release: 'Release', fork: 'Fork' };
const $ = (id) => document.getElementById(id);
const longDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const yearBytes = await fetch('data/year.json').then((r) => r.arrayBuffer());
const year = JSON.parse(new TextDecoder().decode(yearBytes));
const strip = layoutStrip(year);
const sections = [...document.querySelectorAll('[data-section]')].map((el) => ({
  el, name: el.querySelector('h3').textContent, x: strip.days.find((d) => d.date === el.dataset.section).x,
}));

const sound = new MusicBoxSound();
const tremble = new Float64Array(ROWS).fill(-Infinity);
let position = 0;
let playing = false;
let lastFrame = 0;
let stripView;
let ribbonView;
let queued = false;
let shownDay = -1;

// --- moving the paper -------------------------------------------------------

/** Pull the paper to a new place, plucking every hole that passes the comb. */
function pullTo(next) {
  next = clamp(next, 0, strip.length);
  const passed = holesBetween(strip.holes, position, next);
  for (const hole of passed) {
    sound.pluck(hole);
    tremble[hole.row] = performance.now();
  }
  position = next;
  if (passed.length) showHole(passed.at(-1));
  else showDay();
  redraw();
}

/** Lift the paper and set it down somewhere else, in silence. */
function jumpTo(next) {
  position = clamp(next, 0, strip.length);
  shownDay = -1;
  showDay();
  redraw();
}

function setPlaying(on) {
  if (on && position >= strip.length) jumpTo(0);
  playing = on;
  lastFrame = 0;
  $('play').textContent = on ? 'Stop' : 'Play the year';
  // Announce single steps, not a stream of notes.
  $('readout').setAttribute('aria-live', on ? 'off' : 'polite');
  redraw();
}

function redraw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

function frame(now) {
  queued = false;
  if (playing) {
    const elapsed = lastFrame ? Math.min(now - lastFrame, 50) : 0;
    lastFrame = now;
    pullTo(position + (elapsed / 1000) * SPEED);
    if (position >= strip.length) setPlaying(false);
  }
  drawStrip(stripView, { strip, position, sections, tremble, now: performance.now() });
  drawRibbon(ribbonView, { strip, position, view: stripView.width });
  $('crank-arm').style.transform = `rotate(${(position / UNITS_PER_TURN) * 360}deg)`;
  if (playing || performance.now() - Math.max(...tremble) < 700) redraw();
}

// --- what's under the comb --------------------------------------------------

const currentDay = () => strip.days[indexAt(strip.days, position)];

function announce(when, what, url) {
  $('when').textContent = when;
  $('what').replaceChildren(url ? link(what, url) : what);
  const day = currentDay();
  $('strip').setAttribute('aria-valuenow', day.index + 1);
  $('strip').setAttribute('aria-valuetext', `${longDate(day.date)}, ${day.count || 'no'} hole${day.count === 1 ? '' : 's'}`);
}

function showHole(hole) {
  shownDay = currentDay().index;
  announce(`${longDate(hole.date)}, ${hole.time}`, `${KIND[hole.kind]} in ${hole.repo}: ${hole.title}`, hole.url);
}

function showDay() {
  const day = currentDay();
  if (day.index === shownDay) return;
  shownDay = day.index;
  if (day.count) return announce(longDate(day.date), `${day.count} hole${day.count === 1 ? '' : 's'}`);
  let blank = 1;
  while (strip.days[day.index - blank]?.count === 0) blank++;
  announce(longDate(day.date), blank === 1 ? 'Blank paper' : `Blank paper, day ${blank}`);
}

function link(text, href) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  return a;
}

// --- hands on the machine ---------------------------------------------------

$('play').addEventListener('click', () => {
  sound.wake();
  setPlaying(!playing);
});

/** Calls move(event, previousEvent) while a pointer drags the element. */
function onDrag(el, start, move) {
  let previous = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId);
    sound.wake();
    setPlaying(false);
    previous = e;
    start?.(e);
  });
  el.addEventListener('pointermove', (e) => {
    if (!previous) return;
    move(e, previous);
    previous = e;
  });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, () => (previous = null));
}

onDrag($('strip'), null, (e, before) => pullTo(position - (e.clientX - before.clientX)));

onDrag($('crank'), null, (e, before) => {
  const box = $('crank').getBoundingClientRect();
  const angle = (p) => Math.atan2(p.clientY - box.top - box.height / 2, p.clientX - box.left - box.width / 2);
  let turn = angle(e) - angle(before);
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  pullTo(position + (turn / (2 * Math.PI)) * UNITS_PER_TURN);
});

const seekRibbon = (e) => {
  const box = $('ribbon').getBoundingClientRect();
  jumpTo(((e.clientX - box.left) / box.width) * strip.length);
};
onDrag($('ribbon'), seekRibbon, seekRibbon);

$('strip').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30, Home: -366, End: 366 }[e.key];
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    $('play').click();
  } else if (step) {
    e.preventDefault();
    sound.wake();
    setPlaying(false);
    const target = strip.days[clamp(currentDay().index + step, 0, strip.days.length - 1)].x;
    if (Math.abs(step) === 1) pullTo(target);
    else jumpTo(target);
  }
});

for (const { el, x } of sections) {
  el.querySelector('button').addEventListener('click', () => {
    sound.wake();
    jumpTo(x);
    setPlaying(true);
    $('machine').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}

// --- the written parts ------------------------------------------------------

function writeCounts() {
  const punched = strip.days.filter((d) => d.count).length;
  const rest = longestRest(strip.days);
  const values = {
    punched, blank: strip.days.length - punched, holes: strip.holes.length,
    restDays: rest.days, restSeconds: Math.round(rest.seconds),
  };
  for (const el of document.querySelectorAll('[data-count]')) el.textContent = values[el.dataset.count];
}

function writeList() {
  for (const [date, holes] of Map.groupBy(strip.holes, (h) => h.date)) {
    const heading = document.createElement('h3');
    heading.textContent = longDate(date);
    const list = document.createElement('ul');
    for (const hole of holes) {
      const item = document.createElement('li');
      item.append(`${hole.time}  ${KIND[hole.kind]} in ${hole.repo}: `, link(hole.title, hole.url));
      list.append(item);
    }
    $('list').append(heading, list);
  }
}

async function setUpSeal() {
  const hash = await fingerprint(yearBytes);
  $('hash').textContent = hash;
  const seal = await fetch('data/seal.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!seal) {
    $('seal-state').textContent = 'This strip has not been sealed yet.';
    return;
  }
  $('seal-state').replaceChildren(
    'Its fingerprint is in ',
    link('this Solana devnet transaction', `https://explorer.solana.com/tx/${seal.signature}?cluster=${seal.cluster}`),
    '.',
  );
  $('check').hidden = false;
  $('check').addEventListener('click', async () => {
    $('check').disabled = true;
    $('verdict').textContent = 'Asking Solana…';
    try {
      const found = await readSeal(seal);
      if (!found) $('verdict').textContent = "Devnet no longer has this transaction, so the seal can't be checked.";
      else if (found.hash !== hash) $('verdict').textContent = 'Broken: this strip is not the one that was sealed.';
      else {
        const when = new Date(found.blockTime * 1000).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' });
        $('verdict').textContent = `Intact. The strip you just played is the one sealed on ${when}.`;
      }
    } catch (error) {
      $('verdict').textContent = `Couldn't reach Solana (${error.message}). Try again in a moment.`;
    }
    $('check').disabled = false;
  });
}

/** A link ending in #2026-12-29 opens the strip at that day. */
function openLinkedDay() {
  jumpTo(strip.days.find((d) => d.date === location.hash.slice(1))?.x ?? 0);
}

function resize() {
  stripView = fitCanvas($('strip'));
  ribbonView = fitCanvas($('ribbon'));
  redraw();
}

writeCounts();
writeList();
$('strip').setAttribute('aria-valuemax', strip.days.length);
resize();
openLinkedDay();
addEventListener('hashchange', openLinkedDay);
new ResizeObserver(resize).observe($('strip'));
document.fonts.ready.then(redraw);
$('play').disabled = false;
setUpSeal();
