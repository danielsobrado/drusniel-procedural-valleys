import { INTERFACE_CONFIG, LAB_PRESETS } from '../config/interfaceConfig';
import { LAB_CONFIG, type QualityId } from '../config/labConfig';
import { exportPlantGlb, exportTreeGlb } from '../export/exportGlb';
import { Stage } from '../engine/Stage';
import { SEASONS, type SeasonName } from '../library/three/environment';
import { VegetationKit } from '../library/three/VegetationKit';
import { findGrass } from '../blades/grasses';
import { findSpecies } from '../trees/species';
import { generatePlant, plantLabel } from '../understory/plants';
import { CostTable } from '../ui/CostTable';
import { CostTrial } from './CostTrial';
import { LevelTable } from '../ui/LevelTable';
import { StageMarks } from '../ui/StageMarks';
import { Inspector } from '../ui/Inspector';
import { LibraryPanel } from '../ui/LibraryPanel';
import { Shell } from '../ui/Shell';
import { UiPreferences } from '../ui/UiPreferences';
import { downloadBlob, downloadJson, readFileAsText } from '../utils/download';
import { findValley } from '../valley/valleys';
import { AppState, type ProjectSlot } from './AppState';
import { normalizeProject, projectFrom, seasonState, startingPoint, type CameraView, type LabMode, type ProjectOrigin, type ProjectState } from './ProjectState';
import { randomise } from './Randomise';
import { SceneDirector } from './SceneDirector';
import { createShareLink, type SharedProject } from './ShareLink';

const QUALITY_ORDER: readonly QualityId[] = ['low', 'medium', 'high', 'ultra'];

/** Phones start light; the frame governor corrects a wrong guess. */
function startingQuality(): QualityId {
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.screen.width, window.screen.height) < 600;
  return touch ? (small ? 'low' : 'medium') : 'high';
}

/** Wires the project, the stage and the interface together. */
export class App {
  public readonly ready: Promise<void>;
  private readonly state = new AppState();
  private readonly shell: Shell;
  private readonly stage: Stage;
  private readonly director: SceneDirector;
  private readonly library: LibraryPanel;
  private readonly inspector: Inspector;
  private readonly levels: LevelTable;
  private readonly costs: CostTable;
  private readonly trial: CostTrial;
  private readonly preferences = new UiPreferences();
  private other: ProjectSlot | null = null;
  private side: 'a' | 'b' = 'a';
  private automatic = startingQuality();
  private shownQuality = '';
  private shownMode: LabMode | null = null;
  private shownTrial = '';
  /** Bring the camera to the subject once it is built. */
  private frameNext = true;
  private pendingView: CameraView | null = null;

  public constructor(root: HTMLElement, shared: SharedProject | null) {
    this.shell = new Shell(root);
    const { viewport, library, inspector, stick } = this.shell.elements;
    this.levels = new LevelTable(this.shell.elements.levels);
    this.costs = new CostTable(this.shell.elements.costs);
    const kit = new VegetationKit();
    const forceWebGL = new URLSearchParams(window.location.search).has('webgl');
    this.stage = new Stage(viewport, stick, kit.environment, forceWebGL);
    this.director = new SceneDirector(this.stage, kit);
    this.trial = new CostTrial(this.stage, this.director);
    if (shared !== null) {
      this.state.replaceProject(shared.project);
      this.pendingView = shared.camera ?? null;
    }
    this.library = new LibraryPanel(library, (kind, id) => this.open({ kind, id }));
    this.inspector = new Inspector(inspector, () => this.state.state, this.preferences, {
      onChange: (control, value, commit) => this.state.update((draft) => control.write(draft, value as never), { coalesce: !commit }),
      onResetGroup: ({ controls }) =>
        this.state.update((draft) => {
          const start = startingPoint(draft);
          controls.forEach((control) => control.write(draft, control.read(start) as never));
        }),
      onRandomise: (groups) => this.state.update((draft) => randomise(draft, groups, this.preferences.locked))
    });
    this.inspector.show('plant');
    this.shell.onInspectorTab((tab) => this.inspector.show(tab));
    this.shell.onInsets((insets) => this.stage.setInsets(insets));
    this.bindCommands();
    this.bindKeys();
    this.stage.onStats = (stats) => {
      this.shell.setPerformanceStats(stats);
      this.showLevels();
    };
    this.stage.onStrain = () => this.easeQuality();
    const marks = new StageMarks(this.shell.elements.marks);
    this.director.onStand = (stand) => marks.set(stand?.marks ?? []);
    this.stage.onDrawn = (camera) => marks.update(camera);
    this.director.onBusy = (busy) => this.shell.setBusy(busy);
    this.director.onError = (error) => {
      console.error(error);
      this.shell.toast('This could not be grown. Undo brings back the last one.', 'error');
    };
    this.state.subscribe(() => void this.render());
    this.ready = this.start();
  }

