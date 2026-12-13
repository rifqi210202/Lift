import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createDynamicDisplays } from './textures';
import type { FloorId } from './types';

export interface GlbExportResult {
  fileName: string;
  byteLength: number;
  animationNames: string[];
}

/**
 * Creates a standalone static LED texture snapshot for a given floor & direction,
 * used so the exported .glb animates floor screen changes cleanly in any glTF viewer.
 */
function createStaticScreenTexture(
  kind: 'exterior' | 'interior' | 'cop',
  floor: FloorId,
  direction: 'up' | 'down',
): THREE.CanvasTexture {
  const dyn = createDynamicDisplays(4);
  dyn.update(floor, direction, direction, floor * 0.35, false);

  const src =
    kind === 'exterior'
      ? (dyn.exteriorTexture.image as HTMLCanvasElement)
      : kind === 'interior'
        ? (dyn.interiorTransomTexture.image as HTMLCanvasElement)
        : (dyn.copScreenTexture.image as HTMLCanvasElement);

  const copyCanvas = document.createElement('canvas');
  copyCanvas.width = src.width;
  copyCanvas.height = src.height;
  const ctx = copyCanvas.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  dyn.dispose();

  const tex = new THREE.CanvasTexture(copyCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds glTF 2.0-compliant AnimationClips (door open/close, floor display sequence,
 * button press + amber glow illumination, and traction machinery rotation) and exports
 * a binary .glb file via Three.js GLTFExporter.
 */
export async function exportElevatorToGlb(
  sourceRoot: THREE.Group,
  fileName = 'lift-3d-animasi.glb',
): Promise<GlbExportResult> {
  // Clone so we never disturb live scene transforms or live materials
  const exportRoot = sourceRoot.clone(true);
  exportRoot.name = 'Elevator_3D_Model';
  exportRoot.position.set(0, 0, 0);
  exportRoot.rotation.set(0, 0, 0);
  exportRoot.scale.set(1, 1, 1);

  const extraDisposables: Array<{ dispose: () => void }> = [];

  // Strip invisible raycast hit cylinders so the exported .glb geometry is spotless
  const toRemove: THREE.Object3D[] = [];
  exportRoot.traverse((obj) => {
    if (obj.userData && obj.userData.buttonId) {
      toRemove.push(obj);
    }
  });
  toRemove.forEach((obj) => obj.parent?.remove(obj));

  // Reset doors to closed base pose for clean keyframe tracks
  const doorLeft = exportRoot.getObjectByName('DoorLeft');
  const doorRight = exportRoot.getObjectByName('DoorRight');
  if (doorLeft) doorLeft.position.x = -0.27;
  if (doorRight) doorRight.position.x = 0.27;

  // Attach discrete animated floor screen layers (floors 1..5) so ANY .glb viewer
  // plays a real floor-info screen animation!
  const sequenceFloors: Array<{ floor: FloorId; dir: 'up' | 'down' }> = [
    { floor: 1, dir: 'up' },
    { floor: 2, dir: 'up' },
    { floor: 3, dir: 'up' },
    { floor: 4, dir: 'up' },
    { floor: 5, dir: 'down' },
    { floor: 4, dir: 'down' },
  ];

  const screenTargets: Array<{
    baseName: string;
    kind: 'exterior' | 'interior' | 'cop';
    width: number;
    height: number;
  }> = [
    { baseName: 'Display_Exterior_Screen', kind: 'exterior', width: 0.39, height: 0.15 },
    { baseName: 'Display_Interior_Screen', kind: 'interior', width: 0.39, height: 0.14 },
    { baseName: 'Display_COP_Screen', kind: 'cop', width: 0.20, height: 0.25 },
  ];

  const floorScreenTracks: THREE.KeyframeTrack[] = [];

  for (const target of screenTargets) {
    const baseMesh = exportRoot.getObjectByName(target.baseName);
    if (!baseMesh || !baseMesh.parent) continue;

    sequenceFloors.forEach((step, idx) => {
      const tex = createStaticScreenTexture(target.kind, step.floor, step.dir);
      const geo = new THREE.PlaneGeometry(target.width, target.height);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x050505,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 1.15,
        roughness: 0.78,
        metalness: 0.0,
      });
      extraDisposables.push(tex, geo, mat);

      const frameMesh = new THREE.Mesh(geo, mat);
      frameMesh.name = `${target.baseName}_Step_${idx}`;
      frameMesh.position.copy(baseMesh.position);
      frameMesh.position.z += 0.0015;
      frameMesh.scale.set(idx === 0 ? 1 : 0.0001, idx === 0 ? 1 : 0.0001, 1);
      baseMesh.parent!.add(frameMesh);

      // Discrete step visibility via scale track across 10s cycle
      const times = [0, 1.6, 3.2, 4.8, 6.4, 8.0, 10.0];
      const values: number[] = [];
      for (let tIdx = 0; tIdx < times.length; tIdx++) {
        const activeStep = tIdx % sequenceFloors.length;
        const on = activeStep === idx ? 1 : 0.0001;
        values.push(on, on, 1);
      }
      const track = new THREE.VectorKeyframeTrack(
        `${frameMesh.name}.scale`,
        times,
        values,
        THREE.InterpolateDiscrete,
      );
      floorScreenTracks.push(track);
    });
  }

  // --- Clip 1: Door Open & Close Animation (6s cycle) ---
  const doorTracks: THREE.KeyframeTrack[] = [];
  if (doorLeft && doorRight) {
    const times = [0, 0.4, 2.0, 4.0, 5.6, 6.0];
    const y = doorLeft.position.y;
    const z = doorLeft.position.z;

    doorTracks.push(
      new THREE.VectorKeyframeTrack('DoorLeft.position', times, [
        -0.27, y, z,
        -0.27, y, z,
        -0.77, y, z,
        -0.77, y, z,
        -0.27, y, z,
        -0.27, y, z,
      ]),
    );
    doorTracks.push(
      new THREE.VectorKeyframeTrack('DoorRight.position', times, [
        0.27, y, z,
        0.27, y, z,
        0.77, y, z,
        0.77, y, z,
        0.27, y, z,
        0.27, y, z,
      ]),
    );
  }
  const doorClip = new THREE.AnimationClip('Door_Open_Close', 6.0, doorTracks);

  // --- Clip 2: Floor Info Display Animation (10s cycle) ---
  const displayClip = new THREE.AnimationClip(
    'Floor_Display_Animation',
    10.0,
    floorScreenTracks,
  );

  // --- Clip 3: Button Press & Glow Illumination Animation (6s cycle) ---
  // Adds emissive amber halo discs inside key buttons that pop in when pressed
  const buttonTracks: THREE.KeyframeTrack[] = [];
  const animatedButtons = ['floor-4', 'floor-5', 'door-open', 'alarm'];
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffc857,
    emissive: 0xffa617,
    emissiveIntensity: 2.2,
    roughness: 0.22,
    metalness: 0.1,
  });
  extraDisposables.push(glowMat);

  animatedButtons.forEach((btnId, idx) => {
    const cap = exportRoot.getObjectByName(`ButtonCap_${btnId}`);
    const glowRing = exportRoot.getObjectByName(`ButtonGlow_${btnId}`);
    if (cap) {
      const tStart = idx * 1.4;
      const tDown = tStart + 0.18;
      const tUp = tStart + 0.42;
      const { x, y, z } = cap.position;
      buttonTracks.push(
        new THREE.VectorKeyframeTrack(
          `ButtonCap_${btnId}.position`,
          [0, tStart, tDown, tUp, 6.0],
          [x, y, z, x, y, z, x, y, z - 0.005, x, y, z, x, y, z],
        ),
      );
    }
    if (glowRing && glowRing.parent) {
      const litRing = (glowRing as THREE.Mesh).clone();
      litRing.name = `ButtonLitHalo_${btnId}`;
      litRing.material = glowMat;
      litRing.position.z += 0.0015;
      litRing.scale.set(0.0001, 0.0001, 0.0001);
      glowRing.parent.add(litRing);

      const tStart = idx * 1.4;
      const tEnd = Math.min(5.9, tStart + 1.25);
      buttonTracks.push(
        new THREE.VectorKeyframeTrack(
          `${litRing.name}.scale`,
          [0, tStart, tStart + 0.08, tEnd, tEnd + 0.08, 6.0],
          [
            0.0001, 0.0001, 0.0001,
            0.0001, 0.0001, 0.0001,
            1.05, 1.05, 1.05,
            1.05, 1.05, 1.05,
            0.0001, 0.0001, 0.0001,
            0.0001, 0.0001, 0.0001,
          ],
        ),
      );
    }
  });
  const buttonClip = new THREE.AnimationClip('Button_Press_Illumination', 6.0, buttonTracks);

  // --- Clip 4: Traction Sheaves & Exhaust Fan Rotation (6s loop) ---
  const machineryTracks: THREE.KeyframeTrack[] = [];
  const addSpinTrack = (nodeName: string, axis: THREE.Vector3, turns = 2) => {
    const node = exportRoot.getObjectByName(nodeName);
    if (!node) return;
    const steps = 16;
    const times: number[] = [];
    const values: number[] = [];
    const q = new THREE.Quaternion();
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 6.0;
      times.push(t);
      q.setFromAxisAngle(axis, (i / steps) * Math.PI * 2 * turns);
      values.push(q.x, q.y, q.z, q.w);
    }
    machineryTracks.push(new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values));
  };

  addSpinTrack('SheaveWheel_Main', new THREE.Vector3(0, 0, 1), 2);
  addSpinTrack('SheaveWheel_Diverter', new THREE.Vector3(0, 0, -1), 2);
  addSpinTrack('SheaveWheel_TopShaft', new THREE.Vector3(1, 0, 0), 2);
  addSpinTrack('ExhaustFan_Blades', new THREE.Vector3(0, 0, 1), 4);

  const machineryClip = new THREE.AnimationClip(
    'Traction_Machinery_Drive',
    6.0,
    machineryTracks,
  );

  // --- Master Combined Showcase Clip (plays everything together in external viewers!) ---
  const masterClip = new THREE.AnimationClip('Full_Elevator_Showcase', 10.0, [
    ...doorTracks,
    ...floorScreenTracks,
    ...buttonTracks,
    ...machineryTracks,
  ]);

  const animations = [masterClip, doorClip, displayClip, buttonClip, machineryClip];

  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      exportRoot,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter did not return binary GLB data.'));
        }
      },
      (err) => reject(err),
      {
        binary: true,
        animations,
        onlyVisible: true,
      },
    );
  });

  // Clean up temporary export textures/geometries
  extraDisposables.forEach((d) => d.dispose());

  // Trigger clean browser download
  const blob = new Blob([glbBuffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    fileName,
    byteLength: glbBuffer.byteLength,
    animationNames: animations.map((c) => c.name),
  };
}
