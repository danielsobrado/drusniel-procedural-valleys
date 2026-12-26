import type { ProjectOrigin, ProjectState } from '../app/ProjectState';
import { GRASSES } from '../blades/grasses';
import { INTERFACE_CONFIG, LAB_PRESETS } from '../config/interfaceConfig';
import { TREE_SPECIES } from '../trees/species';
import { plantLabel, PLANTS } from '../understory/plants';
import { escapeHtml } from '../utils/html';
import { REALMS, VALLEYS } from '../valley/valleys';
import { icon } from './icons';

const THUMBNAILS = './thumbnails';

type Shelf = 'presets' | 'scenes' | 'species';
type OriginKind = ProjectOrigin['kind'];

interface Tile {
  readonly kind: OriginKind;
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly tags?: readonly string[];
}

const PRESET_TILES = LAB_PRESETS.map(({ id, label, note, tags }): Tile => ({ kind: 'preset', id, label, hint: note, tags }));
const sceneTiles = (scenes: typeof VALLEYS): readonly Tile[] =>
  scenes.map(({ id, label, description, realm }): Tile => ({ kind: 'scene', id, label, hint: description, tags: realm === undefined ? [] : ['Drusniel', REALMS[realm]] }));
const SCENE_SHELVES = [
  { label: 'World of Drusniel', tiles: sceneTiles(VALLEYS.filter(({ realm }) => realm !== undefined)) },
  { label: 'Landscapes', tiles: sceneTiles(VALLEYS.filter(({ realm }) => realm === undefined)) }
].filter(({ tiles }) => tiles.length > 0);

const SPECIES_SHELVES: readonly { readonly label: string; readonly tiles: readonly Tile[] }[] = [
  ...Object.entries(INTERFACE_CONFIG.groups).map(([group, label]) => ({
    label,
    tiles: TREE_SPECIES.filter((species) => species.group === group).map((species): Tile => ({ kind: 'species', id: species.id, label: species.label, hint: species.description }))
  })),
  { label: 'Grasses', tiles: GRASSES.map(({ id, label }): Tile => ({ kind: 'species', id, label })) },
  ...INTERFACE_CONFIG.understory.map(({ label, starts }) => ({
    label,
    tiles: PLANTS.filter(({ id }) => starts.some((start) => id.startsWith(`${start}_`))).map(({ id }): Tile => ({ kind: 'species', id, label: plantLabel(id) }))
  }))
];

function tileMarkup({ kind, id, label, hint, tags = [] }: Tile): string {
  const words = `${label} ${hint ?? ''} ${tags.join(' ')} ${id.replace(/_/g, ' ')}`.toLowerCase();
  return `
    <button class="tile" type="button" data-kind="${kind}" data-id="${id}" data-tags="${escapeHtml(tags.join('|'))}" data-words="${escapeHtml(words)}" title="${escapeHtml(hint ?? label)}">
      <span class="tile-picture">${icon('plant')}<img src="${THUMBNAILS}/${kind}-${id}.webp" alt="" loading="lazy" decoding="async"></span>
      <span class="tile-label">${escapeHtml(label)}</span>
    </button>`;
}

/** Pictures of every preset, scene and species, filtered in place. */
export class LibraryPanel {
  private readonly search: HTMLInputElement;
  private shelf: Shelf = 'presets';
  private tag: string | null = null;

