import * as THREE from 'three';
import type { Block } from './Block';

export interface ScreenPoint { x: number; y: number }
export type ToScreen = (p: THREE.Vector3) => ScreenPoint;

/**
 * Pieza móvil con posiciones discretas (estados). Mientras se arrastra tiene un
 * valor continuo; al soltarla encaja en el estado más cercano y sus casillas
 * pasan a ocupar celdas nuevas de la cuadrícula.
 */
export abstract class Mechanism {
  readonly group = new THREE.Group();
  /** Partes que no se mueven (raíles), añadidas al nivel aparte */
  readonly statics = new THREE.Group();
  readonly blocks: Block[] = [];
  readonly pickables: THREE.Object3D[] = [];
  readonly knobs: THREE.Object3D[] = [];
  value = 0;
  state = 0;
  /** Solo la mueven los botones */
  locked = false;
  /** Cuánto vale un estado en unidades de "value" */
  abstract readonly unit: number;
  protected abstract readonly initialState: number;

  /** Coloca la pieza según "value" (sin tocar la cuadrícula) */
  protected abstract applyValue(): void;
  /** Recalcula las celdas que ocupan sus bloques según "state" */
  protected abstract updateCells(): void;
  protected abstract clampState(s: number): number;
  /** Estado al que va con el botón "Mover pieza" */
  protected abstract nextState(): number;
  /** Cambio de "value" que produce arrastrar el puntero de "from" a "to" */
  abstract dragDelta(from: ScreenPoint, to: ScreenPoint, toScreen: ToScreen): number;
  /** Centro aproximado, para saber qué pieza está más cerca del personaje */
  abstract center(): THREE.Vector3;
  /** Puntos que cubren todo su recorrido, para encuadrar la cámara */
  abstract reachPoints(): THREE.Vector3[];
  /** Estados vecinos (para el comprobador de niveles) */
  abstract neighborStates(): number[];

  setValue(v: number) {
    this.value = v;
    this.applyValue();
  }

  setState(s: number) {
    this.state = this.clampState(Math.round(s));
    this.setValue(this.state * this.unit);
    this.updateCells();
  }

  reset() {
    this.setState(this.initialState);
  }

  /** Encaja en el estado más cercano */
  settle() {
    this.setState(this.value / this.unit);
  }

  /** Valor del estado más cercano, hacia el que se anima al soltar */
  snapValue() {
    return Math.round(this.value / this.unit) * this.unit;
  }

  /** Valor al que animar para llegar al estado s por el camino corto */
  valueForState(s: number) {
    return this.clampState(s) * this.unit;
  }

  nextValue() {
    return this.value + (this.nextState() - this.state) * this.unit;
  }

  protected addPart(mesh: THREE.Mesh) {
    mesh.userData.mech = this;
    this.group.add(mesh);
    this.pickables.push(mesh);
  }
}
