// Custom component "Ink Pool" from the Shaders shader "Ink Drift — hero". Edit freely.
// shaders:type Custom:InkPool_8a931573
// Ink Pool: a pool of ink drying on paper. A domain-warped radial height field makes the
// organic pool; its contour levels are the tide-lines the ink leaves behind as it dries,
// cream inside the ink and ink-dark where they run out onto the paper. One seal-red mark.
// The cursor drags the ink away from its path like a finger through wet pigment, and every
// click sends one ring of displacement outward. All of it is one pass: the slow noise is
// computed in a half-resolution pass and sampled per pixel.
import {defineShader, wgsl, pass, events, pointerTrail, p} from 'shaders/std'
import {fbm2, noise2, isolines, mixOklab, hash11, hash21} from 'shaders/std/wgsl'

export const InkPool = defineShader({
  name: "InkPool_8a931573",
  description: 'Ink pooled on paper with drying tide-lines; the cursor drags it, clicks ripple it',
  animatedTime: {speed: 'speed'},
  props: {
    paper: {default: '#f1e8d2', ui: {type: 'color', label: 'Paper', group: 'Colors'}},
    grain: {default: 0.5, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Paper grain', group: 'Colors'}},
    inkBody: {default: '#13234f', ui: {type: 'color', label: 'Ink', group: 'Colors'}},
    inkCore: {default: '#0a1230', ui: {type: 'color', label: 'Ink core', group: 'Colors'}},
    lineColor: {default: '#f1e8d2', ui: {type: 'color', label: 'Tide-line', group: 'Colors'}},
    accent: {default: '#e5432b', ui: {type: 'color', label: 'Seal mark', group: 'Colors'}},
    center: {default: {x: 0.76, y: 0.45}, ui: {type: 'position', label: 'Pool centre', group: 'Shape'}},
    size: {default: 0.46, ui: {type: ['range', 'map'], min: 0.1, max: 1.2, step: 0.01, label: 'Pool size', group: 'Shape'}},
    wobble: {default: 0.6, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Irregularity', group: 'Shape'}},
    bleed: {default: 0.25, ui: {type: ['range', 'map'], min: 0.02, max: 1, step: 0.01, label: 'Edge bleed', group: 'Shape'}},
    seed: {default: 3, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Shape'}},
    rings: {default: 11, ui: {type: ['range', 'map'], min: 2, max: 40, step: 1, label: 'Tide-lines', group: 'Lines'}},
    lineWidth: {default: 1.4, ui: {type: ['range', 'map'], min: 0.5, max: 5, step: 0.1, label: 'Line width (px)', group: 'Lines'}},
    crowd: {default: 1.3, ui: {type: ['range', 'map'], min: 0.5, max: 3, step: 0.05, label: 'Crowd toward edge', group: 'Lines'}},
    lineBreak: {default: 0.5, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Broken lines', group: 'Lines'}},
    lineFree: {default: 0.5, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Line freedom', group: 'Lines'}},
    lineReach: {default: 1.2, ui: {type: ['range', 'map'], min: 0.1, max: 3, step: 0.05, label: 'Reach onto paper', group: 'Lines'}},
    lineOutside: {default: 0.35, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Strength on paper', group: 'Lines'}},
    accentPosition: {default: {x: 0.66, y: 0.6}, ui: {type: 'position', label: 'Seal position', group: 'Seal'}},
    accentSize: {default: 0.05, ui: {type: ['range', 'map'], min: 0, max: 0.4, step: 0.005, label: 'Seal size', group: 'Seal'}},
    drag: {default: 0.03, ui: {type: ['range', 'map'], min: 0, max: 0.3, step: 0.005, label: 'Cursor drag', group: 'Cursor'}},
    dragReach: {default: 0.14, ui: {type: 'range', min: 0.02, max: 0.3, step: 0.005, label: 'Drag reach', group: 'Cursor'}},
    dragLinger: {default: 1.2, ui: {type: 'range', min: 0.1, max: 5, step: 0.1, label: 'Drag linger (s)', group: 'Cursor'}},
    ripple: {default: 0.035, ui: {type: ['range', 'map'], min: 0, max: 0.1, step: 0.001, label: 'Click ripple', group: 'Click'}},
    rippleSpeed: {default: 0.3, ui: {type: 'range', min: 0.05, max: 1.5, step: 0.01, label: 'Ripple speed', group: 'Click'}},
    rippleWidth: {default: 0.08, ui: {type: ['range', 'map'], min: 0.01, max: 0.3, step: 0.005, label: 'Ripple width', group: 'Click'}},
    rippleFade: {default: 3, ui: {type: 'range', min: 0.3, max: 6, step: 0.1, label: 'Ripple duration (s)', group: 'Click'}},
    speed: {default: 0.35, ui: {type: 'range', min: 0, max: 3, step: 0.01, label: 'Speed', group: 'Motion'}},
  },
  inputs: {
    fbm2, noise2, isolines, mixOklab, hash11, hash21,
    clicks: events('click', {max: 4, maxAge: 6}),
    trail: pointerTrail({decay: p('dragLinger'), radius: p('dragReach')}),
    // x, y: the pool's warp; z: noise that breaks the lines; w: paper fibre.
    field: pass(wgsl`
      let asp = vec2f(aspect, 1.0);
      let p = (uv - 0.5) * asp;
      let t = time * 0.05;
      let s = vec2f(seed * 7.13, seed * 3.71);
      let w1 = fbm2(p * 1.6 + s + vec2f(t, -t * 0.7), 2);
      let w2 = fbm2(p * 1.6 + s + vec2f(5.2 - t * 0.6, 1.3 + t), 2);
      let q = p + wobble * 0.45 * vec2f(w1, w2);
      return vec4f(w1, w2, noise2(q * 8.0 + s), noise2(p * 60.0 + s));
    `, {scale: 0.4, format: 'rgba16float'}),
    // A second, faster drift that only the lines follow, so they slide against the ink.
    drift: pass(wgsl`
      let asp = vec2f(aspect, 1.0);
      let p = (uv - 0.5) * asp;
      let t = time * 0.2;
      let s = vec2f(seed * 2.17 + 31.0, seed * 5.3 + 17.0);
      let n1 = noise2(p * 3.0 + s + vec2f(t, t * 0.6));
      let n2 = noise2(p * 3.0 + s + vec2f(4.0 - t * 0.7, t));
      return vec4f(n1, n2, 0.0, 1.0);
    `, {scale: 0.25, format: 'rgba16float'}),
  },
  paint: wgsl`
    let asp = vec2f(aspect, 1.0);
    var p = (uv - 0.5) * asp;

    // Cursor: the trail's slope points at the path; sampling from there pushes the ink away from it.
    let eps = vec2f(0.02, 0.02 * aspect);
    let tx = trail(uv + vec2f(eps.x, 0.0)).x - trail(uv - vec2f(eps.x, 0.0)).x;
    let ty = trail(uv + vec2f(0.0, eps.y)).x - trail(uv - vec2f(0.0, eps.y)).x;
    p += drag * vec2f(tx, ty);

    // Clicks: one ring of displacement per press, spreading and fading.
    var d = vec2f(0.0);
    for (var i = 0; i < 4; i++) {
      let e = clicks(i);
      if (e.z < 0.0 || e.z > rippleFade) { continue; }
      let v = p - (e.xy - 0.5) * asp;
      let r = length(v);
      let x = (r - e.z * rippleSpeed) / rippleWidth;
      if (abs(x) > 3.0) { continue; }
      let life = 1.0 - e.z / rippleFade;
      let wave = sin(x * 3.14159) * exp(-x * x);
      d += (v / max(r, 1e-4)) * wave * life * life / (1.0 + e.z * rippleSpeed * 3.0);
    }
    p -= d * ripple;

    let c = (center - 0.5) * asp;
    let f = field(uv);
    let q = p + wobble * 0.45 * f.xy;
    // Height: 0 at the pool's centre, 1 at its edge, growing outward onto the paper.
    let h = length(q - c) / max(size, 1e-3);

    // Paper with a little fibre, then the ink: core to body, thickening again at the rim as drying ink does.
    let paperCol = vec4f(paper.rgb * (1.0 + grain * 0.06 * f.w), 1.0);
    let ink = 1.0 - smoothstep(1.0 - bleed * 0.3, 1.0 + bleed * 0.7, h);
    let rim = smoothstep(0.72, 0.98, h) * (1.0 - smoothstep(0.98, 1.0 + bleed * 0.4, h));
    var inkCol = mix(inkCore, inkBody, smoothstep(0.0, 0.7, h));
    inkCol = mix(inkCol, inkCore, rim * 0.6);
    var col = select(paperCol, inkCol, ink > 0.5);
    if (ink > 0.002 && ink < 0.998) { col = mixOklab(paperCol, inkCol, ink); }

    // Seal mark: a small ragged drop that shares the pool's warp.
    let a = (accentPosition - 0.5) * asp;
    let ad = length(q - a) / max(accentSize, 1e-3);
    let seal = 1.0 - smoothstep(0.5, 1.25, ad + 0.5 * f.y);
    col = mix(col, accent, seal * 0.9);

    // Tide-lines: contour levels of the height, crowded toward the edge, each ring its own weight,
    // broken here and there along its length. Cream in the ink, ink-dark out on the paper.
    let ql = q + lineFree * 0.1 * drift(uv).xy;
    let hl = length(ql - c) / max(size, 1e-3);
    let g = pow(max(hl, 1e-4), crowd);
    let k = floor(g * rings);
    let wk = lineWidth * (0.6 + 0.9 * hash11(k + seed));
    var lines = isolines(g, 1.0 / max(rings, 1.0), wk);
    let outside = smoothstep(1.0 - bleed * 0.3, 1.0 + bleed * 0.7, hl);
    lines *= mix(1.0, lineOutside, outside) * pow(1.0 - smoothstep(1.0, 1.0 + lineReach, hl), 1.5);
    lines *= smoothstep(0.03, 0.12, hl);
    lines *= clamp(1.0 - lineBreak * (0.5 + 0.9 * f.z), 0.0, 1.0);
    let lineCol = mix(inkBody, lineColor, ink);
    col = mix(col, lineCol, lines * 0.9);

    // A touch of dither against banding in the soft bleed.
    let dither = (hash21(uv * viewport) - 0.5) / 255.0;
    return vec4f(col.rgb + dither, 1.0);
  `,
});
export default InkPool;
