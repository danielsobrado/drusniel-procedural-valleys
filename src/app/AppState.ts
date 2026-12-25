import { LAB_CONFIG } from '../config/labConfig';
import { normalizeProject, starterProject, type ProjectState } from './ProjectState';

/** A project with its own history, set aside for comparison. */
export interface ProjectSlot {
  readonly project: ProjectState;
  readonly undo: readonly ProjectState[];
  readonly redo: readonly ProjectState[];
}

export type StateListener = (state: ProjectState) => void;

/**
 * The project on stage: undo and redo with one step per slider drag, and an
 * autosave a moment after the last change.
 */
export class AppState {
  private project: ProjectState;
  private readonly listeners = new Set<StateListener>();
  private undoStack: ProjectState[] = [];
  private redoStack: ProjectState[] = [];
  private pendingHistoryBase: ProjectState | null = null;
  private autosaveTimer: number | null = null;

  public constructor() {
    this.project = this.restoreAutosave() ?? starterProject();
  }

  public get state(): ProjectState {
    return this.project;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0 || this.pendingHistoryBase !== null;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public undo(): boolean {
    this.flushHistory();
    const previous = this.undoStack.pop();
    if (previous === undefined) {
      return false;
    }
    this.redoStack.push(structuredClone(this.project));
    this.project = this.keepTools(previous);
    this.emit();
    return true;
  }

  public redo(): boolean {
    this.flushHistory();
    const next = this.redoStack.pop();
    if (next === undefined) {
      return false;
    }
    this.undoStack.push(structuredClone(this.project));
    this.project = this.keepTools(next);
    this.emit();
    return true;
  }

  /**
   * Apply a mutation. Coalesced edits share one undo entry with the committed
   * edit that follows them, so a drag stays a single step however long it takes.
   */
  public update(
    mutate: (draft: ProjectState) => void,
    options: { coalesce?: boolean } = {}
  ): void {
    if (this.pendingHistoryBase === null) {
      this.pendingHistoryBase = structuredClone(this.project);
    }
    const draft = structuredClone(this.project);
    mutate(draft);
    this.project = normalizeProject(draft);
    if (options.coalesce !== true) {
      this.flushHistory();
    }
    this.emit();
  }

  public replaceProject(raw: unknown): void {
    this.flushHistory();
    this.undoStack.push(structuredClone(this.project));
    this.redoStack.length = 0;
    this.project = normalizeProject(raw);
    this.emit();
  }

  /** Apply a change to tools or the view, which undo passes over. */
  public adjust(mutate: (draft: ProjectState) => void): void {
    this.flushHistory();
    const draft = structuredClone(this.project);
    mutate(draft);
    this.project = normalizeProject(draft);
    this.emit();
  }

  /** History restores the work, not the way it is viewed. */
  private keepTools(restored: ProjectState): ProjectState {
    const { view, views, quality } = this.project;
    return { ...restored, view, views, quality };
  }

  /** A copy of the present state to compare against, with an empty history. */
  public park(): ProjectSlot {
    this.flushHistory();
    return { project: structuredClone(this.project), undo: [], redo: [] };
  }

  /** Bring a parked project on stage and return the one it replaces. */
  public exchange(slot: ProjectSlot): ProjectSlot {
    this.flushHistory();
    const parked = { project: this.project, undo: this.undoStack, redo: this.redoStack };
    this.project = slot.project;
    this.undoStack = [...slot.undo];
    this.redoStack = [...slot.redo];
    this.emit();
    return parked;
  }

  public resetProject(): void {
    this.replaceProject(starterProject());
  }

  private flushHistory(): void {
    const base = this.pendingHistoryBase;
    if (base === null) {
      return;
    }
    this.pendingHistoryBase = null;
    if (JSON.stringify(base) === JSON.stringify(this.project)) {
      return;
    }
    this.undoStack.push(base);
    this.redoStack.length = 0;
    if (this.undoStack.length > LAB_CONFIG.app.historyLimit) {
      this.undoStack.shift();
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.project);
    }
    this.scheduleAutosave();
  }

  private scheduleAutosave(): void {
    if (this.autosaveTimer !== null) {
      window.clearTimeout(this.autosaveTimer);
    }
    this.autosaveTimer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          LAB_CONFIG.app.autosaveKey,
          JSON.stringify(this.project)
        );
      } catch {
        // Storage may be unavailable; autosave is best-effort.
      }
    }, LAB_CONFIG.app.autosaveDelayMs);
  }

  private restoreAutosave(): ProjectState | null {
    try {
      const raw = window.localStorage.getItem(LAB_CONFIG.app.autosaveKey);
      if (raw === null) {
        return null;
      }
      return normalizeProject(JSON.parse(raw));
    } catch {
      return null;
    }
  }
}
