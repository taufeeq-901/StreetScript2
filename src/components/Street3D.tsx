import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Camera, ChevronLeft, ChevronRight, Lock, Mic } from 'lucide-react';
import type { StreetWord } from '../data/words';
import {
  getDuePractice,
  getKnownSymbols,
  getSignsRemainingForUnseen,
  orderLessons,
  unseenAfter,
} from '../engine/lessons';
import type { KnownLang } from '../engine/scriptRules';
import { getDoneIds, isSignDone, type CustomSign, type StreetProgress } from '../engine/storage';
import { ShopkeeperAvatar, ShopkeeperCelebrating } from './ShopArt';

interface Street3DProps {
  lang: KnownLang;
  progress: StreetProgress;
  completedCount: number;
  onOpenWord: (word: StreetWord, isPractice?: boolean) => void;
  onOpenCustom: (custom: CustomSign) => void;
  onOpenPhoto: () => void;
  onOpenSay: () => void;
  onOpenChallenge: () => void;
  onOpenResult: () => void;
  onDismissPractice: () => void;
  onSwitchTo2D: () => void;
  onWebGLFailed?: () => void;
}

type StreetStop =
  | {
      kind: 'word';
      key: string;
      word: StreetWord;
      orderNum: string;
      isRead: boolean;
      aloud: boolean;
      isRecommended: boolean;
      side: -1 | 1;
      z: number;
      curveT: number;
    }
  | {
      kind: 'challenge';
      key: string;
      unlocked: boolean;
      signsToGo: number;
      hasAfterCheck: boolean;
      afterScore?: number;
      side: -1 | 1;
      z: number;
      curveT: number;
    };

const BOARD_HEX: Record<StreetWord['boardTone'], { bg: string; fg: string; border: string; awning: number }> = {
  teal: { bg: '#1B6B63', fg: '#FFFFFF', border: '#11433E', awning: 0x1b6b63 },
  vermilion: { bg: '#C84B31', fg: '#FFFFFF', border: '#7C2B19', awning: 0xc84b31 },
  ochre: { bg: '#C88A1E', fg: '#1A1918', border: '#7E5510', awning: 0xc88a1e },
  slate: { bg: '#2F4245', fg: '#FFFFFF', border: '#1C282A', awning: 0x2f4245 },
};

const WALL_PALETTES = [0xf7f3eb, 0xf2e8d5, 0xeee3cf, 0xf5ece0, 0xeadec9, 0xf0e9dc];
const STOP_SPACING_Z = 7.4;
const SHOP_OFFSET_X = 6.2;

// Module-scope reusable math helpers (zero per-frame GC)
const _camPos = new THREE.Vector3();
const _curveLook = new THREE.Vector3();
const _focusPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _curLook = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _stoneHazy = new THREE.Color(0xdccbb5);
const _stoneClear = new THREE.Color(0xf0dcc0);
const _trimHazy = new THREE.Color(0xd6c4ae);
const _trimClear = new THREE.Color(0xcfa578);
const _domeHazy = new THREE.Color(0xe8ddcd);
const _domeClear = new THREE.Color(0xfcf6ec);
const _goldHazy = new THREE.Color(0xdcc6a4);
const _goldClear = new THREE.Color(0xd4941f);
const _recessHazy = new THREE.Color(0xbca890);
const _recessClear = new THREE.Color(0x5b402e);
const _finaleCamPos = new THREE.Vector3();
const _finaleLookPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function canUse3DStreet(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function drawSignTexture(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  badge: string,
  bgHex: string,
  fgHex: string,
  borderHex: string
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  // Hand-painted tin background with subtle weathered brushstroke variation
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(0, i * (h / 6), w, 10);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  ctx.fillRect(0, h - 22, w, 22);

  // Painted double border frame
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  ctx.strokeStyle = fgHex === '#FFFFFF' ? 'rgba(255,255,255,0.45)' : 'rgba(26,25,24,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  // Corner rivets
  const rivets = [
    [48, 48],
    [w - 48, 48],
    [48, h - 48],
    [w - 48, h - 48],
  ];
  ctx.fillStyle = fgHex === '#FFFFFF' ? 'rgba(255,255,255,0.75)' : 'rgba(26,25,24,0.55)';
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Order badge (top-left)
  ctx.fillStyle = fgHex === '#FFFFFF' ? 'rgba(255,255,255,0.85)' : 'rgba(26,25,24,0.75)';
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(badge, 68, 52);

  // Subtitle (bottom-center with generous gap below Telugu descenders)
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(subtitle, w / 2, h - 38);

  // Hero Telugu word (razor-sharp Noto Sans Telugu with ample vertical padding for tall matras/conjuncts)
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const charLen = title.length;
  const fontSize = charLen >= 7 ? 112 : charLen >= 5 ? 136 : 162;
  ctx.font = `700 ${fontSize}px "Noto Sans Telugu", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(title, w / 2, h / 2 - 12);
}

function createAwningTexture(baseHex: number, stripeLight = '#F7F3EB'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  const darkCss = `#${col.getHexString()}`;
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? darkCss : stripeLight;
    ctx.fillRect(x, 0, stripeW, 128);
  }
  // Subtle underside shadow fade
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createShutterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#DBD4C6';
    ctx.fillRect(0, y, 256, 8);
    ctx.fillStyle = '#B8B0A0';
    ctx.fillRect(0, y + 8, 256, 4);
    ctx.fillStyle = '#CEC6B7';
    ctx.fillRect(0, y + 12, 256, 4);
  }
  // Subtle horizontal wear
  ctx.fillStyle = 'rgba(26,25,24,0.06)';
  ctx.fillRect(0, 190, 256, 14);
  ctx.fillStyle = 'rgba(26,25,24,0.12)';
  ctx.fillRect(0, 240, 256, 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4B4742';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const shade = 62 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade},${shade - 3},${shade - 6})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Soft sandy dust edges
  const leftDust = ctx.createLinearGradient(0, 0, 72, 0);
  leftDust.addColorStop(0, 'rgba(182,163,132,0.45)');
  leftDust.addColorStop(1, 'rgba(182,163,132,0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 72, 512);

  const rightDust = ctx.createLinearGradient(512, 0, 440, 0);
  rightDust.addColorStop(0, 'rgba(182,163,132,0.45)');
  rightDust.addColorStop(1, 'rgba(182,163,132,0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(440, 0, 72, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  return tex;
}

function createWallTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle lime-wash plaster warmth gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(120,96,68,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  let seed = baseHex & 0xffff;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(90,72,54,0.045)';
    ctx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 14, 3 + rand() * 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAutoRickshaw(): THREE.Group {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x1e6b45, roughness: 0.42, metalness: 0.15 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.45, metalness: 0.1 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x242321, roughness: 0.88, metalness: 0.02 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.22, metalness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f1e1d, roughness: 0.9, metalness: 0.02 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaed2d6,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1,
  });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd275, emissiveIntensity: 0.45, roughness: 0.2 });

  // Lower chassis (green)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.58, 2.35), greenMat);
  lower.position.set(0, 0.52, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Upper cab trim band (yellow)
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.26, 2.18), yellowMat);
  band.position.set(0, 0.92, -0.06);
  band.castShadow = true;
  g.add(band);

  // Curved nose hood
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.65), yellowMat);
  nose.position.set(0, 0.58, 1.08);
  nose.castShadow = true;
  g.add(nose);

  // Front windshield
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.52, 0.08), glassMat);
  shield.position.set(0, 1.24, 0.72);
  shield.rotation.x = -0.18;
  g.add(shield);

  // Canopy roof (dark fabric)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.2, 2.02), canvasMat);
  roof.position.set(0, 1.62, -0.14);
  roof.castShadow = true;
  g.add(roof);

  // Side support pillars
  const pillarGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.65, 8);
  for (const [px, pz] of [
    [-0.6, 0.7],
    [0.6, 0.7],
    [-0.6, -0.15],
    [0.6, -0.15],
    [-0.6, -1.05],
    [0.6, -1.05],
  ]) {
    const p = new THREE.Mesh(pillarGeo, chromeMat);
    p.position.set(px, 1.28, pz);
    g.add(p);
  }

  // Three wheels with chrome hubcaps
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.18, 12);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [0, 1.08],
    [-0.64, -0.78],
    [0.64, -0.78],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.24, wz);
    w.castShadow = true;
    g.add(w);
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    hub.position.set(wx, 0.24, wz);
    g.add(hub);
  }

  // Headlight
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), lampMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.72, 1.42);
  g.add(lamp);

  return g;
}

