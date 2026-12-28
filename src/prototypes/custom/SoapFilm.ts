// SoapFilm: a thin soap film stretched across the frame. Mostly grey, with iridescent fringes only
// where it is thinnest. A real fluid stir from the cursor sends slow colour bands drifting.
import {defineShader, wgsl, simulate, p} from 'shaders/std'
import {fbm2, curl2, thinFilm} from 'shaders/std/wgsl'

export const SoapFilm = defineShader({
  name: 'SoapFilm',
  description: 'A soap film the cursor stirs',
  animatedTime: {speed: 'speed'},
  props: {
    room: {default: '#c4c1bc', ui: {type: 'color', label: 'Reflected room', group: 'Colors'}},
    shadow: {default: '#5c5b60', ui: {type: 'color', label: 'Reflected shadow', group: 'Colors'}},
    brightness: {default: 1.8, ui: {type: 'range', min: 0.5, max: 4, step: 0.05, label: 'Brightness', group: 'Colors'}},
    sheen: {default: 0.35, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Window sheen', group: 'Colors'}},
    thickness: {default: 3200, ui: {type: ['range', 'map'], min: 200, max: 4000, step: 10, label: 'Thickness (nm)', group: 'Film'}},
    thinTop: {default: 0.96, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Thinner at top', group: 'Film'}},
    uneven: {default: 0.15, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Unevenness', group: 'Film'}},
    stir: {default: 1.2, ui: {type: 'range', min: 0, max: 4, step: 0.1, label: 'Cursor stir', group: 'Flow'}},
    viscosity: {default: 0.8, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Viscosity', group: 'Flow'}},
    swirl: {default: 0.006, ui: {type: 'range', min: 0, max: 0.2, step: 0.005, label: 'Ambient drift', group: 'Flow'}},
    gravity: {default: 0.004, ui: {type: 'range', min: 0, max: 0.2, step: 0.001, label: 'Drainage', group: 'Flow'}},
    seed: {default: 1, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Film'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    fbm2, curl2, thinFilm,
    // The film's thickness rides in the dye's red channel, carried by a real fluid solve.
    film: simulate.fluid({
      velocity: 192, dye: {res: 384},
      stir: p('stir'), dissipation: p('viscosity'),
      init: wgsl`
        let n = fbm2(cellUV * vec2f(aspect, 1.0) * 2.5 + seed * 5.0, 4);
        // Thin at the top, thickening fast: the fringes live in the top third, the body is grey.
        let th = clamp(mix(1.0 - thinTop, 1.0, pow(cellUV.y, 0.7)) + uneven * n, 0.0, 1.0);
        return vec4f(th, 0.0, 0.0, 1.0);
      `,
      forces: wgsl`
        let drift = curl2(cellUV * vec2f(aspect, 1.0) * 1.5 + vec2f(0.0, time * 0.02)) * swirl;
        return drift + vec2f(0.0, gravity * (dye.r - 0.5));
      `,
    }),
  },
  paint: wgsl`
    let t = film(uv).r;
    let q = (uv - 0.5) * vec2f(aspect, 1.0);
    // The film bows slightly, so the edges are seen more obliquely.
    let cosI = 1.0 - 0.35 * dot(q, q);
    let nm = t * thickness;
    // Past about two microns the fringes wash out: the film body goes grey.
    let fringe = thinFilm(nm, cosI, 1.33);
    let irid = mix(fringe, vec3f(dot(fringe, vec3f(0.3333))), smoothstep(1200.0, 2200.0, nm));
    // The reflected room: a soft gradient with one window streak.
    let win = exp(-pow((q.x * 0.6 + q.y - 0.1) * 2.5, 2.0)) * sheen;
    let roomCol = mix(shadow.rgb, room.rgb, clamp(0.45 + 0.4 * (1.0 - uv.y) + win, 0.0, 1.0));
    return vec4f(clamp(roomCol * irid * brightness, vec3f(0.0), vec3f(1.0)), 1.0);
  `,
});
export default SoapFilm;
