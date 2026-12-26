interface Disc {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** Remembers what stands where, to keep plants apart and to find the shade of trees. */
export class SpacingGrid {
  private readonly cells = new Map<number, Disc[]>();
  private widest = 0;

  public constructor(private readonly cell: number) {}

  public add(x: number, z: number, radius: number): void {
    const key = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
    const found = this.cells.get(key);
    if (found === undefined) {
      this.cells.set(key, [{ x, z, radius }]);
    } else {
      found.push({ x, z, radius });
    }
    this.widest = Math.max(this.widest, radius);
  }

  /** Whether a disc overlaps one that is already there; `overlap` lets them share some room. */
  public isFree(x: number, z: number, radius: number, overlap = 1): boolean {
    let free = true;
    this.near(x, z, radius + this.widest, (disc) => {
      const room = (disc.radius + radius) * overlap;
      free &&= (disc.x - x) ** 2 + (disc.z - z) ** 2 >= room * room;
    });
    return free;
  }

  /** 1 on a disc, falling to 0 `reach` metres outside its rim. */
  public closeness(x: number, z: number, reach: number): number {
    let closest = 0;
    this.near(x, z, this.widest + reach, (disc) => {
      closest = Math.max(closest, Math.min(1, 1 - (Math.hypot(disc.x - x, disc.z - z) - disc.radius) / reach));
    });
    return closest;
  }

  /** 0 in the open to 1 under crowns. */
  public shade(x: number, z: number): number {
    let light = 1;
    this.near(x, z, this.widest * 1.25, (disc) => {
      const distance = Math.hypot(disc.x - x, disc.z - z) / (disc.radius * 1.25);
      light *= 1 - 0.8 * Math.max(0, 1 - distance * distance);
    });
    return 1 - light;
  }

  private near(x: number, z: number, reach: number, visit: (disc: Disc) => void): void {
    const [low, high] = [-reach, reach].map((d) => [Math.floor((x + d) / this.cell), Math.floor((z + d) / this.cell)]);
    for (let i = low[0]; i <= high[0]; i += 1) {
      for (let j = low[1]; j <= high[1]; j += 1) {
        this.cells.get(this.key(i, j))?.forEach(visit);
      }
    }
  }

  private key(i: number, j: number): number {
    return (i + 32768) * 65536 + (j + 32768);
  }
}
