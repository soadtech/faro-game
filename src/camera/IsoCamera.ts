import * as THREE from 'three';
import { UP } from '../world/grid';

const ISO = new THREE.Vector3(1, 1, 1).normalize();
const SIDE = new THREE.Vector3(1.5, 0.6, -0.8).normalize(); // vista que "revela el truco"
const DISTANCE = 40;
const PADDING = 1.12;
/** Fracción de alto que se reserva arriba para el título */
const TITLE_ROOM = 0.1;

/**
 * Cámara ORTOGRÁFICA isométrica: sin perspectiva, lo lejano y lo cercano se
 * ven del mismo tamaño. Encuadra sola los puntos que se le den.
 */
export class IsoCamera {
  readonly camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  private points: THREE.Vector3[] = [];
  private center = new THREE.Vector3();
  private aspect = 1;
  private k = 0;      // 0 = isométrica, 1 = lateral
  private target = 0;
  private tmp = new THREE.Vector3();
  /** Giro actual y objetivo sobre Y (las cuatro vistas isométricas) */
  private yaw = 0;
  private yawTarget = 0;
  /** Seguimiento suave del personaje: desplaza un poco el encuadre hacia él */
  private follow: THREE.Vector3 | null = null;
  private pan = new THREE.Vector2();
  private frame = { cx: 0, cy: 0, w: 1, h: 1 };

  get revealing() { return this.target !== 0; }
  get turning() { return Math.abs(this.yaw - this.yawTarget) > 1e-4; }
  get currentYaw() { return this.yaw; }

  /** Punto en el que centrar del todo el encuadre (al encender el faro), o null */
  private spot: THREE.Vector3 | null = null;

  setSpot(p: THREE.Vector3 | null) {
    this.spot = p ? p.clone() : null;
  }

  /** Punto que la cámara acompaña ligeramente (null: encuadre fijo) */
  setFollow(p: THREE.Vector3 | null) {
    this.follow = p;
  }

  /** Gira hasta "yaw"; con jump, de golpe */
  setYaw(yaw: number, jump = false) {
    this.yawTarget = yaw;
    if (jump) { this.yaw = yaw; this.apply(); }
  }

  setFocus(points: THREE.Vector3[]) {
    this.points = points;
    new THREE.Box3().setFromPoints(points).getCenter(this.center);
    this.apply();
  }

  resize(width: number, height: number) {
    this.aspect = width / Math.max(1, height);
    this.apply();
  }

  /** Alterna entre la vista isométrica y la lateral; devuelve si queda revelada */
  toggleReveal(): boolean {
    this.target = this.target ? 0 : 1;
    return this.revealing;
  }

  update(dt: number, animate: boolean) {
    this.updatePan(dt, animate);
    if (this.turning) {
      const d = this.yawTarget - this.yaw;
      const step = animate ? Math.sign(d) * Math.max(Math.abs(d) * Math.min(1, dt * 5), dt * 0.6) : d;
      this.yaw = Math.abs(step) >= Math.abs(d) ? this.yawTarget : this.yaw + step;
      this.apply();
    }
    if (this.k === this.target) return;
    const step = animate ? dt / 0.9 : 1;
    this.k = this.target > this.k ? Math.min(this.target, this.k + step) : Math.max(this.target, this.k - step);
    this.apply();
  }

  private apply() {
    const s = this.k * this.k * (3 - 2 * this.k); // suavizado
    const dir = ISO.clone().lerp(SIDE, s).normalize().applyAxisAngle(UP, this.yaw);
    const cam = this.camera;
    cam.position.copy(this.center).addScaledVector(dir, DISTANCE);
    cam.lookAt(this.center);
    cam.updateMatrixWorld();

    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of this.points) {
      this.tmp.copy(p).applyMatrix4(cam.matrixWorldInverse);
      x0 = Math.min(x0, this.tmp.x); x1 = Math.max(x1, this.tmp.x);
      y0 = Math.min(y0, this.tmp.y); y1 = Math.max(y1, this.tmp.y);
    }
    if (!Number.isFinite(x0)) return;
    // Hueco arriba para el título del nivel, que se dibuja encima del cielo
    y1 += (y1 - y0) * TITLE_ROOM;
    let w = (x1 - x0) * PADDING, h = (y1 - y0) * PADDING;
    if (w / h > this.aspect) h = w / this.aspect; else w = h * this.aspect;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    this.frame = { cx, cy, w, h };
    this.project();
  }

  private project() {
    const cam = this.camera, { cx, cy, w, h } = this.frame;
    cam.left = cx - w / 2 + this.pan.x; cam.right = cx + w / 2 + this.pan.x;
    cam.top = cy + h / 2 + this.pan.y; cam.bottom = cy - h / 2 + this.pan.y;
    cam.updateProjectionMatrix();
  }

  /** Acerca el centro del encuadre al personaje, como mucho un 5 % (sin sacar el nivel de pantalla) */
  private updatePan(dt: number, animate: boolean) {
    let tx = 0, ty = 0;
    if (this.spot && !this.revealing) {
      // Centrado completo: con el zoom, el encuadre se cierra sobre este punto
      const p = this.tmp.copy(this.spot).applyMatrix4(this.camera.matrixWorldInverse);
      tx = p.x - this.frame.cx;
      ty = p.y - this.frame.cy;
    } else if (this.follow && !this.revealing) {
      const { cx, cy, w, h } = this.frame;
      const p = this.tmp.copy(this.follow).applyMatrix4(this.camera.matrixWorldInverse);
      const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      tx = lim((p.x - cx) * 0.15, w * 0.05);
      ty = lim((p.y - cy) * 0.15, h * 0.05);
    }
    const k = animate ? Math.min(1, dt * (this.spot ? 2.2 : 1.5)) : 1;
    const nx = this.pan.x + (tx - this.pan.x) * k, ny = this.pan.y + (ty - this.pan.y) * k;
    if (Math.abs(nx - this.pan.x) + Math.abs(ny - this.pan.y) < 1e-5) return;
    this.pan.set(nx, ny);
    this.project();
  }
}
