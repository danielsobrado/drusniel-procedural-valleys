import { INTERFACE_CONFIG } from '../config/interfaceConfig';
import { snapToRange } from '../config/labConfig';
import type { Control, ControlGroup } from '../ui/ParameterCatalog';
import { startingPoint, type ProjectState } from './ProjectState';

function randomValue(control: Control, start: ProjectState, random: () => number): number | string | undefined {
  if (control.type === 'toggle') {
    return undefined;
  }
  if ('options' in control) {
    return control.options[Math.floor(random() * control.options.length)].id;
  }
  const { range } = control;
  const span = range.max - range.min;
  if (control.type === 'number') {
    return snapToRange(range.min + random() * span, range);
  }
  // Two draws gather the results around the starting point.
  const offset = (random() + random() - 1) * span * INTERFACE_CONFIG.limits.randomSpread;
  return snapToRange(control.read(start) + offset, range);
}

/** Vary the unlocked groups around the preset the project started from. */
export function randomise(
  draft: ProjectState,
  groups: readonly ControlGroup[],
  locked: ReadonlySet<string>,
  random: () => number = Math.random
): void {
  const start = startingPoint(draft);
  for (const group of groups) {
    if (locked.has(group.id)) {
      continue;
    }
    for (const control of group.controls) {
      const value = control.fixed === true ? undefined : randomValue(control, start, random);
      if (value !== undefined) {
        control.write(draft, value as never);
      }
    }
  }
}
