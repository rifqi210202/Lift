import * as THREE from 'three';
import { formatFloorShort, type FloorId, type TravelDirection } from './types';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so textures look crisp & consistent across renders */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface BrushedSteelTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createBrushedSteelTextures(maxAnisotropy: number): BrushedSteelTextureSet {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);

  const rand = seededRandom(4021);

  // Rich architectural brushed stainless steel base with vertical hairline streaks
  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#9ba1aa');
  grad.addColorStop(0.26, '#b0b6bf');
  grad.addColorStop(0.52, '#8d949e');
  grad.addColorStop(0.80, '#aeb4bd');
  grad.addColorStop(1, '#9ba1aa');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const len = 35 + rand() * 220;
    const bright = rand() > 0.5;

    aCtx.fillStyle = bright ? 'rgba(255,255,255,0.11)' : 'rgba(28,32,38,0.12)';
    aCtx.fillRect(x, y, 1, len);

    bCtx.fillStyle = bright ? 'rgba(225,225,225,0.24)' : 'rgba(42,42,42,0.24)';
    bCtx.fillRect(x, y, 1, len);

    rCtx.fillStyle = bright ? 'rgba(138,138,138,0.22)' : 'rgba(72,72,72,0.22)';
    rCtx.fillRect(x, y, 1, len);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), maxAnisotropy, true, 1, 1),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpC), maxAnisotropy, false, 1, 1),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughC), maxAnisotropy, false, 1, 1),
  };
}

export function createCreamPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const rand = seededRandom(8812);

  // Satin warm off-white / ivory architectural laminate matching Images 1, 2, 4
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#eee9df');
  grad.addColorStop(0.5, '#e7e1d5');
  grad.addColorStop(1, '#dfd8cb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Very fine satin micro-grain
  for (let i = 0; i < 2000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(120,112,98,0.035)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp architectural vertical panel seam down the center (seen in Images 1, 2, 4)
  ctx.fillStyle = 'rgba(92, 86, 76, 0.42)';
  ctx.fillRect(255, 0, 2, 512);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(257, 0, 1, 512);

  // Subtle top and bottom reveal groove
  ctx.fillStyle = 'rgba(85, 80, 72, 0.28)';
  ctx.fillRect(0, 8, 512, 2);
  ctx.fillRect(0, 502, 512, 2);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, 1, 1);
}

export function createTerrazzoFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bumpC, bCtx] = makeCanvas(size, size);
  const rand = seededRandom(3319);

  // Outer dark speckled granite perimeter border (exact match to Images 2, 3, 5)
  ctx.fillStyle = '#757678';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const border = 72;
  const innerSize = size - border * 2;
  const grid = 6;
  const tileSize = innerSize / grid;

  // Draw 6x6 checkered terrazzo tiles
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const isLight = (row + col) % 2 === 0;
      const x = border + col * tileSize;
      const y = border + row * tileSize;

      ctx.fillStyle = isLight ? '#d5d4cf' : '#a7a8a6';
      ctx.fillRect(x, y, tileSize, tileSize);

      // Grout seams
      ctx.strokeStyle = 'rgba(72, 73, 75, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, tileSize - 3, tileSize - 3);

      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(x + 1.5, y + 1.5, tileSize - 3, tileSize - 3);
    }
  }

  // Border frame groove
  ctx.strokeStyle = 'rgba(55, 56, 58, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(border, border, innerSize, innerSize);

  // Speckled terrazzo mineral aggregate chips across the entire floor
  const chipColors = ['#525355', '#87888a', '#e6e5e0', '#646669', '#bfbeb8', '#3c3d3f'];
  for (let i = 0; i < 9500; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 1 + rand() * 3.1;
    ctx.fillStyle = chipColors[Math.floor(rand() * chipColors.length)];
    ctx.globalAlpha = 0.25 + rand() * 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return {
    map: configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, 1, 1),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpC), maxAnisotropy, false, 1, 1),
  };
}

export function createCeilingVentTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  // Warm off-white recessed ceiling center panel with geometric ventilation perforations (Image 2)
  ctx.fillStyle = '#e8e3d9';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle recessed border frame
  ctx.strokeStyle = '#c4beb2';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 476);

  // Geometric perforated ventilation pattern in front half
  ctx.fillStyle = '#a39e94';
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 18; col++) {
      const x = 44 + col * 24;
      const y = 44 + row * 17;
      ctx.fillRect(x, y, 12, 4);
      ctx.fillRect(x + 3, y + 6, 6, 3);
    }
  }

  // Recessed emergency roof escape hatch outline in rear half
  ctx.strokeStyle = '#9c968c';
  ctx.lineWidth = 3;
  ctx.strokeRect(136, 286, 240, 168);

  // Hatch lock cylinder
  ctx.fillStyle = '#7e7a72';
  ctx.beginPath();
  ctx.arc(256, 304, 7, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, 1, 1);
}

