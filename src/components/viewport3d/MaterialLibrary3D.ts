import * as THREE from 'three';
import type { DecorId, GrainMode, MaterialDecorSpec } from '../../types/domain';

export const VIEWPORT_DECOR_SPECS: Record<DecorId, MaterialDecorSpec> = {
  WHITE_ALPINE: {
    id: 'WHITE_ALPINE',
    name: 'Biel Alpejska',
    hexColor: '#F2F4F7',
    hasWoodGrain: false,
  },
  CASHMERE_MAT: {
    id: 'CASHMERE_MAT',
    name: 'Kaszmir Mat',
    hexColor: '#C9BFB5',
    hasWoodGrain: false,
  },
  ANTHRACITE_MAT: {
    id: 'ANTHRACITE_MAT',
    name: 'Antracyt Mat',
    hexColor: '#363A42',
    hasWoodGrain: false,
  },
  BLACK_MAT: {
    id: 'BLACK_MAT',
    name: 'Czarny Mat',
    hexColor: '#1B1D22',
    hasWoodGrain: false,
  },
  OAK_ARTISAN: {
    id: 'OAK_ARTISAN',
    name: 'Dąb Artisan',
    hexColor: '#B88454',
    hasWoodGrain: true,
  },
  OAK_HALIFAX: {
    id: 'OAK_HALIFAX',
    name: 'Dąb Halifax',
    hexColor: '#9C7147',
    hasWoodGrain: true,
  },
  WALNUT_WARM: {
    id: 'WALNUT_WARM',
    name: 'Orzech Ciepły',
    hexColor: '#69432B',
    hasWoodGrain: true,
  },
  MIRROR_SILVER: {
    id: 'MIRROR_SILVER',
    name: 'Lustro Srebrne',
    hexColor: '#DCE4EC',
    hasWoodGrain: false,
    isReflective: true,
  },
  LACOBEL_WHITE: {
    id: 'LACOBEL_WHITE',
    name: 'Lacobel Biały',
    hexColor: '#EEF3F7',
    hasWoodGrain: false,
    isGlass: true,
  },
  HDF_RAW: {
    id: 'HDF_RAW',
    name: 'HDF Surowy',
    hexColor: '#8B7258',
    hasWoodGrain: false,
  },
};

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Generates a procedural 512x512 wood-grain canvas texture.
 * Primary grain runs vertically (along V / Y in UV space) for GrainMode === 'LENGTH',
 * and rotates 90 degrees when GrainMode === 'WIDTH'.
 */
function createWoodCanvas(
  baseHex: string,
  seed: number,
  contrast: number,
  hasKnots: boolean
): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const base = hexToRgb(baseHex);
  const rand = mulberry32(seed);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Precompute random phase offsets for multi-harmonic wood fibers
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;

  const knots: Array<{ x: number; y: number; rx: number; ry: number; strength: number }> = [];
  if (hasKnots) {
    const count = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      knots.push({
        x: 70 + rand() * (size - 140),
        y: 70 + rand() * (size - 140),
        rx: 14 + rand() * 18,
        ry: 42 + rand() * 55,
        strength: 0.7 + rand() * 0.5,
      });
    }
  }

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const waveY = Math.sin(ny * Math.PI * 2 * 1.0 + p1) * 6.5 + Math.sin(ny * Math.PI * 2 * 3.0 + p2) * 2.2;

    for (let x = 0; x < size; x++) {
      let wx = x + waveY;

      // Subtle cathedral distortion around knots
      let knotDarken = 0;
      for (let k = 0; k < knots.length; k++) {
        const kn = knots[k];
        const dx = (x - kn.x) / kn.rx;
        const dy = (y - kn.y) / kn.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 6.0) {
          const push = Math.exp(-d2 * 0.65) * 14 * kn.strength;
          wx += dx >= 0 ? push : -push;
          if (d2 < 1.1) {
            knotDarken += (1.1 - d2) * 34 * kn.strength;
          }
        }
      }

      const ringField =
        Math.sin((wx / size) * Math.PI * 2 * 9.0 + p1) * 0.55 +
        Math.sin((wx / size) * Math.PI * 2 * 23.0 + p2) * 0.3 +
        Math.sin((wx / size) * Math.PI * 2 * 61.0 + p3) * 0.15;

      // Sharp latewood ring lines characteristic of oak & walnut
      const ringSharp = Math.pow(Math.abs(ringField), 1.65) * (ringField < 0 ? -1 : 1);
      const finePore = (rand() - 0.5) * 9 * ((y % 7 === 0 ? 1.5 : 0.7));

      const delta = ringSharp * 26 * contrast + finePore - knotDarken;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(base.r + delta * 1.05);
      data[idx + 1] = clampByte(base.g + delta * 0.88);
      data[idx + 2] = clampByte(base.b + delta * 0.68);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Add subtle dark wood pores along vertical fibers
  ctx.globalAlpha = 0.13 * contrast;
  ctx.fillStyle = '#241509';
  for (let i = 0; i < 420; i++) {
    const px = Math.floor(rand() * size);
    const py = Math.floor(rand() * size);
    const ph = 8 + Math.floor(rand() * 28);
    ctx.fillRect(px, py, 1, ph);
  }
  ctx.globalAlpha = 1;

  return canvas;
}