  public report(message: string): void {
    this.shell.toast(message, 'error');
  }

  /** For the thumbnail script and tests: show a starting point and wait until it stands. */
  public async pose(origin: ProjectOrigin, mode?: LabMode): Promise<void> {
    await this.ready;
    this.open(origin);
    // Tiles keep the weather of the moment; a picture must not depend on the one before it.
    const { quality, view, views } = this.state.state;
    this.state.replaceProject({ ...projectFrom(origin), quality, view, views });
    if (mode !== undefined) {
      this.state.update((draft) => (draft.mode = mode));
    }
    await this.render();
    this.takePlace(this.state.state);
  }

  private async start(): Promise<void> {
    await this.stage.start();
    await this.render();
  }

  private open(origin: ProjectOrigin): void {
    const { quality, view, views, mode } = this.state.state;
    const next = projectFrom(origin);
    next.detail = { ...this.state.state.detail };
    const isValley = mode === 'valley' || mode === 'walk';
    if (origin.kind === 'species' && (mode === 'grove' || mode === 'lab')) {
      next.mode = mode;
      next.trial = { ...this.state.state.trial };
    } else if (origin.kind === 'scene' && isValley) {
      next.mode = mode;
    }
    if (origin.kind === 'species') {
      // Another plant in the same weather, so two can be compared.
      const { season, light, wind, leaf } = this.state.state;
      Object.assign(next, { season, light, wind, leaf });
    }
    this.frameNext = true;
    this.state.replaceProject({ ...next, quality, view, views });
    if (window.matchMedia('(max-width: 1023px)').matches) {
      this.shell.openPanel(null);
    }
  }

  private async render(): Promise<void> {
    const { state } = this.state;
    const { mode } = state;
    this.library.render(state);
    this.inspector.render();
    this.shell.setMode(mode);
    this.shell.setEnabled('undo', this.state.canUndo());
    this.shell.setEnabled('redo', this.state.canRedo());
    this.shell.setEnabled('export-glb', mode === 'plant' && state.subject.kind !== 'grass');
    this.shell.setPressed('turntable', state.view.turntable);
    this.shell.setBookmarks(state.views.length);
    this.labelStage(state);
    this.applyQuality(state);
    const modeChanged = mode !== this.shownMode;
    this.shownMode = mode;
    if (modeChanged && mode !== 'walk') {
      this.stage.walk.leave();
      this.stage.setWalking(false);
    }
    // What the Lab sets out differs too much in size to keep the camera.
    const trial = JSON.stringify([state.trial, state.subject.id]);
    const needsFrame = this.frameNext || modeChanged || (mode === 'lab' && trial !== this.shownTrial);
    this.shownTrial = trial;
    this.frameNext = false;
    await this.director.show(state);
    if (needsFrame && this.state.state.mode === mode) {
      this.takePlace(this.state.state);
    }
  }

  /** Costs of each level, in the Lab and wherever levels are coloured. */
  private showLevels(): void {
    const { mode, detail } = this.state.state;
    this.levels.show(mode === 'lab' || detail.tint ? this.director.load : null, this.director.billboardBytes);
  }

  private takePlace(state: ProjectState): void {
    if (state.mode === 'walk') {
      const { x, z, yaw, pitch } = this.director.walkStart(state);
      this.stage.setWalking(true);
      this.stage.walk.enter(this.director.walkGround, x, z, yaw, pitch);
      return;
    }
    this.stage.rig.set(this.pendingView ?? this.director.framing(state));
    this.pendingView = null;
  }

