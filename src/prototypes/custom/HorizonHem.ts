// HorizonHem: two flat colours meet at a breathing horizon, and a hem of light rises from the
// seam into the dark half: three curtains of noise at different paces, pale gold at the edge,
// amber as it fades. The light gathers near the cursor; the boundary itself never moves for it.
import {defineShader, wgsl, simulate, op, pass} from 'shaders/std'
import {fbm2, noise2, hash21, mixOklab} from 'shaders/std/wgsl'

export const HorizonHem = defineShader({
  name: 'HorizonHem',
  description: 'A hem of light rising from a breathing horizon',
  animatedTime: {speed: 'speed'},
  props: {
    above: {default: '#171821', ui: {type: 'color', label: 'Above', group: 'Colors'}},
    below: {default: '#b98a5e', ui: {type: 'color', label: 'Below', group: 'Colors'}},
    glowEdge: {default: '#ffb85c', ui: {type: 'color', label: 'Light at the edge', group: 'Colors'}},
    glow: {default: '#c9632a', ui: {type: 'color', label: 'Light fading up', group: 'Colors'}},
    glowAmount: {default: 0.35, ui: {type: ['range', 'map'], min: 0, max: 1.5, step: 0.05, label: 'Light strength', group: 'Light'}},
    reach: {default: 0.45, ui: {type: ['range', 'map'], min: 0.05, max: 1, step: 0.01, label: 'Light reach', group: 'Light'}},
    horizon: {default: 0.7, ui: {type: 'range', min: 0.1, max: 0.9, step: 0.01, label: 'Horizon height', group: 'Horizon'}},
    softness: {default: 0.07, ui: {type: ['range', 'map'], min: 0.01, max: 0.6, step: 0.01, label: 'Edge softness', group: 'Horizon'}},
    warp: {default: 0.05, ui: {type: 'range', min: 0, max: 0.2, step: 0.005, label: 'Wobble', group: 'Horizon'}},
    breath: {default: 0.04, ui: {type: 'range', min: 0, max: 0.15, step: 0.005, label: 'Breath depth', group: 'Breathing'}},
    period: {default: 9, ui: {type: 'range', min: 2, max: 30, step: 0.5, label: 'Breath period (s)', group: 'Breathing'}},
    lift: {default: 0.3, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Gather near cursor', group: 'Interaction'}},
    follow: {default: 1.7, ui: {type: 'range', min: 0.2, max: 8, step: 0.1, label: 'Lag', group: 'Interaction'}},
    grain: {default: 0.06, ui: {type: 'range', min: 0, max: 0.3, step: 0.01, label: 'Film grain', group: 'Colors'}},
    seed: {default: 1, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Horizon'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  helpers: wgsl`
    fn softClip(c: vec3f) -> vec3f {
      let k = 0.75;
      let over = max(c - vec3f(k), vec3f(0.0));
      return min(c, vec3f(k)) + (1.0 - k) * (1.0 - exp(-over / (1.0 - k)));
    }
    // One curtain of light: full at the seam, fading over a noise-modulated height.
    fn curtain(up: f32, x: f32, freq: f32, pace: f32, span: f32, t: f32, s: f32) -> f32 {
      let n = 0.5 + 0.5 * noise2(vec2f(x * freq + s, t * pace));
      let r = up / (span * (0.3 + n));
      return pow(1.0 - smoothstep(0.0, 1.0, r), 2.0) * (0.25 + 0.75 * n);
    }
  `,
  inputs: {
    fbm2, noise2, hash21, mixOklab,
    // The boundary's height per column, and the colour ramp between the two fills.
    edge: pass(wgsl`
      let ph = time * 6.283185 / period;
      let breathe = sin(ph + 0.35 * sin(ph));
      let wobble = fbm2(vec2f(uv.x * 1.6 + seed * 3.1, time * 0.04), 3) * warp;
      let t = smoothstep(0.0, 2.4, time);
      let intro = t * t * (3.0 - 2.0 * t);
      return vec4f(horizon + 0.08 * (1.0 - intro) + breath * breathe + wobble, 0.0, 0.0, 1.0);
    `, {scale: [0.25, 0.02], format: 'rgba16float'}),
    ramp: pass(wgsl`return mixOklab(above, below, uv.x);`, {size: [256, 1]}),
    // Where the light gathers, easing toward the pointer: .xy position, .z presence.
    aim: simulate.grid({
      resolution: 2, precision: 'full',
      step: [op.kernel(wgsl`
        let c = read(cell);
        let goal = select(c.xy, clamp(pointer, vec2f(0.0), vec2f(1.0)), pointerOver > 0.5);
        let k = 1.0 - exp(-dt * follow);
        return vec4f(mix(c.xy, goal, k), pointerPresence, 0.0);
      `)],
    }),
    // The hem of light, at half res: three curtains at different scales and paces, composited
    // like light, continuous through the seam and dying fast below it, gathering near the cursor.
    hem: pass(wgsl`
      let d = uv.y - edge(vec2f(uv.x, 0.5)).x;
      let x = uv.x * aspect + time * 0.02;
      let up = max(-d, 0.0);
      let c0 = curtain(up, x, 3.0, 0.05, reach * 0.5, time, seed);
      let c1 = curtain(up, x, 6.0, 0.041, reach * 0.4, time, seed + 7.0);
      let c2 = curtain(up, x, 12.0, 0.033, reach * 0.3, time, seed + 13.0);
      let lit = 1.0 - (1.0 - c0 * 0.3) * (1.0 - c1 * 0.4) * (1.0 - c2 * 0.4);
      let light = lit * exp(-max(d, 0.0) / (reach * 0.12));
      let h = aim(vec2f(0.5));
      let dx = (uv.x - h.x) * aspect / 0.8;
      let near = exp(-dx * dx) * h.z;
      let t = smoothstep(0.0, 2.4, time);
      let intro = t * t * (3.0 - 2.0 * t);
      let hue = mixOklab(glowEdge, glow, clamp(up / reach, 0.0, 1.0)).rgb;
      return vec4f(hue * light * (1.0 + lift * near) * intro, 1.0);
    `, {scale: 0.5, format: 'rgba16float'}),
  },
  paint: wgsl`
    let d = uv.y - edge(vec2f(uv.x, 0.5)).x;
    var col = ramp(vec2f(smoothstep(-softness, softness, d), 0.5)).rgb;
    col += hem(uv).rgb * glowAmount;
    col = softClip(col);
    // Grain, strongest in the mid-tones.
    let g = hash21(floor(uv * viewport) + vec2f(fract(time * 7.0) * 1000.0, seed)) - 0.5;
    let luma = dot(col, vec3f(0.299, 0.587, 0.114));
    col += g * grain * (0.45 + 2.2 * luma * (1.0 - luma));
    return vec4f(col, 1.0);
  `,
});
export default HorizonHem;