function createMicroTextureCanvas(baseHex: string, seed: number, speckle: number): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const base = hexToRgb(baseHex);
  const rand = mulberry32(seed);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let i = 0; i < size * size; i++) {
    const n = (rand() - 0.5) * speckle;
    const idx = i * 4;
    data[idx] = clampByte(base.r + n);
    data[idx + 1] = clampByte(base.g + n);
    data[idx + 2] = clampByte(base.b + n * 0.9);
    data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Generates an analytic studio equirectangular reflection texture so mirrors, Lacobel glass,
 * chrome rods, and aluminium sliding stiles reflect realistic architectural highlights offline.
 */
export function createStudioEnvironmentTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 256;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0.0, '#3A4252');
    grad.addColorStop(0.42, '#242A35');
    grad.addColorStop(0.5, '#171B22');
    grad.addColorStop(1.0, '#0B0D11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Crisp architectural softbox reflections for mirror/glass realism
    ctx.fillStyle = 'rgba(245, 247, 250, 0.72)';
    ctx.fillRect(28, 16, 62, 26);
    ctx.fillStyle = 'rgba(235, 240, 248, 0.52)';
    ctx.fillRect(148, 20, 74, 22);
    ctx.fillStyle = 'rgba(229, 153, 52, 0.22)';
    ctx.fillRect(98, 44, 38, 12);
  }

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}

export class MaterialLibrary3D {
  private readonly textures: THREE.Texture[] = [];
  private readonly materials = new Map<string, THREE.Material>();
  private readonly baseCanvases = new Map<string, HTMLCanvasElement>();

  public readonly edgeLineDefault: THREE.LineBasicMaterial;
  public readonly edgeLineSelected: THREE.LineBasicMaterial;
  public readonly edgeLineCollision: THREE.LineBasicMaterial;
  public readonly edgeLineGhost: THREE.LineBasicMaterial;

  public readonly aluminiumMaterial: THREE.MeshStandardMaterial;
  public readonly chromeRodMaterial: THREE.MeshStandardMaterial;
  public readonly darkSteelMaterial: THREE.MeshStandardMaterial;
  public readonly golaProfileMaterial: THREE.MeshStandardMaterial;
  public readonly applianceGlassMaterial: THREE.MeshStandardMaterial;
  public readonly countertopMaterial: THREE.MeshStandardMaterial;
  public readonly collisionOverlayMaterial: THREE.MeshStandardMaterial;
  public readonly roofPlaneMaterial: THREE.MeshStandardMaterial;
  public readonly wallMaterial: THREE.MeshStandardMaterial;
  public readonly floorMaterial: THREE.MeshStandardMaterial;