  private labelStage({ mode, subject, valley, origin }: ProjectState): void {
    if (mode === 'valley' || mode === 'walk') {
      const { label, description } = findValley(valley.id);
      this.shell.setObjectLabel(label, description);
      return;
    }
    const preset = origin.kind === 'preset' ? LAB_PRESETS.find(({ id }) => id === origin.id) : undefined;
    const name = subject.kind === 'tree' ? findSpecies(subject.id).label : subject.kind === 'grass' ? findGrass(subject.id).label : plantLabel(subject.id);
    const note = preset !== undefined && preset.subject === subject.id ? preset.note : subject.kind === 'tree' ? findSpecies(subject.id).description : '';
    this.shell.setObjectLabel(mode === 'grove' && subject.kind === 'tree' ? `${name} grove` : name, mode === 'lab' ? this.trialNote() : note);
  }

  private trialNote(): string {
    const { subject, trial } = this.state.state;
    if (subject.kind === 'grass') {
      return 'Grass has no levels to compare. Pick a tree or a plant.';
    }
    return { levels: 'The same plant at every level', distance: 'Left: the full mesh. Right: what a scene draws', forest: `${trial.count.toLocaleString()} plants` }[trial.layout];
  }

  private applyQuality(state: ProjectState): void {
    const id = state.quality === 'auto' ? this.automatic : state.quality;
    if (id !== this.shownQuality) {
      this.shownQuality = id;
      this.director.setQuality(LAB_CONFIG.quality[id], state);
    }
  }

  /** Automatic quality steps down once the lowest resolution is still slow. */
  private easeQuality(): void {
    const index = QUALITY_ORDER.indexOf(this.automatic);
    if (this.state.state.quality === 'auto' && index > 0) {
      this.automatic = QUALITY_ORDER[index - 1];
      this.applyQuality(this.state.state);
    }
  }

  private bindCommands(): void {
    const on = (command: string, action: () => unknown): void =>
      this.shell.onCommand(command, () => {
        Promise.resolve(action()).catch((error: unknown) => {
          console.error(error);
          this.shell.toast(error instanceof Error ? error.message : 'That did not work.', 'error');
        });
      });
    on('measure', () => this.measureFeatures());
    on('measure-end', () => {
      this.trial.stop();
      this.costs.hide();
    });
    on('undo', () => this.state.undo());
    on('redo', () => this.state.redo());
    on('reroll', () => this.reroll());
    on('next-season', () => this.nextSeason());
    on('camera', () => this.shell.showMenu('camera-menu'));
    on('frame', () => this.stage.rig.fly(this.director.framing(this.state.state)));
    on('turntable', () => this.state.adjust((draft) => (draft.view.turntable = !draft.view.turntable)));
    on('compare', () => (this.other === null ? this.beginCompare() : this.swap()));
    on('compare-end', () => this.endCompare());
    on('bookmark', () => this.state.adjust((draft) => draft.views.push(this.stage.rig.view())));
    on('share-link', () => this.share());
    on('snapshot', async () => downloadBlob(await this.stage.snapshot(INTERFACE_CONFIG.limits.snapshotLongEdge), `${this.fileName}.png`));
    on('export-glb', () => this.exportModel());
    on('save-project', () => downloadJson({ project: this.state.state, camera: this.stage.rig.view() }, `${this.fileName}.json`));
    on('open-project', () => this.shell.elements.projectInput.click());
    on('start-over', () => {
      this.frameNext = true;
      this.state.resetProject();
    });
    on('help', () => this.shell.showDialog('help'));
    on('about', () => this.shell.showDialog('about'));
    this.shell.onPick('mode', (mode) => this.state.update((draft) => (draft.mode = mode as LabMode)));
    this.shell.onPick('view', (view) => this.stage.rig.look(view));
    this.shell.onPick('side', (side) => side !== this.side && this.swap());
    this.shell.onPick('bookmark', (value) => this.useBookmark(value));
    this.shell.elements.projectInput.addEventListener('change', () => void this.openFile());
  }

  /** What each switch costs or saves in the view on stage. */
  private async measureFeatures(): Promise<void> {
    if (this.trial.running) {
      return;
    }
    const state = structuredClone(this.state.state);
    await this.trial.run(state, (progress) => this.costs.show(progress));
    await this.director.show(this.state.state);
  }