function buildCityBus(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.48, metalness: 0.1 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb83c27, roughness: 0.44, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c3032, roughness: 0.65, metalness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.92, metalness: 0.02 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0ccc4, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x628087,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1,
  });

  // Main body
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.25, 5.4), bodyMat);
  hull.position.set(0, 1.5, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Lower crimson livery skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.19, 0.86, 5.44), redMat);
  skirt.position.set(0, 0.82, 0);
  skirt.castShadow = true;
  g.add(skirt);

  // Side window strip
  const winSide = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 4.6), glassMat);
  winSide.position.set(0, 1.85, 0);
  g.add(winSide);

  // Front windshield
  const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.78, 0.08), glassMat);
  winFront.position.set(0, 1.82, 2.71);
  g.add(winFront);

  // Roof vent / AC box
  const vent = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 1.9), trimMat);
  vent.position.set(0, 2.72, -0.3);
  g.add(vent);

  // Bumpers
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.2, 0.24), trimMat);
  bumper.position.set(0, 0.44, 2.72);
  g.add(bumper);

  // Four wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 12);
  rimGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-1.06, 1.65],
    [1.06, 1.65],
    [-1.06, -1.65],
    [1.06, -1.65],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.42, wz);
    w.castShadow = true;
    g.add(w);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, 0.42, wz);
    g.add(rim);
  }

  return g;
}

interface CharminarRig {
  group: THREE.Group;
  stoneMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  domeMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  recessMat: THREE.MeshStandardMaterial;
}

function createPointedArchShape(halfW: number, springY: number, apexY: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, springY);
  shape.quadraticCurveTo(halfW * 0.92, (springY + apexY) * 0.56, 0, apexY);
  shape.quadraticCurveTo(-halfW * 0.92, (springY + apexY) * 0.56, -halfW, springY);
  shape.closePath();
  return shape;
}

function buildCharminarHorizonArch(
  track: <T extends { dispose: () => void }>(item: T) => T
): CharminarRig {
  const g = new THREE.Group();
  const stoneMat = track(
    new THREE.MeshStandardMaterial({ color: _stoneHazy.clone(), roughness: 0.88, metalness: 0.01 })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({ color: _trimHazy.clone(), roughness: 0.82, metalness: 0.02 })
  );
  const domeMat = track(
    new THREE.MeshStandardMaterial({ color: _domeHazy.clone(), roughness: 0.68, metalness: 0.05 })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: _goldHazy.clone(), roughness: 0.4, metalness: 0.4 })
  );
  const recessMat = track(
    new THREE.MeshStandardMaterial({ color: _recessHazy.clone(), roughness: 0.95, metalness: 0.0 })
  );

  // Main Charminar body traced as one clean polygon with a true pierced central Qutb Shahi pointed arch
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-6.6, 0);
  bodyShape.lineTo(-2.75, 0);
  bodyShape.lineTo(-2.75, 4.9);
  bodyShape.quadraticCurveTo(-2.53, 7.64, 0, 8.75);
  bodyShape.quadraticCurveTo(2.53, 7.64, 2.75, 4.9);
  bodyShape.lineTo(2.75, 0);
  bodyShape.lineTo(6.6, 0);
  bodyShape.lineTo(6.6, 11.7);
  bodyShape.lineTo(-6.6, 11.7);
  bodyShape.closePath();

  const bodyGeo = track(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 4.2,
      bevelEnabled: false,
      curveSegments: 24,
    })
  );
  bodyGeo.translate(0, 0, -2.1);
  g.add(new THREE.Mesh(bodyGeo, stoneMat));

  // Stepped stone plinth flanks sitting flush on ground
  const plinthGeo = track(new THREE.BoxGeometry(4.0, 0.68, 4.7));
  const leftPlinth = new THREE.Mesh(plinthGeo, trimMat);
  leftPlinth.position.set(-4.65, 0.34, 0);
  g.add(leftPlinth);
  const rightPlinth = new THREE.Mesh(plinthGeo, trimMat);
  rightPlinth.position.set(4.65, 0.34, 0);
  g.add(rightPlinth);

  // Crisp carved arch border molding framing the central opening on the street-facing side
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-3.12, 0);
  frameShape.lineTo(-2.74, 0);
  frameShape.lineTo(-2.74, 4.9);
  frameShape.quadraticCurveTo(-2.52, 7.64, 0, 8.75);
  frameShape.quadraticCurveTo(2.52, 7.64, 2.74, 4.9);
  frameShape.lineTo(2.74, 0);
  frameShape.lineTo(3.12, 0);
  frameShape.lineTo(3.12, 4.95);
  frameShape.quadraticCurveTo(2.87, 7.91, 0, 9.18);
  frameShape.quadraticCurveTo(-2.87, 7.91, -3.12, 4.95);
  frameShape.closePath();
  const frameGeo = track(
    new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.28,
      bevelEnabled: false,
      curveSegments: 24,
    })
  );
  frameGeo.translate(0, 0, 2.02);
  g.add(new THREE.Mesh(frameGeo, trimMat));

  // Decorative pointed side niches on left and right piers
  const nicheShape = createPointedArchShape(0.88, 2.9, 4.6);
  const nicheGeo = track(
    new THREE.ExtrudeGeometry(nicheShape, {
      depth: 0.16,
      bevelEnabled: false,
      curveSegments: 16,
    })
  );
  const leftNiche = new THREE.Mesh(nicheGeo, recessMat);
  leftNiche.position.set(-4.68, 0.9, 2.08);
  g.add(leftNiche);
  const rightNiche = new THREE.Mesh(nicheGeo, recessMat);
  rightNiche.position.set(4.68, 0.9, 2.08);
  g.add(rightNiche);

  // Horizontal string-course band separating main arch from upper mosque gallery
  const bandGeo = track(new THREE.BoxGeometry(13.7, 0.38, 4.68));
  const band = new THREE.Mesh(bandGeo, trimMat);
  band.position.set(0, 9.28, 0);
  g.add(band);

  // Upper mosque arcade gallery: 7 pointed arches with delicate dividing pilasters
  const galleryArchShape = createPointedArchShape(0.42, 0.95, 1.48);
  const galleryArchGeo = track(
    new THREE.ExtrudeGeometry(galleryArchShape, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 12,
    })
  );
  const pilasterGeo = track(new THREE.BoxGeometry(0.18, 1.65, 0.22));
  for (let i = -3; i <= 3; i++) {
    const slot = new THREE.Mesh(galleryArchGeo, recessMat);
    slot.position.set(i * 1.42, 9.52, 2.09);
    g.add(slot);
  }
  for (let i = -3; i <= 4; i++) {
    const pil = new THREE.Mesh(pilasterGeo, trimMat);
    pil.position.set((i - 0.5) * 1.42, 10.35, 2.18);
    g.add(pil);
  }

  // Upper cornice, parapet balustrade & scalloped merlons
  const corniceGeo = track(new THREE.BoxGeometry(14.0, 0.56, 4.9));
  const cornice = new THREE.Mesh(corniceGeo, trimMat);
  cornice.position.set(0, 11.75, 0);
  g.add(cornice);

  const parapetGeo = track(new THREE.BoxGeometry(13.2, 0.85, 4.1));
  const parapet = new THREE.Mesh(parapetGeo, stoneMat);
  parapet.position.set(0, 12.42, 0);
  g.add(parapet);

  const merlonGeo = track(new THREE.BoxGeometry(0.56, 0.62, 0.4));
  for (let i = -5; i <= 5; i++) {
    const m = new THREE.Mesh(merlonGeo, trimMat);
    m.position.set(i * 1.06, 13.06, 1.92);
    g.add(m);
  }

  // Central small roof pavilion dome hint (gives authentic Charminar roofline)
  const centerDomeGeo = track(new THREE.SphereGeometry(1.15, 16, 12));
  const centerDome = new THREE.Mesh(centerDomeGeo, domeMat);
  centerDome.scale.set(1.1, 0.72, 1.1);
  centerDome.position.set(0, 13.05, 0);
  g.add(centerDome);

  // Four corner minarets with tiered balconies, bulbous domes, and gold finials
  const minaretGeo = track(new THREE.CylinderGeometry(0.7, 0.96, 18.2, 18));
  const lowerRingGeo = track(new THREE.TorusGeometry(1.04, 0.16, 8, 20));
  const balconyRingGeo = track(new THREE.TorusGeometry(0.98, 0.19, 8, 20));
  const topRingGeo = track(new THREE.TorusGeometry(0.86, 0.16, 8, 20));
  const domeBaseGeo = track(new THREE.CylinderGeometry(0.78, 0.72, 0.5, 16));
  const capGeo = track(new THREE.SphereGeometry(0.94, 18, 14));
  const spireGeo = track(new THREE.ConeGeometry(0.2, 1.65, 10));
  const finialOrbGeo = track(new THREE.SphereGeometry(0.25, 10, 10));

  const corners: Array<[number, number]> = [
    [-6.05, 1.72],
    [6.05, 1.72],
    [-6.05, -1.72],
    [6.05, -1.72],
  ];
  for (const [cx, cz] of corners) {
    const shaft = new THREE.Mesh(minaretGeo, stoneMat);
    shaft.position.set(cx, 9.1, cz);
    g.add(shaft);

    const lowRing = new THREE.Mesh(lowerRingGeo, trimMat);
    lowRing.rotation.x = Math.PI / 2;
    lowRing.position.set(cx, 6.4, cz);
    g.add(lowRing);

    const midRing = new THREE.Mesh(balconyRingGeo, trimMat);
    midRing.rotation.x = Math.PI / 2;
    midRing.position.set(cx, 12.1, cz);
    g.add(midRing);

    const topRing = new THREE.Mesh(topRingGeo, trimMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.set(cx, 15.85, cz);
    g.add(topRing);

    const domeNeck = new THREE.Mesh(domeBaseGeo, trimMat);
    domeNeck.position.set(cx, 17.95, cz);
    g.add(domeNeck);

    const dome = new THREE.Mesh(capGeo, domeMat);
    dome.scale.set(1, 1.15, 1);
    dome.position.set(cx, 18.6, cz);
    g.add(dome);

    const orb = new THREE.Mesh(finialOrbGeo, goldMat);
    orb.position.set(cx, 19.72, cz);
    g.add(orb);

    const spire = new THREE.Mesh(spireGeo, goldMat);
    spire.position.set(cx, 20.55, cz);
    g.add(spire);
  }

  return { group: g, stoneMat, trimMat, domeMat, goldMat, recessMat };
}

