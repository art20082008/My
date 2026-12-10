const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 size;
uniform vec2 pointer;
uniform vec3 firstColor;
uniform vec3 lastColor;
uniform vec2 direction;
uniform float count;
uniform float radius;
uniform float softness;
uniform float opacity;
uniform float shine;
uniform float relief;
uniform float glow;
uniform float sway;
uniform float hoverTilt;
uniform float hoverAmount;
uniform float grain;
uniform float elapsed;
uniform vec3 ripple;
out vec4 color;

void main() {
  vec2 position = gl_FragCoord.xy / size;
  float shortSide = min(size.x, size.y);
  vec2 centered = (gl_FragCoord.xy - 0.5 * size) / size.x;
  float across = dot(centered, direction) + 0.5;
  float phase = across * count;
  float slat = floor(phase);
  float edge = fract(phase);
  float aa = max(fwidth(phase), 0.001);
  float seam = smoothstep(0.0, aa * 1.6, min(edge, 1.0 - edge));

  float lightDistance = length((position - pointer) * size / shortSide);
  float light = exp(-2.2 * pow(lightDistance / radius, 1.0 / softness)) * opacity;
  float turn = hoverTilt * hoverAmount * light + sway * sin(elapsed * 1.4 + slat * 0.46) * 0.35;

  float wave = 0.0;
  if (ripple.z >= 0.0 && ripple.z < 1.35) {
    float distance = length((position - ripple.xy) * size / shortSide);
    float ring = (distance - ripple.z * 1.16) / 0.09;
    wave = exp(-ring * ring) * smoothstep(0.0, 0.1, ripple.z)
      * (1.0 - smoothstep(0.45, 1.35, ripple.z));
    turn += wave * 0.85;
  }

  float face = pow(mix(0.5, edge, seam), exp(turn));
  float fold = relief * face * 0.55;
  float edgeLight = exp(-pow((edge - 0.055) / 0.075, 2.0)) * seam;
  vec3 base = mix(firstColor, lastColor, clamp(across, 0.0, 1.0));
  vec3 reflected = mix(base, vec3(1.0, 0.72, 0.46), 0.32);
  vec3 hotspot = mix(firstColor, vec3(1.0, 0.82, 0.65), 0.24);
  vec3 surface = base * (0.25 + light * 0.88) * (1.0 - fold);
  surface += hotspot * glow * light * (0.2 + hoverAmount * 1.1) * (1.0 - fold);
  surface += reflected * (shine * edgeLight * (0.42 + light) + wave * 0.3);

  float speckle = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  surface += (speckle - 0.5) * grain * (0.06 + 0.16 * light);
  color = vec4(clamp(surface, 0.0, 1.0), 1.0);
}`;

function createProgram(gl) {
  const stages = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ];
  const shaders = [];
  const program = gl.createProgram();
  if (!program) return null;

  for (const [type, source] of stages) {
    const shader = gl.createShader(type);
    if (!shader) break;
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) break;
    gl.attachShader(program, shader);
  }

  gl.linkProgram(program);
  shaders.forEach(shader => gl.deleteShader(shader));
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function colorChannels(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export default function GradientBlinds(canvas, settings) {
  const hero = canvas.parentElement;

  function locate(event) {
    const bounds = hero.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) / bounds.width, y: 1 - (event.clientY - bounds.top) / bounds.height };
  }

  function enableBackdropTracking() {
    window.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      if (!hero.contains(event.target)) {
        hero.removeAttribute('data-blinds-hover');
        return;
      }
      const { x, y } = locate(event);
      hero.style.setProperty('--blinds-pointer-x', `${x * 100}%`);
      hero.style.setProperty('--blinds-pointer-y', `${(1 - y) * 100}%`);
      hero.toggleAttribute('data-blinds-hover', true);
    }, { passive: true });
    window.addEventListener('blur', () => hero.removeAttribute('data-blinds-hover'));
  }

  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  const program = gl && createProgram(gl);
  if (!program) {
    enableBackdropTracking();
    return;
  }

  gl.useProgram(program);
  const uniforms = Object.fromEntries(
    ['size', 'pointer', 'firstColor', 'lastColor', 'direction', 'count', 'radius', 'softness',
      'opacity', 'shine', 'relief', 'glow', 'sway', 'hoverTilt', 'hoverAmount', 'grain', 'elapsed', 'ripple']
      .map(name => [name, gl.getUniformLocation(program, name)])
  );
  const angle = settings.angle * Math.PI / 180;
  gl.uniform3fv(uniforms.firstColor, colorChannels(settings.gradientColors[0]));
  gl.uniform3fv(uniforms.lastColor, colorChannels(settings.gradientColors[1]));
  gl.uniform2f(uniforms.direction, Math.cos(angle), Math.sin(angle));
  gl.uniform1f(uniforms.radius, settings.spotlightRadius);
  gl.uniform1f(uniforms.softness, settings.spotlightSoftness);
  gl.uniform1f(uniforms.opacity, settings.spotlightOpacity);
  gl.uniform1f(uniforms.shine, settings.shine);
  gl.uniform1f(uniforms.relief, settings.relief);
  gl.uniform1f(uniforms.glow, settings.glow);
  gl.uniform1f(uniforms.grain, settings.noise);

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const idle = { x: 0.59, y: 0.51 };
  const target = { ...idle, hover: 0 };
  const pointer = { ...idle, hover: 0 };
  let visible = true;
  let lost = false;
  let frameId = 0;
  let ripple = null;
  const listener = new AbortController();
  const eventOptions = { signal: listener.signal };

  function schedule() {
    if (visible && !lost && !document.hidden && !frameId) {
      frameId = requestAnimationFrame(render);
    }
  }

  function render(now) {
    frameId = 0;
    if (!visible || lost || document.hidden) return;
    const reduce = motion.matches;
    const follow = reduce ? 1 : 0.27;
    pointer.x += (target.x - pointer.x) * follow;
    pointer.y += (target.y - pointer.y) * follow;
    pointer.hover += (target.hover - pointer.hover) * follow;
    const age = ripple && !reduce ? (now - ripple.start) / 1000 : -1;
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniforms.elapsed, now / 1000);
    gl.uniform1f(uniforms.sway, reduce ? 0 : settings.sway);
    gl.uniform1f(uniforms.hoverTilt, reduce ? 0 : settings.hoverTilt);
    gl.uniform1f(uniforms.hoverAmount, pointer.hover);
    gl.uniform3f(uniforms.ripple, ripple?.x ?? 0, ripple?.y ?? 0, age);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.rendered = '';

    const moving = Math.abs(target.x - pointer.x) + Math.abs(target.y - pointer.y) +
      Math.abs(target.hover - pointer.hover) > 0.001;
    if (!reduce && (moving || (age >= 0 && age < 1.35) || settings.sway > 0)) schedule();
  }

  function resize() {
    const width = hero.clientWidth;
    const height = hero.clientHeight;
    if (!width || !height || lost) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, 1920 / width);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.count, Math.max(1, Math.min(settings.blindCount, Math.floor(width / settings.blindMinWidth))));
    schedule();
  }

  function resetPointer() {
    if (!target.hover) return;
    Object.assign(target, idle, { hover: 0 });
    schedule();
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    if (!hero.contains(event.target)) {
      resetPointer();
      return;
    }
    Object.assign(target, locate(event), { hover: 1 });
    schedule();
  }, { ...eventOptions, passive: true });

  window.addEventListener('blur', resetPointer, eventOptions);
  document.documentElement.addEventListener('pointerleave', resetPointer, eventOptions);

  hero.addEventListener('click', event => {
    if (motion.matches || settings.clickEffect !== 'ripple' || event.detail === 0 ||
      event.target.closest('a, button, input, select, textarea')) return;
    ripple = { ...locate(event), start: performance.now() };
    schedule();
  }, eventOptions);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(hero);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  intersection.observe(hero);
  motion.addEventListener('change', schedule, eventOptions);
  document.addEventListener('visibilitychange', schedule, eventOptions);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    delete canvas.dataset.rendered;
    cancelAnimationFrame(frameId);
    resizeObserver.disconnect();
    intersection.disconnect();
    listener.abort();
    enableBackdropTracking();
  }, eventOptions);
  resize();
}
