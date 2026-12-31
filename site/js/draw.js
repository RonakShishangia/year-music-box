// Canvas drawing: the strip under the comb, and the whole year as one ribbon.
import { ROWS, indexAt } from './strip.js';

const COLOR = {
  cloth: '#b92b1b', well: '#6d130a', paper: '#f3f5f1', rule: '#cfdad3', weekRule: '#8fb0a1',
  print: '#2f5a4a', steel: '#c3cad0', steelDark: '#7f8a93', steelLight: '#eef1f3',
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEAD = 34; // paper above the first row, where dates are printed
const FOOT = 34; // paper below the last row, where the section names are printed

export function fitCanvas(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

/** Where the comb stands across the canvas. Strip units are CSS pixels. */
export const combX = (width) => Math.round(Math.min(width * 0.34, 420));

function punchShape(ctx, kind, x, y, r) {
  ctx.beginPath();
  if (kind === 'release') ctx.roundRect(x - r, y - r, r * 5, r * 2, r);
  else if (kind === 'pr') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else ctx.arc(x, y, kind === 'fork' ? r * 0.5 : r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStrip({ ctx, width, height }, { strip, position, sections, tremble, now }) {
  const pitch = (height - HEAD - FOOT) / ROWS;
  const rowY = (row) => HEAD + (ROWS - 1 - row + 0.5) * pitch;
  const comb = combX(width);
  const left = position - comb;
  const { days, holes, length } = strip;

  ctx.fillStyle = COLOR.well;
  ctx.fillRect(0, 0, width, height);
  const paperStart = Math.max(0, -left);
  const paperEnd = Math.min(width, length - left);
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(paperStart, 0, paperEnd - paperStart, height);

  ctx.lineWidth = 1;
  ctx.strokeStyle = COLOR.rule;
  ctx.beginPath();
  for (let row = 0; row < ROWS; row++) {
    const y = Math.round(rowY(row)) + 0.5;
    ctx.moveTo(paperStart, y);
    ctx.lineTo(paperEnd, y);
  }
  ctx.stroke();

  ctx.textBaseline = 'middle';
  for (let i = indexAt(days, left - 400); i < days.length && days[i].x < left + width; i++) {
    const day = days[i];
    const x = Math.round(day.x - left) + 0.5;
    const [, month, date] = day.date.split('-').map(Number);
    ctx.strokeStyle = date === 1 ? COLOR.print : i % 7 === 0 ? COLOR.weekRule : COLOR.rule;
    ctx.beginPath();
    ctx.moveTo(x, date === 1 ? 0 : HEAD - 6);
    ctx.lineTo(x, height - FOOT + 6);
    ctx.stroke();
    ctx.fillStyle = COLOR.print;
    if (date === 1) {
      ctx.font = '700 15px Besley, serif';
      ctx.fillText(MONTHS[month - 1], x + 8, HEAD / 2);
    } else if (day.count || (date % 5 === 0 && date < 30)) {
      ctx.font = `${day.count ? 700 : 400} 12px "Schibsted Grotesk", sans-serif`;
      // Early in the month the printed month name needs the room.
      if (date > 3 || day.count) ctx.fillText(date, x + (date < 4 ? 60 : 6), HEAD / 2);
    }
  }

  ctx.fillStyle = COLOR.print;
  ctx.font = '700 15px Besley, serif';
  for (const section of sections) {
    const x = section.x - left;
    if (x > -300 && x < width) ctx.fillText(section.name, x + 8, height - FOOT / 2);
  }

  ctx.fillStyle = COLOR.cloth;
  const r = Math.min(6.5, pitch * 0.46);
  for (let i = indexAt(holes, left - 60); i < holes.length && holes[i].x < left + width + 20; i++) {
    punchShape(ctx, holes[i].kind, holes[i].x - left, rowY(holes[i].row), r);
  }

  drawComb(ctx, { comb, height, pitch, rowY, tremble, now });
}

function drawComb(ctx, { comb, height, pitch, rowY, tremble, now }) {
  const reach = Math.min(92, comb * 0.5);
  const body = Math.min(34, comb * 0.2);
  const root = comb - reach;
  for (let row = 0; row < ROWS; row++) {
    const age = (now - tremble[row]) / 1000;
    const bend = age < 0.7 ? Math.sin(age * 95) * 4 * Math.exp(-age * 7) : 0;
    const y = rowY(row);
    const half = pitch * 0.27;
    ctx.fillStyle = age < 0.18 ? COLOR.steelLight : COLOR.steel;
    ctx.beginPath();
    ctx.moveTo(root, y - half);
    ctx.quadraticCurveTo(comb - reach * 0.4, y - half, comb, y - half * 0.7 + bend);
    ctx.lineTo(comb, y + half * 0.7 + bend);
    ctx.quadraticCurveTo(comb - reach * 0.4, y + half, root, y + half);
    ctx.fill();
    ctx.fillStyle = COLOR.steelDark;
    ctx.fillRect(root, y + half - 1, reach * 0.55, 1);
  }
  ctx.fillStyle = COLOR.steel;
  ctx.fillRect(root - body, 0, body, height);
  ctx.fillStyle = COLOR.steelLight;
  ctx.fillRect(root - body, 0, 2, height);
  ctx.fillStyle = COLOR.steelDark;
  ctx.fillRect(root - 2, 0, 2, height);
  for (const y of [HEAD / 2, height - FOOT / 2]) {
    ctx.beginPath();
    ctx.arc(root - body / 2, y, Math.min(7, body * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawRibbon({ ctx, width, height }, { strip, position, view }) {
  const scale = width / strip.length;
  const paper = height - 22;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(0, 0, width, paper);
  ctx.fillStyle = COLOR.cloth;
  for (const hole of strip.holes) {
    ctx.fillRect(hole.x * scale, 4 + ((ROWS - 1 - hole.row) / ROWS) * (paper - 8), 2, 2.5);
  }
  ctx.font = '500 12px "Schibsted Grotesk", sans-serif';
  ctx.textBaseline = 'alphabetic';
  let freeFrom = 0;
  for (const day of strip.days) {
    if (!day.date.endsWith('-01')) continue;
    const x = day.x * scale;
    const label = MONTHS[Number(day.date.slice(5, 7)) - 1].slice(0, 3);
    ctx.fillStyle = COLOR.rule;
    ctx.fillRect(x, 0, 1, paper);
    if (x < freeFrom) continue;
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x, height - 5);
    freeFrom = x + ctx.measureText(label).width + 6;
  }
  ctx.strokeStyle = COLOR.well;
  ctx.lineWidth = 2;
  const from = Math.max(1, (position - combX(view)) * scale);
  const to = Math.min(width - 1, (position - combX(view) + view) * scale);
  ctx.strokeRect(from, 1, to - from, paper - 2);
  ctx.fillStyle = COLOR.well;
  ctx.fillRect(Math.min(width - 2, position * scale - 1), 0, 2, paper);
}
