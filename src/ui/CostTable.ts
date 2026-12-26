import type { CostProgress } from '../app/CostTrial';
import { FEATURE_TEXTS } from '../config/labConfig';
import { escapeHtml } from '../utils/html';
import { icon } from './icons';

/** What each feature adds to a frame or saves, the dearest first. */
export class CostTable {
  public constructor(private readonly host: HTMLElement) {}

  public hide(): void {
    this.host.hidden = true;
    this.host.innerHTML = '';
  }

  public show({ costs, frame, left, noise }: CostProgress): void {
    const rows = [...costs]
      .sort((a, b) => b.added - a.added)
      .map(({ id, added }) => {
        const kind = Math.abs(added) <= Math.max(0.1, noise) ? 'none' : added > 0 ? 'costs' : 'saves';
        const text = kind === 'none' ? 'no difference' : `${added > 0 ? '+' : '−'}${Math.abs(added).toFixed(1)} ms`;
        return `<tr data-kind="${kind}"><th scope="row">${escapeHtml(FEATURE_TEXTS[id].label)}</th><td>${text}</td></tr>`;
      });
    this.host.hidden = false;
    this.host.innerHTML = `
      <header><strong>${left > 0 ? `Measuring, ${left} left` : 'Time each feature adds'}</strong>
      <button class="icon-button" type="button" data-command="measure-end" aria-label="Close" title="Close">${icon('close')}</button></header>
      <table>${rows.join('')}</table>
      <p>Whole frame: ${frame.toFixed(1)} ms. Differences below ${Math.max(0.1, noise).toFixed(1)} ms cannot be told apart here.</p>`;
  }
}
