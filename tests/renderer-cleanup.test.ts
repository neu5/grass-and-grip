import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { disposeObject, Renderer3D } from '../src/client/renderer3d';

/** Just the parts of the renderer the skid marks use, with every texture upload counted. */
function skidRenderer() {
  const r = {
    uploads: 0,
    sound: null,
    lastTick: null,
    skidUploadTick: 0,
    skids: { dirty: false, canvas: { width: 1, height: 1, getContext: () => ({ clearRect() {} }) }, update: () => void (r.skids.dirty = true) },
    skidTexture: {
      set needsUpdate(_: boolean) {
        r.uploads++;
      },
    },
    carPitch: [],
    carRoll: [],
    smokePuffs: [],
    crew: [],
  };
  return r;
}

describe('skid marks', () => {
  it('show from the start of the next race too', () => {
    const r = skidRenderer();
    const race = (ticks: number) => {
      Renderer3D.prototype.resetRace.call(r as never);
      r.uploads = 0;
      for (let tick = 1; tick <= ticks; tick++) Renderer3D.prototype.onTick.call(r as never, { tick } as never);
      return r.uploads;
    };
    expect(race(2400)).toBe(600);
    expect(race(60)).toBe(15);
  });
});

describe('disposeObject', () => {
  it('frees textures along with materials and geometry', () => {
    const freed: string[] = [];
    const track = <T extends THREE.EventDispatcher<{ dispose: object }>>(name: string, o: T) => {
      o.addEventListener('dispose', () => freed.push(name));
      return o;
    };
    const plain = track('plain material', new THREE.MeshStandardMaterial());
    const mapped = track('mapped material', new THREE.MeshStandardMaterial({ map: track('texture', new THREE.Texture()) }));
    const root = new THREE.Group();
    root.add(new THREE.Mesh(track('geometry', new THREE.BufferGeometry()), [plain, mapped]));
    disposeObject(root);
    expect(freed.sort()).toEqual(['geometry', 'mapped material', 'plain material', 'texture']);
  });
});
