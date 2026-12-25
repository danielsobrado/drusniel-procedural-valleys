import { Vector3, type Camera } from 'three/webgpu';
import type { StageMark } from '../app/stands';
import { escapeHtml } from '../utils/html';

/** Signs that stay over plants on stage while the camera moves. */
export class StageMarks {
  private marks: readonly StageMark[] = [];
  private readonly point = new Vector3();

  public constructor(private readonly host: HTMLElement) {}

  public set(marks: readonly StageMark[]): void {
    this.marks = marks;
    this.host.innerHTML = marks
      .map(({ label, detail }) => `<p><strong>${escapeHtml(label)}</strong>${detail === '' ? '' : `<span>${escapeHtml(detail)}</span>`}</p>`)
      .join('');
  }

  public update(camera: Camera): void {
    if (this.marks.length === 0) {
      return;
    }
    const { clientWidth, clientHeight } = this.host;
    let last = -Infinity;
    let raised = 0;
    this.marks.forEach(({ place }, index) => {
      const sign = this.host.children[index] as HTMLElement;
      this.point.set(place[0], place[1], place[2]).project(camera);
      const shown = this.point.z < 1 && Math.abs(this.point.x) < 1.05;
      sign.hidden = !shown;
      if (shown) {
        const x = ((this.point.x + 1) / 2) * clientWidth;
        // Signs that would touch their neighbour stand on a longer pole.
        raised = Math.abs(x - last) < 58 ? raised + 1 : 0;
        last = x;
        sign.style.setProperty('--pole', `${6 + (raised % 6) * 20}px`);
        sign.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - this.point.y) / 2) * clientHeight).toFixed(1)}px) translate(-50%, -100%)`;
      }
    });
  }
}
