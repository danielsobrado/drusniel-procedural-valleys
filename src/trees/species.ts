import { BROADLEAVES } from './species/broadleaves';
import { CONIFERS } from './species/conifers';
import { CRYSTALS } from './species/crystals';
import { FUNGI } from './species/fungi';
import { DRYLAND } from './species/dryland';
import { SHRUBS } from './species/shrubs';
import { TROPICS } from './species/tropics';
import { PLAIN_SHAPE, type TreeSpecies } from './TreeShape';

export const TREE_SPECIES: readonly TreeSpecies[] = [...BROADLEAVES, ...CONIFERS, ...TROPICS, ...DRYLAND, ...SHRUBS, ...CRYSTALS, ...FUNGI].map((row) => ({
  ...row,
  shape: { ...PLAIN_SHAPE, ...row.shape }
}));

const BY_ID = new Map(TREE_SPECIES.map((species) => [species.id, species]));

export const isTreeId = (id: string): boolean => BY_ID.has(id);

export function findSpecies(id: string): TreeSpecies {
  const species = BY_ID.get(id);
  if (species === undefined) {
    throw new Error(`There is no tree called "${id}".`);
  }
  return species;
}
