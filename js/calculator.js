import $ from 'jquery/dist/jquery.min';
import Graph, {initialWindow, format} from './graph';
import Equation from './equation';
import {drawIllustrations, presets} from './view';

window.jQuery = $;
require('mathquill/build/mathquill.min');

const el = id => document.getElementById(id);
const canvas = el('canvas');
const graph = new Graph(canvas);
let equation, field, frame;
const boundsKeys = Object.keys(initialWindow);
const buttons = document.querySelectorAll('[data-preset]');

function render() {
  graph.drawGrid();
  if (equation) graph.drawCurve(equation);
  if (el('integral').checked) {
    const area = equation && graph.drawArea(equation, el('lBound').valueAsNumber, el('uBound').valueAsNumber, el('nRec').valueAsNumber);
    el('area').textContent = Number.isFinite(area) ? 'Area ≈ ' + format(area) : 'Check the function, bounds, and rectangle count.';
  }
  if (el('tracer').checked) {
    const x = graph.traceX, y = equation ? equation.value(x) : NaN;
    el('tCoordinate').textContent = '(' + format(x) + ', ' + format(y) + ')';
    const tangent = el('derivative').checked;
    if (equation) graph.drawTrace(equation, tangent);
    if (tangent) {
      const m = equation ? equation.slope(x) : NaN, b = y - m * x;
      el('tangent').textContent = Number.isFinite(b) ? 'y = ' + format(m) + 'x ' + (b < 0 ? '− ' : '+ ') + format(Math.abs(b)) : 'Tangent undefined';
    }
  }
}

function redraw() {
  if (!frame) frame = requestAnimationFrame(() => { frame = null; render(); });
}

function updateEquation(editor) {
  let message = '';
  try { equation = new Equation(editor); }
  catch (_) { equation = null; message = editor.latex() ? 'Check the expression and use x as the variable.' : 'Enter a function of x.'; }
  el('equation-error').textContent = message;
  el('equation-error').hidden = !message;
  el('plot-expression').textContent = equation ? 'f(x) = ' + equation.label : 'No function';
  buttons.forEach(b => b.setAttribute('aria-pressed', String(editor.latex() === presets[b.dataset.preset].latex)));
  redraw();
}

field = window.MathQuill.getInterface(2).MathField(el('math-field'), {
  autoCommands: 'pi sqrt',
  autoOperatorNames: 'sin cos tan sec csc cot arcsin arccos arctan sinh cosh tanh ln log abs exp',
  handlers: {edit: updateEquation, enter: editor => { updateEquation(editor); editor.blur(); }}
});
el('math-field').querySelector('textarea').setAttribute('aria-labelledby', 'equation-label');
document.querySelector('.equation-box').addEventListener('click', () => field.focus());
el('equation-label').addEventListener('click', () => field.focus());
el('plot').addEventListener('click', () => {
  updateEquation(field);
  if (equation) {
    canvas.focus({preventScroll: true});
    canvas.scrollIntoView({block: 'nearest'});
  } else field.focus();
});

function syncBounds() {
  boundsKeys.forEach(key => { el(key).value = Number(graph.bounds[key].toPrecision(10)); });
  el('settings-error').hidden = true;
  redraw();
}
function reset() {
  graph.bounds = Object.assign({}, initialWindow);
  graph.traceX = 0;
  el('coordinate').textContent = 'x: 0.00   y: 0.00';
  syncBounds();
}

buttons.forEach(button => button.addEventListener('click', () => {
  field.latex(presets[button.dataset.preset].latex);
  reset();
  canvas.scrollIntoView({block:'nearest', behavior: 'instant'});
}));
el('reset').addEventListener('click', reset);

function zoom(factor, x, y) {
  const b = graph.bounds;
  const w = (b.xMax - b.xMin) * factor, h = (b.yMax - b.yMin) * factor;
  if (w < 0.0001 || h < 0.0001 || w > 1e9 || h > 1e9) return;
  graph.bounds = {xMin: x + (b.xMin - x) * factor, xMax: x + (b.xMax - x) * factor,
    yMin: y + (b.yMin - y) * factor, yMax: y + (b.yMax - y) * factor};
  syncBounds();
}
function zoomCenter(factor) {
  const center = graph.point(graph.width / 2, graph.height / 2);
  zoom(factor, center.x, center.y);
}
el('zoom-in').addEventListener('click', () => zoomCenter(0.8));
el('zoom-out').addEventListener('click', () => zoomCenter(1.25));
function pointer(event) {
  const r = canvas.getBoundingClientRect();
  return graph.point(event.clientX - r.left, event.clientY - r.top);
}
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const p = pointer(event);
  zoom(Math.exp(Math.max(-0.4, Math.min(0.4, event.deltaY * 0.002))), p.x, p.y);
}, {passive:false});

