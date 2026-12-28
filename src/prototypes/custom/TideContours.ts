// TideContours: a height field drawn as contour lines, lit from one side. The water level rises
// and falls like a slow tide, the isolines flowing as it finds new ground. The cursor is a weight
// pressing the surface: the lines bend around it and recover.
import {defineShader, wgsl, simulate, op, pass, pointer, pointerSpeed, p} from 'shaders/std'
import {fbm2, isolines} from 'shaders/std/wgsl'

export const TideContours = defineShader({
  name: 'TideContours',
  description: 'Contour lines under a rising tide, pressed by the cursor',
  animatedTime: {speed: 'speed'},
  props: {
    land: {default: '#1d2126', ui: {type: 'color', label: 'Land', group: 'Colors'}},
    line: {default: '#9aa3ad', ui: {type: 'color', label: 'Contour', group: 'Colors'}},
    water: {default: '#132840', ui: {type: 'color', label: 'Shallow water', group: 'Colors'}},
    deep: {default: '#070f1a', ui: {type: 'color', label: 'Deep water', group: 'Colors'}},
    shore: {default: '#d8dee4', ui: {type: 'color', label: 'Shoreline', group: 'Colors'}},
    scale: {default: 2.2, ui: {type: ['range', 'map'], min: 0.5, max: 6, step: 0.1, label: 'Terrain scale', group: 'Terrain'}},
    lines: {default: 16, ui: {type: 'range', min: 4, max: 40, step: 1, label: 'Contours', group: 'Terrain'}},
    lineWidth: {default: 1, ui: {type: 'range', min: 0.5, max: 3, step: 0.1, label: 'Line width (px)', group: 'Terrain'}},
    relief: {default: 0.2, ui: {type: 'range', min: 0, max: 1, step: 0.02, label: 'Relief shading', group: 'Terrain'}},
    lightAngle: {default: 135, ui: {type: 'range', min: 0, max: 360, step: 5, label: 'Light angle', group: 'Terrain'}},
    tideLow: {default: 0.36, ui: {type: 'range', min: 0, max: 1, step: 0.01, label: 'Low tide', group: 'Tide'}},
    tideHigh: {default: 0.62, ui: {type: 'range', min: 0, max: 1, step: 0.01, label: 'High tide', group: 'Tide'}},
    tidePeriod: {default: 90, ui: {type: 'range', min: 10, max: 300, step: 5, label: 'Tide period (s)', group: 'Tide'}},
    press: {default: 0.12, ui: {type: 'range', min: 0, max: 0.4, step: 0.01, label: 'Cursor weight', group: 'Interaction'}},
    pressRadius: {default: 0.08, ui: {type: 'range', min: 0.02, max: 0.3, step: 0.005, label: 'Weight radius', group: 'Interaction'}},
    settle: {default: 2, ui: {type: 'range', min: 0.1, max: 8, step: 0.1, label: 'Recover', group: 'Interaction'}},
    quietAt: {default: {x: 0.28, y: 0.42}, ui: {type: 'position', label: 'Quiet area', group: 'Terrain'}},
    quietRadius: {default: 0.8, ui: {type: 'range', min: 0, max: 1.5, step: 0.01, label: 'Quiet radius', group: 'Terrain'}},
    quietDepth: {default: 0.75, ui: {type: 'range', min: 0, max: 1, step: 0.05, label: 'Quiet depth', group: 'Terrain'}},
    seed: {default: 3, ui: {type: 'range', min: 0, max: 100, step: 1, label: 'Seed', group: 'Terrain'}},
    speed: {default: 1, ui: {type: 'range', min: 0, max: 3, step: 0.05, label: 'Speed', group: 'Animation'}},
  },
  inputs: {
    fbm2, isolines,
    field: simulate.grid({
      resolution: [256, 144], history: 2,
      step: [op.wave({damping: p('settle')}), op.splat({at: pointer(), amount: pointerSpeed({max: 2}), radius: p('pressRadius')})],
    }),
    // The height field is smooth, so half resolution is plenty and saves most of the cost.
    height: pass(wgsl`
      let q = (uv - 0.5) * vec2f(aspect, 1.0) * scale + vec2f(seed * 7.3, seed * 1.7);
      return vec4f(fbm2(q, 4) * 0.5 + 0.5 - field.smooth(uv).x * press, 0.0, 0.0, 1.0);
    `, {scale: 0.35, format: 'rgba16float'}),
  },
  paint: wgsl`
    let hgt = height(uv).x;
    // Derivatives first, before anything branches.
    let slope = vec2f(dpdx(hgt), dpdy(hgt)) * viewport.y;
    let aa = fwidth(hgt);
    let iso = isolines(hgt, 1.0 / lines, lineWidth);
    let tide = mix(tideLow, tideHigh, 0.5 - 0.5 * cos(time * 6.283185 / tidePeriod));
    let la = radians(lightAngle);
    let shade = clamp(0.5 - dot(slope, vec2f(cos(la), sin(la))) * relief, 0.0, 1.0);
    let quiet = 1.0 - quietDepth * (1.0 - smoothstep(0.0, quietRadius, length((uv - quietAt) * vec2f(aspect, 1.7))));
    // Land: shaded ground with contour lines.
    let ground = land.rgb * (0.7 + 0.6 * shade);
    let landCol = mix(ground, line.rgb, iso * 0.65 * quiet);
    // Water: deepens with depth, contours faint beneath it.
    let depth = clamp((tide - hgt) * 4.0, 0.0, 1.0);
    let waterCol = mix(mix(water.rgb, deep.rgb, depth), line.rgb * 0.5, iso * 0.2 * quiet);
    let isWater = smoothstep(-aa, aa, tide - hgt);
    let shoreLine = 1.0 - smoothstep(0.0, aa * 2.0 + 0.0015, abs(hgt - tide));
    var col = mix(landCol, waterCol, isWater);
    col += shore.rgb * shoreLine * 0.3 * quiet;
    return vec4f(col, 1.0);
  `,
});
export default TideContours;