export function createSteelCableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#4e5258';
  ctx.fillRect(0, 0, 128, 256);

  // Diagonal braided wire-rope strands
  for (let y = -128; y < 384; y += 14) {
    ctx.strokeStyle = '#8b9098';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 72);
    ctx.stroke();

    ctx.strokeStyle = '#2d3035';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    ctx.lineTo(128, y + 78);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true, 1, 4);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(18, 22, 28, 0.42)');
  grad.addColorStop(0.58, 'rgba(18, 22, 28, 0.22)');
  grad.addColorStop(1, 'rgba(18, 22, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates crisp unlit & illuminated amber button face textures matching Image 1.
 */
export function createButtonFaceTexture(
  label: string,
  lit: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Metallic brushed circular cap base
  const bg = ctx.createRadialGradient(cx - 26, cy - 26, 12, cx, cy, 124);
  if (lit) {
    if (label === 'ALARM') {
      bg.addColorStop(0, '#ffe89c');
      bg.addColorStop(0.55, '#ffb732');
      bg.addColorStop(1, '#d97706');
    } else {
      bg.addColorStop(0, '#786c58');
      bg.addColorStop(0.65, '#4b443b');
      bg.addColorStop(1, '#2d2823');
    }
  } else {
    bg.addColorStop(0, '#767a80');
    bg.addColorStop(0.65, '#55595f');
    bg.addColorStop(1, '#393c41');
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle circular chamfer ring
  ctx.strokeStyle = lit ? '#ffcf66' : 'rgba(220,224,230,0.45)';
  ctx.lineWidth = lit ? 14 : 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  const glyphColor = lit
    ? label === 'ALARM'
      ? '#4a2600'
      : '#fff1c2'
    : '#eceff2';

  ctx.fillStyle = glyphColor;
  ctx.strokeStyle = glyphColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (lit && label !== 'ALARM') {
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = 18;
  }

  if (label === 'BASEMENT') {
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BASEMENT', cx, cy + 2);
  } else if (label === 'ALARM') {
    // Crisp bell icon
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 34, Math.PI, 0, false);
    ctx.lineTo(cx + 42, cy + 32);
    ctx.lineTo(cx - 42, cy + 32);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 44, 10, 0, Math.PI);
    ctx.stroke();
  } else if (label === 'OPEN') {
    // ◁ | ▷ Door Open symbol
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx, cy + 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 28);
    ctx.lineTo(cx - 56, cy);
    ctx.lineTo(cx - 18, cy + 28);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 28);
    ctx.lineTo(cx + 56, cy);
    ctx.lineTo(cx + 18, cy + 28);
    ctx.closePath();
    ctx.fill();
  } else if (label === 'CLOSE') {
    // ▷ | ◁ Door Close symbol
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx, cy + 36);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 28);
    ctx.lineTo(cx - 18, cy);
    ctx.lineTo(cx - 56, cy + 28);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 56, cy - 28);
    ctx.lineTo(cx + 18, cy);
    ctx.lineTo(cx + 56, cy + 28);
    ctx.closePath();
    ctx.fill();
  } else if (label.startsWith('BRAILLE')) {
    // Tactile Braille dot cluster plaque (right column in Image 1)
    const dotPatterns: Record<string, [number, number][]> = {
      BRAILLE_4: [
        [-22, -24],
        [10, -24],
        [10, 0],
        [-22, 24],
      ],
      BRAILLE_3: [
        [-22, -24],
        [10, -24],
        [-22, 0],
      ],
      BRAILLE_2: [
        [-22, -24],
        [-22, 0],
        [10, 24],
      ],
      BRAILLE_1: [
        [-22, -24],
        [10, 0],
      ],
    };
    const dots = dotPatterns[label] ?? [[-14, -14], [14, -14], [-14, 14]];
    ctx.fillStyle = '#c9cdd3';
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (label === 'HALL_UP' || label === 'HALL_DOWN') {
    const dir = label === 'HALL_UP' ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy + dir * 48);
    ctx.lineTo(cx - 46, cy - dir * 32);
    ctx.lineTo(cx + 46, cy - dir * 32);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = '600 112px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, cx, cy + 6);
  }

  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to draw a crisp glowing amber dot-matrix arrow matching Images 1, 2, 5.
 */