  private get fileName(): string {
    const { mode, subject, valley } = this.state.state;
    return mode !== 'valley' && mode !== 'walk' ? `${subject.id}-${subject.seed}` : `${valley.id}-${valley.seed}`;
  }

  private reroll(): void {
    this.state.update((draft) => {
      const part = draft.mode === 'plant' || draft.mode === 'lab' ? draft.subject : draft.mode === 'grove' ? draft.grove : draft.valley;
      part.seed = (part.seed + 1) % (LAB_CONFIG.subject.seed.max + 1);
    });
  }

  private nextSeason(): void {
    const names = Object.keys(SEASONS) as SeasonName[];
    this.state.update((draft) => {
      const index = names.indexOf(draft.season.name as SeasonName);
      draft.season = seasonState(names[(index + 1) % names.length]);
    });
    this.shell.toast(INTERFACE_CONFIG.seasons[this.state.state.season.name]);
  }

  private beginCompare(): void {
    this.other = this.state.park();
    this.side = 'b';
    this.shell.setCompare('b');
    this.shell.toast('Change B, then switch between A and B.');
  }

  private swap(): void {
    if (this.other !== null) {
      this.side = this.side === 'a' ? 'b' : 'a';
      this.shell.setCompare(this.side);
      this.other = this.state.exchange(this.other);
    }
  }

  private endCompare(): void {
    this.other = null;
    this.shell.setCompare(null);
  }

  private useBookmark(value: string): void {
    if (value.startsWith('-')) {
      this.state.adjust((draft) => draft.views.splice(Number(value.slice(1)) - 1, 1));
      return;
    }
    const view = this.state.state.views[Number(value)];
    if (view !== undefined && !this.stage.walk.active) {
      this.stage.rig.fly(view);
    }
  }

  private async share(): Promise<void> {
    const url = await createShareLink(window.location.href, this.state.state, this.stage.rig.view());
    if (navigator.share !== undefined && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: LAB_CONFIG.app.name, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    this.shell.toast('Link copied.');
  }

  private async exportModel(): Promise<void> {
    const { subject, view, leafPalette } = this.state.state;
    const level = view.level === 'auto' ? 0 : Number(view.level);
    if (subject.kind === 'plant') {
      downloadBlob(await exportPlantGlb(subject.id, generatePlant(subject.id, level)), `${subject.id}.glb`);
    } else if (this.director.tree !== null) {
      const palette = leafPalette === 'own' ? undefined : LAB_CONFIG.leafPalettes[leafPalette];
      downloadBlob(await exportTreeGlb(this.director.tree, level, palette), `${this.fileName}.glb`);
    }
    this.shell.toast('Model saved.');
  }

  private async openFile(): Promise<void> {
    const { projectInput } = this.shell.elements;
    const file = projectInput.files?.[0];
    projectInput.value = '';
    if (file === undefined) {
      return;
    }
    try {
      const data = JSON.parse(await readFileAsText(file)) as SharedProject;
      if (typeof data?.project !== 'object' || data.project === null) {
        throw new Error('no project');
      }
      this.frameNext = true;
      this.state.replaceProject(normalizeProject(data.project));
    } catch {
      this.shell.toast('This file holds no valley project.', 'error');
    }
  }

  private bindKeys(): void {
    window.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement;
      if (target.matches('input, select, textarea') || document.querySelector('dialog[open]') !== null) {
        return;
      }
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z' || key === 'y') {
          event.preventDefault();
          void (key === 'y' || event.shiftKey ? this.state.redo() : this.state.undo());
        }
        return;
      }
      if (this.stage.walk.active && 'wasd'.includes(key)) {
        return;
      }
      const actions: Record<string, () => void> = {
        r: () => this.reroll(),
        n: () => this.nextSeason(),
        f: () => !this.stage.walk.active && this.stage.rig.fly(this.director.framing(this.state.state)),
        x: () => this.swap(),
        w: () => this.state.adjust((draft) => (draft.view.wireframe = !draft.view.wireframe)),
        '/': () => this.inspector.focusSearch(),
        '?': () => this.shell.showDialog('help')
      };
      if (key in actions) {
        event.preventDefault();
        actions[key]();
      }
    });
  }
}
