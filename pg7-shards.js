(() => {
  const canvas = document.querySelector('#shards');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const hero = canvas.closest('.hero');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = ['#0a3339', '#1d8579', '#00ffd0', '#b8fff0'];
  const shards = Array.from({ length: 1300 }, (_, index) => ({
    ribbon: index % 4,
    progress: Math.random(),
    spread: Math.random() - .5,
    depth: Math.random(),
    angle: Math.random() * Math.PI
  }));
  const pointer = { x: 0, y: 0, active: false, held: false };
  let pulse;
  let width, height, frame, start;
  let visible = true;

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || canvas.parentElement.classList.contains('has-webgpu-shards')) return;
    start ??= now;
    const time = reducedMotion.matches ? 0 : (now - start) / 1000;
    if (pulse && now - pulse.time >= 1800) pulse = undefined;
    ctx.clearRect(0, 0, width, height);

    for (const shard of shards) {
      const { ribbon, progress, spread, depth, angle } = shard;
      const u = (progress + time * (.028 + depth * .024)) % 1;
      const phase = u * 8 + ribbon * 1.4 + time * .48;
      let x = width * (.43 + u * .64);
      let y = height * (.15 + ribbon * .135 + Math.sin(phase) * .14 + spread * .16);
      let rotation = phase + angle;
      let light = 0;

      if (pointer.active && !reducedMotion.matches) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        const influence = Math.max(0, 1 - distance / 190);
        const force = influence * (pointer.held ? -52 : 42);
        x += dx / distance * force;
        y += dy / distance * force;
        rotation += influence * (pointer.held ? 2.8 : .7);
        light = influence * .35;
      }

      if (pulse && !reducedMotion.matches) {
        const radius = (now - pulse.time) * .58;
        const distance = Math.hypot(x - pulse.x, y - pulse.y);
        const wave = Math.max(0, 1 - Math.abs(distance - radius) / 52);
        light += wave * .6;
        rotation += wave * 1.8;
      }

      const size = 1.5 + depth * 5;
      const glint = (Math.cos(rotation * 1.6) + 1) / 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.globalAlpha = Math.min(1, .17 + depth * .44 + light);
      ctx.fillStyle = palette[Math.min(3, Math.floor(glint * 3 + light))];
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.lineTo(size * .65, -size * .72);
      ctx.lineTo(size, size * .15);
      ctx.lineTo(0, size * .46);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha *= .8;
      ctx.fillStyle = '#e0fbff';
      ctx.fillRect(-size * .63, -.25, size * 1.1, .55);
      if (ribbon === 2 && depth < .14) {
        ctx.fillRect(10, 8, 5, 1);
        ctx.fillRect(12, 6, 1, 5);
      }
      ctx.restore();
    }

    if (!reducedMotion.matches) requestDraw();
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestDraw();
  }

  function locate(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
  }

  hero.addEventListener('pointermove', event => {
    if (reducedMotion.matches || event.pointerType === 'touch') return;
    locate(event);
    pointer.active = true;
    requestDraw();
  });
  hero.addEventListener('pointerdown', event => {
    if (reducedMotion.matches || event.button !== 0 || event.target.closest('a, button')) return;
    locate(event);
    pointer.active = true;
    pointer.held = true;
    requestDraw();
  });
  window.addEventListener('pointerup', event => {
    if (!pointer.held) return;
    pointer.held = false;
    if (event.pointerType === 'touch' || !hero.contains(event.target)) pointer.active = false;
    pulse = { x: pointer.x, y: pointer.y, time: performance.now() };
    requestDraw();
  });
  function clearPointer() {
    pointer.active = false;
    pointer.held = false;
    requestDraw();
  }
  hero.addEventListener('pointerleave', clearPointer);
  hero.addEventListener('pointercancel', clearPointer);
  reducedMotion.addEventListener('change', clearPointer);
  new ResizeObserver(resize).observe(canvas);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestDraw();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', requestDraw);
  new MutationObserver(requestDraw).observe(canvas.parentElement, { attributes: true, attributeFilter: ['class'] });
  resize();
})();
