// Pure layout: turns a year of punches into positions on a paper strip.
// No DOM and no audio here, so it can be tested in Node.

export const ROWS = 24;
export const DAY = 40; // paper given to every day, busy or not
export const PUNCH = 36; // extra paper for each hole, so none overlap
export const SPEED = 240; // strip units per second when the motor runs

const MS_DAY = 86_400_000;
const PENTATONIC = [0, 2, 4, 7, 9];
const LOWEST_NOTE = 45; // A2, sounded by midnight

/** The hour of the day picks the tine: midnight is the lowest, 11 pm the highest. */
export const noteForRow = (row) => LOWEST_NOTE + 12 * Math.floor(row / 5) + PENTATONIC[row % 5];

export function layoutStrip({ year, punches }) {
  const byDate = Map.groupBy(punches, (p) => p.date);
  const days = [];
  const holes = [];
  let x = 0;

  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += MS_DAY) {
    const date = new Date(t).toISOString().slice(0, 10);
    const today = byDate.get(date) ?? [];
    const day = { date, index: days.length, x, width: DAY + PUNCH * today.length, count: today.length };
    today.forEach((punch, i) => {
      holes.push({ ...punch, row: Number(punch.time.slice(0, 2)), x: x + DAY / 2 + PUNCH * (i + 0.5) });
    });
    days.push(day);
    x += day.width;
  }
  return { days, holes, length: x };
}

/** Index of the last item whose x is at or before the position; 0 at the least. */
export function indexAt(items, x) {
  let low = 0;
  let high = items.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (items[mid].x <= x) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** Holes the comb passes when the strip moves from one position to another, in the order heard. */
export function holesBetween(holes, from, to) {
  if (to >= from) return holes.filter((h) => h.x > from && h.x <= to);
  return holes.filter((h) => h.x > to && h.x <= from).reverse();
}

/** The longest unbroken run of days with no holes. */
export function longestRest(days) {
  let best = [];
  let run = [];
  for (const day of days) {
    run = day.count ? [] : [...run, day];
    if (run.length > best.length) best = run;
  }
  return { days: best.length, from: best[0], to: best.at(-1), seconds: (best.length * DAY) / SPEED };
}