  public constructor(
    private readonly host: HTMLElement,
    private readonly onPick: (kind: OriginKind, id: string) => void
  ) {
    const tags = [...new Set(LAB_PRESETS.flatMap((preset) => [...preset.tags]))];
    host.innerHTML = `
      <div class="panel-tools">
        <label class="search-field">
          ${icon('search')}
          <input type="search" placeholder="Search plants and scenes" aria-label="Search plants and scenes" enterkeyhint="search">
        </label>
      </div>
      <div class="segmented" role="tablist" aria-label="Library shelf">
        <button type="button" role="tab" data-shelf="presets">Presets</button>
        <button type="button" role="tab" data-shelf="scenes">Scenes</button>
        <button type="button" role="tab" data-shelf="species">Species</button>
      </div>
      <div class="panel-scroll">
        <div data-page="presets">
          <div class="chips tag-row" role="group" aria-label="Filter presets">
            ${tags.map((tag) => `<button class="chip" type="button" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`).join('')}
          </div>
          <div class="tile-grid">${PRESET_TILES.map(tileMarkup).join('')}</div>
        </div>
        <div data-page="scenes">
          ${SCENE_SHELVES.map(({ label, tiles }) => `
            <section class="tile-shelf">
              <h3>${escapeHtml(label)}</h3>
              <div class="tile-grid">${tiles.map(tileMarkup).join('')}</div>
            </section>`).join('')}
        </div>
        <div data-page="species">
          ${SPECIES_SHELVES.map(({ label, tiles }) => `
            <section class="tile-shelf">
              <h3>${escapeHtml(label)}</h3>
              <div class="tile-grid is-small">${tiles.map(tileMarkup).join('')}</div>
            </section>`).join('')}
        </div>
        <p class="empty-state" data-role="empty" hidden>
          Nothing here matches.<br><button class="button" type="button" data-shelf-action="clear">Clear search and filter</button>
        </p>
      </div>`;
    this.search = host.querySelector('input') as HTMLInputElement;
    // A missing picture leaves the outline icon behind it.
    host.addEventListener('error', (event) => (event.target as HTMLElement).remove(), true);
    this.search.addEventListener('input', () => this.searchShelves());
    host.addEventListener('click', (event) => this.handleClick(event));
    this.filter();
  }

  public render({ origin, subject, valley, mode }: ProjectState): void {
    const inValley = mode === 'valley' || mode === 'walk';
    for (const tile of this.host.querySelectorAll<HTMLElement>('.tile')) {
      const { kind, id } = tile.dataset;
      const active =
        kind === 'preset'
          ? origin.kind === 'preset' && origin.id === id && origin.kind === kind
          : kind === 'scene'
            ? inValley && valley.id === id
            : !inValley && subject.id === id;
      tile.setAttribute('aria-pressed', String(active));
    }
  }

  /** A search that finds nothing on this shelf moves to one where it does. */
  private searchShelves(): void {
    if (!this.filter()) {
      const before = this.shelf;
      const found = (['presets', 'scenes', 'species'] as const).some((shelf) => {
        this.shelf = shelf;
        return this.filter();
      });
      if (!found) {
        this.shelf = before;
        this.filter();
      }
    }
  }

  private filter(): boolean {
    const query = this.search.value.trim().toLowerCase();
    let found = false;
    for (const page of this.host.querySelectorAll<HTMLElement>('[data-page]')) {
      page.hidden = page.dataset.page !== this.shelf;
    }
    for (const button of this.host.querySelectorAll<HTMLElement>('[data-shelf]')) {
      button.setAttribute('aria-selected', String(button.dataset.shelf === this.shelf));
    }
    for (const button of this.host.querySelectorAll<HTMLElement>('[data-tag]')) {
      button.setAttribute('aria-pressed', String(button.dataset.tag === this.tag));
    }
    for (const tile of this.host.querySelectorAll<HTMLElement>('.tile')) {
      const { words = '', tags = '', kind } = tile.dataset;
      const tagged = kind !== 'preset' || this.tag === null || tags.split('|').includes(this.tag);
      tile.hidden = !tagged || !words.includes(query);
      found ||= !tile.hidden && tile.closest<HTMLElement>('[data-page]')?.hidden === false;
    }
    for (const shelf of this.host.querySelectorAll<HTMLElement>('.tile-shelf')) {
      shelf.hidden = shelf.querySelector('.tile:not([hidden])') === null;
    }
    (this.host.querySelector('[data-role="empty"]') as HTMLElement).hidden = found;
    return found;
  }

  private handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    const { kind, id } = target.closest<HTMLElement>('.tile')?.dataset ?? {};
    if (kind !== undefined && id !== undefined) {
      this.onPick(kind as OriginKind, id);
      return;
    }
    const shelf = target.closest<HTMLElement>('[data-shelf]')?.dataset.shelf;
    const tag = target.closest<HTMLElement>('[data-tag]')?.dataset.tag;
    if (shelf !== undefined) {
      this.shelf = shelf as Shelf;
    } else if (tag !== undefined) {
      this.tag = this.tag === tag ? null : tag;
    } else if (target.closest('[data-shelf-action]') !== null) {
      this.search.value = '';
      this.tag = null;
    } else {
      return;
    }
    this.filter();
  }
}