  constructor() {
    this.edgeLineDefault = new THREE.LineBasicMaterial({
      color: 0x090b0f,
      transparent: true,
      opacity: 0.52,
    });
    this.edgeLineSelected = new THREE.LineBasicMaterial({
      color: 0xe59934,
      transparent: true,
      opacity: 0.96,
    });
    this.edgeLineCollision = new THREE.LineBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.98,
    });
    this.edgeLineGhost = new THREE.LineBasicMaterial({
      color: 0x8a909e,
      transparent: true,
      opacity: 0.28,
    });

    this.aluminiumMaterial = new THREE.MeshStandardMaterial({
      color: 0xb6beca,
      metalness: 0.82,
      roughness: 0.24,
      envMapIntensity: 1.1,
    });
    this.chromeRodMaterial = new THREE.MeshStandardMaterial({
      color: 0xd8dfe8,
      metalness: 0.9,
      roughness: 0.14,
      envMapIntensity: 1.35,
    });
    this.darkSteelMaterial = new THREE.MeshStandardMaterial({
      color: 0x434954,
      metalness: 0.72,
      roughness: 0.34,
    });
    this.golaProfileMaterial = new THREE.MeshStandardMaterial({
      color: 0x1d2026,
      metalness: 0.68,
      roughness: 0.28,
    });
    this.applianceGlassMaterial = new THREE.MeshStandardMaterial({
      color: 0x111318,
      metalness: 0.35,
      roughness: 0.1,
      envMapIntensity: 1.3,
    });

    const ctCanvas = createMicroTextureCanvas('#272A31', 901, 18);
    const ctTex = new THREE.CanvasTexture(ctCanvas);
    ctTex.wrapS = THREE.RepeatWrapping;
    ctTex.wrapT = THREE.RepeatWrapping;
    ctTex.repeat.set(3, 3);
    ctTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(ctTex);

    this.countertopMaterial = new THREE.MeshStandardMaterial({
      map: ctTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.08,
    });

    this.collisionOverlayMaterial = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.45,
      roughness: 0.4,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    });

    this.roofPlaneMaterial = new THREE.MeshStandardMaterial({
      color: 0x262d3d,
      roughness: 0.75,
      metalness: 0.05,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.FrontSide,
    });

    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x0d0f14,
      roughness: 0.94,
      metalness: 0.02,
    });
  }

  private getOrCreateCanvas(decorId: DecorId, grainMode: GrainMode): HTMLCanvasElement | null {
    const spec = VIEWPORT_DECOR_SPECS[decorId] ?? VIEWPORT_DECOR_SPECS.WHITE_ALPINE;
    if (spec.isReflective || spec.isGlass) {
      return null;
    }

    if (decorId === 'HDF_RAW') {
      const key = 'HDF_RAW';
      let c = this.baseCanvases.get(key);
      if (!c) {
        c = createMicroTextureCanvas(spec.hexColor, 777, 22);
        this.baseCanvases.set(key, c);
      }
      return c;
    }

    if (!spec.hasWoodGrain || grainMode === 'NONE') {
      const key = `MATTE_${decorId}`;
      let c = this.baseCanvases.get(key);
      if (!c) {
        c = createMicroTextureCanvas(spec.hexColor, decorId.length * 131, 6);
        this.baseCanvases.set(key, c);
      }
      return c;
    }

    const key = `WOOD_${decorId}`;
    let c = this.baseCanvases.get(key);
    if (!c) {
      const seed =
        decorId === 'OAK_ARTISAN' ? 1042 : decorId === 'OAK_HALIFAX' ? 2089 : 3191;
      const contrast =
        decorId === 'OAK_HALIFAX' ? 1.25 : decorId === 'OAK_ARTISAN' ? 1.05 : 0.92;
      const hasKnots = decorId !== 'WALNUT_WARM';
      c = createWoodCanvas(spec.hexColor, seed, contrast, hasKnots);
      this.baseCanvases.set(key, c);
    }
    return c;
  }

  /**
   * Returns a cached PBR material for the given DecorId and GrainMode.
   * GrainMode === 'WIDTH' rotates the wood grain 90 degrees relative to 'LENGTH'.
   */
  public getBoardMaterial(
    decorId: DecorId,
    grainMode: GrainMode = 'LENGTH',
    options?: { ghost?: boolean; uvOffsetY?: number }
  ): THREE.MeshStandardMaterial {
    const ghost = Boolean(options?.ghost);
    const uvOffsetKey = options?.uvOffsetY !== undefined ? options.uvOffsetY.toFixed(2) : '0';
    const key = `${decorId}__${grainMode}__${ghost ? 'ghost' : 'solid'}__${uvOffsetKey}`;
    const existing = this.materials.get(key) as THREE.MeshStandardMaterial | undefined;
    if (existing) return existing;

    const spec = VIEWPORT_DECOR_SPECS[decorId] ?? VIEWPORT_DECOR_SPECS.WHITE_ALPINE;

    let mat: THREE.MeshStandardMaterial;
    if (spec.isReflective) {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.hexColor),
        metalness: 0.95,
        roughness: 0.04,
        envMapIntensity: 1.65,
        transparent: ghost,
        opacity: ghost ? 0.16 : 1,
      });
    } else if (spec.isGlass) {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.hexColor),
        metalness: 0.14,
        roughness: 0.07,
        envMapIntensity: 1.45,
        transparent: ghost,
        opacity: ghost ? 0.18 : 1,
      });
    } else {
      const canvas = this.getOrCreateCanvas(decorId, grainMode);
      let tex: THREE.CanvasTexture | undefined;
      if (canvas) {
        tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;

        if (spec.hasWoodGrain && grainMode === 'WIDTH') {
          tex.center.set(0.5, 0.5);
          tex.rotation = Math.PI / 2;
        }
        if (options?.uvOffsetY) {
          tex.offset.set(0, options.uvOffsetY);
        }
        this.textures.push(tex);
      }

      const roughness =
        decorId === 'HDF_RAW'
          ? 0.86
          : spec.hasWoodGrain
            ? 0.54
            : decorId === 'BLACK_MAT' || decorId === 'CASHMERE_MAT'
              ? 0.62
              : 0.52;

      mat = new THREE.MeshStandardMaterial({
        map: tex ?? null,
        color: tex ? 0xffffff : new THREE.Color(spec.hexColor),
        roughness,
        metalness: 0.04,
        envMapIntensity: 0.45,
        transparent: ghost,
        opacity: ghost ? 0.14 : 1,
        depthWrite: !ghost,
      });
    }

    this.materials.set(key, mat);
    return mat;
  }

  public dispose(): void {
    for (const mat of this.materials.values()) {
      mat.dispose();
    }
    this.materials.clear();

    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.length = 0;
    this.baseCanvases.clear();

    this.edgeLineDefault.dispose();
    this.edgeLineSelected.dispose();
    this.edgeLineCollision.dispose();
    this.edgeLineGhost.dispose();
    this.aluminiumMaterial.dispose();
    this.chromeRodMaterial.dispose();
    this.darkSteelMaterial.dispose();
    this.golaProfileMaterial.dispose();
    this.applianceGlassMaterial.dispose();
    this.countertopMaterial.dispose();
    this.collisionOverlayMaterial.dispose();
    this.roofPlaneMaterial.dispose();
    this.wallMaterial.dispose();
    this.floorMaterial.dispose();
  }
}
