// Custom component "PigmentBloom" from the Shaders shaders "Pigment — clear water" / "Pigment — dark water". Edit freely.
// shaders:type Custom:PigmentBloom_c25754e6
// PigmentBloom: a drop of pigment landing in still water and blooming slowly.
// A real fluid solve carries the dye; pigment sinks and drains at the floor, the
// cursor is a gentle current, a click is a new drop.
import {defineShader, wgsl, simulate, events, p} from 'shaders/std'
import {hash11, hash21, curl2, mixOklab} from 'shaders/std/wgsl'

export const PigmentBloom = defineShader({
  name: "PigmentBloom_c25754e6",
  description: 'Pigment drops blooming into still water',
  animatedTime: {speed: 'speed'},
  props: {
    water: {default: '#f3f0e8', ui: {type: 'color', label: 'Water', group: 'Colors'}},
    pigment: {default: '#2a3a7a', ui: {type: 'color', label: 'Pigment', group: 'Colors'}},
    pigmentDeep: {default: '#0c1030', ui: {type: 'color', label: 'Pigment core', group: 'Colors'}},
    accent: {default: '#7a3a4a', ui: {type: 'color', label: 'Second pigment', group: 'Colors'}},
    accentChance: {default: 0.25, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Second pigment chance', group: 'Colors'}},
    mode: {default: 'absorb', ui: {type: 'select', options: [{value: 'absorb', label: 'Pigment in clear water'}, {value: 'emit', label: 'Luminous ink in dark water'}], label: 'Mode', group: 'Colors'}},
    density: {default: 2.5, ui: {type: ['range', 'map'], min: 0.3, max: 8, step: 0.1, label: 'Opacity of ink', group: 'Colors'}},

    dropEvery: {default: 9, ui: {type: 'range', min: 2, max: 40, step: 0.5, label: 'Seconds between drops', group: 'Drops'}},
    dropSize: {default: 0.035, ui: {type: 'range', min: 0.01, max: 0.12, step: 0.005, label: 'Drop size', group: 'Drops'}},
    dropAmount: {default: 1.2, ui: {type: 'range', min: 0.1, max: 4, step: 0.1, label: 'Drop amount', group: 'Drops'}},
    dropArea: {default: {x: 0.7, y: 0.3}, ui: {type: 'position', label: 'Drops land around', group: 'Drops'}},
    dropSpread: {default: 0.22, ui: {type: 'range', min: 0, max: 0.5, step: 0.01, label: 'Landing spread', group: 'Drops'}},
    seed: {default: 1, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Drops'}},

    sink: {default: 0.03, ui: {type: 'range', min: -0.1, max: 0.15, step: 0.005, label: 'Sink', group: 'Water'}},
    swirl: {default: 0.025, ui: {type: 'range', min: 0, max: 0.2, step: 0.005, label: 'Tendrils', group: 'Water'}},
    swirlScale: {default: 4, ui: {type: 'range', min: 0.5, max: 12, step: 0.5, label: 'Tendril scale', group: 'Water'}},
    viscosity: {default: 0.5, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Viscosity', group: 'Water'}},
    drain: {default: 0.25, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Settle rate', group: 'Water'}},
    current: {default: 0.3, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Cursor current', group: 'Interaction'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    hash11, hash21, curl2, mixOklab,
    clicks: events('click', {max: 6, maxAge: 3}),
    ink: simulate.fluid({
      velocity: 256,
      dye: {res: 512, space: 'oklab'},
      boundary: {floor: 'solid'},
      drain: {floor: p('drain')},
      dissipation: p('viscosity'),
      stir: p('current'),
      // Heavier where the dye is: a sinking plume that curls into tendrils.
      forces: wgsl`
        let c = curl2(cellUV * swirlScale + vec2f(0.0, time * 0.03)) * swirl;
        return (vec2f(0.0, sink) + c) * dye.a;
      `,
      inject: wgsl`
        var add = vec4f(0.0);
        // Scheduled drop: lands over the first second of its slot, fading in amount.
        let slot = floor(time / dropEvery);
        let tIn = time - slot * dropEvery;
        let h = hash21(vec2f(slot, seed));
        let at = dropArea + (vec2f(h, hash11(slot * 7.1 + seed)) - 0.5) * dropSpread * 2.0;
        let pick = select(pigment.rgb, accent.rgb, hash11(slot * 3.3 + seed + 11.0) < accentChance);
        let d = length((cellUV - at) * vec2f(aspect, 1.0));
        let k = (1.0 - smoothstep(0.0, dropSize, d)) * (1.0 - smoothstep(0.0, 1.0, tIn)) * dropAmount * dt;
        add += vec4f(pick, 1.0) * k;
        // Clicks: a drop where the press landed, over its first second.
        for (var i = 0; i < 6; i++) {
          let e = clicks(i);
          if (e.z < 0.0 || e.z > 1.0) { continue; }
          let cd = length((cellUV - e.xy) * vec2f(aspect, 1.0));
          let cpick = select(pigment.rgb, accent.rgb, e.w < accentChance);
          add += vec4f(cpick, 1.0) * (1.0 - smoothstep(0.0, dropSize, cd)) * (1.0 - smoothstep(0.0, 1.0, e.z)) * dropAmount * dt;
        }
        return add;
      `,
    }),
  },
  paint: wgsl`
    let d = ink(uv);
    let a = clamp(d.a, 0.0, 1.0);
    let cover = 1.0 - exp(-a * density);
    if (mode < 0.5) {
      // Thin ink is a tint of the pigment; the dense core deepens toward the core colour.
      let body = mixOklab(vec4f(d.rgb, 1.0), pigmentDeep, cover * cover);
      return mixOklab(water, body, cover);
    }
    // Backlit: the thin edge glows in the pigment colour, the dense core blocks the light.
    let lum = mixOklab(vec4f(d.rgb, 1.0), pigmentDeep, cover * cover);
    return vec4f(water.rgb + lum.rgb * cover * 1.6, 1.0);
  `,
});
export default PigmentBloom;
