import { MathUtils, Vector3, type PerspectiveCamera } from 'three/webgpu';

const EYE = 1.66;
const WALK = 2.6;
const RUN = 6.2;
const GRAVITY = 14;
const JUMP = 5;
const LOOK = 0.0032;
const STICK = 56;
/** Radians the eye looks down at the start of a walk. */
const LEVEL = -0.04;

const KEYS: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
};

export interface WalkGround {
  heightAt(x: number, z: number): number;
  /** Metres from the middle a walker may go, along x and z. */
  readonly half: readonly [number, number];
  /** The nearest place that is free of trunks and stones. */
  clear?(x: number, z: number): { readonly x: number; readonly z: number };
}

/** Walking at eye height: keys and drag on a desktop, a thumb stick on a phone. */
export class WalkMode {
  public readonly feet = new Vector3();
  private readonly held = new Set<string>();
  private readonly pace = new Vector3();
  private ground: WalkGround | null = null;
  private yaw = 0;
  private pitch = 0;
  private lift = 0;
  private fall = 0;
  private bob = 0;
  private look: { id: number; x: number; y: number } | null = null;
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;

  public constructor(
    private readonly camera: PerspectiveCamera,
    private readonly surface: HTMLElement,
    private readonly knob: HTMLElement
  ) {
    surface.addEventListener('pointerdown', (event) => this.press(event));
    surface.addEventListener('pointermove', (event) => this.move(event));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      surface.addEventListener(type, (event) => this.release(event));
    }
    window.addEventListener('keydown', (event) => {
      if (this.active && !(event.target instanceof HTMLInputElement) && !event.ctrlKey && !event.metaKey && (event.code in KEYS || event.code === 'Space')) {
        this.held.add(event.code);
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', ({ code }) => this.held.delete(code));
    window.addEventListener('blur', () => this.held.clear());
  }

  public get active(): boolean {
    return this.ground !== null;
  }

  public enter(ground: WalkGround, x: number, z: number, yaw: number, pitch = LEVEL): void {
    this.ground = ground;
    this.feet.set(x, ground.heightAt(x, z), z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.lift = 0;
    this.pace.set(0, 0, 0);
    this.apply();
  }

  public leave(): void {
    this.ground = null;
    this.held.clear();
    this.look = null;
    this.stick = null;
    this.knob.hidden = true;
  }

  public update(seconds: number, running: boolean): void {
    const { ground, stick } = this;
    if (ground === null) {
      return;
    }
    let [side, ahead] = [0, 0];
    for (const code of this.held) {
      side += KEYS[code]?.[0] ?? 0;
      ahead += KEYS[code]?.[1] ?? 0;
    }
    const push = stick === null ? 0 : Math.hypot(stick.dx, stick.dy) / STICK;
    if (stick !== null) {
      side += stick.dx / STICK;
      ahead -= stick.dy / STICK;
    }
    const length = Math.max(1, Math.hypot(side, ahead));
    const speed = running || push > 0.97 ? RUN : WALK;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const wanted = new Vector3((c * side - s * ahead) / length, 0, (-s * side - c * ahead) / length).multiplyScalar(speed);
    this.pace.lerp(wanted, 1 - Math.exp(-seconds * 9));
    const [limitX, limitZ] = [ground.half[0] - 2, ground.half[1] - 2];
    const next = { x: this.feet.x + this.pace.x * seconds, z: this.feet.z + this.pace.z * seconds };
    const free = ground.clear?.(next.x, next.z) ?? next;
    const x = MathUtils.clamp(free.x, -limitX, limitX);
    const z = MathUtils.clamp(free.z, -limitZ, limitZ);
    const travelled = Math.hypot(x - this.feet.x, z - this.feet.z);
    if (this.held.has('Space') && this.lift === 0) {
      this.fall = JUMP;
    }
    this.fall -= GRAVITY * seconds;
    this.lift = Math.max(0, this.lift + this.fall * seconds);
    if (this.lift === 0) {
      this.fall = 0;
      this.bob += travelled * 1.9;
    }
    const level = ground.heightAt(x, z);
    this.feet.set(x, MathUtils.damp(this.feet.y - this.lift, level, 14, seconds) + this.lift, z);
    this.apply();
  }

  private apply(): void {
    const sway = Math.min(1, this.pace.length() / WALK);
    this.camera.position.set(this.feet.x, this.feet.y + EYE + Math.sin(this.bob * 2) * 0.022 * sway, this.feet.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld();
  }

  private press(event: PointerEvent): void {
    if (!this.active) {
      return;
    }
    const { clientX: x, clientY: y, pointerId: id } = event;
    this.surface.setPointerCapture(id);
    if (event.pointerType === 'touch' && x < this.surface.clientWidth * 0.45 && this.stick === null) {
      this.stick = { id, x, y, dx: 0, dy: 0 };
      this.knob.hidden = false;
      this.placeKnob();
    } else if (this.look === null) {
      this.look = { id, x, y };
    }
  }

  private move(event: PointerEvent): void {
    const { look, stick } = this;
    if (stick?.id === event.pointerId) {
      const [dx, dy] = [event.clientX - stick.x, event.clientY - stick.y];
      const share = Math.min(1, STICK / Math.max(1, Math.hypot(dx, dy)));
      stick.dx = dx * share;
      stick.dy = dy * share;
      this.placeKnob();
    } else if (look?.id === event.pointerId) {
      this.yaw -= (event.clientX - look.x) * LOOK;
      this.pitch = MathUtils.clamp(this.pitch - (event.clientY - look.y) * LOOK, -1.35, 1.35);
      look.x = event.clientX;
      look.y = event.clientY;
    }
  }

  private release({ pointerId }: PointerEvent): void {
    if (this.stick?.id === pointerId) {
      this.stick = null;
      this.knob.hidden = true;
    }
    if (this.look?.id === pointerId) {
      this.look = null;
    }
  }

  private placeKnob(): void {
    if (this.stick !== null) {
      const { x, y, dx, dy } = this.stick;
      const box = this.surface.getBoundingClientRect();
      this.knob.style.transform = `translate(${x - box.left}px, ${y - box.top}px)`;
      this.knob.style.setProperty('--dx', `${dx}px`);
      this.knob.style.setProperty('--dy', `${dy}px`);
    }
  }
}
