import * as THREE from 'three';

export type Hit = THREE.Intersection;

export interface InputHandlers {
  /** ¿Se puede arrastrar lo que hay bajo el puntero? (sin hit: el cielo) */
  canDrag(hit: Hit | undefined): boolean;
  onTap(hit: Hit | undefined): void;
  /** p: posición del puntero en píxeles de la ventana */
  onDragStart(hit: Hit | undefined, p: { x: number; y: number }): void;
  onDrag(p: { x: number; y: number }): void;
  onDragEnd(): void;
  cursor(hit: Hit | undefined): string;
  /** Rueda del ratón o desplazamiento del trackpad (eje dominante, en píxeles) */
  onWheel?(delta: number): void;
}

interface Press {
  x: number; y: number;
  hit?: Hit;
  draggable: boolean;
  dragging: boolean;
}

const DRAG_THRESHOLD = 6; // px antes de considerar que es un arrastre y no un toque

/** Distingue toques de arrastres circulares sobre objetos 3D */
export class Input {
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private press: Press | null = null;
  private canvas: HTMLCanvasElement;
  private getCamera: () => THREE.Camera;
  private getTargets: () => THREE.Object3D[];
  private h: InputHandlers;

  constructor(canvas: HTMLCanvasElement, getCamera: () => THREE.Camera, getTargets: () => THREE.Object3D[], handlers: InputHandlers) {
    this.canvas = canvas;
    this.getCamera = getCamera;
    this.getTargets = getTargets;
    this.h = handlers;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.cancel);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
  }

  private wheel = (e: WheelEvent) => {
    if (!this.h.onWheel) return;
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1; // líneas o páginas → píxeles
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    this.h.onWheel(d * scale);
  };

  private pick(e: PointerEvent): Hit | undefined {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.getCamera());
    return this.ray.intersectObjects(this.getTargets(), false)[0];
  }

  private down = (e: PointerEvent) => {
    const hit = this.pick(e);
    const draggable = this.h.canDrag(hit);
    this.press = { x: e.clientX, y: e.clientY, hit, draggable, dragging: false };
    if (draggable) this.canvas.setPointerCapture(e.pointerId);
  };

  private move = (e: PointerEvent) => {
    const p = this.press;
    if (!p) { this.canvas.style.cursor = this.h.cursor(this.pick(e)); return; }
    if (!p.draggable) return;
    if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_THRESHOLD) {
      p.dragging = true;
      this.canvas.style.cursor = 'grabbing';
      this.h.onDragStart(p.hit, { x: p.x, y: p.y });
    }
    if (p.dragging) this.h.onDrag({ x: e.clientX, y: e.clientY });
  };

  private up = () => {
    const p = this.press;
    this.press = null;
    if (!p) return;
    if (p.dragging) this.h.onDragEnd();
    else this.h.onTap(p.hit);
  };

  private cancel = () => {
    if (this.press?.dragging) this.h.onDragEnd();
    this.press = null;
  };
}
