/** What a layer has to tell to take part. */
export interface LeafShadows {
  /** Whether its leaves have been drawn into the shadow map since its turn began. */
  leavesDrawn: boolean;
}

/** Frames after which the next layer goes on, if the shadow map was not drawn meanwhile. */
const PATIENCE = 12;

/**
 * Lets layers go from simple crown shadows to those of their leaves one at a
 * time. The renderer makes the shaders for a shadow when it is first drawn, and
 * for a whole valley at once that holds the page for seconds. Until its turn a
 * layer keeps its simple shadows.
 */
export class ShadowTurns<Layer extends LeafShadows = LeafShadows> {
  private readonly done = new WeakSet<Layer>();
  private readonly waiting = new Set<Layer>();
  private current: Layer | null = null;
  private frames = 0;

  public has(layer: Layer): boolean {
    return this.done.has(layer);
  }

  public ask(layer: Layer): void {
    this.waiting.add(layer);
  }

  /** Drop layers that no longer want their leaves' shadows. */
  public forget(): void {
    this.waiting.clear();
  }

  /** Call once a frame. Returns the layer whose turn it is now, which then has to be updated. */
  public next(): Layer | null {
    this.frames += 1;
    if (this.current !== null && !this.current.leavesDrawn && this.frames < PATIENCE) {
      return null;
    }
    const [layer = null] = this.waiting;
    this.current = layer;
    this.frames = 0;
    if (layer !== null) {
      this.waiting.delete(layer);
      this.done.add(layer);
      layer.leavesDrawn = false;
    }
    return layer;
  }
}
