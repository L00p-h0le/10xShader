// HeadlineLight: the engine renders the headline itself. The letters are the only light source
// in a dark grain field; their light breathes letter by letter and gutters when the cursor
// passes, like a draught over candle flames.
import {defineShader, wgsl, text, blur, p} from 'shaders/std'
import {noise2, hash21} from 'shaders/std/wgsl'

const word = text(p('title'), {font: '400 Instrument Serif', size: 0.15, align: 'left', position: [0.36, 0.44], distance: true, letters: true})
const halo = blur(word, {radius: 90})

export const HeadlineLight = defineShader({
  name: 'HeadlineLight',
  description: 'A headline that is the only light in the room',
  animatedTime: {speed: 'speed'},
  props: {
    title: {default: 'Written in light.', ui: {type: 'text', label: 'Headline', group: 'Text'}},
    paper: {default: '#0b0a0c', ui: {type: 'color', label: 'Dark', group: 'Colors'}},
    glow: {default: '#f1c38f', ui: {type: 'color', label: 'Spill', group: 'Colors'}},
    core: {default: '#fff4e4', ui: {type: 'color', label: 'Letters', group: 'Colors'}},
    reach: {default: 0.16, ui: {type: ['range', 'map'], min: 0.02, max: 0.6, step: 0.01, label: 'Light reach', group: 'Light'}},
    spill: {default: 0.6, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Spill strength', group: 'Light'}},
    grain: {default: 0.5, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Grain', group: 'Light'}},
    breath: {default: 0.08, ui: {type: 'range', min: 0, max: 0.5, step: 0.01, label: 'Breath', group: 'Light'}},
    draught: {default: 0.45, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Cursor draught', group: 'Interaction'}},
    draughtRadius: {default: 0.25, ui: {type: 'range', min: 0.05, max: 0.8, step: 0.01, label: 'Draught radius', group: 'Interaction'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {word, halo, noise2, hash21},
  paint: wgsl`
    let f = word.distance(uv);
    let cov = word(uv).a;
    let li = word.nearest(uv).w;
    // Each letter breathes on its own, and gutters when the cursor is near it.
    let breathe = 1.0 + breath * sin(time * 0.6 + li * 0.9);
    let dp = (uv - clamp(pointer, vec2f(-1.0), vec2f(2.0))) * vec2f(aspect, 1.0);
    let near = exp(-dot(dp, dp) / (draughtRadius * draughtRadius)) * pointerPresence;
    let gust = 1.0 - draught * near * (0.5 + 0.5 * noise2(vec2f(time * 6.0, li * 3.0)));
    let intensity = breathe * gust;
    let fall = exp(-max(f.x, 0.0) / (reach * viewport.y)) * intensity;
    // Grain shows only where the light reaches.
    let g = hash21(floor(uv * viewport) + vec2f(fract(time * 5.0) * 1000.0, 0.0));
    let dust = mix(1.0 - grain * 0.5, 1.0 + grain * 0.5, g);
    var col = paper.rgb + glow.rgb * (fall * spill * dust + halo(uv).a * 0.4 * intensity);
    col = mix(col, core.rgb * intensity, cov);
    return vec4f(col, 1.0);
  `,
});
export default HeadlineLight;