function pan(dx, dy) {
  const b = graph.bounds;
  const x = dx / graph.width * (b.xMax - b.xMin), y = dy / graph.height * (b.yMax - b.yMin);
  graph.bounds = {xMin: b.xMin - x, xMax: b.xMax - x, yMin: b.yMin + y, yMax: b.yMax + y};
  syncBounds();
}
function inspect(event) {
  const p = pointer(event);
  el('coordinate').textContent = 'x: ' + p.x.toFixed(2) + '   y: ' + p.y.toFixed(2);
  if (el('tracer').checked) { graph.traceX = p.x; redraw(); }
}
const contacts = new Map();
function pinchGeometry() {
  const [first, second] = Array.from(contacts.values());
  return {clientX: (first.x + second.x) / 2, clientY: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y)};
}
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || contacts.size >= 2) return;
  canvas.setPointerCapture(event.pointerId);
  contacts.set(event.pointerId, {x: event.clientX, y: event.clientY});
  if (contacts.size === 1) inspect(event);
});
canvas.addEventListener('pointermove', event => {
  const previous = contacts.get(event.pointerId);
  if (!previous) {
    if (!contacts.size && event.pointerType === 'mouse') inspect(event);
    return;
  }
  const before = contacts.size === 2 && pinchGeometry();
  contacts.set(event.pointerId, {x: event.clientX, y: event.clientY});
  if (before) {
    const after = pinchGeometry();
    const center = pointer(before);
    if (before.distance && after.distance) zoom(before.distance / after.distance, center.x, center.y);
    pan(after.clientX - before.clientX, after.clientY - before.clientY);
  } else {
    pan(event.clientX - previous.x, event.clientY - previous.y);
    inspect(event);
  }
});
canvas.addEventListener('lostpointercapture', event => contacts.delete(event.pointerId));
canvas.addEventListener('keydown', event => {
  const move = {ArrowLeft:[36,0], ArrowRight:[-36,0], ArrowUp:[0,36], ArrowDown:[0,-36]};
  if (move[event.key]) pan(...move[event.key]);
  else if (['+', '='].includes(event.key)) zoomCenter(.8);
  else if (event.key === '-') zoomCenter(1.25);
  else return;
  event.preventDefault();
});

['tracer','derivative','integral'].forEach(id => el(id).addEventListener('change', () => {
  if (id === 'derivative' && el(id).checked) el('tracer').checked = true;
  if (!el('tracer').checked) el('derivative').checked = false;
  el('tCoordinate').hidden = !el('tracer').checked;
  el('tangent').hidden = !el('derivative').checked;
  el('area-controls').hidden = !el('integral').checked;
  redraw();
}));
['lBound','uBound','nRec'].forEach(id => el(id).addEventListener('input', redraw));

document.querySelector('.settings').addEventListener('change', () => {
  const next = {};
  boundsKeys.forEach(key => { next[key] = el(key).valueAsNumber; });
  const samples = el('numPoints').valueAsNumber;
  const tick = el('unitTicks').value ? el('unitTicks').valueAsNumber : 0;
  let error = '';
  if (!boundsKeys.every(key => Number.isFinite(next[key])) || next.xMin >= next.xMax || next.yMin >= next.yMax) error = 'Each maximum must be greater than its minimum.';
  else if (!Number.isInteger(samples) || samples < 2 || samples > 20000) error = 'Choose between 2 and 20,000 sample points.';
  else if (el('unitTicks').value && !(tick > 0)) error = 'Use positive tick spacing, or leave it empty for automatic spacing.';
  el('settings-error').textContent = error;
  el('settings-error').hidden = !error;
  if (error) return;
  graph.bounds = next;
  graph.samples = samples;
  graph.tick = tick;
  redraw();
});
const guide = el('guide');
el('guide-open').addEventListener('click', () => guide.showModal());
el('guide-close').addEventListener('click', () => guide.close());
guide.addEventListener('click', event => {
  const r = guide.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) guide.close();
});

drawIllustrations();
field.latex(presets.sine.latex);
reset();
new ResizeObserver(() => { graph.resize(); redraw(); }).observe(canvas);
document.fonts.ready.then(redraw);
