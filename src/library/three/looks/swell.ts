import { Vector2 } from 'three/webgpu';
import type { VegetationEnvironment } from '../environment';
import { cos, float, mix, oneMinus, pow, sin, smoothstep, uniform, vec2, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/** Height of the waves in metres (x), and how near their crests are to breaking, 0..1 (y). */
export function swellAt(environment: VegetationEnvironment, place: ShaderNode, depth: ShaderNode): ShaderNode {
  const { waves, sharp, inshore, shoal } = LOOK_VALUES.swell;
  const { noise, time, windDirection, water } = environment;
  // Waves turn towards the shore, wherever the wind comes from.
  const course = windDirection.add(uniform(new Vector2(0, inshore))).normalize().toVar();
  const bent = place.add(vec2(noise(place.mul(0.021)), noise(place.mul(0.021).add(23))).sub(0.5).mul(17)).toVar();
  const groups = noise(place.mul(vec2(0.013, 0.02)).sub(course.mul(time.mul(0.05)))).mul(1.5).add(0.2).toVar();
  let height: ShaderNode = float(0);
  let crest: ShaderNode = float(0);
  let whole = 0;
  waves.forEach(([length, metres, turn], index) => {
    const along = course.x.mul(Math.cos(turn)).sub(course.y.mul(Math.sin(turn))).mul(bent.x).add(course.x.mul(Math.sin(turn)).add(course.y.mul(Math.cos(turn))).mul(bent.y));
    const pace = (Math.PI * 2) / length;
    const rise = pow(sin(along.mul(pace).sub(time.mul(Math.sqrt(9.8 * pace))).add(index * 1.7)).mul(0.5).add(0.5), sharp).toVar();
    height = height.add(rise.sub(0.3).mul(metres).mul(index < 2 ? groups : float(1)));
    if (index < 2) {
      crest = crest.add(rise.mul(metres));
      whole += metres;
    }
  });
  const tame = smoothstep(0, shoal, depth);
  return vec2(height.mul(water.swell).mul(tame.mul(0.85).add(0.15)), crest.div(whole).mul(groups.mul(0.5).add(0.5)));
}

/** Foam on breaking crests with streaks behind them, and lines of surf that run up the shore, 0..1. */
export function foamAt({ noise, time, water, windDirection }: VegetationEnvironment, place: ShaderNode, depth: ShaderNode, crest: ShaderNode, distance: ShaderNode): ShaderNode {
  const { breaks, streaks, surf } = LOOK_VALUES.foam;
  const across = vec2(windDirection.y.negate(), windDirection.x);
  const blown = vec2(place.dot(windDirection), place.dot(across)).toVar();
  const near = oneMinus(smoothstep(20, 90, distance));
  const lace = noise(place.mul(2.1)).mul(0.5).add(noise(place.mul(6.3)).mul(0.3)).add(noise(place.mul(17)).mul(0.2)).toVar();
  const holes = mix(float(0.5), lace, near.mul(0.45).add(0.55)).toVar();
  const caps = smoothstep(breaks[0], breaks[1], crest.add(noise(place.mul(vec2(0.11, 0.23))).sub(0.5).mul(0.75)).add(holes.sub(0.5).mul(0.5)));
  const trails = smoothstep(0.6, 0.78, noise(blown.mul(vec2(0.08, 0.75))).mul(0.6).add(holes.mul(0.4))).mul(streaks);
  // Each line of surf runs in, thins out on the sand and leaves lace behind.
  const run = depth.mul(surf.lines).add(time.mul(surf.pace)).add(noise(place.mul(0.07)).mul(1.3)).toVar();
  const roller = pow(cos(run.mul(Math.PI)).abs(), 3).mul(oneMinus(smoothstep(surf.from * 0.55, surf.from, depth)));
  const wash = oneMinus(smoothstep(0.02, surf.wash, depth)).mul(smoothstep(0.3, 0.6, noise(place.mul(vec2(0.13, 0.31)))).mul(0.5).add(0.38));
  const shore = smoothstep(0.42, 0.75, roller.mul(0.75).max(wash).add(holes.sub(0.5).mul(0.9)));
  return caps.max(trails).max(shore).mul(water.foam).clamp();
}
