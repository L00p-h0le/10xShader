// Custom component "Click Ripple" from the Shaders shader "Ink Drift — sumi in water". Edit freely.
// shaders:type Custom:ClickRipple_4f0fab7a
// Click Ripple: every click on the canvas sends one ring of displacement outward
// through the layers beneath, like a drop landing on wet ink. Several clicks overlap.
import {defineShader, wgsl, events} from 'shaders/std'

export const ClickRipple = defineShader({
  name: "ClickRipple_4f0fab7a",
  description: 'A ring of displacement that spreads from each click and fades',
  props: {
    strength: {default: 0.025, ui: {type: ['range', 'map'], min: 0, max: 0.1, step: 0.001, label: 'Strength'}},
    spread: {default: 0.35, ui: {type: 'range', min: 0.05, max: 1.5, step: 0.01, label: 'Spread speed'}},
    ringWidth: {default: 0.07, ui: {type: ['range', 'map'], min: 0.01, max: 0.3, step: 0.005, label: 'Ring width'}},
    fade: {default: 3, ui: {type: 'range', min: 0.3, max: 6, step: 0.1, label: 'Duration (s)'}},
  },
  inputs: {clicks: events('click', {max: 8, maxAge: 6})},
  effect: wgsl`
    let asp = vec2f(aspect, 1.0);
    let q = uv * asp;
    var d = vec2f(0.0);
    for (var i = 0; i < 8; i++) {
      let e = clicks(i);
      if (e.z < 0.0 || e.z > fade) { continue; }
      let v = q - e.xy * asp;
      let r = length(v);
      let front = e.z * spread;
      let x = (r - front) / ringWidth;
      if (abs(x) > 3.0) { continue; }
      let life = 1.0 - e.z / fade;
      let wave = sin(x * 3.14159) * exp(-x * x);
      let env = life * life / (1.0 + front * 3.0);
      d += (v / max(r, 1e-4)) * wave * env * strength;
    }
    return textureSampleLevel(childTexture, childSampler, uv - d / asp, 0.0);
  `,
});
export default ClickRipple;
