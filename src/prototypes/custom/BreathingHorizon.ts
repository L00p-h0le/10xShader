// BreathingHorizon: two colours meeting along a soft boundary that rises and falls like slow
// breathing, under heavy film grain. The boundary leans toward the cursor with a lag and settles back.
import {defineShader, wgsl, simulate, op, pass} from 'shaders/std'
import {fbm2, hash21, mixOklab} from 'shaders/std/wgsl'

export const BreathingHorizon = defineShader({
  name: 'BreathingHorizon',
  description: 'Two colours breathing along a soft horizon under film grain',
  animatedTime: {speed: 'speed'},
  props: {
    above: {default: '#171821', ui: {type: 'color', label: 'Above', group: 'Colors'}},
    below: {default: '#b98a5e', ui: {type: 'color', label: 'Below', group: 'Colors'}},
    glow: {default: '#f3b07c', ui: {type: 'color', label: 'Horizon glow', group: 'Colors'}},
    glowAmount: {default: 0.45, ui: {type: ['range', 'map'], min: 0, max: 1.5, step: 0.05, label: 'Glow strength', group: 'Colors'}},
    horizon: {default: 0.7, ui: {type: 'range', min: 0.1, max: 0.9, step: 0.01, label: 'Horizon height', group: 'Horizon'}},
    softness: {default: 0.18, ui: {type: ['range', 'map'], min: 0.02, max: 0.6, step: 0.01, label: 'Softness', group: 'Horizon'}},
    warp: {default: 0.05, ui: {type: 'range', min: 0, max: 0.2, step: 0.005, label: 'Wobble', group: 'Horizon'}},
    breath: {default: 0.04, ui: {type: 'range', min: 0, max: 0.15, step: 0.005, label: 'Breath depth', group: 'Breathing'}},
    period: {default: 9, ui: {type: 'range', min: 2, max: 30, step: 0.5, label: 'Breath period (s)', group: 'Breathing'}},
    lean: {default: 0.3, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Lean toward cursor', group: 'Interaction'}},
    leanWidth: {default: 0.35, ui: {type: 'range', min: 0.05, max: 1, step: 0.01, label: 'Lean width', group: 'Interaction'}},
    follow: {default: 1.2, ui: {type: 'range', min: 0.2, max: 8, step: 0.1, label: 'Lag', group: 'Interaction'}},
    grain: {default: 0.16, ui: {type: 'range', min: 0, max: 0.5, step: 0.01, label: 'Film grain', group: 'Colors'}},
    seed: {default: 1, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Horizon'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    fbm2, hash21, mixOklab,
    // The boundary's height per column (x only), and the colour ramp: both tiny, so the
    // per-pixel work is two lookups and a grain hash.
    edge: pass(wgsl`
      let h = aim(vec2f(0.5));
      let ph = time * 6.283185 / period;
      let breathe = sin(ph + 0.35 * sin(ph));
      let wobble = fbm2(vec2f(uv.x * 1.6 + seed * 3.1, time * 0.04), 3) * warp;
      let yb = horizon + breath * breathe + wobble;
      let dx = (uv.x - h.x) * aspect / leanWidth;
      return vec4f(mix(yb, h.y, exp(-dx * dx) * h.z * lean), 0.0, 0.0, 1.0);
    `, {scale: [0.25, 0.02], format: 'rgba16float'}),
    ramp: pass(wgsl`return mixOklab(above, below, uv.x);`, {size: [256, 1]}),
    // Where the cursor's pull sits, easing toward the pointer: .xy position, .z presence.
    aim: simulate.grid({
      resolution: 2, precision: 'full',
      step: [op.kernel(wgsl`
        let c = read(cell);
        let goal = select(c.xy, clamp(pointer, vec2f(0.0), vec2f(1.0)), pointerOver > 0.5);
        let k = 1.0 - exp(-dt * follow);
        return vec4f(mix(c.xy, goal, k), pointerPresence, 0.0);
      `)],
    }),
  },
  paint: wgsl`
    let d = uv.y - edge(vec2f(uv.x, 0.5)).x;
    var col = ramp(vec2f(smoothstep(-softness, softness, d), 0.5)).rgb;
    let band = exp(-(d * d) / (0.5 * softness * softness));
    col += glow.rgb * band * glowAmount;
    // Film grain, fresh every frame.
    let g = hash21(floor(uv * viewport) + vec2f(fract(time * 7.0) * 1000.0, seed)) - 0.5;
    col = col * (1.0 + g * grain) + g * grain * 0.1;
    return vec4f(col, 1.0);
  `,
});
export default BreathingHorizon;
