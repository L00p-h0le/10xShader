// PenTrace: one line drawing itself across the frame, a plotter or oscilloscope trace, leaving a
// fading phosphor trail. The pen follows the cursor with a long lag and never quite stops, so a
// visitor steers the drawing without ever controlling it.
import {defineShader, wgsl, simulate, op, previousFrame} from 'shaders/std'
import {sdSegment} from 'shaders/std/wgsl'

export const PenTrace = defineShader({
  name: 'PenTrace',
  description: 'A pen that never stops, trailing phosphor',
  animatedTime: {speed: 'speed'},
  props: {
    screen: {default: '#0a0c0b', ui: {type: 'color', label: 'Screen', group: 'Colors'}},
    ink: {default: '#b8f0c4', ui: {type: 'color', label: 'Trace', group: 'Colors'}},
    width: {default: 1.4, ui: {type: 'range', min: 0.5, max: 6, step: 0.1, label: 'Line width (px)', group: 'Trace'}},
    halfLife: {default: 2.5, ui: {type: 'range', min: 0.2, max: 12, step: 0.1, label: 'Trail half-life (s)', group: 'Trace'}},
    headGlow: {default: 0.5, ui: {type: 'range', min: 0, max: 2, step: 0.05, label: 'Head glow', group: 'Trace'}},
    follow: {default: 0.7, ui: {type: 'range', min: 0.1, max: 6, step: 0.05, label: 'Follow (higher is quicker)', group: 'Motion'}},
    orbit: {default: 0.03, ui: {type: 'range', min: 0, max: 0.15, step: 0.005, label: 'Restlessness', group: 'Motion'}},
    orbitSpeed: {default: 1.3, ui: {type: 'range', min: 0.1, max: 6, step: 0.1, label: 'Restless speed', group: 'Motion'}},
    wander: {default: 0.36, ui: {type: 'range', min: 0, max: 0.5, step: 0.01, label: 'Idle wander', group: 'Motion'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    sdSegment,
    last: previousFrame(),
    // The pen: .xy where it is now, .zw where it was last frame.
    pen: simulate.grid({
      resolution: 2, precision: 'full',
      init: wgsl`return vec4f(0.5, 0.5, 0.5, 0.5);`,
      step: [op.kernel(wgsl`
        let c = read(cell);
        let idle = vec2f(0.5 + wander * 0.9 * sin(time * 0.23 + 1.0), 0.5 + wander * 0.6 * sin(time * 0.31));
        let goal = mix(idle, clamp(pointer, vec2f(0.0), vec2f(1.0)), pointerPresence)
          + orbit * vec2f(cos(time * orbitSpeed) / aspect, sin(time * orbitSpeed * 1.37));
        let pos = mix(c.xy, goal, 1.0 - exp(-dt * follow));
        return vec4f(pos, c.xy);
      `)],
    }),
  },
  paint: wgsl`
    let s = pen.cell(vec2i(0));
    let a = vec2f(aspect, 1.0);
    let d = sdSegment(uv * a, s.zw * a, s.xy * a);
    let px = 1.0 / viewport.y;
    let w = width * px;
    let line = 1.0 - smoothstep(w * 0.5 - px, w * 0.5 + px, d);
    let head = exp(-d * d / (72.0 * w * w)) * headGlow;
    let inkNow = ink.rgb * clamp(line + head, 0.0, 1.0);
    // The trail is last frame's light over the screen colour, dimmed by the half-life.
    let trail = max(last(uv).rgb - screen.rgb, vec3f(0.0)) * exp(-dt * 0.6931 / halfLife);
    return vec4f(screen.rgb + max(trail, inkNow), 1.0);
  `,
});
export default PenTrace;