export function Street3D({
  lang,
  progress,
  completedCount,
  onOpenWord,
  onOpenCustom,
  onOpenPhoto,
  onOpenSay,
  onOpenChallenge,
  onOpenResult,
  onDismissPractice,
  onSwitchTo2D,
  onWebGLFailed,
}: Street3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [showCustomDrawer, setShowCustomDrawer] = useState(false);

  const clampedCompleted = Math.min(Math.max(completedCount, 0), 12);
  const completionRatio = clampedCompleted / 12;
  const allComplete = clampedCompleted >= 12;
  const [showFinaleCard, setShowFinaleCard] = useState<boolean>(allComplete);

  const lessons = useMemo(() => orderLessons(), []);
  const doneIds = useMemo(() => getDoneIds(progress.done), [progress.done]);
  const knownSymbols = useMemo(() => getKnownSymbols(doneIds), [doneIds]);
  const customList = useMemo(
    () => Object.values(progress.custom).sort((a, b) => b.createdAt - a.createdAt),
    [progress.custom]
  );
  const unlockThreshold = useMemo(() => unseenAfter(lessons) ?? lessons.length, [lessons]);
  const signsToGo = useMemo(() => getSignsRemainingForUnseen(doneIds, lessons), [doneIds, lessons]);
  const challengeUnlocked = signsToGo === 0;
  const hasAfterCheck = Boolean(progress.checks.after);
  const duePractice = useMemo(() => getDuePractice(progress, lessons), [progress, lessons]);
  const nextUnread = useMemo(
    () => lessons.find((item) => !isSignDone(progress.done, item.word.id))?.word ?? null,
    [lessons, progress.done]
  );

  // Build ordered list of 13 street stops (12 shops + ? ? ? mystery shop at unseenAfter())
  const stops = useMemo<StreetStop[]>(() => {
    const raw: Array<Omit<StreetStop, 'curveT'>> = [];
    let stopIdx = 0;

    lessons.forEach((lesson, idx) => {
      const { word } = lesson;
      const doneRec = progress.done[word.id];
      raw.push({
        kind: 'word',
        key: word.id,
        word,
        orderNum: String(idx + 1).padStart(2, '0'),
        isRead: Boolean(doneRec),
        aloud: Boolean(doneRec?.aloud),
        isRecommended: nextUnread?.id === word.id,
        side: stopIdx % 2 === 0 ? -1 : 1,
        z: -stopIdx * STOP_SPACING_Z,
      } as Omit<Extract<StreetStop, { kind: 'word' }>, 'curveT'>);
      stopIdx++;

      if (idx + 1 === unlockThreshold) {
        raw.push({
          kind: 'challenge',
          key: 'mystery-shop',
          unlocked: challengeUnlocked,
          signsToGo,
          hasAfterCheck,
          afterScore: progress.checks.after?.right.length,
          side: stopIdx % 2 === 0 ? -1 : 1,
          z: -stopIdx * STOP_SPACING_Z,
        } as Omit<Extract<StreetStop, { kind: 'challenge' }>, 'curveT'>);
        stopIdx++;
      }
    });

    const maxIdx = Math.max(1, raw.length - 1);
    return raw.map((s, i) => ({ ...s, curveT: i / maxIdx })) as StreetStop[];
  }, [lessons, progress.done, progress.checks.after, nextUnread?.id, unlockThreshold, challengeUnlocked, signsToGo, hasAfterCheck]);

  // Initialize directly on the next unread shop so the very first 3D frame is cleanly framed
  const [activeIndex, setActiveIndex] = useState<number>(() => {
    const recIdx = stops.findIndex(
      (s) => (s.kind === 'word' && s.isRecommended) || (s.kind === 'challenge' && s.unlocked && !s.hasAfterCheck)
    );
    return recIdx >= 0 ? recIdx : 0;
  });

  const activeStop = stops[Math.min(activeIndex, stops.length - 1)] ?? stops[0];

  // Keep latest callbacks and state in refs so WebGL scene never tears down on UI updates
  const stopsRef = useRef(stops);
  stopsRef.current = stops;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const targetTRef = useRef(activeStop?.curveT ?? 0);
  targetTRef.current = activeStop?.curveT ?? 0;
  const triggerSparkleRef = useRef<((pos: THREE.Vector3) => void) | null>(null);
  const triggerFinaleSparkleRef = useRef<(() => void) | null>(null);
  const completionRatioRef = useRef(completionRatio);
  completionRatioRef.current = completionRatio;
  const allCompleteRef = useRef(allComplete);
  allCompleteRef.current = allComplete;
  const viewingFinaleRef = useRef(allComplete);
  const finaleSparkledRef = useRef(false);
  const prevReadKeysRef = useRef<Set<string>>(
    new Set(stops.filter((s) => s.kind === 'word' && s.isRead).map((s) => s.key))
  );

  // Sync finale state whenever the learner reaches or leaves 12/12
  useEffect(() => {
    if (allComplete) {
      viewingFinaleRef.current = true;
      finaleSparkledRef.current = false;
      setShowFinaleCard(true);
    } else {
      viewingFinaleRef.current = false;
      finaleSparkledRef.current = false;
      setShowFinaleCard(false);
    }
  }, [allComplete]);

  const callbacksRef = useRef({
    onOpenWord,
    onOpenChallenge,
    onOpenResult,
    setActiveIndex,
    setHoveredKey,
    onWebGLFailed,
  });
  callbacksRef.current = {
    onOpenWord,
    onOpenChallenge,
    onOpenResult,
    setActiveIndex,
    setHoveredKey,
    onWebGLFailed,
  };

  // Detect newly opened shutters to trigger celebratory sparkle burst
  const shutterTargetsRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    const nextTargets = new Map<string, number>();
    for (const s of stops) {
      if (s.kind === 'word') {
        nextTargets.set(s.key, s.isRead ? 1 : 0);
        if (s.isRead && !prevReadKeysRef.current.has(s.key)) {
          prevReadKeysRef.current.add(s.key);
          const pos = new THREE.Vector3(s.side * (SHOP_OFFSET_X - 1.4), 2.4, s.z);
          triggerSparkleRef.current?.(pos);
        }
      } else {
        nextTargets.set(s.key, s.unlocked ? 1 : 0);
      }
    }
    shutterTargetsRef.current = nextTargets;
  }, [stops]);

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || Math.max(460, window.innerHeight - 56);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      callbacksRef.current.onWebGLFailed?.();
      return;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      callbacksRef.current.onWebGLFailed?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const hazeColor = 0xf2dfc2;
    const initProgress = completionRatioRef.current;
    // Calibrated for FogExp2 at ~115m lane length: veiled silhouette at 0/12, razor-clear at 12/12
    const initFogDensity =
      initProgress >= 1 ? 0.0014 : THREE.MathUtils.lerp(0.0102, 0.0024, initProgress);
    const fog = new THREE.FogExp2(hazeColor, initFogDensity);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 260);

    // Track disposable resources
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Environment map (warm global illumination reflections)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();
    track(envTex);

    // Physical Sky shader tuned to warm late-afternoon Hyderabad sun
    const sky = new Sky();
    sky.scale.setScalar(220);
    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 7.5;
    skyUniforms['rayleigh'].value = 2.1;
    skyUniforms['mieCoefficient'].value = 0.008;
    skyUniforms['mieDirectionalG'].value = 0.84;
    const sunDir = new THREE.Vector3();
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(74), THREE.MathUtils.degToRad(172));
    skyUniforms['sunPosition'].value.copy(sunDir);
    scene.add(sky);
    track(sky.geometry);
    track(sky.material);

    // Lighting rig: warm golden-hour directional sun + cool-sky/sandstone bounce hemisphere
    const hemiLight = new THREE.HemisphereLight(0xdbeaf7, 0xd9be9b, 0.88);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffdca8, 2.25);
    sunLight.position.set(14, 24, -108);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 175;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 56;
    sunLight.shadow.camera.bottom = -56;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xffe9cc, 0.9);
    fillLight.position.set(-18, 16, 28);
    scene.add(fillLight);

    // Street dimensions
    const initialStops = stopsRef.current;
    const laneLength = initialStops.length * STOP_SPACING_Z + 38;
    const laneCenterZ = -(initialStops.length * STOP_SPACING_Z) / 2 + 2;

    // Ground / extended sandstone terrain beyond street so horizon never floats
    const groundGeo = track(new THREE.PlaneGeometry(240, 260));
    const groundMat = track(
      new THREE.MeshStandardMaterial({ color: 0xe3d2b6, roughness: 0.96, metalness: 0.0 })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.08, laneCenterZ - 14);
    ground.receiveShadow = true;
    scene.add(ground);

    // Matte asphalt road
    const asphaltTex = track(createAsphaltTexture());
    asphaltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const roadGeo = track(new THREE.PlaneGeometry(7.2, laneLength));
    const roadMat = track(
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, metalness: 0.02 })
    );
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, laneCenterZ);
    road.receiveShadow = true;
    scene.add(road);

    // Sidewalks flanking both sides (raised +0.16m)
    const walkGeo = track(new THREE.BoxGeometry(5.6, 0.18, laneLength));
    const walkMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdccfb9, roughness: 0.88, metalness: 0.02 })
    );
    for (const side of [-1, 1] as const) {
      const walk = new THREE.Mesh(walkGeo, walkMat);
      walk.position.set(side * 6.4, 0.07, laneCenterZ);
      walk.receiveShadow = true;
      scene.add(walk);
    }

    // Subtle dashed centerline on asphalt
    const dashCount = Math.floor(laneLength / 4.2);
    const dashGeo = track(new THREE.BoxGeometry(0.14, 0.015, 1.8));
    const dashMat = track(new THREE.MeshStandardMaterial({ color: 0xe5dac4, roughness: 0.85 }));
    const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    for (let i = 0; i < dashCount; i++) {
      _dummy.position.set(0, 0.012, 12 - i * 4.2);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      dashInst.setMatrixAt(i, _dummy.matrix);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    dashInst.computeBoundingSphere();
    scene.add(dashInst);

    // InstancedMesh: Sidewalk curb blocks
    const curbStep = 1.65;
    const curbPairs = Math.floor(laneLength / curbStep);
    const curbGeo = track(new THREE.BoxGeometry(0.26, 0.22, 1.56));
    const curbMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 }));
    const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbPairs * 2);
    for (let i = 0; i < curbPairs; i++) {
      const cz = 14 - i * curbStep;
      const isDark = i % 2 === 0;
      _tmpColor.setHex(isDark ? 0x6f685d : 0xebe4d6);
      for (let s = 0; s < 2; s++) {
        const idx = i * 2 + s;
        _dummy.position.set((s === 0 ? -1 : 1) * 3.68, 0.1, cz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        curbInst.setMatrixAt(idx, _dummy.matrix);
        curbInst.setColorAt(idx, _tmpColor);
      }
    }
    curbInst.instanceMatrix.needsUpdate = true;
    if (curbInst.instanceColor) curbInst.instanceColor.needsUpdate = true;
    curbInst.computeBoundingSphere();
    scene.add(curbInst);

    // InstancedMesh: Roadside painted bollards
    const bollardCount = Math.floor(laneLength / 9.2);
    const bollardGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 0.72, 10));
    const bollardMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.12 }));
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCount * 2);
    for (let i = 0; i < bollardCount; i++) {
      const bz = 6 - i * 9.2;
      for (let s = 0; s < 2; s++) {
        const idx = i * 2 + s;
        _dummy.position.set((s === 0 ? -1 : 1) * 3.9, 0.5, bz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 0.96 + (i % 3) * 0.04, 1);
        _dummy.updateMatrix();
        bollardInst.setMatrixAt(idx, _dummy.matrix);
        _tmpColor.setHex(i % 2 === 0 ? 0xc88a1e : 0x1b6b63);
        bollardInst.setColorAt(idx, _tmpColor);
      }
    }
    bollardInst.instanceMatrix.needsUpdate = true;
    if (bollardInst.instanceColor) bollardInst.instanceColor.needsUpdate = true;
    bollardInst.computeBoundingSphere();
    scene.add(bollardInst);

    // InstancedMesh: Overhead utility poles + festive marigold/bulb string lights
    const poleCount = 9;
    const poleGeo = track(new THREE.CylinderGeometry(0.11, 0.15, 7.6, 10));
    const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x5c5750, roughness: 0.78, metalness: 0.25 }));
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount * 2);
    const bulbPoints: THREE.Vector3[] = [];
    for (let i = 0; i < poleCount; i++) {
      const pz = 2 - i * 11.4;
      for (let s = 0; s < 2; s++) {
        const idx = i * 2 + s;
        const side = s === 0 ? -1 : 1;
        _dummy.position.set(side * 4.4, 3.8, pz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        poleInst.setMatrixAt(idx, _dummy.matrix);
      }
      // Create sagging festoon string points across street
      if (i < poleCount - 1) {
        const numBulbs = 11;
        for (let b = 0; b <= numBulbs; b++) {
          const u = b / numBulbs;
          const x = THREE.MathUtils.lerp(-4.4, 4.4, u);
          const sag = Math.sin(u * Math.PI) * 0.95;
          bulbPoints.push(new THREE.Vector3(x, 6.45 - sag, pz));
        }
      }
    }
    poleInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    scene.add(poleInst);

    // Instanced marigold & warm bulb string lights
    const bulbGeo = track(new THREE.SphereGeometry(0.12, 8, 8));
    const bulbMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffc857,
        emissive: 0xffa726,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      })
    );
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbPoints.length);
    bulbPoints.forEach((pt, idx) => {
      _dummy.position.copy(pt);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(idx % 3 === 0 ? 1.15 : 0.85);
      _dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, _dummy.matrix);
      _tmpColor.setHex(idx % 2 === 0 ? 0xf59e0b : 0xfef08a);
      bulbInst.setColorAt(idx, _tmpColor);
    });
    bulbInst.instanceMatrix.needsUpdate = true;
    if (bulbInst.instanceColor) bulbInst.instanceColor.needsUpdate = true;
    bulbInst.computeBoundingSphere();
    scene.add(bulbInst);

    // Overhead sagging wire lines between consecutive poles on each side
    const wireMat = track(new THREE.LineBasicMaterial({ color: 0x3f3a34, transparent: true, opacity: 0.7 }));
    for (let i = 0; i < poleCount - 1; i++) {
      const z0 = 2 - i * 11.4;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        pts.push(new THREE.Vector3(THREE.MathUtils.lerp(-4.4, 4.4, u), 6.48 - Math.sin(u * Math.PI) * 0.95, z0));
      }
      const lineGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
      scene.add(new THREE.Line(lineGeo, wireMat));
    }

    // Horizon Charminar monument framing the far end of the lane (emerges as fog clears)
    const archZ = -(initialStops.length * STOP_SPACING_Z) - 14;
    const charminar = buildCharminarHorizonArch(track);
    charminar.group.scale.setScalar(1.32);
    charminar.group.position.set(0, -0.05, archZ);
    charminar.stoneMat.color.lerpColors(_stoneHazy, _stoneClear, initProgress);
    charminar.trimMat.color.lerpColors(_trimHazy, _trimClear, initProgress);
    charminar.domeMat.color.lerpColors(_domeHazy, _domeClear, initProgress);
    charminar.goldMat.color.lerpColors(_goldHazy, _goldClear, initProgress);
    charminar.recessMat.color.lerpColors(_recessHazy, _recessClear, initProgress);
    scene.add(charminar.group);

    // Subtle localized front sunlight kiss on the Charminar arches as the haze clears
    const charminarSun = new THREE.PointLight(0xffdca8, initProgress * 28, 62, 1.2);
    charminarSun.position.set(4, 17, archZ + 22);
    scene.add(charminarSun);

    // Volumetric-style soft golden sunlit shafts near the far end of the street
    const shaftGeo = track(new THREE.PlaneGeometry(14, 22));
    const shaftMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffdfab,
        transparent: true,
        opacity: 0.065,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    for (let i = 0; i < 3; i++) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(-2 + i * 2.4, 9.5, -(initialStops.length * STOP_SPACING_Z) + 12 - i * 14);
      shaft.rotation.set(0, 0.25 - i * 0.15, -0.28);
      scene.add(shaft);
    }

    // Custom GLSL Water Shader: 3 post-monsoon roadside rainwater puddles
    const puddleShaderMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        uniforms: {
          uTime: { value: 0 },
          uSkyColor: { value: new THREE.Color(0xcde0ea) },
          uSunColor: { value: new THREE.Color(0xffe1ad) },
          uSunDir: { value: sunDir.clone().normalize() },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 world = modelMatrix * vec4(position, 1.0);
            vWorldPos = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uSkyColor;
          uniform vec3 uSunColor;
          uniform vec3 uSunDir;
          varying vec2 vUv;
          varying vec3 vWorldPos;

          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            // Organic puddle silhouette distortion
            float angle = atan(p.y, p.x);
            float shape = length(p) + 0.12 * sin(angle * 3.0 + 0.8) + 0.06 * cos(angle * 5.0 - 0.5);
            float edge = 1.0 - smoothstep(0.68, 0.96, shape);
            if (edge < 0.01) discard;

            // Gentle animated concentric ripples
            float r1 = sin(length(p - vec2(0.2, -0.1)) * 24.0 - uTime * 2.2) * 0.5 + 0.5;
            float r2 = sin(length(p + vec2(0.25, 0.18)) * 20.0 - uTime * 1.8) * 0.5 + 0.5;
            vec3 normal = normalize(vec3((r1 - 0.5) * 0.08, 1.0, (r2 - 0.5) * 0.08));

            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

            vec3 halfVec = normalize(uSunDir + viewDir);
            float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);

            vec3 deepTint = vec3(0.18, 0.21, 0.22);
            vec3 col = mix(deepTint, uSkyColor, 0.35 + fresnel * 0.55) + uSunColor * spec * 0.95;
            float alpha = edge * (0.42 + fresnel * 0.38);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      })
    );
    const puddleGeo = track(new THREE.PlaneGeometry(2.6, 4.2));
    const puddlePositions: Array<[number, number, number]> = [
      [-2.15, -4.2, 0.12],
      [2.1, -24.5, -0.2],
      [-2.0, -52.0, 0.08],
    ];
    for (const [px, pz, rot] of puddlePositions) {
      const puddle = new THREE.Mesh(puddleGeo, puddleShaderMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.rotation.z = rot;
      puddle.position.set(px, 0.024, pz);
      scene.add(puddle);
    }

    // Shared shop textures
    const shutterTex = track(createShutterTexture());
    shutterTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const shutterMat = track(
      new THREE.MeshStandardMaterial({
        map: shutterTex,
        color: 0xffffff,
        roughness: 0.42,
        metalness: 0.65,
      })
    );
    const interiorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1e0c4,
        emissive: 0x3b2a17,
        emissiveIntensity: 0.22,
        roughness: 0.85,
      })
    );
    const counterMat = track(
      new THREE.MeshStandardMaterial({ color: 0x7c5132, roughness: 0.72, metalness: 0.05 })
    );
    const trimStoneMat = track(
      new THREE.MeshStandardMaterial({ color: 0xdccdb3, roughness: 0.82, metalness: 0.02 })
    );
    const darkFrameMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 0.55, metalness: 0.3 })
    );

    const signCanvases: Array<{
      canvas: HTMLCanvasElement;
      tex: THREE.CanvasTexture;
      args: [string, string, string, string, string, string];
    }> = [];
    const shutterMeshes = new Map<string, { mesh: THREE.Mesh; currentOpen: number }>();
    const raycastProxies: THREE.Mesh[] = [];
    const shopFocusAnchors = new Map<string, THREE.Vector3>();
    let teaSteamOrigin = new THREE.Vector3(-4.5, 1.9, 0);

    // Procedurally generate all 12 street shops + the ? ? ? mystery shop
    const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const proxyGeo = track(new THREE.BoxGeometry(5.2, 6.2, 5.2));

    initialStops.forEach((stop, idx) => {
      const group = new THREE.Group();
      const x = stop.side * (SHOP_OFFSET_X + 1.2);
      const z = stop.z;
      group.position.set(x, 0.16, z);
      // Rotate front façade to face inward across the road
      group.rotation.y = stop.side === -1 ? Math.PI / 2 : -Math.PI / 2;

      const wallColor = WALL_PALETTES[idx % WALL_PALETTES.length];
      const wallTex = track(createWallTexture(wallColor));
      const wallMat = track(
        new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0.02 })
      );

      // 1. Primary building silhouette
      const buildingH = 5.4 + (idx % 3) * 0.55;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, buildingH, 4.2)), wallMat);
      body.position.set(0, buildingH / 2, -2.1);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // 2. Stepped parapet roof cornice
      const cornice = new THREE.Mesh(track(new THREE.BoxGeometry(5.65, 0.34, 4.45)), trimStoneMat);
      cornice.position.set(0, buildingH + 0.17, -2.1);
      cornice.castShadow = true;
      group.add(cornice);

      // 3. Recessed shop interior bay
      const bayBack = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 2.85, 0.2)), interiorMat);
      bayBack.position.set(0, 1.5, -0.02);
      group.add(bayBack);

      // 4. Display counter inside shop (visible when shutter rolls up)
      const counter = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.92, 0.72)), counterMat);
      counter.position.set(0, 0.52, 0.24);
      counter.castShadow = true;
      group.add(counter);

      // 5. Doorway concrete step sitting flush on sidewalk
      const stepMesh = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.18, 0.95)), trimStoneMat);
      stepMesh.position.set(0, 0.09, 0.45);
      stepMesh.receiveShadow = true;
      group.add(stepMesh);

      // 6. Dark frame around shutter bay
      const leftJamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 3.0, 0.28)), darkFrameMat);
      leftJamb.position.set(-1.95, 1.58, 0.08);
      group.add(leftJamb);
      const rightJamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 3.0, 0.28)), darkFrameMat);
      rightJamb.position.set(1.95, 1.58, 0.08);
      group.add(rightJamb);

      // 7. Corrugated metal shutter (scales vertically upward when opened)
      const shutterH = 2.82;
      const shutterGeo = track(new THREE.BoxGeometry(3.74, shutterH, 0.1));
      // Pivot at top edge so scaling Y rolls it cleanly up into the housing box
      shutterGeo.translate(0, -shutterH / 2, 0);
      const shutterMesh = new THREE.Mesh(shutterGeo, shutterMat);
      shutterMesh.position.set(0, 2.98, 0.16);
      shutterMesh.castShadow = true;
      shutterMesh.receiveShadow = true;
      const initiallyOpen = stop.kind === 'word' ? stop.isRead : stop.unlocked;
      shutterMesh.scale.y = initiallyOpen ? 0.14 : 1;
      group.add(shutterMesh);
      shutterMeshes.set(stop.key, { mesh: shutterMesh, currentOpen: initiallyOpen ? 1 : 0 });

      // Shutter drum housing
      const drum = new THREE.Mesh(track(new THREE.BoxGeometry(4.05, 0.34, 0.38)), darkFrameMat);
      drum.position.set(0, 3.08, 0.2);
      group.add(drum);

      // 8. Angled striped fabric awning
      const awningColor = stop.kind === 'word' ? BOARD_HEX[stop.word.boardTone].awning : 0x2f4245;
      const awningTex = track(createAwningTexture(awningColor));
      awningTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const awningMat = track(
        new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide })
      );
      const awning = new THREE.Mesh(track(new THREE.BoxGeometry(4.5, 0.08, 1.45)), awningMat);
      awning.position.set(0, 3.3, 0.76);
      awning.rotation.x = 0.26;
      awning.castShadow = true;
      group.add(awning);

      // 9. Hand-painted glossy tin signboard with crisp high-DPI CanvasTexture (Noto Sans Telugu)
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 1024;
      signCanvas.height = 384;
      const signArgs: [string, string, string, string, string, string] =
        stop.kind === 'word'
          ? [
              stop.word.telugu,
              stop.isRead ? `${stop.word.english} · Read` : stop.word.streetNote,
              stop.orderNum,
              BOARD_HEX[stop.word.boardTone].bg,
              BOARD_HEX[stop.word.boardTone].fg,
              BOARD_HEX[stop.word.boardTone].border,
            ]
          : [
              '? ? ?',
              stop.unlocked ? 'Six untaught signs' : `${stop.signsToGo} signs to go`,
              'CHALLENGE',
              stop.unlocked ? '#2F4245' : '#6E675C',
              '#FFFFFF',
              '#1A1918',
            ];
      drawSignTexture(signCanvas, ...signArgs);

      const signTex = track(new THREE.CanvasTexture(signCanvas));
      signTex.colorSpace = THREE.SRGBColorSpace;
      signTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      signCanvases.push({ canvas: signCanvas, tex: signTex, args: signArgs });

      const signMat = track(
        new THREE.MeshPhysicalMaterial({
          map: signTex,
          roughness: 0.28,
          metalness: 0.14,
          clearcoat: 0.55,
          clearcoatRoughness: 0.25,
        })
      );
      const signBackingMat = track(
        new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 0.5, metalness: 0.35 })
      );
      const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(4.55, 1.72, 0.16)), [
        signBackingMat,
        signBackingMat,
        signBackingMat,
        signBackingMat,
        signMat,
        signBackingMat,
      ]);
      signBoard.position.set(0, 4.38, 0.24);
      signBoard.castShadow = true;
      group.add(signBoard);

      // 10. Parked hero silhouettes near their respective stops
      if (stop.kind === 'word' && stop.word.id === 'auto') {
        const auto = buildAutoRickshaw();
        auto.position.set(-1.0, 0.0, 3.05);
        auto.rotation.y = Math.PI / 2 - 0.14;
        group.add(auto);
      }
      if (stop.kind === 'word' && stop.word.id === 'bus') {
        const bus = buildCityBus();
        bus.position.set(-1.8, 0.0, 3.45);
        bus.rotation.y = Math.PI / 2;
        group.add(bus);
      }
      if (stop.kind === 'word' && stop.word.id === 'tea') {
        teaSteamOrigin = new THREE.Vector3(stop.side * (SHOP_OFFSET_X - 0.4), 1.65, z);
      }

      // 11. Simplified invisible proxy box for crisp fast raycasting (layer 1)
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.set(0, 2.8, 0.1);
      proxy.userData.stopIndex = idx;
      proxy.userData.stopKey = stop.key;
      proxy.layers.enable(1);
      group.add(proxy);
      raycastProxies.push(proxy);

      shopFocusAnchors.set(stop.key, new THREE.Vector3(stop.side * (SHOP_OFFSET_X + 0.6), 3.1, z));
      scene.add(group);
    });

    // Re-draw sign textures once Noto Sans Telugu webfont is guaranteed ready
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return;
        for (const item of signCanvases) {
          drawSignTexture(item.canvas, ...item.args);
          item.tex.needsUpdate = true;
        }
      });
    }

    // Particle System 1: Sunlit drifting dust motes
    const dustCount = 220;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustSpeeds = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 14;
      dustPositions[i * 3 + 1] = 0.8 + Math.random() * 6.5;
      dustPositions[i * 3 + 2] = 6 - Math.random() * (initialStops.length * STOP_SPACING_Z + 12);
      dustSpeeds[i] = 0.12 + Math.random() * 0.25;
    }
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        color: 0xffe8bd,
        size: 0.11,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Particle System 2: Gentle rising steam above the Tea stall (visible when Tea is opened)
    const steamCount = 28;
    const steamPositions = new Float32Array(steamCount * 3);
    const steamAges = new Float32Array(steamCount);
    for (let i = 0; i < steamCount; i++) {
      steamAges[i] = Math.random();
      steamPositions[i * 3] = teaSteamOrigin.x + (Math.random() - 0.5) * 0.6;
      steamPositions[i * 3 + 1] = teaSteamOrigin.y + steamAges[i] * 2.1;
      steamPositions[i * 3 + 2] = teaSteamOrigin.z + (Math.random() - 0.5) * 0.6;
    }
    const steamGeo = track(new THREE.BufferGeometry());
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
    const steamMat = track(
      new THREE.PointsMaterial({
        color: 0xfefaf2,
        size: 0.24,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    scene.add(steamPoints);

    // Particle System 3: Celebratory warm-sparkle burst on shutter open
    const sparkleCount = 48;
    const sparklePos = new Float32Array(sparkleCount * 3);
    const sparkleVel = new Float32Array(sparkleCount * 3);
    let sparkleLife = 0;
    const sparkleGeo = track(new THREE.BufferGeometry());
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
    const sparkleMat = track(
      new THREE.PointsMaterial({
        color: 0xffc857,
        size: 0.22,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
    scene.add(sparklePoints);

    triggerSparkleRef.current = (origin: THREE.Vector3) => {
      sparkleLife = 1.6;
      for (let i = 0; i < sparkleCount; i++) {
        sparklePos[i * 3] = origin.x;
        sparklePos[i * 3 + 1] = origin.y;
        sparklePos[i * 3 + 2] = origin.z;
        const a = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.8;
        sparkleVel[i * 3] = Math.cos(a) * spd;
        sparkleVel[i * 3 + 1] = 1.8 + Math.random() * 2.6;
        sparkleVel[i * 3 + 2] = Math.sin(a) * spd;
      }
      sparkleGeo.attributes.position.needsUpdate = true;
    };

    // Particle System 4: Celebratory golden & marigold sparkle burst around the Charminar at 12/12
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = 64;
    dotCanvas.height = 64;
    const dCtx = dotCanvas.getContext('2d');
    if (dCtx) {
      const grad = dCtx.createRadialGradient(32, 32, 2, 32, 32, 28);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.55, 'rgba(255,244,214,0.92)');
      grad.addColorStop(1, 'rgba(255,244,214,0)');
      dCtx.fillStyle = grad;
      dCtx.fillRect(0, 0, 64, 64);
    }
    const sparkleDotTex = track(new THREE.CanvasTexture(dotCanvas));

    const finaleCount = 110;
    const finalePos = new Float32Array(finaleCount * 3);
    const finaleVel = new Float32Array(finaleCount * 3);
    const finaleColors = new Float32Array(finaleCount * 3);
    const marigoldPalette = [
      new THREE.Color(0xffc857),
      new THREE.Color(0xe58e17),
      new THREE.Color(0xc88a1e),
      new THREE.Color(0xf4a236),
      new THREE.Color(0xd96b2b),
    ];
    for (let i = 0; i < finaleCount; i++) {
      const c = marigoldPalette[i % marigoldPalette.length];
      finaleColors[i * 3] = c.r;
      finaleColors[i * 3 + 1] = c.g;
      finaleColors[i * 3 + 2] = c.b;
    }
    let finaleLife = 0;
    const finaleGeo = track(new THREE.BufferGeometry());
    finaleGeo.setAttribute('position', new THREE.BufferAttribute(finalePos, 3));
    finaleGeo.setAttribute('color', new THREE.BufferAttribute(finaleColors, 3));
    const finaleMat = track(
      new THREE.PointsMaterial({
        size: 0.92,
        map: sparkleDotTex,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
      })
    );
    const finalePoints = new THREE.Points(finaleGeo, finaleMat);
    scene.add(finalePoints);

    triggerFinaleSparkleRef.current = () => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      finaleLife = 3.8;
      for (let i = 0; i < finaleCount; i++) {
        // Fan bursts around the upper facade and minarets
        const spreadX = (Math.random() - 0.5) * 19.0;
        const startY = 11.0 + Math.random() * 14.0;
        const startZ = archZ + 4.5 + (Math.random() - 0.5) * 3.5;
        finalePos[i * 3] = spreadX;
        finalePos[i * 3 + 1] = startY;
        finalePos[i * 3 + 2] = startZ;
        finaleVel[i * 3] = (Math.random() - 0.5) * 4.4;
        finaleVel[i * 3 + 1] = 1.4 + Math.random() * 3.8;
        finaleVel[i * 3 + 2] = (Math.random() - 0.5) * 3.0;
      }
      finaleGeo.attributes.position.needsUpdate = true;
    };

    // Smooth CatmullRomCurve3 camera rail winding gently down the street center
    const curvePts: THREE.Vector3[] = [];
    initialStops.forEach((s, idx) => {
      const swayX = -s.side * 1.15;
      curvePts.push(new THREE.Vector3(swayX, 2.75 + Math.sin(idx * 0.6) * 0.14, s.z + 10.5));
    });
    const cameraCurve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.45);

    let currentT = targetTRef.current;
    let visualClarity = initProgress;
    if (viewingFinaleRef.current) {
      camera.position.set(0, 4.2, archZ + 44);
      _curLook.set(0, 11.2, archZ);
      camera.lookAt(_curLook);
    } else {
      cameraCurve.getPointAt(THREE.MathUtils.clamp(currentT, 0, 1), camera.position);
      const firstStop = initialStops[activeIndexRef.current] ?? initialStops[0];
      if (firstStop) {
        _curveLook.set(0, 5.2, archZ);
        _focusPos.copy(shopFocusAnchors.get(firstStop.key) ?? _curveLook);
        _curLook.lerpVectors(_curveLook, _focusPos, 0.44);
        camera.lookAt(_curLook);
      }
    }

    // Raycaster strictly on layer 1 (simplified shop proxies)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    // Drag-to-glide & tap-to-open interaction
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartT = 0;
    let dragMoved = 0;
    let lastHoverTs = 0;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      dragStartT = targetTRef.current;
      dragMoved = 0;
      renderer.domElement.setPointerCapture?.(ev.pointerId);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (isDragging) {
        const dx = ev.clientX - dragStartX;
        const dy = ev.clientY - dragStartY;
        dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));
        if (dragMoved > 6) {
          viewingFinaleRef.current = false;
          const delta = (-dy * 0.0014 - dx * 0.0009);
          const nextT = THREE.MathUtils.clamp(dragStartT + delta, 0, 1);
          const nearest = Math.round(nextT * Math.max(1, stopsRef.current.length - 1));
          if (nearest !== activeIndexRef.current) {
            callbacksRef.current.setActiveIndex(nearest);
          }
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverTs < 60) return;
      lastHoverTs = now;
      updatePointer(ev);
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(raycastProxies, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        callbacksRef.current.setHoveredKey(String(hits[0].object.userData.stopKey || ''));
      } else {
        renderer.domElement.style.cursor = 'grab';
        callbacksRef.current.setHoveredKey(null);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      renderer.domElement.releasePointerCapture?.(ev.pointerId);

      // Clean click/tap opens the tapped shop (or focuses it first if far away)
      if (dragMoved < 10) {
        updatePointer(ev);
        raycaster.setFromCamera(_pointer, camera);
        const hits = raycaster.intersectObjects(raycastProxies, false);
        if (hits.length > 0) {
          viewingFinaleRef.current = false;
          const idx = Number(hits[0].object.userData.stopIndex);
          const tapped = stopsRef.current[idx];
          if (!tapped) return;
          if (idx !== activeIndexRef.current) {
            callbacksRef.current.setActiveIndex(idx);
          } else if (tapped.kind === 'word') {
            callbacksRef.current.onOpenWord(tapped.word, false);
          } else if (tapped.unlocked) {
            if (tapped.hasAfterCheck) callbacksRef.current.onOpenResult();
            else callbacksRef.current.onOpenChallenge();
          }
        }
      }
    };

    const onWheel = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaY) < 4 && Math.abs(ev.deltaX) < 4) return;
      ev.preventDefault();
      viewingFinaleRef.current = false;
      const dir = (ev.deltaY || ev.deltaX) > 0 ? 1 : -1;
      const next = THREE.MathUtils.clamp(activeIndexRef.current + dir, 0, stopsRef.current.length - 1);
      if (next !== activeIndexRef.current) {
        callbacksRef.current.setActiveIndex(next);
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        viewingFinaleRef.current = false;
        callbacksRef.current.setActiveIndex((prev) => Math.min(stopsRef.current.length - 1, prev + 1));
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        viewingFinaleRef.current = false;
        callbacksRef.current.setActiveIndex((prev) => Math.max(0, prev - 1));
      }
    };

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || Math.max(460, window.innerHeight - 56);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Continuous render loop paced safely on software WebGL
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (cancelled) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // 0. Progressively lift atmospheric haze and sharpen Charminar details (0/12 -> 12/12)
      const targetClarity = completionRatioRef.current;
      visualClarity = THREE.MathUtils.damp(visualClarity, targetClarity, 2.2, dt);
      const targetFog =
        targetClarity >= 1
          ? 0.0014
          : THREE.MathUtils.lerp(0.0102, 0.0024, targetClarity);
      fog.density = THREE.MathUtils.damp(fog.density, targetFog, 2.0, dt);
      charminar.stoneMat.color.lerpColors(_stoneHazy, _stoneClear, visualClarity);
      charminar.trimMat.color.lerpColors(_trimHazy, _trimClear, visualClarity);
      charminar.domeMat.color.lerpColors(_domeHazy, _domeClear, visualClarity);
      charminar.goldMat.color.lerpColors(_goldHazy, _goldClear, visualClarity);
      charminar.recessMat.color.lerpColors(_recessHazy, _recessClear, visualClarity);
      charminar.goldMat.metalness = THREE.MathUtils.lerp(0.25, 0.72, visualClarity);
      charminar.goldMat.roughness = THREE.MathUtils.lerp(0.55, 0.28, visualClarity);
      charminarSun.intensity = THREE.MathUtils.lerp(0, 28, visualClarity);
      shaftMat.opacity = THREE.MathUtils.lerp(0.075, 0.028, visualClarity);

      if (allCompleteRef.current && (!finaleSparkledRef.current || (viewingFinaleRef.current && finaleLife <= 0))) {
        finaleSparkledRef.current = true;
        triggerFinaleSparkleRef.current?.();
      }

      // 1. Smoothly glide camera to Charminar hero view at 12/12, or along CatmullRomCurve3 rail
      if (viewingFinaleRef.current) {
        _finaleCamPos.set(0, 4.2 + Math.sin(elapsed * 0.55) * 0.06, archZ + 44);
        _finaleLookPos.set(0, 11.2, archZ);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _finaleCamPos.x, 3.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _finaleCamPos.y, 3.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _finaleCamPos.z, 2.6, dt);
        _curLook.x = THREE.MathUtils.damp(_curLook.x, _finaleLookPos.x, 3.5, dt);
        _curLook.y = THREE.MathUtils.damp(_curLook.y, _finaleLookPos.y, 3.5, dt);
        _curLook.z = THREE.MathUtils.damp(_curLook.z, _finaleLookPos.z, 3.5, dt);
        camera.lookAt(_curLook);
      } else {
        currentT = THREE.MathUtils.damp(currentT, targetTRef.current, 4.2, dt);
        const safeT = THREE.MathUtils.clamp(currentT, 0, 1);
        cameraCurve.getPointAt(safeT, _camPos);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y + Math.sin(elapsed * 0.8) * 0.03, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 6, dt);

        const focused = stopsRef.current[activeIndexRef.current] ?? stopsRef.current[0];
        if (focused) {
          _focusPos.copy(shopFocusAnchors.get(focused.key) ?? _curveLook);
          // Blend toward the Charminar vanishing point so the monument stays visibly framed down the lane
          _curveLook.set(0, 5.2, archZ);
          _desiredLook.lerpVectors(_curveLook, _focusPos, 0.44);
          _curLook.x = THREE.MathUtils.damp(_curLook.x, _desiredLook.x, 4.5, dt);
          _curLook.y = THREE.MathUtils.damp(_curLook.y, _desiredLook.y, 4.5, dt);
          _curLook.z = THREE.MathUtils.damp(_curLook.z, _desiredLook.z, 4.5, dt);
          camera.lookAt(_curLook);
        }
      }

      // 2. Smoothly animate corrugated metal shutters
      shutterMeshes.forEach((entry, key) => {
        const target = shutterTargetsRef.current.get(key) ?? entry.currentOpen;
        entry.currentOpen = THREE.MathUtils.damp(entry.currentOpen, target, 5.0, dt);
        entry.mesh.scale.y = THREE.MathUtils.lerp(1.0, 0.14, entry.currentOpen);
      });

      // 3. Animate GLSL rainwater puddle ripples
      puddleShaderMat.uniforms.uTime.value = elapsed;

      // 4. Animate sunlit drifting dust motes
      const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        let dy = dAttr.getY(i) + Math.sin(elapsed * 0.7 + i) * dt * 0.08;
        let dx = dAttr.getX(i) + Math.cos(elapsed * 0.5 + i * 1.3) * dt * dustSpeeds[i] * 0.25;
        if (dy > 7.5) dy = 0.8;
        if (dx > 7.5) dx = -7.5;
        if (dx < -7.5) dx = 7.5;
        dAttr.setXY(i, dx, dy);
      }
      dAttr.needsUpdate = true;

      // 5. Animate rising Tea stall steam when Tea is opened
      const teaOpen = (shutterTargetsRef.current.get('tea') ?? 0) > 0.5;
      steamPoints.visible = teaOpen;
      if (teaOpen) {
        const sAttr = steamGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < steamCount; i++) {
          steamAges[i] += dt * 0.45;
          if (steamAges[i] >= 1) {
            steamAges[i] = 0;
            sAttr.setXYZ(
              i,
              teaSteamOrigin.x + (Math.random() - 0.5) * 0.55,
              teaSteamOrigin.y,
              teaSteamOrigin.z + (Math.random() - 0.5) * 0.55
            );
          } else {
            sAttr.setXYZ(
              i,
              sAttr.getX(i) + Math.sin(elapsed * 2 + i) * dt * 0.18,
              teaSteamOrigin.y + steamAges[i] * 2.2,
              sAttr.getZ(i) + Math.cos(elapsed * 1.6 + i) * dt * 0.12
            );
          }
        }
        sAttr.needsUpdate = true;
      }

      // 6. Animate celebratory warm-sparkle burst
      if (sparkleLife > 0) {
        sparkleLife = Math.max(0, sparkleLife - dt);
        sparkleMat.opacity = Math.min(1, sparkleLife / 0.8);
        const kAttr = sparkleGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sparkleCount; i++) {
          sparkleVel[i * 3 + 1] -= 4.8 * dt;
          kAttr.setXYZ(
            i,
            kAttr.getX(i) + sparkleVel[i * 3] * dt,
            kAttr.getY(i) + sparkleVel[i * 3 + 1] * dt,
            kAttr.getZ(i) + sparkleVel[i * 3 + 2] * dt
          );
        }
        kAttr.needsUpdate = true;
      } else {
        sparkleMat.opacity = 0;
      }

      // 7. Animate 12/12 Charminar marigold & gold celebration burst
      if (finaleLife > 0) {
        finaleLife = Math.max(0, finaleLife - dt);
        finaleMat.opacity = Math.min(0.95, finaleLife / 1.1);
        const fAttr = finaleGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < finaleCount; i++) {
          finaleVel[i * 3 + 1] -= 2.2 * dt;
          fAttr.setXYZ(
            i,
            fAttr.getX(i) + finaleVel[i * 3] * dt,
            fAttr.getY(i) + finaleVel[i * 3 + 1] * dt,
            fAttr.getZ(i) + finaleVel[i * 3 + 2] * dt
          );
        }
        fAttr.needsUpdate = true;
      } else {
        finaleMat.opacity = 0;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleOpenActive = () => {
    if (!activeStop) return;
    if (activeStop.kind === 'word') {
      onOpenWord(activeStop.word, false);
    } else if (activeStop.unlocked) {
      if (activeStop.hasAfterCheck) onOpenResult();
      else onOpenChallenge();
    }
  };

  return (
    <main className="relative flex w-full flex-1 flex-col bg-[#E8DAC2]">
      {/* Dedicated WebGL canvas container (zero sibling overlays inside ref div) */}
      <div
        ref={mountRef}
        className="relative h-[calc(100vh-56px)] min-h-[540px] w-full overflow-hidden"
        aria-label="Interactive 3D Hyderabad street"
      />

      {/* Minimal Top HUD Strip (solid surfaces, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-5">
        {allComplete ? (
          <div className="pointer-events-auto border-2 border-[#1A1918] bg-[#FDF6E7] px-3.5 py-2 tin-board-shadow">
            <p className="text-xs font-bold tracking-tight text-[#1A1918] tabular-nums">
              12 / 12 Signs Read · Charminar Reached!
            </p>
          </div>
        ) : (
          <div className="pointer-events-auto border-2 border-[#1A1918] bg-[#FFFFFF] px-3.5 py-2 tin-board-shadow">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57524A] tabular-nums">
              <span className="font-bold text-[#1A1918]">
                {clampedCompleted}/{lessons.length} read
              </span>
              <span aria-hidden="true">·</span>
              <span>{knownSymbols.size} symbols</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'hi' ? 'Hindi' : 'English'}</span>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSwitchTo2D}
            aria-label="Switch to 2D list view"
            className="min-h-[44px] border border-[#1A1918]/35 bg-[#F7F3EB] px-3 text-xs font-semibold text-[#1A1918] tin-board-shadow transition-colors duration-150 hover:border-[#1A1918] hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
          >
            2D list
          </button>
          <button
            type="button"
            onClick={onOpenPhoto}
            aria-label="Scan a street sign"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border-2 border-[#1A1918] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1A1918] tin-board-shadow transition-colors duration-150 hover:border-[#1B6B63] hover:bg-[#F2F7F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
          >
            <Camera className="h-4 w-4 text-[#1B6B63]" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Scan sign</span>
          </button>
          <button
            type="button"
            onClick={onOpenSay}
            aria-label="Read your own name"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border-2 border-[#1A1918] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1A1918] tin-board-shadow transition-colors duration-150 hover:border-[#C84B31] hover:bg-[#FDF1EE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
          >
            <Mic className="h-4 w-4 text-[#C84B31]" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Your name</span>
          </button>
          {customList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomDrawer((prev) => !prev)}
              className="min-h-[44px] border-2 border-[#1A1918] bg-[#F7F3EB] px-3 text-xs font-semibold text-[#1A1918] tin-board-shadow hover:bg-[#FFFFFF] whitespace-nowrap"
            >
              Saved ({customList.length})
            </button>
          )}
        </div>
      </div>

      {/* Optional compact Saved Custom Signs drawer */}
      {showCustomDrawer && customList.length > 0 && (
        <div className="pointer-events-auto absolute right-3 top-16 z-20 w-[min(280px,calc(100vw-24px))] border-2 border-[#1A1918] bg-[#FFFFFF] p-3 tin-board-shadow-strong sm:right-5 sm:top-20">
          <div className="mb-2 flex items-center justify-between border-b border-[#EAE2D3] pb-1.5">
            <span className="text-xs font-bold text-[#1A1918]">Your own street</span>
            <button
              type="button"
              onClick={() => setShowCustomDrawer(false)}
              className="min-h-[44px] px-2 text-xs font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
            >
              Close
            </button>
          </div>
          <div className="flex max-h-52 flex-col gap-1.5 overflow-y-auto">
            {customList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenCustom(item)}
                className="flex min-h-[44px] items-center justify-between border border-[#D8CFC0] bg-[#FBF8F1] px-3 py-1.5 text-left hover:border-[#1A1918]"
              >
                <span className="truncate py-0.5 font-telugu text-base font-bold leading-relaxed text-[#1A1918]">
                  {item.telugu}
                </span>
                <span className="ml-2 shrink-0 text-xs text-[#1B6B63]">{item.english}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Unified Bottom Navigation Dock (zero center viewport occlusion) */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 flex w-[min(680px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2">
        {allComplete && showFinaleCard && (
          <section
            aria-label="Charminar reached celebration"
            className="pointer-events-auto flex flex-col gap-3 border-2 border-[#1A1918] bg-[#FFFFFF] p-4 tin-board-shadow-strong sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-4">
              <ShopkeeperCelebrating className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
              <div className="relative border-2 border-[#1A1918] bg-[#FDF6E7] px-4 py-3">
                <p className="text-sm font-bold leading-snug text-[#1A1918] sm:text-base">
                  Yayyy! You did it. Now you can read all these signs!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowFinaleCard(false)}
              aria-label="Close celebration and keep exploring"
              className="min-h-[44px] shrink-0 border border-[#1A1918] bg-[#F7F3EB] px-4 text-xs font-semibold text-[#1A1918] transition-colors duration-150 hover:bg-[#EAE2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
            >
              Keep exploring
            </button>
          </section>
        )}

        {!allComplete && activeIndex >= stops.length - 1 && (
          <div className="pointer-events-auto flex items-center gap-3 border-2 border-[#C88A1E] bg-[#FDF6E7] px-3.5 py-2.5 tin-board-shadow">
            <ShopkeeperAvatar className="h-11 w-11 shrink-0" />
            <p className="text-xs font-semibold leading-snug text-[#1A1918] sm:text-sm">
              Almost there! Read {12 - clampedCompleted} more {12 - clampedCompleted === 1 ? 'sign' : 'signs'} to clear the haze and reach Charminar.
            </p>
          </div>
        )}

        {duePractice && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border border-[#C88A1E] bg-[#FDF6E7] px-3.5 py-2 text-xs tin-board-shadow">
            <span className="text-[#1A1918]">
              Quick practice: <span className="font-telugu font-bold">{duePractice.symbols.join(' · ')}</span> on{' '}
              <span className="font-semibold">{duePractice.word.english}</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenWord(duePractice.word, true)}
                className="min-h-[44px] border border-[#1A1918] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#1A1918] hover:bg-[#F7F3EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
              >
                Practice
              </button>
              <button
                type="button"
                onClick={onDismissPractice}
                className="min-h-[44px] px-2.5 text-xs font-semibold text-[#57524A] hover:text-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63]"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {activeStop && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 border-2 border-[#1A1918] bg-[#FFFFFF] px-3 py-2.5 tin-board-shadow-strong sm:px-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  viewingFinaleRef.current = false;
                  setActiveIndex((prev) => Math.max(0, prev - 1));
                }}
                disabled={activeIndex === 0}
                aria-label="Previous shop"
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center border border-[#D8CFC0] bg-[#F7F3EB] text-[#1A1918] transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] disabled:opacity-40"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  viewingFinaleRef.current = false;
                  setActiveIndex((prev) => Math.min(stops.length - 1, prev + 1));
                }}
                disabled={activeIndex >= stops.length - 1}
                aria-label="Next shop"
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center border border-[#D8CFC0] bg-[#F7F3EB] text-[#1A1918] transition-colors duration-150 hover:border-[#1A1918] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] disabled:opacity-40"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <div className="min-w-0 flex-1">
              {activeStop.kind === 'word' ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="font-telugu truncate py-0.5 text-2xl font-bold leading-relaxed text-[#1A1918]">
                      {activeStop.word.telugu}
                    </span>
                    <span className="truncate text-sm font-semibold text-[#57524A]">
                      {activeStop.isRead ? activeStop.word.english : activeStop.word.streetNote}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#57524A] tabular-nums">
                    Stop {activeIndex + 1} of {stops.length}
                    {activeStop.isRead
                      ? activeStop.aloud
                        ? ' · Read aloud'
                        : ' · Read'
                      : hoveredKey === activeStop.key
                        ? ' · Tap board to open'
                        : ' · Drag or scroll to walk'}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-bold tracking-wider text-[#1A1918]">? ? ?</span>
                    <span className="truncate text-sm font-semibold text-[#57524A]">
                      Six untaught signs
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#57524A] tabular-nums">
                    {activeStop.unlocked
                      ? activeStop.hasAfterCheck
                        ? `Last score: ${activeStop.afterScore} of 6`
                        : 'Unlocked. Ready to test'
                      : `${activeStop.signsToGo} ${activeStop.signsToGo === 1 ? 'sign' : 'signs'} to go`}
                  </p>
                </>
              )}
            </div>

            {activeStop.kind === 'word' ? (
              <button
                type="button"
                onClick={handleOpenActive}
                className={`min-h-[44px] shrink-0 px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap ${
                  activeStop.isRead
                    ? 'border border-[#1A1918] bg-[#F7F3EB] text-[#1A1918] hover:bg-[#EAE2D3]'
                    : 'border-2 border-[#1A1918] bg-[#C84B31] text-[#FFFFFF] hover:bg-[#A63B24]'
                }`}
              >
                {activeStop.isRead ? 'Review' : activeStop.word.actionLabel}
              </button>
            ) : activeStop.unlocked ? (
              <button
                type="button"
                onClick={handleOpenActive}
                className="min-h-[44px] shrink-0 border-2 border-[#1A1918] bg-[#1B6B63] px-4 text-sm font-semibold text-[#FFFFFF] transition-colors duration-150 hover:bg-[#14524C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B6B63] whitespace-nowrap"
              >
                {activeStop.hasAfterCheck ? 'See Result' : 'Open ? ? ? Shop'}
              </button>
            ) : (
              <span className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 border border-[#CFC7B8] bg-[#F2ECE1] px-3 text-xs font-semibold text-[#6B645A]">
                <Lock className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>Locked</span>
              </span>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
