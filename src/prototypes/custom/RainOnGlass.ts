// RainOnGlass: the page seen through a rained-on window. Drops run down the glass and the field
// beyond is blurred and dim under condensation. Moving the cursor wipes the condensation and the
// sharp colour shows through, then fogs back over.
import {defineShader, wgsl, simulate, op, pass, blur} from 'shaders/std'
import {hash11, hash21, hash22} from 'shaders/std/wgsl'

// The scene beyond the glass: an evening with a few lights. Half resolution is plenty.
const scene = pass(wgsl`
  let q = (uv - 0.5) * vec2f(aspect, 1.0);
  var col = mix(skyTop.rgb, skyBottom.rgb, smoothstep(0.05, 0.95, uv.y));
  for (var i = 0; i < 16; i++) {
    let fi = f32(i);
    let r = hash22(vec2f(fi, seed));
    let at = vec2f((r.x - 0.5) * aspect, mix(-0.15, 0.45, r.y));
    let lc = select(warmLight.rgb, coolLight.rgb, hash11(fi + seed * 3.0) > 0.7);
    let d = length(q - at);
    let flick = 0.85 + 0.15 * sin(time * (0.7 + r.x) + fi);
    col += lc * (1.0 - smoothstep(0.012, 0.018, d) + 0.12 * exp(-d * d / 0.01)) * flick * lightAmount;
  }
  return vec4f(col, 1.0);
`, {scale: 0.25})
const soft = blur(scene, {radius: 45})

export const RainOnGlass = defineShader({
  name: 'RainOnGlass',
  description: 'Rain running down a fogged window the cursor wipes clear',
  animatedTime: {speed: 'speed'},
  props: {
    skyTop: {default: '#0b0f18', ui: {type: 'color', label: 'Sky', group: 'Scene'}},
    skyBottom: {default: '#2a2430', ui: {type: 'color', label: 'Street', group: 'Scene'}},
    warmLight: {default: '#ffbf7a', ui: {type: 'color', label: 'Warm lights', group: 'Scene'}},
    coolLight: {default: '#8fb8ff', ui: {type: 'color', label: 'Cool lights', group: 'Scene'}},
    lightAmount: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Light strength', group: 'Scene'}},
    fogColor: {default: '#8d9099', ui: {type: 'color', label: 'Condensation', group: 'Glass'}},
    fogTint: {default: 0.22, ui: {type: 'range', min: 0, max: 1, step: 0.02, label: 'Condensation density', group: 'Glass'}},
    regrow: {default: 14, ui: {type: 'range', min: 2, max: 60, step: 1, label: 'Fogs back in (s)', group: 'Glass'}},
    wipeRadius: {default: 0.16, ui: {type: 'range', min: 0.03, max: 0.5, step: 0.01, label: 'Wipe radius', group: 'Glass'}},
    dropSize: {default: 1, ui: {type: 'range', min: 0.4, max: 2, step: 0.05, label: 'Drop size', group: 'Rain'}},
    dropDensity: {default: 0.7, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Rain density', group: 'Rain'}},
    fall: {default: 1, ui: {type: 'range', min: 0.2, max: 3, step: 0.05, label: 'Fall speed', group: 'Rain'}},
    refract: {default: 0.05, ui: {type: 'range', min: 0, max: 0.15, step: 0.005, label: 'Refraction', group: 'Rain'}},
    seed: {default: 2, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Scene'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  helpers: wgsl`
    // One layer of drops on a grid of tall cells: .xy the glass normal's tilt, .z drop coverage.
    fn dropLayer(uv: vec2f, t: f32, cellsX: f32, k: f32) -> vec3f {
      let cellSize = vec2f(1.0 / cellsX, 2.2 / cellsX);
      let gp = uv * vec2f(aspect, 1.0) / cellSize;
      let id = floor(gp) + k;
      let f = fract(gp);
      let h = hash22(id);
      // Each pass down the cell is one drop; it respawns at a new x each time.
      let tt = t * fall * (0.05 + 0.06 * h.x) + h.y * 10.0;
      let lap = floor(tt);
      let ph = fract(tt);
      let hk = hash22(id * 1.7 + lap * 13.1);
      let show = step(hk.x, dropDensity);
      let x = 0.2 + 0.6 * hk.y + 0.04 * sin(ph * 30.0 + h.x * 6.0);
      let y = 0.05 + 0.9 * ph;
      let r = 0.014 * dropSize * (0.7 + 0.6 * hk.y);
      let dv = (f - vec2f(x, y)) * cellSize;
      let d = length(dv * vec2f(1.0, 0.8));
      let mask = (1.0 - smoothstep(r * 0.75, r, d)) * show;
      var n = dv / r * mask;
      var cov = mask;
      // Droplets left behind on the drop's path above it.
      let rows = 9.0;
      let ry = floor(f.y * rows);
      let tp = vec2f(x + (hash21(id + ry * 3.3 + lap) - 0.5) * 0.05, (ry + 0.5) / rows);
      let keep = step(tp.y, y - 0.03) * step(hash21(id * 2.1 + ry + lap), 0.6) * show;
      let dv2 = (f - tp) * cellSize;
      let d2 = length(dv2);
      let r2 = r * 0.35;
      let m2 = (1.0 - smoothstep(r2 * 0.6, r2, d2)) * keep;
      n += dv2 / r2 * m2;
      cov = max(cov, m2);
      return vec3f(n, cov);
    }
  `,
  inputs: {
    hash11, hash21, hash22, scene, soft,
    // Two layers of drops, worked out at half resolution: .xy the glass tilt, .z drop coverage.
    drops: pass(wgsl`
      let d1 = dropLayer(uv, time, 5.0, 0.0);
      let d2 = dropLayer(uv, time, 8.0, 37.0);
      return vec4f(d1.xy + d2.xy, max(d1.z, d2.z), 1.0);
    `, {scale: 0.5, format: 'rgba16float'}),
    // Condensation: 1 fogged, 0 clear. The pointer wipes it; it grows back over `regrow` seconds.
    fog: simulate.grid({
      resolution: [256, 144],
      init: wgsl`return vec4f(1.0, 0.0, 0.0, 0.0);`,
      step: [op.kernel(wgsl`
        let c = read(cell);
        let d = length((cellUV - pointer) * vec2f(aspect, 1.0));
        let wipe = (1.0 - smoothstep(wipeRadius * 0.5, wipeRadius, d)) * pointerPresence;
        let f = min(c.x + dt / regrow, 1.0) * (1.0 - wipe * min(dt * 10.0, 1.0));
        return vec4f(f, 0.0, 0.0, 0.0);
      `)],
    }),
  },
  paint: wgsl`
    let dr = drops(uv);
    let n = dr.xy;
    let drop = dr.z;
    let fogged = fog.smooth(uv).x;
    let clear = max(drop, 1.0 - fogged);
    let sharp = scene(uv + n * refract).rgb;
    let misted = mix(soft(uv).rgb, fogColor.rgb, fogTint);
    var col = mix(misted, sharp, clear);
    // A thin rim of light on each drop's lower edge.
    col += vec3f(0.08) * drop * clamp(n.y, 0.0, 1.0);
    return vec4f(col, 1.0);
  `,
});
export default RainOnGlass;