function drawDotMatrixArrow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  direction: 'up' | 'down',
  isMoving: boolean,
  phase: number,
  scale = 1,
): void {
  const rows = [
    '0001000',
    '0011100',
    '0111110',
    '1101011',
    '0001000',
    '0001000',
    '0001000',
    '0001000',
    '0001000',
  ];
  const grid = direction === 'up' ? rows : [...rows].reverse();
  const pitch = 11 * scale;
  const radius = 3.8 * scale;
  const startX = centerX - ((7 - 1) * pitch) / 2;
  const startY = centerY - ((grid.length - 1) * pitch) / 2;

  const waveStep = Math.floor(phase * 7) % grid.length;

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < 7; c++) {
      if (grid[r][c] !== '1') continue;

      let intensity = 1;
      if (isMoving) {
        const directionalRow = direction === 'up' ? grid.length - 1 - r : r;
        const dist = (directionalRow - waveStep + grid.length) % grid.length;
        intensity = dist < 4 ? 1 : 0.42;
      }

      ctx.fillStyle =
        intensity > 0.7 ? '#ffbe42' : 'rgba(255, 166, 38, 0.45)';
      ctx.shadowColor = '#ff9d00';
      ctx.shadowBlur = intensity > 0.7 ? 12 * scale : 2;
      ctx.beginPath();
      ctx.arc(startX + c * pitch, startY + r * pitch, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.shadowBlur = 0;
}

export interface DynamicDisplays {
  exteriorTexture: THREE.CanvasTexture;
  interiorTransomTexture: THREE.CanvasTexture;
  copScreenTexture: THREE.CanvasTexture;
  update: (
    floor: FloorId,
    displayDirection: 'up' | 'down',
    travelDirection: TravelDirection,
    phase: number,
    alarmLit: boolean,
  ) => void;
  dispose: () => void;
}

export function createDynamicDisplays(maxAnisotropy: number): DynamicDisplays {
  const [extCanvas, extCtx] = makeCanvas(512, 200);
  const [intCanvas, intCtx] = makeCanvas(512, 200);
  const [copCanvas, copCtx] = makeCanvas(320, 420);

  const exteriorTexture = new THREE.CanvasTexture(extCanvas);
  const interiorTransomTexture = new THREE.CanvasTexture(intCanvas);
  const copScreenTexture = new THREE.CanvasTexture(copCanvas);

  [exteriorTexture, interiorTransomTexture, copScreenTexture].forEach((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(maxAnisotropy, 8);
  });

  let lastSignature = '';

  const update = (
    floor: FloorId,
    displayDirection: 'up' | 'down',
    travelDirection: TravelDirection,
    phase: number,
    alarmLit: boolean,
  ) => {
    const quantizedPhase = Math.floor(phase * 6);
    const sig = `${floor}|${displayDirection}|${travelDirection}|${quantizedPhase}|${alarmLit}`;
    if (sig === lastSignature) return;
    lastSignature = sig;

    const shortLabel = formatFloorShort(floor);
    const isMoving = travelDirection !== 'idle';

    // 1. Exterior Header Display (Image 5: "↑ 4" centered glowing amber on smoked dark glass)
    extCtx.fillStyle = '#151412';
    extCtx.fillRect(0, 0, 512, 200);
    // Subtle glass sheen
    const extGrad = extCtx.createLinearGradient(0, 0, 512, 200);
    extGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
    extGrad.addColorStop(0.45, 'rgba(255,255,255,0)');
    extGrad.addColorStop(1, 'rgba(255,190,80,0.04)');
    extCtx.fillStyle = extGrad;
    extCtx.fillRect(0, 0, 512, 200);

    drawDotMatrixArrow(extCtx, 172, 100, displayDirection, isMoving, phase, 1.05);

    extCtx.fillStyle = '#ffbf47';
    extCtx.shadowColor = '#ff9800';
    extCtx.shadowBlur = 18;
    extCtx.font = '700 116px "JetBrains Mono", monospace';
    extCtx.textAlign = 'center';
    extCtx.textBaseline = 'middle';
    extCtx.fillText(shortLabel, 336, 104);
    extCtx.shadowBlur = 0;

    if (alarmLit && quantizedPhase % 2 === 0) {
      extCtx.fillStyle = '#ff6b2b';
      extCtx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      extCtx.fillText('ALARM', 442, 34);
    }
    exteriorTexture.needsUpdate = true;

    // 2. Interior Transom Display (Images 1 & 2: "Lantai 4" on left + amber arrow "↑" on right)
    intCtx.fillStyle = '#141311';
    intCtx.fillRect(0, 0, 512, 200);
    intCtx.fillStyle = extGrad;
    intCtx.fillRect(0, 0, 512, 200);

    intCtx.textAlign = 'center';
    intCtx.textBaseline = 'middle';
    intCtx.fillStyle = '#ffca6b';
    intCtx.shadowColor = '#ff9d00';
    intCtx.shadowBlur = 10;
    intCtx.font = '600 38px "Plus Jakarta Sans", sans-serif';
    intCtx.fillText(floor === 0 ? 'Basem.' : 'Lantai', 165, 58);

    intCtx.font = '700 84px "JetBrains Mono", monospace';
    intCtx.fillText(shortLabel, 165, 134);
    intCtx.shadowBlur = 0;

    drawDotMatrixArrow(intCtx, 355, 102, displayDirection, isMoving, phase, 1.05);
    interiorTransomTexture.needsUpdate = true;

    // 3. COP Panel Screen (Image 1: "↑ 4" top + amber dot-matrix bar underneath)
    copCtx.fillStyle = '#131210';
    copCtx.fillRect(0, 0, 320, 420);

    const copGrad = copCtx.createLinearGradient(0, 0, 320, 420);
    copGrad.addColorStop(0, 'rgba(255,255,255,0.07)');
    copGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
    copCtx.fillStyle = copGrad;
    copCtx.fillRect(0, 0, 320, 420);

    drawDotMatrixArrow(copCtx, 92, 136, displayDirection, isMoving, phase, 1.05);

    copCtx.fillStyle = '#ffbe42';
    copCtx.shadowColor = '#ff9500';
    copCtx.shadowBlur = 18;
    copCtx.font = '700 128px "JetBrains Mono", monospace';
    copCtx.textAlign = 'center';
    copCtx.textBaseline = 'middle';
    copCtx.fillText(shortLabel, 224, 142);
    copCtx.shadowBlur = 0;

    // Lower amber dot-matrix indicator grid (exact match to Image 1)
    const cols = 15;
    const rows = 4;
    const dotPitchX = 14;
    const dotPitchY = 14;
    const startX = (320 - (cols - 1) * dotPitchX) / 2;
    const startY = 300;
    const activeCol = Math.floor(phase * 10) % cols;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let on = false;
        if (alarmLit) {
          on = (r + c + quantizedPhase) % 2 === 0;
        } else if (isMoving) {
          const dist = Math.abs(c - activeCol);
          on = dist <= 2;
        } else {
          // Subtle floor level bar + decorative dot matrix
          on = c <= Math.min(cols - 1, Math.round(((floor + 1) / 6) * cols));
        }

        copCtx.fillStyle = on
          ? alarmLit
            ? '#ff7a29'
            : '#ffbe47'
          : 'rgba(255, 185, 65, 0.2)';
        copCtx.beginPath();
        copCtx.arc(startX + c * dotPitchX, startY + r * dotPitchY, 3.2, 0, Math.PI * 2);
        copCtx.fill();
      }
    }

    // Status label line below dot-matrix
    copCtx.fillStyle = alarmLit ? '#ff7a29' : 'rgba(255, 204, 110, 0.78)';
    copCtx.font = '600 22px "JetBrains Mono", monospace';
    copCtx.textAlign = 'center';
    copCtx.fillText(
      alarmLit
        ? 'DARURAT AKTIF'
        : isMoving
          ? travelDirection === 'up'
            ? 'NAIK'
            : 'TURUN'
          : floor === 0
            ? 'BASEMENT'
            : `LANTAI ${floor}`,
      160,
      384,
    );
    copScreenTexture.needsUpdate = true;
  };

  // Render initial Lantai 4 ↑ state immediately
  update(4, 'up', 'idle', 0, false);

  return {
    exteriorTexture,
    interiorTransomTexture,
    copScreenTexture,
    update,
    dispose: () => {
      exteriorTexture.dispose();
      interiorTransomTexture.dispose();
      copScreenTexture.dispose();
    },
  };
}
