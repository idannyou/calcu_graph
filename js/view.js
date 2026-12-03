export const presets = {
  sine: {latex: '\\sin\\left(x\\right)', curve: x => Math.sin(x * 3.5) * 0.62},
  quadratic: {latex: 'x^2', curve: x => 1.5 * x * x - 0.65},
  cubic: {latex: 'x^3', curve: x => x * x * x * 1.1},
  absolute: {latex: '\\left|x\\right|', curve: x => Math.abs(x) * 1.4 - 0.64}
};

function context(canvas, width, height) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const c = canvas.getContext('2d');
  c.scale(ratio, ratio);
  return c;
}

function drawSurface() {
  const c = context(document.querySelector('#surface'), 340, 115);
  for (let x = 2; x < 340; x += 9) {
    for (let y = 4; y < 115; y += 9) {
      c.fillStyle = '#dbd7e6';
      c.fillRect(x, y, 1, 1);
    }
  }
  const project = (x, y) => {
    const z = 0.98 * Math.exp(-2.8 * (Math.pow(x + 0.75, 2) + Math.pow(y - 0.3, 2)))
      + 0.76 * Math.exp(-2.6 * (Math.pow(x - 0.84, 2) + Math.pow(y + 0.26, 2)))
      - 0.27 * Math.exp(-3 * (x * x + y * y));
    return [170 + x * 58 + y * 30, 66 + x * 4 + y * 18 - z * 54, z];
  };
  const nx = 34, ny = 17;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = -1.9 + 3.8 * i / nx, y = -1 + 2 * j / ny;
      const dx = 3.8 / nx, dy = 2 / ny;
      const a = project(x, y), b = project(x + dx, y), d = project(x, y + dy);
      const p = project(x + dx, y + dy);
      c.beginPath();
      c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(p[0], p[1]); c.lineTo(d[0], d[1]); c.closePath();
      const shade = Math.min(1, Math.max(0, 0.20 + a[2] * 0.43 + (b[2] - a[2]) * 1.8));
      c.fillStyle = 'rgb(' + [248 - shade * 65, 244 - shade * 106, 254 - shade * 30].map(Math.round).join(',') + ')';
      c.fill();
      c.strokeStyle = '#946dc5';
      c.lineWidth = 0.65;
      c.stroke();
    }
  }
}

export function drawIllustrations() {
  drawSurface();
  const brand = context(document.querySelector('#brand-wave'), 34, 34);
  brand.strokeStyle = '#ffffff77';
  brand.lineWidth = 1;
  brand.beginPath();
  brand.moveTo(3, 19); brand.lineTo(31, 19);
  brand.moveTo(17, 4); brand.lineTo(17, 30);
  brand.stroke();
  brand.beginPath(); brand.moveTo(3, 21);
  brand.bezierCurveTo(8, 21, 7, 7, 12, 8);
  brand.bezierCurveTo(18, 8, 16, 26, 22, 26);
  brand.bezierCurveTo(27, 26, 25, 16, 31, 14);
  brand.lineCap = 'round'; brand.strokeStyle = 'white'; brand.lineWidth = 2.5; brand.stroke();

  document.querySelectorAll('.example').forEach(button => {
    const c = context(button.querySelector('canvas'), 60, 55);
    const color = getComputedStyle(button).getPropertyValue('--curve').trim();
    c.strokeStyle = color;
    c.globalAlpha = 0.17;
    c.lineWidth = 0.6;
    c.beginPath();
    for (let x = 0; x <= 60; x += 10) { c.moveTo(x, 0); c.lineTo(x, 55); }
    for (let y = 7; y < 55; y += 10) { c.moveTo(0, y); c.lineTo(60, y); }
    c.stroke();
    c.globalAlpha = 0.42;
    c.beginPath(); c.moveTo(30, 0); c.lineTo(30, 55); c.moveTo(0, 27); c.lineTo(60, 27); c.stroke();
    c.globalAlpha = 1; c.lineWidth = 2.2; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    for (let px = 3; px <= 57; px++) {
      const py = 27 - 20 * presets[button.dataset.preset].curve((px - 30) / 24);
      if (px === 3) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
  });
}
