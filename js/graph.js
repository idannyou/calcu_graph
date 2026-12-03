export const initialWindow = {xMin: -6.5, xMax: 6.5, yMin: -2, yMax: 2};
export const format = n => Number.isFinite(n) ? String(Number(n.toPrecision(5))) : 'undefined';

function spacing(range, size) {
  const target = range / Math.max(2, size / 55);
  const power = Math.pow(10, Math.floor(Math.log10(target)));
  const fraction = target / power;
  return (fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10) * power;
}

export default class Graph {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bounds = Object.assign({}, initialWindow);
    this.samples = 1000;
    this.tick = 0;
    this.traceX = 0;
    this.resize();
  }

  resize() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  pixelX(x) { return (x - this.bounds.xMin) / (this.bounds.xMax - this.bounds.xMin) * this.width; }
  pixelY(y) { return (this.bounds.yMax - y) / (this.bounds.yMax - this.bounds.yMin) * this.height; }
  point(x, y) {
    const b = this.bounds;
    return {x: b.xMin + x / this.width * (b.xMax - b.xMin), y: b.yMax - y / this.height * (b.yMax - b.yMin)};
  }

  line(x1, y1, x2, y2, color, width = 1) {
    const c = this.ctx;
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  drawGrid() {
    const {ctx: c, width: w, height: h, bounds: b} = this;
    const axisX = this.pixelX(0), axisY = this.pixelY(0);
    const labelX = Math.min(w - 17, Math.max(28, axisX - 7));
    const labelY = Math.min(h - 5, Math.max(16, axisY + 15));
    c.clearRect(0, 0, w, h);
    c.font = '11px Geist, system-ui, sans-serif';
    const axis = (min, max, size, vertical) => {
      const step = this.tick || spacing(max - min, size);
      const minor = step / 4;
      const labelEvery = Math.max(1, Math.ceil(30 / (step * size / (max - min))));
      const first = Math.ceil(min / minor);
      const last = Math.floor(max / minor);
      if (last - first > 2000 || !Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return;
      for (let i = first; i <= last; i++) {
        const value = i * minor;
        const pos = vertical ? this.pixelX(value) : this.pixelY(value);
        const major = i % 4 === 0;
        const color = major ? '#dfdce9' : '#eeecf4';
        if (vertical) this.line(pos, 0, pos, h, color, major ? 1 : 0.7);
        else this.line(0, pos, w, pos, color, major ? 1 : 0.7);
        if (!major || i === 0 || i % (4 * labelEvery) !== 0 || pos < 14 || pos > size - 16) continue;
        c.fillStyle = '#797486';
        c.textAlign = vertical ? 'center' : 'right';
        c.fillText(format(value).replace('-', '−'), vertical ? pos : labelX, vertical ? labelY : pos + 4);
      }
    };
    axis(b.xMin, b.xMax, w, true);
    axis(b.yMin, b.yMax, h, false);
    const ink = '#898393';
    this.line(0, axisY, w, axisY, ink);
    this.line(axisX, 0, axisX, h, ink);
    c.fillStyle = ink;
    c.font = 'italic 14px Georgia, serif';
    c.textAlign = 'right';
    if (axisY > 14 && axisY < h) {
      c.fillText('x', w - 9, axisY - 8);
      this.line(w - 6, axisY - 3, w - 1, axisY, ink);
      this.line(w - 6, axisY + 3, w - 1, axisY, ink);
    }
    if (axisX >= 0 && axisX < w - 12) {
      c.fillText('y', axisX + 14, 14);
      this.line(axisX - 3, 6, axisX, 1, ink);
      this.line(axisX + 3, 6, axisX, 1, ink);
    }
    c.font = '11px Geist, system-ui, sans-serif';
    c.fillText('0', axisX - 6, axisY + 15);
  }

  drawCurve(eq) {
    const {ctx: c, width: w, height: h} = this;
    const baseline = Math.max(-1, Math.min(h + 1, this.pixelY(0)));
    let path, firstX, lastX, previous;
    const finish = () => {
      if (!path) return;
      c.lineWidth = 2.8;
      c.strokeStyle = '#7950cb';
      c.stroke(path);
      path.lineTo(lastX, baseline);
      path.lineTo(firstX, baseline);
      path.closePath();
      c.fillStyle = 'rgba(141, 100, 209, .075)';
      c.fill(path);
      path = null;
    };
    for (let i = 0; i <= this.samples; i++) {
      const px = i * w / this.samples;
      const x = this.point(px, 0).x;
      const py = this.pixelY(eq.value(x));
      if (!Number.isFinite(py) || py < -h * 3 || py > h * 4) { finish(); continue; }
      if (path && Math.abs(previous - py) > h) {
        const midpointY = this.pixelY(eq.value(x - (this.bounds.xMax - this.bounds.xMin) / this.samples / 2));
        if (!Number.isFinite(midpointY) || Math.abs(midpointY - (previous + py) / 2) > h / 2) finish();
      }
      if (!path) { path = new Path2D(); path.moveTo(px, py); firstX = px; }
      else path.lineTo(px, py);
      previous = py;
      lastX = px;
    }
    finish();
  }

  drawArea(eq, start, end, count) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !Number.isInteger(count) || count < 1 || count > 10000) return NaN;
    let total = 0;
    const dx = (end - start) / count;
    this.ctx.fillStyle = '#9462d83d';
    const base = this.pixelY(0);
    for (let i = 0; i < count; i++) {
      const x = start + i * dx;
      const y = eq.value(x);
      if (!Number.isFinite(y)) return NaN;
      const px = this.pixelX(x), py = this.pixelY(y);
      this.ctx.fillRect(px, py, this.pixelX(x + dx) - px, base - py);
      total += Math.abs(y * dx);
    }
    return total;
  }

  drawTrace(eq, tangent) {
    const x = this.traceX, y = eq.value(x);
    if (!Number.isFinite(y)) return;
    const c = this.ctx;
    if (tangent) {
      const m = eq.slope(x);
      if (Number.isFinite(m)) {
        c.setLineDash([6, 4]);
        this.line(0, this.pixelY(y + m * (this.bounds.xMin - x)), this.width, this.pixelY(y + m * (this.bounds.xMax - x)), '#b1742d', 2);
        c.setLineDash([]);
      }
    }
    c.beginPath();
    c.arc(this.pixelX(x), this.pixelY(y), 5, 0, Math.PI * 2);
    c.fillStyle = '#7950cb';
    c.fill();
    c.strokeStyle = 'white';
    c.lineWidth = 2;
    c.stroke();
  }
}
