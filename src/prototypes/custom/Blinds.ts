// Custom component "Blinds" from the Shaders shader "Light through blinds". Edit freely.
// shaders:type Custom:Blinds_c7836ff1
// Blinds: afternoon light through a window blind lying across a plaster wall, creeping sideways.
// The cursor is a hand between the window and the wall: a soft shadow in the beams.
import {defineShader, wgsl, simulate, op, pass} from 'shaders/std'
import {fbm2} from 'shaders/std/wgsl'

export const Blinds = defineShader({
  name: "Blinds_c7836ff1",
  description: 'Sunlight through blinds crossing a wall',
  animatedTime: {speed: 'speed'},
  props: {
    wall: {default: '#e6dccb', ui: {type: 'color', label: 'Wall', group: 'Colors'}},
    sun: {default: '#ffd9a0', ui: {type: 'color', label: 'Sunlight', group: 'Colors'}},
    shade: {default: '#aaa7ab', ui: {type: 'color', label: 'Shade tint', group: 'Colors'}},
    intensity: {default: 0.9, ui: {type: ['range', 'map'], min: 0, max: 2, step: 0.05, label: 'Sun strength', group: 'Light'}},
    lightFrom: {default: {x: 1, y: 0.4}, ui: {type: 'position', label: 'Window side', group: 'Light'}},
    reach: {default: 1.5, ui: {type: 'range', min: 0.3, max: 3, step: 0.05, label: 'Light reach', group: 'Light'}},
    angle: {default: 8, ui: {type: ['range', 'map'], min: -45, max: 45, step: 0.5, label: 'Slat tilt', group: 'Blind'}},
    period: {default: 0.22, ui: {type: ['range', 'map'], min: 0.04, max: 0.6, step: 0.005, label: 'Slat spacing', group: 'Blind'}},
    duty: {default: 0.55, ui: {type: ['range', 'map'], min: 0.1, max: 0.9, step: 0.01, label: 'Open share', group: 'Blind'}},
    soft: {default: 0.25, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Edge softness', group: 'Blind'}},
    drift: {default: 0.004, ui: {type: 'range', min: 0, max: 0.05, step: 0.0005, label: 'Sun drift', group: 'Blind'}},
    plaster: {default: 0.05, ui: {type: 'range', min: 0, max: 0.3, step: 0.01, label: 'Plaster texture', group: 'Colors'}},
    handSize: {default: 0.16, ui: {type: 'range', min: 0.03, max: 0.5, step: 0.01, label: 'Shadow size', group: 'Interaction'}},
    handDark: {default: 0.5, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Shadow depth', group: 'Interaction'}},
    follow: {default: 3, ui: {type: 'range', min: 0.5, max: 12, step: 0.5, label: 'Shadow lag', group: 'Interaction'}},
    seed: {default: 1, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Colors'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    fbm2,
    grain: pass(wgsl`return vec4f(fbm2(uv * vec2f(aspect, 1.0) * 6.0 + seed, 4));`, {scale: 0.25}),
    // The shadow's position, easing toward the pointer: .xy where it is, .z how present.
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
    let q = (uv - 0.5) * vec2f(aspect, 1.0);
    let a = radians(angle);
    let x = q.x * cos(a) - q.y * sin(a);
    let phase = fract((x + time * drift) / period);
    let half = duty * 0.5;
    // Shadows are crisp near the window and blur with distance from it.
    let dist = length((uv - lightFrom) * vec2f(aspect, 1.0));
    let softHere = soft * mix(0.2, 1.0, clamp(dist / reach, 0.0, 1.0));
    let band = 1.0 - smoothstep(half * (1.0 - softHere), half * (1.0 + softHere), abs(phase - 0.5));
    let fall = 1.0 - smoothstep(0.0, reach, dist);
    let n = grain(uv).x * plaster;
    let h = aim(vec2f(0.5));
    let hp = (uv - h.xy) * vec2f(aspect, 1.0) / handSize;
    let shadow = exp(-dot(hp, hp)) * h.z * handDark;
    let lit = clamp(band * intensity * fall * (1.0 - shadow), 0.0, 1.0);
    let plasterTone = 1.0 + n;
    let inShade = wall.rgb * shade.rgb * plasterTone;
    let inSun = wall.rgb * sun.rgb * 1.15 * plasterTone;
    return vec4f(mix(inShade, inSun, lit), 1.0);
  `,
});
export default Blinds;
