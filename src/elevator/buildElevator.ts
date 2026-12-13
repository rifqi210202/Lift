import * as THREE from 'three';
import {
  createBrushedSteelTextures,
  createButtonFaceTexture,
  createCeilingVentTexture,
  createCreamPanelTexture,
  createDynamicDisplays,
  createSteelCableTexture,
  createTerrazzoFloorTexture,
  type DynamicDisplays,
} from './textures';
import { isButtonLit } from './stateMachine';
import type { ElevatorButtonId, ElevatorState } from './types';

export interface InteractiveButtonHandle {
  id: ElevatorButtonId;
  label: string;
  capGroup: THREE.Group;
  capMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  unlitFaceMat: THREE.MeshStandardMaterial;
  litFaceMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  restLocalPos: THREE.Vector3;
  pressAxis: THREE.Vector3;
  currentPress: number;
  isLit: boolean;
}

export interface ElevatorModelRig {
  root: THREE.Group;
  cabinGroup: THREE.Group;
  doorLeft: THREE.Group;
  doorRight: THREE.Group;
  sheaveWheels: THREE.Object3D[];
  fanBlades: THREE.Object3D;
  cableTexture: THREE.CanvasTexture;
  displays: DynamicDisplays;
  buttons: Map<ElevatorButtonId, InteractiveButtonHandle>;
  interactables: THREE.Object3D[];
  setCutawayMode: (enabled: boolean) => void;
  setHoveredButton: (buttonId: ElevatorButtonId | null) => void;
  triggerButtonDepression: (buttonId: ElevatorButtonId) => void;
  syncState: (state: ElevatorState, dt: number) => void;
  dispose: () => void;
}

const DOOR_CLOSED_X = 0.27;
const DOOR_OPEN_X = 0.77;

