// LineField: a field of fine parallel lines, bent by a sum of slow sines, tilted across the frame.
// A soft band of light drifts through them and brightens the lines it crosses; where the lines fold
// close together they catch light too. The cursor pinches the lines toward itself.
import {defineShader, wgsl} from 'shaders/std'
import {noise2, hash21} from 'shaders/std/wgsl'

export const LineField = defineShader({
  name: 'LineField',
  description: 'Fine lines in silky waves with a band of light',
  animatedTime: {speed: 'speed'},
  props: {
    background: {default: '#0b0a0c', ui: {type: 'color', label: 'Field', group: 'Colors'}},
    lineColor: {default: '#3b3840', ui: {type: 'color', label: 'Lines', group: 'Colors'}},
    lightColor: {default: '#e8c99a', ui: {type: 'color', label: 'Light', group: 'Colors'}},
    brightness: {default: 1.0, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Brightness', group: 'Colors'}},
    lines: {default: 42, ui: {type: ['range', 'map'], min: 10, max: 200, step: 1, label: 'Line count', group: 'Lines'}},
    lineWidth: {default: 1.0, ui: {type: 'range', min: 0.3, max: 5, step: 0.1, label: 'Width (px)', group: 'Lines'}},
    glow: {default: 0.25, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Halo', group: 'Lines'}},
    highlight: {default: 1.0, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Light band strength', group: 'Light'}},
    highlightWidth: {default: 0.7, ui: {type: 'range', min: 0.2, max: 3, step: 0.05, label: 'Light band width', group: 'Light'}},
    warp: {default: 1.4, ui: {type: ['range', 'map'], min: 0, max: 3, step: 0.05, label: 'Warp', group: 'Lines'}},
    scale: {default: 1.0, ui: {type: 'range', min: 0.3, max: 3, step: 0.05, label: 'Warp scale', group: 'Lines'}},
    rotation: {default: -28, ui: {type: ['range', 'map'], min: -90, max: 90, step: 0.5, label: 'Tilt', group: 'Lines'}},
    lens: {default: 0.25, ui: {type: 'range', min: 0.05, max: 0.8, step: 0.01, label: 'Cursor lens radius', group: 'Interaction'}},
    lensPull: {default: 0.6, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Cursor lens pull', group: 'Interaction'}},
    speed: {default: 0.3, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {noise2, hash21},
  helpers: wgsl`
    fn bendAt(p: vec2f, t: f32, warp: f32, scale: f32) -> f32 {
      let q = p * 2.0 / scale;
      var w = 0.6 * sin(q.x * 0.55 + t * 0.4 + 0.6 * sin(q.y * 0.9 - t * 0.28));
      w += 0.21 * sin(q.x * 1.3 - t * 0.33 + q.y * 0.8 + 1.3);
      w += 0.12 * sin(q.y * 2.3 + q.x * 0.9 - t * 0.37 + 0.4);
      return w * warp * scale * 0.46;
    }
    // The band of light: a drifting river across the warped height, plus a fainter second band.
    fn riverAt(p: vec2f, y: f32, t: f32, widthK: f32) -> f32 {
      let drift = 0.7 * (0.18 * sin(p.x * 1.6 - t * 0.33 + 0.7) + 0.1 * sin(p.x * 3.1 + t * 0.21));
      let center = 0.5 * (0.2 * sin(t * 0.17) + 0.08 * sin(t * 0.29 + 1.3));
      let width = 0.13 * widthK;
      let near = (y - center - drift) / width;
      let far = (y + 0.22 * sin(t * 0.13 + 2.0) - drift * 0.6 + 0.3) / (width * 0.55);
      return max(exp(-near * near), exp(-far * far) * 0.7);
    }
  `,
  paint: wgsl`
    let r = radians(rotation);
    let cr = cos(r);
    let sr = sin(r);
    let p0 = (uv - 0.5) * vec2f(aspect, 1.0);
    var p = vec2f(p0.x * cr - p0.y * sr, p0.x * sr + p0.y * cr);
    let t = time;
    // The cursor lens pinches the lines toward its own height.
    let m0 = (clamp(pointer, vec2f(0.0), vec2f(1.0)) - 0.5) * vec2f(aspect, 1.0);
    let m = vec2f(m0.x * cr - m0.y * sr, m0.x * sr + m0.y * cr);
    let toM = p - m;
    let lensK = exp(-dot(toM, toM) / (lens * lens)) * pointerPresence;
    p.y -= (p.y - m.y) * lensK * lensPull;
    let y = p.y + bendAt(p, t, warp, scale);
    let phi = y * lines;
    let fw = max(fwidth(phi), 1e-5);
    let crowd = smoothstep(0.18, 0.5, fw);
    let fold = smoothstep(1.3, 2.2, fw * viewport.y / lines);
    let shimmer = mix(1.0, smoothstep(0.15, 0.85, 0.5 + 0.5 * noise2(vec2f(y * 1.6 + t * 0.07, p.x * 0.55 - t * 0.22))), 0.5);
    let lit = max(riverAt(p, y, t, highlightWidth), fold * 0.9) * shimmer;
    var light = mix(1.0, 0.07 + 0.93 * lit, highlight);
    light += (1.0 - light) * min(lensK * 0.9, 1.0);
    let dist = abs(fract(phi + 0.5) - 0.5) / fw;
    let width = lineWidth * (1.0 + 1.5 * lit * highlight);
    var cover = 1.0 - smoothstep(width * 0.5 - 0.6, width * 0.5 + 0.6, dist);
    cover = mix(cover, min(width * fw, 1.0), crowd);
    let halo = exp(-dist / 2.2) * (1.0 - crowd) * glow;
    let thread = mix(1.0, 0.55 + 0.45 * hash21(vec2f(floor(phi + 0.5), 7.3)), 0.45 * (1.0 - crowd));
    let strength = (cover + halo) * thread * light * brightness;
    let tint = mix(lineColor.rgb, lightColor.rgb, clamp(lit, 0.0, 1.0));
    return vec4f(clamp(background.rgb + tint * strength, vec3f(0.0), vec3f(1.0)), 1.0);
  `,
});
export default LineField;
