// Custom component "HalftoneDusk" from the Shaders shader "Halftone dusk". Edit freely.
// shaders:type Custom:HalftoneDusk_15a1e9a6
// HalftoneDusk: a dusk gradient printed as a halftone. The dots swell with a slow wave, and
// around the cursor the print resolves into smooth colour, like a lens held over paper.
import {defineShader, wgsl, simulate, op} from 'shaders/std'
import {mixOklab} from 'shaders/std/wgsl'

export const HalftoneDusk = defineShader({
  name: "HalftoneDusk_15a1e9a6",
  description: 'A dusk gradient as halftone dots that resolve under the cursor',
  animatedTime: {speed: 'speed'},
  props: {
    paper: {default: '#15121c', ui: {type: 'color', label: 'Paper', group: 'Colors'}},
    inkDark: {default: '#7a3f6e', ui: {type: 'color', label: 'High sky', group: 'Colors'}},
    inkLight: {default: '#f4b183', ui: {type: 'color', label: 'Horizon', group: 'Colors'}},
    horizon: {default: 1.6, ui: {type: ['range', 'map'], min: 0.3, max: 4, step: 0.05, label: 'Gradient curve', group: 'Gradient'}},
    lift: {default: 0.06, ui: {type: ['range', 'map'], min: 0, max: 0.5, step: 0.01, label: 'Sky brightness', group: 'Gradient'}},
    pitch: {default: 14, ui: {type: ['range', 'map'], min: 4, max: 40, step: 1, label: 'Dot pitch (px)', group: 'Print'}},
    gridAngle: {default: 30, ui: {type: 'range', min: 0, max: 90, step: 1, label: 'Screen angle', group: 'Print'}},
    dotGain: {default: 1.1, ui: {type: ['range', 'map'], min: 0.5, max: 1.6, step: 0.02, label: 'Dot gain', group: 'Print'}},
    waveAmp: {default: 0.14, ui: {type: ['range', 'map'], min: 0, max: 0.6, step: 0.01, label: 'Wave depth', group: 'Motion'}},
    waveScale: {default: 2.2, ui: {type: 'range', min: 0.3, max: 8, step: 0.1, label: 'Wave length', group: 'Motion'}},
    waveSpeed: {default: 0.18, ui: {type: 'range', min: 0, max: 1, step: 0.01, label: 'Wave speed', group: 'Motion'}},
    lens: {default: 0.24, ui: {type: ['range', 'map'], min: 0.05, max: 0.8, step: 0.01, label: 'Lens size', group: 'Interaction'}},
    follow: {default: 3, ui: {type: 'range', min: 0.5, max: 12, step: 0.5, label: 'Lens lag', group: 'Interaction'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    mixOklab,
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
    // Tone: dark high sky, bright at the bottom edge, with a slow wave running through it.
    let wave = sin(uv.x * aspect * waveScale + uv.y * 2.0 - time * waveSpeed) * waveAmp;
    let b = clamp(lift + pow(clamp(uv.y, 0.0, 1.0), horizon) * (1.0 + wave), 0.0, 1.0);
    let ink = mixOklab(inkDark, inkLight, b);
    // Halftone screen, rotated.
    let a = radians(gridAngle);
    let px = uv * viewport;
    let r = vec2f(px.x * cos(a) - px.y * sin(a), px.x * sin(a) + px.y * cos(a)) / pitch;
    let local = fract(r) - 0.5;
    let radius = 0.5 * sqrt(b) * dotGain;
    let dpx = (length(local) - radius) * pitch;
    let aa = fwidth(dpx);
    let dot = 1.0 - smoothstep(-aa, aa, dpx);
    // Under the lens the dots give way to the continuous tone they stand for.
    let h = aim(vec2f(0.5));
    let lensMask = (1.0 - smoothstep(lens * 0.45, lens, length((uv - h.xy) * vec2f(aspect, 1.0)))) * h.z;
    let printed = mix(paper, ink, dot);
    let tone = mix(paper, ink, b);
    return mix(printed, tone, lensMask);
  `,
});
export default HalftoneDusk;
