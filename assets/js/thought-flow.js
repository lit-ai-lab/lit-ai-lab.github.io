// The line bundles and the squares share one coordinate system, including on resize.
(() => {
  const canvas = document.querySelector('#thought-flow-container canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palettes = {
    light: {
      lines: [[19, 141, 250], [119, 35, 211], [239, 34, 109], [83, 40, 109]],
      square: [119, 35, 211], hover: [[19, 141, 250], [239, 34, 109]],
    },
    dark: {
      lines: [[83, 179, 255], [171, 120, 245], [255, 119, 159], [190, 160, 212]],
      square: [160, 100, 242], hover: [[83, 179, 255], [255, 100, 150]],
    },
  };
  // Vertical positions are fractions of the height; twist is in half turns.
  const bundles = [
    { from: 0.12, to: 0.455, spread: 0.085, phase: 0.3, twist: 1.25 },
    { from: 0.37, to: 0.485, spread: 0.07, phase: 2.6, twist: 1.1 },
    { from: 0.63, to: 0.515, spread: 0.07, phase: 0.5, twist: -1.15 },
    { from: 0.88, to: 0.545, spread: 0.085, phase: 2.8, twist: -1.3 },
  ];
  const strandsPerBundle = 7;
  const squares = [[1, 0.1, 0.8], [3, 0.35, 1], [0, 0.6, 0.85], [2, 0.85, 1]]
    .map(([lane, phase, scale]) => ({ lane, phase, scale, offsetX: 0, offsetY: 0, glow: 0 }));
  let width, height, size, previous, frame, palette, pointer;

  const rgba = (color, alpha) => `rgba(${color.map(Math.round)}, ${alpha})`;
  const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = t => t * t * t * (t * (6 * t - 15) + 10);

  function strandY(bundle, lane, t) {
    const open = bundle.spread * (1 - 0.95 * smooth(t));
    const center = bundle.from + (bundle.to - bundle.from) * smooth(t);
    return height * (center + lane * open * Math.cos(bundle.phase + bundle.twist * Math.PI * t));
  }

  // The lines never move, so they are drawn once per size or theme.
  function drawBackdrop(scale) {
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const pen = backdrop.getContext('2d');
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.lineWidth = 0.9;
    bundles.forEach((bundle, i) => {
      const color = palette.lines[i];
      const paint = pen.createLinearGradient(0, 0, width, 0);
      paint.addColorStop(0, rgba(color, 0));
      paint.addColorStop(0.35, rgba(color, 0.45));
      paint.addColorStop(1, rgba(color, 0.85));
      pen.strokeStyle = paint;
      for (let strand = 0; strand < strandsPerBundle; strand++) {
        const lane = (strand / (strandsPerBundle - 1)) * 2 - 1;
        pen.beginPath();
        for (let step = 0; step <= 80; step++) pen.lineTo(width * step / 80, strandY(bundle, lane, step / 80));
        pen.stroke();
      }
    });
  }

  function drawSquare(square, dt) {
    square.phase = (square.phase + Math.min(18, width / 20) * dt / width) % 1;
    const bundle = bundles[square.lane];
    const x = width * square.phase;
    const y = strandY(bundle, 0, square.phase);
    const slope = Math.atan2(strandY(bundle, 0, square.phase + 0.005) - strandY(bundle, 0, square.phase - 0.005), width * 0.01);
    const dx = pointer ? x - pointer.x : 0;
    const dy = pointer ? y - pointer.y : 0;
    const distance = Math.hypot(dx, dy);
    const near = pointer && !reducedMotion.matches ? clamp(2 - 2 * distance / (size * 3.6)) : 0;
    const push = near * size * 0.4 / Math.max(1, distance);
    const ease = 1 - Math.exp(-6 * dt);
    square.offsetX += (push * dx - square.offsetX) * ease;
    square.offsetY += (push * dy - square.offsetY) * ease;
    square.glow += (near - square.glow) * ease;
    const side = size * square.scale * (1 + square.glow * 0.2);
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(x / (width * 0.12), (width - x) / size));
    ctx.translate(x + square.offsetX, y + square.offsetY);
    ctx.rotate(slope + square.glow * 0.3);
    ctx.beginPath();
    ctx.roundRect(-side / 2, -side / 2, side, side, side * 0.18);
    ctx.fillStyle = rgba(mix(palette.square, palette.hover[square.lane % 3 ? 0 : 1], square.glow), 1);
    ctx.fill();
    ctx.restore();
  }

  function render(now) {
    const dt = previous && !reducedMotion.matches ? Math.min((now - previous) / 1000, 0.05) : 0;
    previous = now;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(backdrop, 0, 0, width, height);
    squares.forEach(square => drawSquare(square, dt));
    if (!reducedMotion.matches) frame = requestAnimationFrame(render);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    previous = 0;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    size = Math.max(10, Math.min(15, height / 16));
    palette = palettes[document.documentElement.classList.contains('dark') ? 'dark' : 'light'];
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackdrop(scale);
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
