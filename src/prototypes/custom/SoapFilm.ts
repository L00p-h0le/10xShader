// SoapFilm: luminous ink on black, in the manner of Liquid Ether. A real fluid solve runs; wherever it
// moves, the speed lights a violet-pink palette, fastest cores going white. Idle, two slow wandering
// strokes keep it alive; the cursor stirs it. A carried coordinate shifts the hue in iridescent bands.
import {defineShader, wgsl, simulate, pass, blur, p} from 'shaders/std'
import {mixOklab} from 'shaders/std/wgsl'

// The colour work runs at half resolution: the velocity field is far coarser than the canvas anyway.
const lit = pass(wgsl`
  let v = film.velocity(uv).xy;
  let speed = length(v) * glow;
  // Speed maps to a palette level, with a floor so still ink is truly black; past 0.75 it saturates softly.
  let raw = select(0.75 + 0.25 * tanh((speed - 0.75) * 4.0), speed, speed < 0.75);
  let level = pow(smoothstep(0.06, 1.0, raw), 1.4);
  let low = level < 0.5;
  let inkFrom = select(inkB.rgb, inkA.rgb, low);
  let inkTo = select(inkC.rgb, inkB.rgb, low);
  var ink = mixOklab(vec4f(inkFrom, 1.0), vec4f(inkTo, 1.0), clamp(fract(level * 2.0) + select(1.0, 0.0, level < 1.0), 0.0, 1.0)).rgb;
  // The fastest cores go white-hot.
  let hotK = 1.0 - exp(-max(speed - 0.75, 0.0) * hot);
  ink = mix(ink, min(ink * 1.8 + 0.06, vec3f(1.0)), hotK);
  // Iridescence: the carried starting height drifts the hue (a cheap rotation about the grey axis).
  let ang = (film(uv).g - 0.5) * shimmer;
  let k = vec3f(0.57735027);
  ink = ink * cos(ang) + cross(k, ink) * sin(ang) + k * dot(k, ink) * (1.0 - cos(ang));
  let col = mix(backdrop.rgb, ink, clamp(level, 0.0, 1.0));
  return vec4f(col, 1.0);
`, {scale: 0.5})

export const SoapFilm = defineShader({
  name: 'SoapFilm',
  description: 'Luminous ink the cursor stirs',
  animatedTime: {speed: 'speed'},
  props: {
    inkA: {default: '#5227ff', ui: {type: 'color', label: 'Slow ink', group: 'Colors'}},
    inkB: {default: '#ff9ffc', ui: {type: 'color', label: 'Mid ink', group: 'Colors'}},
    inkC: {default: '#b497cf', ui: {type: 'color', label: 'Fast ink', group: 'Colors'}},
    backdrop: {default: '#06050a', ui: {type: 'color', label: 'Backdrop', group: 'Colors'}},
    glow: {default: 1.0, ui: {type: ['range', 'map'], min: 0.1, max: 5, step: 0.05, label: 'Glow (speed to light)', group: 'Colors'}},
    hot: {default: 1.2, ui: {type: 'range', min: 0, max: 4, step: 0.1, label: 'White-hot cores', group: 'Colors'}},
    shimmer: {default: 0.35, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Iridescent hue drift', group: 'Colors'}},
    stir: {default: 1.2, ui: {type: 'range', min: 0, max: 4, step: 0.1, label: 'Cursor stir', group: 'Flow'}},
    persistence: {default: 0.7, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Motion fade', group: 'Flow'}},
    wander: {default: 0.45, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Idle stroke speed', group: 'Flow'}},
    push: {default: 60, ui: {type: 'range', min: 0, max: 150, step: 1, label: 'Idle stroke strength', group: 'Flow'}},
    brush: {default: 0.1, ui: {type: 'range', min: 0.03, max: 0.5, step: 0.01, label: 'Idle stroke size', group: 'Flow'}},
    speed: {default: 0.5, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    mixOklab,
    // The dye carries each cell's starting position; the flow's own velocity is what gets painted.
    film: simulate.fluid({
      velocity: 320, dye: {res: 256},
      stir: p('stir'), dissipation: p('persistence'),
      init: wgsl`return vec4f(cellUV, 0.0, 1.0);`,
      forces: wgsl`
        // Two idle strokes: soft brushes wandering slow Lissajous paths out of phase, each pushing along
        // its own travel, so their trails cross and curl.
        let t = time * wander;
        var f = vec2f(0.0);
        for (var i = 0; i < 2; i++) {
          let ph = f32(i) * 7.3;
          let ta = t + ph;
          let tb = ta - 0.05;
          let c0 = vec2f(0.5 + 0.3 * sin(ta * 0.41) + 0.08 * sin(ta * 1.31), 0.5 + 0.22 * sin(ta * 0.57 + 1.0) + 0.07 * cos(ta * 0.93));
          let c1 = vec2f(0.5 + 0.3 * sin(tb * 0.41) + 0.08 * sin(tb * 1.31), 0.5 + 0.22 * sin(tb * 0.57 + 1.0) + 0.07 * cos(tb * 0.93));
          let dir = (c0 - c1) * 20.0;
          let d = (cellUV - c0) * vec2f(aspect, 1.0);
          let gust = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(ta * 2.6), 2.0);
          f += dir * push * gust * (1.0 - 0.3 * f32(i)) * exp(-dot(d, d) / (brush * brush));
        }
        return f;
      `,
    }),
    lit,
    // A light blur hides the velocity grid's stair-steps along sharp strokes.
    soft: blur(lit, {radius: 6}),
  },
  paint: wgsl`return vec4f(soft(uv).rgb, 1.0);`,
});
export default SoapFilm;
