// SilkBundle: a bundle of fine strands, straight and parallel where they enter, fraying apart and
// wandering as they cross the frame. A small pass works out each strand's height along x once per
// frame (one row per strand); a second pass walks the strands and draws the ones near each pixel,
// at half the columns since the strands run nearly level. The cursor parts the strands.
import {defineShader, wgsl, pass} from 'shaders/std'
import {noise2, hash11} from 'shaders/std/wgsl'

const strands = pass(wgsl`
  let j = floor(uv.y * 128.0);
  let perc = j / max(count - 1.0, 1.0);
  let x = uv.x;
  let ts = time * 0.1;
  let own = hash11(j * 3.1 + seed * 7.7);
  // Nothing before the strand's fray point, then its own wander plus a drift the bundle shares.
  let splitPoint = split + perc * fray;
  let ampN = smoothstep(splitPoint, min(1.0, splitPoint + 0.35), x);
  let wander = noise2(vec2f(x * waves * 2.2 + own * 40.0, ts * 2.5 + own * 9.0));
  let drift = noise2(vec2f(x * waves * 1.1 + 3.0, ts * 1.6 + perc * 0.8));
  let off = (wander * 0.7 + drift * 0.5) * 0.25 * amp * ampN;
  let y = position + (perc - 0.5) * spread + off;
  // Half-width in pixels; past its fray point a far strand softens, as the back of the bundle out of focus.
  let w = thickness * (1.0 - 0.5 * perc) * 0.5;
  let band = w + 3.0 * softness * ampN * perc;
  let weight = (1.0 - taper * pow(perc, 0.6)) * (0.75 + 0.25 * hash11(j * 1.7 + seed)) * sqrt(w / band);
  return vec4f(y, band, weight, 1.0);
`, {size: [512, 128]})

const drawn = pass(wgsl`
  let asp = viewport.x / viewport.y;
  let a = radians(angle);
  let ca = cos(a);
  let sa = sin(a);
  let pr = (uv - 0.5) * vec2f(asp, 1.0);
  let rp = vec2f(pr.x * ca - pr.y * sa, pr.x * sa + pr.y * ca);
  let x = rp.x / asp + 0.5;
  var y = rp.y + 0.5;
  // The cursor parts the strands: pixels near it map to strands nearer its own height.
  let m = (clamp(pointer, vec2f(0.0), vec2f(1.0)) - 0.5) * vec2f(asp, 1.0);
  let mr = vec2f(m.x * ca - m.y * sa, m.x * sa + m.y * ca);
  let dm = rp - mr;
  let pull = exp(-dot(dm, dm) / (partRadius * partRadius)) * pointerPresence * parting;
  y = mr.y + 0.5 + (y - (mr.y + 0.5)) / (1.0 + pull);
  let n = count;
  // shortcut: a strand wandering past a quarter of amp from its rest height is skipped, which can
  // end it mid-air on a rare frame; widen reach or sort the rows if that ever shows.
  let reach = 0.25 * amp + 4.0 * thickness / targetSize.y;
  let jLo = max(i32(floor(((y - reach - position) / spread + 0.5) * (n - 1.0))), 0);
  let jHi = min(i32(ceil(((y + reach - position) / spread + 0.5) * (n - 1.0))), i32(n) - 1);
  var acc = 0.0;
  var col = vec3f(0.0);
  for (var j = jLo; j <= jHi; j++) {
    let fj = f32(j);
    let pc = fj / max(n - 1.0, 1.0);
    let s = strands(vec2f(x, (fj + 0.5) / 128.0));
    let d = abs(y - s.x) * targetSize.y;
    let t = max(1.0 - d / (2.0 * s.y), 0.0);
    let k = t * t * s.z;
    acc += k;
    col += k * mix(colorA.rgb, colorB.rgb, pc);
  }
  col = col / max(acc, 1e-4);
  let strength = clamp(acc * brightness, 0.0, 1.0);
  return vec4f(mix(background.rgb, col, strength), 1.0);
`, {scale: [0.5, 1]})

export const SilkBundle = defineShader({
  name: 'SilkBundle',
  description: 'Silk strands that fray apart and part around the cursor',
  animatedTime: {speed: 'speed'},
  props: {
    background: {default: '#0b0a0c', ui: {type: 'color', label: 'Field', group: 'Colors'}},
    colorA: {default: '#eadfcd', ui: {type: 'color', label: 'Thread', group: 'Colors'}},
    colorB: {default: '#c98a3a', ui: {type: 'color', label: 'Accent (far strands)', group: 'Colors'}},
    brightness: {default: 1.0, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Brightness', group: 'Colors'}},
    count: {default: 44, ui: {type: 'range', min: 4, max: 96, step: 1, label: 'Strands', group: 'Bundle'}},
    spread: {default: 0.42, ui: {type: ['range', 'map'], min: 0.05, max: 1.2, step: 0.01, label: 'Spread', group: 'Bundle'}},
    amp: {default: 0.6, ui: {type: ['range', 'map'], min: 0, max: 2, step: 0.05, label: 'Wander', group: 'Bundle'}},
    waves: {default: 1.0, ui: {type: 'range', min: 0.2, max: 3, step: 0.05, label: 'Wave scale', group: 'Bundle'}},
    split: {default: 0.1, ui: {type: 'range', min: 0, max: 0.8, step: 0.01, label: 'Fray starts at', group: 'Bundle'}},
    fray: {default: 0.6, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Fray', group: 'Bundle'}},
    angle: {default: 10, ui: {type: ['range', 'map'], min: -60, max: 60, step: 0.5, label: 'Angle', group: 'Bundle'}},
    position: {default: 0.68, ui: {type: ['range', 'map'], min: 0, max: 1, step: 0.01, label: 'Height', group: 'Bundle'}},
    thickness: {default: 1.2, ui: {type: 'range', min: 0.3, max: 4, step: 0.1, label: 'Thickness (px)', group: 'Bundle'}},
    softness: {default: 1.0, ui: {type: 'range', min: 0, max: 4, step: 0.1, label: 'Fray softness', group: 'Bundle'}},
    taper: {default: 0.7, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Taper', group: 'Bundle'}},
    parting: {default: 0.6, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Cursor parting', group: 'Interaction'}},
    partRadius: {default: 0.25, ui: {type: 'range', min: 0.05, max: 0.8, step: 0.01, label: 'Parting radius', group: 'Interaction'}},
    seed: {default: 3, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Bundle'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {noise2, hash11, strands, drawn},
  paint: wgsl`return drawn(uv);`,
});
export default SilkBundle;