export function buildElevatorModel(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): ElevatorModelRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Procedural PBR Textures ---
  const steelTex = createBrushedSteelTextures(maxAnisotropy);
  track(steelTex.map);
  track(steelTex.bumpMap);
  track(steelTex.roughnessMap);

  const creamTex = createCreamPanelTexture(maxAnisotropy);
  track(creamTex);

  const floorTex = createTerrazzoFloorTexture(maxAnisotropy);
  track(floorTex.map);
  track(floorTex.bumpMap);

  const ceilingVentTex = createCeilingVentTexture(maxAnisotropy);
  track(ceilingVentTex);

  const cableTex = createSteelCableTexture(maxAnisotropy);
  track(cableTex);

  const displays = createDynamicDisplays(maxAnisotropy);
  track(displays);

  // --- Calibrated PBR Material Library (varied roughness/metalness per part) ---
  const brushedSteelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: steelTex.map,
      bumpMap: steelTex.bumpMap,
      bumpScale: 0.003,
      roughnessMap: steelTex.roughnessMap,
      metalness: 0.8,
      roughness: 0.38,
      anisotropy: isSoftwareGl ? 0 : 0.65,
      anisotropyRotation: Math.PI / 2,
      envMapIntensity: 0.62,
    }),
  );

  const darkStructuralSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c626b,
      bumpMap: steelTex.bumpMap,
      bumpScale: 0.0035,
      metalness: 0.72,
      roughness: 0.52,
      envMapIntensity: 0.55,
    }),
  );

  const machinedChromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2c7ce,
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 0.78,
    }),
  );

  const doorRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222529,
      metalness: 0.08,
      roughness: 0.86,
    }),
  );

  const creamWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: creamTex,
      metalness: 0.04,
      roughness: 0.64,
    }),
  );

  const ceilingSoffitMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xebe6dc,
      metalness: 0.03,
      roughness: 0.72,
    }),
  );

  const ceilingVentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ceilingVentTex,
      metalness: 0.08,
      roughness: 0.66,
    }),
  );

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex.map,
      bumpMap: floorTex.bumpMap,
      bumpScale: 0.002,
      metalness: 0.05,
      roughness: 0.42,
    }),
  );

  const mirrorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9aa3ad,
      metalness: 0.92,
      roughness: 0.09,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.58,
    }),
  );

  const cutawayGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9e8ee,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const ledDownlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      emissive: 0xfff0cf,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.0,
    }),
  );

  const darkGlassFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161719,
      metalness: 0.25,
      roughness: 0.18,
    }),
  );

  const cableMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cableTex,
      metalness: 0.72,
      roughness: 0.46,
    }),
  );

  const springMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4047,
      metalness: 0.72,
      roughness: 0.36,
    }),
  );

  const hitInvisibleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // --- Root Hierarchy ---
  const root = new THREE.Group();
  root.name = 'Elevator_Complete_Assembly';

  const cabinGroup = new THREE.Group();
  cabinGroup.name = 'Elevator_Car_Body';
  root.add(cabinGroup);

  const addBox = (
    parent: THREE.Object3D,
    name: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const geom = track(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    parent.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. UNDER-CAR STRUCTURAL CARRIAGE, GUIDE ROLLERS & BUFFER SPRINGS
  //    (Matches Images 3, 4, 5)
  // =========================================================================
  const underCarGroup = new THREE.Group();
  underCarGroup.name = 'UnderCar_Chassis';
  cabinGroup.add(underCarGroup);

  // Main bottom steel carriage base & crossbeams
  addBox(underCarGroup, 'SafetyPlank_Front', 2.24, 0.09, 0.14, 0, 0.10, 0.86, darkStructuralSteelMat);
  addBox(underCarGroup, 'SafetyPlank_Rear', 2.24, 0.09, 0.14, 0, 0.10, -0.86, darkStructuralSteelMat);
  addBox(underCarGroup, 'SafetyPlank_Left', 0.14, 0.09, 1.86, -1.04, 0.10, 0, darkStructuralSteelMat);
  addBox(underCarGroup, 'SafetyPlank_Right', 0.14, 0.09, 1.86, 1.04, 0.10, 0, darkStructuralSteelMat);
  addBox(underCarGroup, 'SafetyGear_CenterBox', 0.54, 0.14, 0.56, 0, 0.15, 0, darkStructuralSteelMat);
  addBox(underCarGroup, 'Bottom_Platform_Plate', 2.18, 0.06, 1.94, 0, 0.28, 0, brushedSteelMat);

  // Front grooved aluminum door sill threshold
  addBox(underCarGroup, 'Door_Sill_Threshold', 2.14, 0.04, 0.14, 0, 0.34, 0.91, machinedChromeMat);
  addBox(underCarGroup, 'Door_Sill_Groove', 2.02, 0.015, 0.024, 0, 0.356, 0.88, doorRubberMat, false, false);

  // 4 Helical coil isolation buffer springs (front/rear left & right)
  const buildCoilSpring = (x: number, z: number, name: string) => {
    const springGroup = new THREE.Group();
    springGroup.name = name;
    springGroup.position.set(x, 0.145, z);
    const turns = 4;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const angle = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(angle) * 0.052, t * 0.12, Math.sin(angle) * 0.052));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 36, 0.011, 8, false));
    const coilMesh = new THREE.Mesh(tubeGeo, springMat);
    coilMesh.castShadow = true;
    springGroup.add(coilMesh);

    const capGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 16));
    const bottomCap = new THREE.Mesh(capGeo, darkStructuralSteelMat);
    bottomCap.position.y = 0.01;
    const topCap = new THREE.Mesh(capGeo, darkStructuralSteelMat);
    topCap.position.y = 0.125;
    springGroup.add(bottomCap, topCap);
    underCarGroup.add(springGroup);
  };

  buildCoilSpring(-0.68, -0.72, 'BufferSpring_RL');
  buildCoilSpring(0.68, -0.72, 'BufferSpring_RR');
  buildCoilSpring(-0.68, 0.72, 'BufferSpring_FL');
  buildCoilSpring(0.68, 0.72, 'BufferSpring_FR');

  // Bottom guide roller wheels (seen in Images 3, 4, 5)
  const rollerWheelGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 20));
  const rollerHubGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 0.055, 12));
  const rollerCoords: Array<[number, number, number, string]> = [
    [-0.78, 0.06, 0.94, 'Roller_FL'],
    [0.78, 0.06, 0.94, 'Roller_FR'],
    [-1.08, 0.08, -0.68, 'Roller_RL'],
    [1.08, 0.08, -0.68, 'Roller_RR'],
  ];
  for (const [rx, ry, rz, rName] of rollerCoords) {
    const rGroup = new THREE.Group();
    rGroup.name = rName;
    rGroup.position.set(rx, ry, rz);
    const wheel = new THREE.Mesh(rollerWheelGeo, doorRubberMat);
    wheel.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(rollerHubGeo, machinedChromeMat);
    hub.rotation.x = Math.PI / 2;
    rGroup.add(wheel, hub);
    underCarGroup.add(rGroup);
  }

  // =========================================================================
  // 2. STRUCTURAL SIDE GUIDE RAILS & EXTERIOR PORTAL FRAME (Images 3, 4, 5)
  // =========================================================================
  const frameGroup = new THREE.Group();
  frameGroup.name = 'Structural_Steel_Frame';
  cabinGroup.add(frameGroup);

  // Exterior Front Portal Jambs & Header Fascia (Image 5)
  addBox(frameGroup, 'Portal_Jamb_Left', 0.16, 2.58, 0.20, -1.00, 1.60, 0.90, brushedSteelMat);
  addBox(frameGroup, 'Portal_Jamb_Right', 0.16, 2.58, 0.20, 1.00, 1.60, 0.90, brushedSteelMat);
  addBox(frameGroup, 'Portal_Top_Fascia', 2.16, 0.38, 0.20, 0, 2.71, 0.90, brushedSteelMat);
  addBox(frameGroup, 'Portal_Crown_Molding', 2.26, 0.07, 2.02, 0, 2.91, 0, brushedSteelMat);

  // Front-Left & Front-Right Interior Door Pocket Columns (conceals open doors cleanly!)
  // Door opening is x = [-0.52, +0.52], pockets are [-0.94, -0.52] and [+0.52, +0.94]
  addBox(frameGroup, 'Front_Pocket_Left_Outer', 0.42, 2.20, 0.035, -0.73, 1.44, 0.94, brushedSteelMat);
  addBox(frameGroup, 'Front_Pocket_Left_Inner', 0.42, 2.20, 0.035, -0.73, 1.44, 0.80, brushedSteelMat);
  addBox(frameGroup, 'Front_Pocket_Left_Return', 0.035, 2.20, 0.175, -0.52, 1.44, 0.87, brushedSteelMat);

  addBox(frameGroup, 'Front_Pocket_Right_Outer', 0.42, 2.20, 0.035, 0.73, 1.44, 0.94, brushedSteelMat);
  addBox(frameGroup, 'Front_Pocket_Right_Inner', 0.42, 2.20, 0.035, 0.73, 1.44, 0.80, brushedSteelMat);
  addBox(frameGroup, 'Front_Pocket_Right_Return', 0.035, 2.20, 0.175, 0.52, 1.44, 0.87, brushedSteelMat);

  // Side vertical guide rail uprights + bolted mounting brackets (Image 3 & 4)
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'Left' : 'Right';
    addBox(frameGroup, `GuideRail_Upright_${tag}`, 0.07, 3.38, 0.09, side * 1.11, 1.72, -0.05, darkStructuralSteelMat);
    addBox(frameGroup, `GuideRail_Flange_${tag}`, 0.02, 3.38, 0.16, side * 1.08, 1.72, -0.05, darkStructuralSteelMat);

    // 4 bolted guide-shoe clamp brackets per side
    for (const by of [0.42, 1.45, 2.52, 3.12]) {
      addBox(
        frameGroup,
        `GuideBracket_${tag}_${Math.round(by * 10)}`,
        0.11,
        0.10,
        0.18,
        side * 1.07,
        by,
        -0.05,
        brushedSteelMat,
      );
    }
  }

  // Rear Exterior Structural Frame with 4 Bolted Corner Gusset Plates (Image 3!)
  const rearFrameGroup = new THREE.Group();
  rearFrameGroup.name = 'Rear_Structural_Surround';
  frameGroup.add(rearFrameGroup);

  addBox(rearFrameGroup, 'Rear_Frame_Top', 2.08, 0.16, 0.10, 0, 2.78, -0.92, brushedSteelMat);
  addBox(rearFrameGroup, 'Rear_Frame_Bottom', 2.08, 0.16, 0.10, 0, 0.39, -0.92, brushedSteelMat);
  addBox(rearFrameGroup, 'Rear_Frame_Left', 0.16, 2.55, 0.10, -0.96, 1.59, -0.92, brushedSteelMat);
  addBox(rearFrameGroup, 'Rear_Frame_Right', 0.16, 2.55, 0.10, 0.96, 1.59, -0.92, brushedSteelMat);

  // 4 corner bolted gusset plates (signature detail from Image 3)
  const boltGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 10));
  const gussetPositions: Array<[number, number]> = [
    [-0.90, 2.72],
    [0.90, 2.72],
    [-0.90, 0.45],
    [0.90, 0.45],
  ];
  gussetPositions.forEach(([gx, gy], idx) => {
    addBox(
      rearFrameGroup,
      `Rear_Gusset_${idx}`,
      0.24,
      0.24,
      0.03,
      gx,
      gy,
      -0.97,
      darkStructuralSteelMat,
    );
    for (const [bx, by] of [
      [-0.06, -0.06],
      [0.06, -0.06],
      [-0.06, 0.06],
      [0.06, 0.06],
    ]) {
      const bolt = new THREE.Mesh(boltGeo, machinedChromeMat);
      bolt.position.set(gx + bx, gy + by, -0.988);
      bolt.rotation.x = Math.PI / 2;
      rearFrameGroup.add(bolt);
    }
  });

  // =========================================================================
  // 3. CABIN INTERIOR: FLOOR, CREAM WALLS, MIRROR, HANDRAILS, CEILING
  //    (Matches Images 1, 2, 4, 5)
  // =========================================================================
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'Cabin_Interior';
  cabinGroup.add(interiorGroup);

  // Checkered speckled terrazzo floor (y = 0.36)
  addBox(interiorGroup, 'Terrazzo_Floor', 1.82, 0.05, 1.72, 0, 0.335, -0.02, floorMat, false, true);

  // Left Wall: Front brushed steel COP zone (z = -0.10 to +0.82) + Rear cream panels (z = -0.84 to -0.10)
  addBox(interiorGroup, 'Wall_Left_COP_SteelZone', 0.06, 2.40, 0.92, -0.92, 1.56, 0.36, brushedSteelMat);
  addBox(interiorGroup, 'Wall_Left_Cream_Panel', 0.06, 2.40, 0.76, -0.92, 1.56, -0.48, creamWallMat);
  addBox(interiorGroup, 'Wall_Left_Outer_Cladding', 0.04, 2.52, 1.84, -0.98, 1.58, -0.02, darkStructuralSteelMat);

  // Right Wall: Standard solid cream wall + outer cladding (toggled by Cutaway Mode!)
  const rightWallSolidGroup = new THREE.Group();
  rightWallSolidGroup.name = 'Wall_Right_Solid';
  interiorGroup.add(rightWallSolidGroup);
  addBox(rightWallSolidGroup, 'Wall_Right_Cream_Panel', 0.06, 2.40, 1.66, 0.92, 1.56, -0.02, creamWallMat);
  addBox(rightWallSolidGroup, 'Wall_Right_Outer_Cladding', 0.04, 2.52, 1.84, 0.98, 1.58, -0.02, darkStructuralSteelMat);

  // Right Wall Cutaway Glass (shown when Cutaway Mode is ON, matching Image 4!)
  const rightWallCutawayGroup = new THREE.Group();
  rightWallCutawayGroup.name = 'Wall_Right_CutawayGlass';
  rightWallCutawayGroup.visible = false;
  interiorGroup.add(rightWallCutawayGroup);
  addBox(rightWallCutawayGroup, 'Wall_Right_GlassPane', 0.025, 2.34, 1.60, 0.93, 1.56, -0.02, cutawayGlassMat, false, false);
  addBox(rightWallCutawayGroup, 'Wall_Right_GlassFrameTop', 0.05, 0.06, 1.66, 0.93, 2.74, -0.02, brushedSteelMat);
  addBox(rightWallCutawayGroup, 'Wall_Right_GlassFrameBot', 0.05, 0.08, 1.66, 0.93, 0.40, -0.02, brushedSteelMat);

  // Rear Wall: Solid stainless strips + tall central mirror (Images 2 & 5) vs Rear Cutaway Glass (Image 3)
  const rearWallSolidGroup = new THREE.Group();
  rearWallSolidGroup.name = 'Wall_Rear_Solid';
  interiorGroup.add(rearWallSolidGroup);
  addBox(rearWallSolidGroup, 'Wall_Rear_Steel_Left', 0.34, 2.40, 0.06, -0.73, 1.56, -0.87, brushedSteelMat);
  addBox(rearWallSolidGroup, 'Wall_Rear_Steel_Right', 0.34, 2.40, 0.06, 0.73, 1.56, -0.87, brushedSteelMat);
  addBox(rearWallSolidGroup, 'Wall_Rear_Lower_Steel', 1.16, 0.14, 0.06, 0, 0.43, -0.87, brushedSteelMat);
  addBox(rearWallSolidGroup, 'Wall_Rear_Backing', 1.18, 2.38, 0.03, 0, 1.56, -0.90, darkStructuralSteelMat);
  // Central tall reflective mirror (offset slightly forward to prevent Z-fighting)
  addBox(rearWallSolidGroup, 'Wall_Rear_Mirror', 1.12, 2.22, 0.02, 0, 1.62, -0.85, mirrorMat, false, false);

  const rearWallCutawayGroup = new THREE.Group();
  rearWallCutawayGroup.name = 'Wall_Rear_CutawayGlass';
  rearWallCutawayGroup.visible = false;
  interiorGroup.add(rearWallCutawayGroup);
  addBox(rearWallCutawayGroup, 'Wall_Rear_GlassPane', 1.74, 2.24, 0.025, 0, 1.58, -0.88, cutawayGlassMat, false, false);

  // Stainless steel baseboard kickplates
  addBox(interiorGroup, 'Kickplate_Left', 0.015, 0.10, 1.64, -0.885, 0.41, -0.02, brushedSteelMat);
  addBox(interiorGroup, 'Kickplate_Right', 0.015, 0.10, 1.64, 0.885, 0.41, -0.02, brushedSteelMat);

  // Horizontal Brushed Stainless Cylindrical Handrails (Left, Rear, Right — Images 1, 2, 3, 4, 5)
  const buildHandrail = (
    name: string,
    length: number,
    pos: [number, number, number],
    rotY: number,
    standoffDir: [number, number, number],
  ) => {
    const railGroup = new THREE.Group();
    railGroup.name = name;
    railGroup.position.set(pos[0], pos[1], pos[2]);
    railGroup.rotation.y = rotY;

    const barGeo = track(new THREE.CylinderGeometry(0.024, 0.024, length, 20));
    const bar = new THREE.Mesh(barGeo, machinedChromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.castShadow = true;
    railGroup.add(bar);

    // End caps
    const capGeo = track(new THREE.SphereGeometry(0.024, 14, 10));
    const leftCap = new THREE.Mesh(capGeo, machinedChromeMat);
    leftCap.position.x = -length / 2;
    const rightCap = new THREE.Mesh(capGeo, machinedChromeMat);
    rightCap.position.x = length / 2;
    railGroup.add(leftCap, rightCap);

    // Wall standoffs
    const standoffGeo = track(new THREE.CylinderGeometry(0.011, 0.013, 0.07, 12));
    for (const sx of [-length * 0.36, length * 0.36]) {
      const post = new THREE.Mesh(standoffGeo, machinedChromeMat);
      post.position.set(sx, 0, -0.035);
      post.rotation.x = Math.PI / 2;
      railGroup.add(post);
    }

    // Optional flange rosettes against wall
    const flangeGeo = track(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 14));
    for (const sx of [-length * 0.36, length * 0.36]) {
      const fl = new THREE.Mesh(flangeGeo, brushedSteelMat);
      fl.position.set(sx, 0, -0.068);
      fl.rotation.x = Math.PI / 2;
      railGroup.add(fl);
    }

    // Offset slightly along standoffDir if needed
    railGroup.position.x += standoffDir[0] * 0.001;
    interiorGroup.add(railGroup);
  };

  buildHandrail('Handrail_Rear', 1.62, [0, 1.24, -0.77], 0, [0, 0, 1]);
  buildHandrail('Handrail_Left', 0.70, [-0.81, 1.24, -0.45], Math.PI / 2, [1, 0, 0]);
  buildHandrail('Handrail_Right', 1.44, [0.81, 1.24, -0.04], -Math.PI / 2, [-1, 0, 0]);

  // Ceiling Soffit, Perforated Center Cove & 4 Recessed Warm-White Downlights (Image 2)
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'Cabin_Ceiling';
  interiorGroup.add(ceilingGroup);

  addBox(ceilingGroup, 'Ceiling_Soffit_Left', 0.42, 0.08, 1.70, -0.70, 2.79, -0.02, ceilingSoffitMat);
  addBox(ceilingGroup, 'Ceiling_Soffit_Right', 0.42, 0.08, 1.70, 0.70, 2.79, -0.02, ceilingSoffitMat);
  addBox(ceilingGroup, 'Ceiling_Center_VentPanel', 1.00, 0.06, 1.70, 0, 2.83, -0.02, ceilingVentMat);
  addBox(ceilingGroup, 'Roof_Top_Deck', 2.08, 0.08, 1.88, 0, 2.89, -0.02, darkStructuralSteelMat);

  // Subtle cove warm light strips along recessed ceiling sides
  addBox(ceilingGroup, 'Ceiling_CoveStrip_L', 0.02, 0.02, 1.58, -0.49, 2.80, -0.02, ledDownlightMat, false, false);
  addBox(ceilingGroup, 'Ceiling_CoveStrip_R', 0.02, 0.02, 1.58, 0.49, 2.80, -0.02, ledDownlightMat, false, false);

  // 4 Recessed circular LED downlights
  const trimRingGeo = track(new THREE.TorusGeometry(0.082, 0.012, 10, 24));
  const diffuserGeo = track(new THREE.CylinderGeometry(0.074, 0.074, 0.012, 24));
  const downlightCoords: Array<[number, number]> = [
    [-0.68, 0.46],
    [0.68, 0.46],
    [-0.68, -0.54],
    [0.68, -0.54],
  ];
  downlightCoords.forEach(([lx, lz], idx) => {
    const dl = new THREE.Group();
    dl.name = `Ceiling_Downlight_${idx + 1}`;
    dl.position.set(lx, 2.748, lz);
    const ring = new THREE.Mesh(trimRingGeo, machinedChromeMat);
    ring.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(diffuserGeo, ledDownlightMat);
    dl.add(ring, disc);
    ceilingGroup.add(dl);
  });

  // =========================================================================
  // 4. CENTER-OPENING SLIDING STAINLESS STEEL DOORS (Animated!)
  // =========================================================================
  const doorsGroup = new THREE.Group();
  doorsGroup.name = 'Sliding_Doors_Assembly';
  cabinGroup.add(doorsGroup);

  const buildDoorLeaf = (name: string, side: -1 | 1): THREE.Group => {
    const leaf = new THREE.Group();
    leaf.name = name;
    leaf.position.set(side * DOOR_OPEN_X, 1.44, 0.87);

    // Main brushed stainless steel door leaf
    addBox(leaf, `${name}_Panel`, 0.54, 2.16, 0.038, 0, 0, 0, brushedSteelMat);
    // Dark rubber astragal safety edge along center meeting edge
    addBox(
      leaf,
      `${name}_RubberEdge`,
      0.016,
      2.16,
      0.042,
      -side * 0.272,
      0,
      0,
      doorRubberMat,
    );
    // Top hanger carriage bracket & twin track rollers
    addBox(leaf, `${name}_HangerPlate`, 0.46, 0.08, 0.025, 0, 1.13, 0.01, darkStructuralSteelMat);
    const hangerWheelGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 16));
    for (const hx of [-0.14, 0.14]) {
      const wheel = new THREE.Mesh(hangerWheelGeo, machinedChromeMat);
      wheel.position.set(hx, 1.18, 0.02);
      wheel.rotation.x = Math.PI / 2;
      leaf.add(wheel);
    }

    doorsGroup.add(leaf);
    return leaf;
  };

  const doorLeft = buildDoorLeaf('DoorLeft', -1);
  const doorRight = buildDoorLeaf('DoorRight', 1);

  // Overhead horizontal door guide track bar inside header
  addBox(doorsGroup, 'Door_Header_TrackRail', 2.04, 0.045, 0.045, 0, 2.61, 0.89, darkStructuralSteelMat);

  // =========================================================================
  // 5. THREE SYNCHRONIZED LED FLOOR INFO DISPLAYS (Images 1, 2, 5)
  //    Low envMapIntensity prevents white glare from washing out dark obsidian glass
  // =========================================================================
  const extDisplayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x050505,
      emissive: 0xffffff,
      emissiveMap: displays.exteriorTexture,
      emissiveIntensity: 1.15,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
  );

  const intTransomDisplayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x050505,
      emissive: 0xffffff,
      emissiveMap: displays.interiorTransomTexture,
      emissiveIntensity: 1.15,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
  );

  const copScreenDisplayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x050505,
      emissive: 0xffffff,
      emissiveMap: displays.copScreenTexture,
      emissiveIntensity: 1.18,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.06,
    }),
  );

  // 5A. Exterior Header Indicator Housing + Hall Call Buttons (Image 5)
  const extHeaderGroup = new THREE.Group();
  extHeaderGroup.name = 'Exterior_Header_Indicator';
  extHeaderGroup.position.set(0, 2.71, 1.005);
  cabinGroup.add(extHeaderGroup);

  addBox(extHeaderGroup, 'Exterior_Header_Bezel', 0.78, 0.22, 0.032, 0, 0, 0, brushedSteelMat);
  addBox(extHeaderGroup, 'Exterior_Header_ScreenFrame', 0.42, 0.165, 0.036, 0, 0, 0.002, darkGlassFrameMat);

  const extScreenGeo = track(new THREE.PlaneGeometry(0.39, 0.15));
  const extScreenMesh = new THREE.Mesh(extScreenGeo, extDisplayMat);
  extScreenMesh.name = 'Display_Exterior_Screen';
  extScreenMesh.position.set(0, 0, 0.022);
  extHeaderGroup.add(extScreenMesh);

  // 5B. Interior Transom Indicator above doors ("Lantai 4 ↑" — Images 1 & 2)
  const intTransomGroup = new THREE.Group();
  intTransomGroup.name = 'Interior_Transom_Indicator';
  intTransomGroup.position.set(0, 2.66, 0.79);
  intTransomGroup.rotation.y = Math.PI; // Faces -Z into the cabin
  cabinGroup.add(intTransomGroup);

  addBox(intTransomGroup, 'Interior_Transom_Bezel', 0.56, 0.19, 0.026, 0, 0, 0, brushedSteelMat);
  addBox(intTransomGroup, 'Interior_Transom_Frame', 0.42, 0.15, 0.03, 0, 0, 0.002, darkGlassFrameMat);

  const intScreenGeo = track(new THREE.PlaneGeometry(0.39, 0.14));
  const intScreenMesh = new THREE.Mesh(intScreenGeo, intTransomDisplayMat);
  intScreenMesh.name = 'Display_Interior_Screen';
  intScreenMesh.position.set(0, 0, 0.019);
  intTransomGroup.add(intScreenMesh);

  // =========================================================================
  // 6. INTERACTIVE BUTTONS & CAR OPERATING PANEL (COP — Images 1, 2, 5)
  // =========================================================================
  const buttons = new Map<ElevatorButtonId, InteractiveButtonHandle>();
  const interactables: THREE.Object3D[] = [];

  const createInteractiveButton = (opts: {
    parent: THREE.Object3D;
    id: ElevatorButtonId;
    label: string;
    faceKey: string;
    x: number;
    y: number;
    z: number;
    radius?: number;
    hitRadius?: number;
    pressAxis?: THREE.Vector3;
  }): InteractiveButtonHandle => {
    const r = opts.radius ?? 0.028;
    const hitR = opts.hitRadius ?? r * 1.45;
    const btnRoot = new THREE.Group();
    btnRoot.name = `Button_${opts.id}`;
    btnRoot.position.set(opts.x, opts.y, opts.z);
    opts.parent.add(btnRoot);

    // Outer machined metallic bezel
    const bezelGeo = track(new THREE.CylinderGeometry(r * 1.18, r * 1.24, 0.009, 24));
    const bezel = new THREE.Mesh(bezelGeo, machinedChromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.z = 0.003;
    btnRoot.add(bezel);

    // Glowing amber LED halo ring around the tactile cap
    const ringMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b3d42,
        emissive: 0xffaa1d,
        emissiveIntensity: 0.0,
        roughness: 0.28,
        metalness: 0.15,
      }),
    );
    const ringGeo = track(new THREE.TorusGeometry(r * 1.04, r * 0.13, 10, 28));
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.name = `ButtonGlow_${opts.id}`;
    ringMesh.position.z = 0.008;
    btnRoot.add(ringMesh);

    // Depressible button cap group
    const capGroup = new THREE.Group();
    capGroup.name = `ButtonCap_${opts.id}`;
    capGroup.position.set(0, 0, 0.009);
    btnRoot.add(capGroup);

    const unlitTex = track(createButtonFaceTexture(opts.faceKey, false, maxAnisotropy));
    const litTex = track(createButtonFaceTexture(opts.faceKey, true, maxAnisotropy));

    const unlitFaceMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: unlitTex,
        metalness: 0.45,
        roughness: 0.35,
      }),
    );
    const litFaceMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: litTex,
        emissive: 0xffb32c,
        emissiveMap: litTex,
        emissiveIntensity: 1.35,
        metalness: 0.2,
        roughness: 0.25,
      }),
    );

    const capSideGeo = track(new THREE.CylinderGeometry(r * 0.94, r * 0.96, 0.011, 24));
    const capSide = new THREE.Mesh(capSideGeo, machinedChromeMat);
    capSide.rotation.x = Math.PI / 2;
    capGroup.add(capSide);

    const faceGeo = track(new THREE.CircleGeometry(r * 0.92, 24));
    const capMesh = new THREE.Mesh(faceGeo, unlitFaceMat);
    capMesh.position.z = 0.0062;
    capGroup.add(capMesh);

    // Larger invisible raycast target for effortless 3D clicking
    const hitGeo = track(new THREE.CylinderGeometry(hitR, hitR, 0.032, 16));
    const hitMesh = new THREE.Mesh(hitGeo, hitInvisibleMat);
    hitMesh.rotation.x = Math.PI / 2;
    hitMesh.position.z = 0.012;
    hitMesh.userData = { buttonId: opts.id, label: opts.label };
    btnRoot.add(hitMesh);
    interactables.push(hitMesh);

    const handle: InteractiveButtonHandle = {
      id: opts.id,
      label: opts.label,
      capGroup,
      capMesh,
      ringMesh,
      hitMesh,
      unlitFaceMat,
      litFaceMat,
      ringMat,
      restLocalPos: capGroup.position.clone(),
      pressAxis: opts.pressAxis ?? new THREE.Vector3(0, 0, -1),
      currentPress: 0,
      isLit: false,
    };
    buttons.set(opts.id, handle);
    return handle;
  };

  // Add Hall Call Up / Down buttons flanking the Exterior Header Display (Image 5!)
  createInteractiveButton({
    parent: extHeaderGroup,
    id: 'hall-up',
    label: 'Panggil Naik (Hall)',
    faceKey: 'HALL_UP',
    x: -0.29,
    y: 0.036,
    z: 0.016,
    radius: 0.026,
  });
  createInteractiveButton({
    parent: extHeaderGroup,
    id: 'hall-down',
    label: 'Panggil Turun (Hall)',
    faceKey: 'HALL_DOWN',
    x: 0.29,
    y: -0.036,
    z: 0.016,
    radius: 0.026,
  });

  // Decorative companion hall arrow indicators so left & right match Image 5 symmetry
  const createStaticHallArrow = (x: number, y: number, faceKey: string, name: string) => {
    const tex = track(createButtonFaceTexture(faceKey, false, maxAnisotropy));
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        metalness: 0.45,
        roughness: 0.35,
      }),
    );
    const geo = track(new THREE.CircleGeometry(0.024, 20));
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(x, y, 0.022);
    extHeaderGroup.add(m);
  };
  createStaticHallArrow(-0.29, -0.036, 'HALL_DOWN', 'Hall_Indicator_LeftDown');
  createStaticHallArrow(0.29, 0.036, 'HALL_UP', 'Hall_Indicator_RightUp');

  // --- Full Car Operating Panel (COP) on Left Interior Stainless Column (Images 1 & 2) ---
  const copGroup = new THREE.Group();
  copGroup.name = 'Car_Operating_Panel_COP';
  copGroup.position.set(-0.884, 1.48, 0.24);
  copGroup.rotation.y = Math.PI / 2; // Faces +X into the cabin (visible from both Front & COP views!)
  cabinGroup.add(copGroup);

  // Recessed brushed stainless faceplate with corner fasteners
  addBox(copGroup, 'COP_Faceplate', 0.32, 1.46, 0.018, 0, 0, 0, brushedSteelMat);
  const screwGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 10));
  for (const [sx, sy] of [
    [-0.135, 0.70],
    [0.135, 0.70],
    [-0.135, -0.70],
    [0.135, -0.70],
  ]) {
    const screw = new THREE.Mesh(screwGeo, machinedChromeMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(sx, sy, 0.011);
    copGroup.add(screw);
  }

  // COP Top LED Screen ("↑ 4" + amber dot-matrix bar, exact match to Image 1)
  addBox(copGroup, 'COP_Screen_Frame', 0.22, 0.27, 0.02, 0, 0.49, 0.002, darkGlassFrameMat);
  const copScreenGeo = track(new THREE.PlaneGeometry(0.20, 0.25));
  const copScreenMesh = new THREE.Mesh(copScreenGeo, copScreenDisplayMat);
  copScreenMesh.name = 'Display_COP_Screen';
  copScreenMesh.position.set(0, 0.49, 0.014);
  copGroup.add(copScreenMesh);

  // Perforated speaker grille (InstancedMesh for crisp low-draw-call accuracy — Image 1)
  const speakerHoleGeo = track(new THREE.CircleGeometry(0.0042, 8));
  const speakerHoleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9, metalness: 0.1 }),
  );
  const speakerCols = 11;
  const speakerRows = 5;
  const speakerInst = new THREE.InstancedMesh(
    speakerHoleGeo,
    speakerHoleMat,
    speakerCols * speakerRows,
  );
  speakerInst.name = 'COP_Speaker_Grille';
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let r = 0; r < speakerRows; r++) {
    for (let c = 0; c < speakerCols; c++) {
      dummy.position.set(
        (c - (speakerCols - 1) / 2) * 0.0145,
        0.295 - r * 0.013,
        0.0105,
      );
      dummy.updateMatrix();
      speakerInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  speakerInst.instanceMatrix.needsUpdate = true;
  speakerInst.computeBoundingSphere();
  copGroup.add(speakerInst);

  // Small circular intercom mic below speaker
  const micGeo = track(new THREE.CylinderGeometry(0.016, 0.018, 0.012, 16));
  const micMesh = new THREE.Mesh(micGeo, darkStructuralSteelMat);
  micMesh.name = 'COP_Intercom_Mic';
  micMesh.rotation.x = Math.PI / 2;
  micMesh.position.set(0.052, 0.185, 0.011);
  copGroup.add(micMesh);

  // COP Floor Buttons — Left Column: 5, 4, 3, 2, 1, BASEMENT (Image 1!)
  const floorRows: Array<{ id: ElevatorButtonId; label: string; face: string; y: number }> = [
    { id: 'floor-5', label: 'Lantai 5', face: '5', y: 0.12 },
    { id: 'floor-4', label: 'Lantai 4', face: '4', y: 0.03 },
    { id: 'floor-3', label: 'Lantai 3', face: '3', y: -0.06 },
    { id: 'floor-2', label: 'Lantai 2', face: '2', y: -0.15 },
    { id: 'floor-1', label: 'Lantai 1', face: '1', y: -0.24 },
    { id: 'floor-0', label: 'Basement (B)', face: 'BASEMENT', y: -0.33 },
  ];

  for (const row of floorRows) {
    createInteractiveButton({
      parent: copGroup,
      id: row.id,
      label: row.label,
      faceKey: row.face,
      x: -0.056,
      y: row.y,
      z: 0.009,
      radius: 0.032,
    });
  }

  // Right Column: 4 Tactile Braille Plaques (matching floors 4, 3, 2, 1) + Alarm Bell (Image 1!)
  const brailleRows: Array<{ key: string; y: number }> = [
    { key: 'BRAILLE_4', y: 0.03 },
    { key: 'BRAILLE_3', y: -0.06 },
    { key: 'BRAILLE_2', y: -0.15 },
    { key: 'BRAILLE_1', y: -0.24 },
  ];
  const brailleBaseGeo = track(new THREE.CylinderGeometry(0.031, 0.033, 0.011, 20));
  const brailleFaceGeo = track(new THREE.CircleGeometry(0.028, 20));
  for (const bRow of brailleRows) {
    const bGroup = new THREE.Group();
    bGroup.name = `COP_${bRow.key}`;
    bGroup.position.set(0.056, bRow.y, 0.013);
    const base = new THREE.Mesh(brailleBaseGeo, machinedChromeMat);
    base.rotation.x = Math.PI / 2;
    const bTex = track(createButtonFaceTexture(bRow.key, false, maxAnisotropy));
    const bMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bTex,
        metalness: 0.45,
        roughness: 0.35,
      }),
    );
    const face = new THREE.Mesh(brailleFaceGeo, bMat);
    face.position.z = 0.006;
    bGroup.add(base, face);
    copGroup.add(bGroup);
  }

  // Alarm Bell Button (Bottom of right column — glowing amber when active, Image 1!)
  createInteractiveButton({
    parent: copGroup,
    id: 'alarm',
    label: 'Bel Darurat',
    faceKey: 'ALARM',
    x: 0.056,
    y: -0.33,
    z: 0.009,
    radius: 0.032,
  });

  // Bottom Row: Door Open (◁|▷) & Door Close (▷|◁) Buttons (Image 1!)
  createInteractiveButton({
    parent: copGroup,
    id: 'door-open',
    label: 'Buka Pintu',
    faceKey: 'OPEN',
    x: -0.056,
    y: -0.44,
    z: 0.009,
    radius: 0.032,
  });
  createInteractiveButton({
    parent: copGroup,
    id: 'door-close',
    label: 'Tutup Pintu',
    faceKey: 'CLOSE',
    x: 0.056,
    y: -0.44,
    z: 0.009,
    radius: 0.032,
  });

  // Recessed Service Key Cabinet below buttons (Image 1!)
  addBox(copGroup, 'COP_Service_Hatch', 0.19, 0.17, 0.006, 0, -0.59, 0.008, brushedSteelMat);
  addBox(copGroup, 'COP_Service_Seam', 0.196, 0.176, 0.004, 0, -0.59, 0.007, doorRubberMat, false, false);
  const keyhole = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 14)),
    machinedChromeMat,
  );
  keyhole.name = 'COP_Service_Keyhole';
  keyhole.rotation.x = Math.PI / 2;
  keyhole.position.set(0.064, -0.60, 0.012);
  copGroup.add(keyhole);

  // =========================================================================
  // 7. ROOF TRACTION MACHINERY, SHEAVES, CABLES & BLOWER (Images 3, 4, 5)
  // =========================================================================
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Roof_Traction_Machinery';
  cabinGroup.add(roofGroup);

  // Structural crosshead I-beam gantry above roof
  addBox(roofGroup, 'Crosshead_Beam_Top', 2.20, 0.10, 0.16, 0, 3.16, -0.05, darkStructuralSteelMat);
  addBox(roofGroup, 'Crosshead_Post_Left', 0.10, 0.34, 0.14, -1.04, 3.04, -0.05, darkStructuralSteelMat);
  addBox(roofGroup, 'Crosshead_Post_Right', 0.10, 0.34, 0.14, 1.04, 3.04, -0.05, darkStructuralSteelMat);
  addBox(roofGroup, 'Crosshead_Support_Front', 1.92, 0.07, 0.10, 0, 2.98, 0.65, darkStructuralSteelMat);

  // Detailed grooved traction sheave wheel builder
  const sheaveWheels: THREE.Object3D[] = [];
  const buildSheaveWheel = (
    name: string,
    radius: number,
    width: number,
    pos: [number, number, number],
    axis: 'x' | 'z',
  ): THREE.Group => {
    const wheelGroup = new THREE.Group();
    wheelGroup.name = name;
    wheelGroup.position.set(pos[0], pos[1], pos[2]);

    const rotAxis = new THREE.Group();
    if (axis === 'x') {
      rotAxis.rotation.z = Math.PI / 2;
    } else {
      rotAxis.rotation.x = Math.PI / 2;
    }
    wheelGroup.add(rotAxis);

    // Outer grooved rim (3 stacked discs creating 2 realistic rope grooves)
    const flangeGeo = track(new THREE.CylinderGeometry(radius, radius, width * 0.24, 28));
    const grooveGeo = track(new THREE.CylinderGeometry(radius * 0.84, radius * 0.84, width * 0.72, 28));
    const hubGeo = track(new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, width * 1.12, 18));

    const f1 = new THREE.Mesh(flangeGeo, brushedSteelMat);
    f1.position.y = width * 0.38;
    const f2 = new THREE.Mesh(flangeGeo, brushedSteelMat);
    f2.position.y = -width * 0.38;
    const fMid = new THREE.Mesh(flangeGeo, brushedSteelMat);
    const groove = new THREE.Mesh(grooveGeo, darkStructuralSteelMat);
    const hub = new THREE.Mesh(hubGeo, machinedChromeMat);
    rotAxis.add(f1, f2, fMid, groove, hub);

    // 5 visible spokes so rotation is clearly readable during animation!
    const spokeGeo = track(new THREE.BoxGeometry(radius * 1.56, width * 0.28, radius * 0.16));
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(spokeGeo, machinedChromeMat);
      spoke.rotation.y = (i * Math.PI) / 3;
      rotAxis.add(spoke);
    }

    roofGroup.add(wheelGroup);
    sheaveWheels.push(wheelGroup);
    return wheelGroup;
  };

  // Main upper traction sheave (prominently visible from front, rear & side — Images 3, 4, 5)
  buildSheaveWheel('SheaveWheel_Main', 0.21, 0.16, [-0.36, 3.32, -0.05], 'z');
  // Secondary guide sheave on left rail & center diverter
  buildSheaveWheel('SheaveWheel_Diverter', 0.15, 0.12, [-0.88, 3.30, -0.05], 'z');
  buildSheaveWheel('SheaveWheel_TopShaft', 0.14, 0.20, [-0.24, 3.24, 0.38], 'x');

  // Sheave pillow-block mounting bracket & guard hood
  addBox(roofGroup, 'Sheave_Mount_Left', 0.08, 0.22, 0.22, -0.52, 3.24, -0.05, darkStructuralSteelMat);
  addBox(roofGroup, 'Sheave_Mount_Right', 0.08, 0.22, 0.22, -0.20, 3.24, -0.05, darkStructuralSteelMat);
  // Horizontal drive shaft bar (Image 5)
  const shaftMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.032, 1.56, 16)),
    machinedChromeMat,
  );
  shaftMesh.name = 'Traction_Drive_Shaft';
  shaftMesh.rotation.z = Math.PI / 2;
  shaftMesh.position.set(0.05, 3.24, 0.38);
  roofGroup.add(shaftMesh);

  // Braided steel hoist ropes routed across sheaves (using TubeGeometry + scrolling cable texture!)
  const addCablePath = (name: string, points: [number, number, number][]) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    const geo = track(new THREE.TubeGeometry(curve, 36, 0.015, 8, false));
    const mesh = new THREE.Mesh(geo, cableMat);
    mesh.name = name;
    mesh.castShadow = true;
    roofGroup.add(mesh);
  };

  addCablePath('HoistCable_Primary_A', [
    [-0.96, 0.35, -0.05],
    [-0.96, 3.32, -0.05],
    [-0.86, 3.44, -0.05],
    [-0.36, 3.52, -0.05],
    [-0.14, 3.32, -0.05],
    [0.08, 3.04, -0.05],
  ]);
  addCablePath('HoistCable_Primary_B', [
    [-0.91, 0.35, -0.01],
    [-0.91, 3.32, -0.01],
    [-0.82, 3.43, -0.01],
    [-0.36, 3.51, -0.01],
    [-0.12, 3.31, -0.01],
    [0.10, 3.04, -0.01],
  ]);
  addCablePath('HoistCable_Riser_A', [
    [-0.32, 3.36, 0.38],
    [-0.28, 3.58, 0.34],
    [-0.12, 3.85, 0.28],
  ]);
  addCablePath('HoistCable_Riser_B', [
    [-0.18, 3.36, 0.38],
    [-0.14, 3.58, 0.34],
    [0.02, 3.85, 0.28],
  ]);

  // Door Operator Motor Box (front-left roof — Images 4 & 5)
  addBox(roofGroup, 'DoorOperator_MotorBox', 0.34, 0.28, 0.26, -0.74, 3.08, 0.66, brushedSteelMat);
  addBox(roofGroup, 'Control_JunctionBox', 0.44, 0.14, 0.28, 0.02, 3.00, -0.05, brushedSteelMat);
  addBox(roofGroup, 'Roof_Electrical_Box', 0.26, 0.16, 0.22, 0.68, 3.02, 0.42, brushedSteelMat);

  // Exhaust Ventilation Blower Unit with Spinning Impeller Blades (Images 3, 4, 5!)
  const blowerGroup = new THREE.Group();
  blowerGroup.name = 'Ventilation_Blower_Unit';
  blowerGroup.position.set(0.56, 3.09, -0.22);
  roofGroup.add(blowerGroup);

  addBox(blowerGroup, 'Blower_Housing', 0.36, 0.24, 0.30, 0, 0, 0, brushedSteelMat);
  addBox(blowerGroup, 'Blower_IntakeCavity', 0.22, 0.18, 0.04, 0, 0, -0.14, doorRubberMat);

  // Spinning fan blades inside the blower housing
  const fanBlades = new THREE.Group();
  fanBlades.name = 'ExhaustFan_Blades';
  fanBlades.position.set(0, 0, -0.145);
  const bladeGeo = track(new THREE.BoxGeometry(0.16, 0.03, 0.008));
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, machinedChromeMat);
    blade.rotation.z = (i * Math.PI) / 3;
    fanBlades.add(blade);
  }
  const fanHub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 12)),
    darkStructuralSteelMat,
  );
  fanHub.rotation.x = Math.PI / 2;
  fanBlades.add(fanHub);
  blowerGroup.add(fanBlades);

  // Protective grille rings over fan
  for (const r of [0.05, 0.082]) {
    const grilleRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(r, 0.004, 8, 22)),
      machinedChromeMat,
    );
    grilleRing.position.z = -0.156;
    blowerGroup.add(grilleRing);
  }

  // Curved electrical conduit pipes linking controller -> blower -> door operator
  addCablePath('Electrical_Conduit_A', [
    [0.24, 3.00, -0.05],
    [0.36, 3.00, -0.14],
    [0.40, 3.08, -0.22],
  ]);
  addCablePath('Electrical_Conduit_B', [
    [-0.18, 3.00, -0.05],
    [-0.45, 3.00, 0.30],
    [-0.58, 3.06, 0.62],
  ]);

  // =========================================================================
  // 8. STATE SYNCHRONIZATION & INTERACTION API
  // =========================================================================
  let hoveredButtonId: ElevatorButtonId | null = null;
  let cutawayEnabled = false;

  const setCutawayMode = (enabled: boolean) => {
    cutawayEnabled = enabled;
    rightWallSolidGroup.visible = !enabled;
    rightWallCutawayGroup.visible = enabled;
    rearWallSolidGroup.visible = !enabled;
    rearWallCutawayGroup.visible = enabled;
  };

  const setHoveredButton = (buttonId: ElevatorButtonId | null) => {
    hoveredButtonId = buttonId;
  };

  const triggerButtonDepression = (buttonId: ElevatorButtonId) => {
    const btn = buttons.get(buttonId);
    if (btn) {
      btn.currentPress = 1.0;
    }
  };

  const syncState = (state: ElevatorState, dt: number) => {
    // 1. Center-opening door slide interpolation (ease-in-out curve for crisp realistic motion)
    const p = state.doorProgress;
    const smoothP = p * p * (3 - 2 * p);
    const doorOffset = THREE.MathUtils.lerp(DOOR_CLOSED_X, DOOR_OPEN_X, smoothP);
    doorLeft.position.x = -doorOffset;
    doorRight.position.x = doorOffset;

    // 2. Traction sheaves & exhaust fan rotation + scrolling cable strands
    sheaveWheels.forEach((wheel, idx) => {
      const sign = idx === 1 ? -1 : 1;
      if (idx === 2) {
        wheel.rotation.x = state.sheaveAngle * 1.15;
      } else {
        wheel.rotation.z = state.sheaveAngle * sign;
      }
    });
    fanBlades.rotation.z = state.fanAngle;
    cableTex.offset.y = -(state.cableScroll % 1);

    // 3. Subtle realistic cabin travel micro-motion
    const vib =
      state.travelMotion > 0.01
        ? Math.sin(state.displayAnimPhase * 22) * 0.0028 * state.travelMotion
        : 0;
    cabinGroup.position.y = vib;

    // 4. Synchronized LED floor info displays (Exterior, Interior Transom, COP)
    displays.update(
      state.currentFloor,
      state.displayDirection,
      state.direction,
      state.displayAnimPhase,
      state.alarmLit,
    );

    // 5. Button illumination & tactile physical depression animation
    const pressDecay = Math.min(1, dt * 7.5);
    buttons.forEach((btn, id) => {
      const lit = isButtonLit(state, id);
      const isHovered = hoveredButtonId === id;

      if (btn.isLit !== lit) {
        btn.isLit = lit;
        btn.capMesh.material = lit ? btn.litFaceMat : btn.unlitFaceMat;
      }

      // Smoothly illuminate the warm amber LED ring around pressed buttons
      const targetEmissive = lit ? 2.4 : isHovered ? 0.55 : 0.0;
      btn.ringMat.emissiveIntensity = THREE.MathUtils.lerp(
        btn.ringMat.emissiveIntensity,
        targetEmissive,
        Math.min(1, dt * 14),
      );
      btn.ringMat.color.setHex(lit ? 0xffd27a : isHovered ? 0x8a7d68 : 0x3b3d42);

      // Physical tactile depression return spring
      if (btn.currentPress > 0.001) {
        btn.currentPress = Math.max(0, btn.currentPress - pressDecay);
      }
      const depressDepth = btn.currentPress * 0.0055;
      btn.capGroup.position.copy(btn.restLocalPos).addScaledVector(btn.pressAxis, depressDepth);
    });
  };

  // Expose cutaway status cleanly
  void cutawayEnabled;

  return {
    root,
    cabinGroup,
    doorLeft,
    doorRight,
    sheaveWheels,
    fanBlades,
    cableTexture: cableTex,
    displays,
    buttons,
    interactables,
    setCutawayMode,
    setHoveredButton,
    triggerButtonDepression,
    syncState,
    dispose: () => {
      disposables.forEach((item) => item.dispose());
    },
  };
}
