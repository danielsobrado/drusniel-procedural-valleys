import { INTERFACE_CONFIG } from '../config/interfaceConfig';
import { LEVEL_COLORS } from '../library/three/levels';
import type { LevelLoad } from '../library/three/VegetationLayer';
import { escapeHtml } from '../utils/html';

const short = (value: number): string => (value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : value >= 1e4 ? `${Math.round(value / 1e3)}k` : Math.round(value).toLocaleString());

/** Plants and triangles drawn at each level, and what the billboard pictures hold. */
export class LevelTable {
  private shown = '';

  public constructor(private readonly host: HTMLElement) {}

  public show(loads: readonly LevelLoad[] | null, billboardBytes: number): void {
    const markup = loads === null ? '' : this.markup(loads, billboardBytes);
    if (markup !== this.shown) {
      this.shown = markup;
      this.host.innerHTML = markup;
      this.host.hidden = markup === '';
    }
  }

  private markup(loads: readonly LevelLoad[], bytes: number): string {
    const rows = INTERFACE_CONFIG.levels.map((label, detail) => {
      const own = loads.filter((load) => load.detail === detail);
      if (own.length === 0) {
        return '';
      }
      const plants = own.reduce((sum, load) => sum + load.plants, 0);
      const triangles = own.reduce((sum, load) => sum + load.plants * load.triangles, 0);
      return `<tr><th scope="row"><i style="background:${LEVEL_COLORS[detail]}"></i>${escapeHtml(label)}</th><td>${short(plants)}</td><td>${short(triangles)}</td></tr>`;
    });
    const memory = bytes > 0 ? `<caption>Billboard pictures: ${(bytes / 1048576).toFixed(1)} MB</caption>` : '';
    return `<table>${memory}<thead><tr><th scope="col">Level</th><th scope="col">Plants</th><th scope="col">Triangles</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }
}
