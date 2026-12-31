import * as THREE from 'three';

function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const rand = makeSeededRand(199402);

  // 1. Cracked Bogotá Asphalt + moss patches
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#333633';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 42 + Math.floor(rand() * 28);
    actx.fillStyle = `rgb(${v},${v + 2},${v - 1})`;
    actx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  // Subtle damp moss patches
  for (let i = 0; i < 38; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 10 + rand() * 26;
    const grad = actx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, 'rgba(63, 79, 49, 0.42)');
    grad.addColorStop(1, 'rgba(63, 79, 49, 0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }
  // Cracks
  actx.strokeStyle = 'rgba(18, 19, 18, 0.72)';
  actx.lineWidth = 1.6;
  for (let i = 0; i < 18; i++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 44;
      cy += (rand() - 0.5) * 44;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(16, 16);
  asphaltMap.anisotropy = maxAnisotropy;

  const asphaltBumpCanvas = document.createElement('canvas');
  asphaltBumpCanvas.width = 256;
  asphaltBumpCanvas.height = 256;
  const abctx = asphaltBumpCanvas.getContext('2d')!;
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const g = 90 + Math.floor(rand() * 80);
    abctx.fillStyle = `rgb(${g},${g},${g})`;
    abctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltBump = new THREE.CanvasTexture(asphaltBumpCanvas);
  asphaltBump.wrapS = asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.repeat.set(16, 16);

  // 2. Colonial Terracotta Brick (Bogotá classic architecture)
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const bctx = brickCanvas.getContext('2d')!;
  bctx.fillStyle = '#474038';
  bctx.fillRect(0, 0, 512, 512);
  const brickRows = 16;
  const brickCols = 8;
  const bh = 512 / brickRows;
  const bw = 512 / brickCols;
  const brickBumpCanvas = document.createElement('canvas');
  brickBumpCanvas.width = 512;
  brickBumpCanvas.height = 512;
  const bbctx = brickBumpCanvas.getContext('2d')!;
  bbctx.fillStyle = '#383838';
  bbctx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < brickRows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= brickCols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const shade = 0.8 + rand() * 0.32;
      const red = Math.min(255, Math.round(158 * shade));
      const grn = Math.min(255, Math.round(86 * shade));
      const blu = Math.min(255, Math.round(58 * shade));
      bctx.fillStyle = `rgb(${red},${grn},${blu})`;
      bctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      // Slight weathering
      if (rand() < 0.25) {
        bctx.fillStyle = 'rgba(42, 48, 34, 0.28)';
        bctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
      const bg = 160 + Math.floor(rand() * 55);
      bbctx.fillStyle = `rgb(${bg},${bg},${bg})`;
      bbctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    }
  }
  const brickMap = new THREE.CanvasTexture(brickCanvas);
  brickMap.colorSpace = THREE.SRGBColorSpace;
  brickMap.wrapS = brickMap.wrapT = THREE.RepeatWrapping;
  brickMap.anisotropy = maxAnisotropy;

  const brickBump = new THREE.CanvasTexture(brickBumpCanvas);
  brickBump.wrapS = brickBump.wrapT = THREE.RepeatWrapping;

  // 3. Cobblestone patio for El Refugio
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 256;
  cobbleCanvas.height = 256;
  const cctx = cobbleCanvas.getContext('2d')!;
  cctx.fillStyle = '#3b3c37';
  cctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const ox = (r % 2) * 16;
      const g = 88 + Math.floor(rand() * 34);
      cctx.fillStyle = `rgb(${g + 6},${g + 2},${g - 6})`;
      cctx.fillRect(((c * 32 + ox) % 256) + 2, r * 32 + 2, 28, 28);
    }
  }
  const cobbleMap = new THREE.CanvasTexture(cobbleCanvas);
  cobbleMap.colorSpace = THREE.SRGBColorSpace;
  cobbleMap.wrapS = cobbleMap.wrapT = THREE.RepeatWrapping;
  cobbleMap.repeat.set(9, 9);
  cobbleMap.anisotropy = maxAnisotropy;

  // 4. Wood planks for crates/workbench/barricades
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wctx = woodCanvas.getContext('2d')!;
  wctx.fillStyle = '#6c4b2f';
  wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const y = i * 42.6;
    const tone = 82 + Math.floor(rand() * 28);
    wctx.fillStyle = `rgb(${tone + 22},${tone - 4},${tone - 30})`;
    wctx.fillRect(0, y + 2, 256, 39);
    wctx.strokeStyle = 'rgba(38, 24, 14, 0.55)';
    wctx.lineWidth = 2;
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.lineTo(256, y);
    wctx.stroke();
  }
  const woodMap = new THREE.CanvasTexture(woodCanvas);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sg.addColorStop(0, 'rgba(0,0,0,0.62)');
  sg.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  return {
    asphaltMap,
    asphaltBump,
    brickMap,
    brickBump,
    cobbleMap,
    woodMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      brickMap.dispose();
      brickBump.dispose();
      cobbleMap.dispose();
      woodMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
