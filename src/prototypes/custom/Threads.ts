// Custom component "Threads" from the Shaders shader "Threads under tension". Edit freely.
// shaders:type Custom:Threads_d341b50d
// Threads: a few hundred fine horizontal strings. The cursor plucks them; they ring and settle.
import {defineShader, wgsl, simulate, op, pointer, pointerSpeed, p} from 'shaders/std'
import {hash11} from 'shaders/std/wgsl'

export const Threads = defineShader({
  name: "Threads_d341b50d",
  description: 'Strings under tension that the cursor plucks',
  animatedTime: {speed: 'speed'},
  props: {
    background: {default: '#121214', ui: {type: 'color', label: 'Field', group: 'Colors'}},
    thread: {default: '#a9a39a', ui: {type: 'color', label: 'Thread', group: 'Colors'}},
    gap: {default: 0.018, ui: {type: ['range', 'map'], min: 0.004, max: 0.06, step: 0.001, label: 'Spacing', group: 'Threads'}},
    thickness: {default: 1.1, ui: {type: ['range', 'map'], min: 0.5, max: 4, step: 0.1, label: 'Thickness (px)', group: 'Threads'}},
    sway: {default: 0.003, ui: {type: 'range', min: 0, max: 0.02, step: 0.0005, label: 'Idle sway', group: 'Threads'}},
    quietAt: {default: {x: 0.28, y: 0.42}, ui: {type: 'position', label: 'Quiet area', group: 'Threads'}},
    quietRadius: {default: 0.85, ui: {type: 'range', min: 0, max: 1.5, step: 0.01, label: 'Quiet radius', group: 'Threads'}},
    quietDepth: {default: 0.95, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Quiet depth', group: 'Threads'}},
    amp: {default: 0.06, ui: {type: ['range', 'map'], min: 0, max: 0.3, step: 0.005, label: 'Pluck amplitude', group: 'Tension'}},
    damping: {default: 1.5, ui: {type: 'range', min: 0.1, max: 8, step: 0.1, label: 'Settle', group: 'Tension'}},
    pluckRadius: {default: 0.06, ui: {type: 'range', min: 0.01, max: 0.3, step: 0.005, label: 'Pluck radius', group: 'Tension'}},
    seed: {default: 2, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Threads'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    hash11,
    field: simulate.grid({
      resolution: [256, 144], history: 2,
      step: [op.wave({damping: p('damping')}), op.splat({at: pointer(), amount: pointerSpeed({max: 2}), radius: p('pluckRadius')})],
    }),
  },
  paint: wgsl`
    let d = field.smooth(uv).x * amp;
    let i = floor((uv.y - d) / gap);
    let sw = sin(uv.x * 2.5 + time * 0.25 + hash11(i + seed) * 6.283) * sway;
    let yy = uv.y - d - sw;
    let f = fract(yy / gap) - 0.5;
    let distPx = abs(f) * gap * viewport.y;
    let line = 1.0 - smoothstep(thickness * 0.5 - 0.7, thickness * 0.5 + 0.7, distPx);
    let bri = (0.5 + 0.5 * hash11(i * 1.7 + seed)) * (1.0 + abs(d) * 12.0);
    let quiet = 1.0 - quietDepth * (1.0 - smoothstep(0.0, quietRadius, length((uv - quietAt) * vec2f(aspect, 1.7))));
    return mix(background, thread, clamp(line * bri * quiet, 0.0, 1.0));
  `,
});
export default Threads;
