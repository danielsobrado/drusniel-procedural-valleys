import type { VegetationEnvironment } from '../environment';
import { Fn, If, oneMinus, smoothstep, vec2, type ShaderNode } from '../tsl';
import { LOOK_VALUES } from './values';

/**
 * Rows of breakers that come in one behind the other: their height in metres (x) and the foam on them, 0..1 (y).
 * Each has a steep face towards the shore, a crest that comes down in places, and a long back with torn foam.
 */
export function breakersAt({ noise, time, water }: VegetationEnvironment, place: ShaderNode, depth: ShaderNode): ShaderNode {
  const { metres, pace, tall, face, reach, bend } = LOOK_VALUES.breakers;
  return Fn(() => {
    const seen = vec2(0).toVar();
    If(water.breakers.greaterThan(0), () => {
      const bow = noise(place.mul(vec2(0.016, 0.02))).sub(0.5).mul(bend[0]).add(noise(place.mul(vec2(0.07, 0.05)).add(13)).sub(0.5).mul(bend[1]));
      const rows = place.y.add(bow).div(metres).sub(time.mul(pace)).toVar();
      const row = rows.floor().toVar();
      // 0 in the trough before a wave, 1 in that behind it.
      const part = oneMinus(rows.sub(row)).toVar();
      const along = noise(vec2(place.x.mul(0.035).add(row.mul(7.3)), row.mul(3.1))).toVar();
      const high = smoothstep(0.22, 0.6, along).mul(0.75).add(0.25).mul(smoothstep(reach[0], reach[1], depth)).mul(oneMinus(smoothstep(reach[2], reach[3], place.y.negate()))).toVar();
      const climb = smoothstep(0, face, part);
      const back = oneMinus(smoothstep(face * 0.9, 0.95, part));
      const shape = climb.mul(back).toVar();
      const curl = noise(vec2(place.x.mul(0.19).add(row.mul(5.7)), place.y.mul(0.11))).mul(0.55).add(noise(place.mul(vec2(0.9, 0.5))).mul(0.3)).add(noise(place.mul(vec2(3.1, 1.3))).mul(0.15)).toVar();
      const breaking = smoothstep(0.42, 0.56, along.mul(0.45).add(curl.mul(0.6))).toVar();
      const crest = smoothstep(0.55, 0.95, shape).mul(smoothstep(0.3, 0.52, curl.add(breaking.mul(0.22))));
      const fall = smoothstep(face * 0.15, face * 0.7, part).mul(oneMinus(smoothstep(face, face * 1.5, part))).mul(breaking).mul(smoothstep(0.3, 0.5, noise(place.mul(vec2(2.3, 0.35)).add(row)).mul(0.6).add(curl.mul(0.45))));
      const trail = back.mul(smoothstep(face, face * 1.3, part)).mul(smoothstep(0.5, 0.66, noise(place.mul(vec2(0.55, 1.5))).mul(0.55).add(noise(place.mul(vec2(1.9, 4.2)).add(5)).mul(0.45)))).mul(0.55);
      // Foam is a net of bubbles with dark water in its holes.
      const net = smoothstep(0.3, 0.56, noise(place.mul(vec2(2.6, 4.1)).add(bow)).mul(0.5).add(noise(place.mul(vec2(7.7, 10.3))).mul(0.3)).add(noise(place.mul(19)).mul(0.2))).mul(0.62).add(0.38);
      seen.assign(vec2(shape.mul(high).mul(tall).mul(curl.mul(0.4).add(0.8)), crest.max(fall).max(trail).mul(smoothstep(0.2, 0.55, high)).mul(net).clamp()).mul(water.breakers));
    });
    return seen;
  })();
}
