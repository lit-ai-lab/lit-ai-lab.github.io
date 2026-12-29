// The curves and the squares share one coordinate system, including on resize.
(() => {
  const canvas = document.querySelector('#thought-flow-container canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Each square follows one of the four converging paths, from left to right.
  const boxes = [1, 3, 0, 2, 1, 3].map((lane, i) => ({
    lane, phase: (i + 0.5) / 6, scale: [0.94, 1.05, 0.92, 1.08, 0.96, 1.02][i],
    offsetX: 0, offsetY: 0,
  }));
  let width, height, size, previous, frame;
  let elapsed = 0;
  let pointer;
  const startY = [0.1, 0.37, 0.63, 0.9];
  const endY = [0.42, 0.475, 0.525, 0.58];

  // Cubic Bézier with horizontal tangents and linear horizontal travel.
  function trace(x, y, to, color, weight) {
    ctx.beginPath();
    ctx.moveTo(0, y * height);
    ctx.bezierCurveTo(x / 3, y * height, x * 2 / 3, to * height, x, to * height);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  function wireCube(x, y, radius, dark) {
    const w = radius * Math.sqrt(3) / 2;
    const h = radius / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = dark ? '#9286ab' : '#ac9dbc';
    ctx.lineWidth = Math.max(1.1, radius * 0.065);
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    for (const [u, v] of [[w, -h], [w, h], [0, radius], [-w, h], [-w, -h]]) ctx.lineTo(u, v);
    ctx.closePath();
    ctx.moveTo(-w, -h);
    ctx.lineTo(0, 0);
    ctx.lineTo(w, -h);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, radius);
    ctx.stroke();
    ctx.restore();
  }

  function drawPaths(dark) {
    const blue = dark ? '#53b3ff' : '#168df6';
    const pink = dark ? '#ff779f' : '#ed2068';
    const weight = Math.min(2.3, height / 114);
    const r = height * 0.085;
    const branchX = width - 1.6 * r;
    const crossX = branchX - 1.35 * r;
    const d = r * 0.19;
    ctx.save();
    ctx.globalAlpha = 0.56;
    trace(crossX, startY[1], 0.12, blue, weight * 0.6);
    trace(crossX, startY[3], 0.92, blue, weight * 0.6);
    ctx.globalAlpha = 1;
    for (const [from, to] of [[0.1, 0.075], [0.63, 0.87]]) {
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = -elapsed * 12;
      trace(crossX - 2 * d, from, to, pink, weight * 0.6);
      ctx.setLineDash([]);
      const y = height * to;
      ctx.beginPath();
      ctx.moveTo(crossX - d, y - d);
      ctx.lineTo(crossX + d, y + d);
      ctx.moveTo(crossX - d, y + d);
      ctx.lineTo(crossX + d, y - d);
      ctx.lineWidth = weight * 0.85;
      ctx.stroke();
    }
    wireCube(branchX, 0.1 * height, r, dark);
    wireCube(branchX, 0.9 * height, r, dark);
    startY.forEach((y, i) => trace(width, y, endY[i], blue, weight));
    ctx.restore();
  }

  function drawBox(box, i, dt, dark) {
    const speed = Math.min(30, width / 12);
    box.phase = (box.phase + speed * dt / width) % 1;
    const t = box.phase;
    const x = width * t;
    const y = height * (startY[box.lane] + (endY[box.lane] - startY[box.lane]) * t * t * (3 - 2 * t));
    const dx = pointer ? x - pointer.x : 0;
    const dy = pointer ? y - pointer.y : 0;
    const distance = Math.hypot(dx, dy);
    const range = size * 1.8;
    const near = pointer && !reducedMotion.matches && distance < range;
    const push = near ? (range - distance) * 0.42 : 0;
    const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-7 * dt);
    box.offsetX += (push * dx / Math.max(1, distance) - box.offsetX) * ease;
    box.offsetY += (push * (distance ? dy / distance : -1) - box.offsetY) * ease;

    const angle = elapsed * 0.36 + i * 0.7;
    const tilt = Math.sin(angle) * 0.15 + Math.sin(angle * 1.5) * 0.08;
    const side = size * box.scale * (near ? 1.12 : 1);
    const half = side / 2;
    const colors = near ? hoverColors[i] : dark ? ['#9285f6', '#7752c2'] : ['#667eea', '#764ba2'];
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, x / size - 0.4, (width - x) / size - 0.4));
    ctx.translate(x + box.offsetX, y + box.offsetY);
    ctx.rotate(near ? elapsed * 0.9 + i : tilt);
    const paint = ctx.createLinearGradient(-half, -half, half, half);
    paint.addColorStop(0, colors[0]);
    paint.addColorStop(1, colors[1]);
    ctx.fillStyle = paint;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(-half, -half, side, side, side * 0.15);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  const hoverColors = [
    ['#f093fb', '#f5576c'], ['#4facfe', '#00f2fe'], ['#43e97b', '#38f9d7'],
    ['#fa709a', '#fee140'], ['#ff6b6b', '#ee5a24'], ['#4834d4', '#686de0'],
  ];

  function render(now) {
    const dt = previous && !reducedMotion.matches ? Math.min((now - previous) / 1000, 0.05) : 0;
    previous = now;
    elapsed += dt;
    const dark = document.documentElement.classList.contains('dark');
    ctx.clearRect(0, 0, width, height);
    drawPaths(dark);
    boxes.forEach((box, i) => drawBox(box, i, dt, dark));
    if (!reducedMotion.matches) frame = requestAnimationFrame(render);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    previous = 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    size = Math.min(32, height / 9, width / 11);
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    render(performance.now());
  }

  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') pointer = { x: event.offsetX, y: event.offsetY };
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  new ResizeObserver(refresh).observe(canvas);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  reducedMotion.addEventListener('change', refresh);
  refresh();
})();
