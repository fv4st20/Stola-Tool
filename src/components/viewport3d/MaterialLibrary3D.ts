import * as THREE from 'three';
import type {
  BuiltinDecorId,
  DecorId,
  GrainMode,
  MaterialDecorSpec,
} from '../../types/domain';

export const VIEWPORT_DECOR_SPECS: Record<BuiltinDecorId, MaterialDecorSpec> = {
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
  // V2 Built-in Viyar Poland (viyar.pl) Materials & BelViso Fronts
  VIYAR_EGGER_W1000_ST9: {
    id: 'VIYAR_EGGER_W1000_ST9',
    name: 'Egger W1000 ST9 Biały Premium',
    brand: 'Egger (Viyar.pl)',
    hexColor: '#F4F5F7',
    hasWoodGrain: false,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_EGGER_U702_ST9: {
    id: 'VIYAR_EGGER_U702_ST9',
    name: 'Egger U702 ST9 Kaszmir',
    brand: 'Egger (Viyar.pl)',
    hexColor: '#C5B9AF',
    hasWoodGrain: false,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_EGGER_H1180_ST37: {
    id: 'VIYAR_EGGER_H1180_ST37',
    name: 'Egger H1180 ST37 Dąb Halifax Naturalny',
    brand: 'Egger (Viyar.pl)',
    hexColor: '#9E7348',
    hasWoodGrain: true,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_EGGER_H3303_ST10: {
    id: 'VIYAR_EGGER_H3303_ST10',
    name: 'Egger H3303 ST10 Dąb Hamilton',
    brand: 'Egger (Viyar.pl)',
    hexColor: '#B28252',
    hasWoodGrain: true,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_KRONO_5527_SN: {
    id: 'VIYAR_KRONO_5527_SN',
    name: 'Kronospan 5527 SN Dąb Artisan',
    brand: 'Kronospan (Viyar.pl)',
    hexColor: '#B68454',
    hasWoodGrain: true,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_KRONO_K003_PW: {
    id: 'VIYAR_KRONO_K003_PW',
    name: 'Kronospan K003 PW Dąb Craft Złoty',
    brand: 'Kronospan (Viyar.pl)',
    hexColor: '#BE894D',
    hasWoodGrain: true,
    frontMillingProfile: 'FLAT',
  },
  VIYAR_AGT_SUPRAMAT_CASHMERE: {
    id: 'VIYAR_AGT_SUPRAMAT_CASHMERE',
    name: 'AGT 3028 Supramat Kaszmir',
    brand: 'AGT (Viyar.pl)',
    hexColor: '#C8BEB5',
    hasWoodGrain: false,
    viyarCategory: 'ACRYLIC_AGT_FRONT',
    frontMillingProfile: 'FLAT',
  },
  VIYAR_AGT_SUPRAMAT_WHITE: {
    id: 'VIYAR_AGT_SUPRAMAT_WHITE',
    name: 'AGT 3019 Supramat Biały',
    brand: 'AGT (Viyar.pl)',
    hexColor: '#F5F6F8',
    hasWoodGrain: false,
    viyarCategory: 'ACRYLIC_AGT_FRONT',
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_MDF_MAT_WHITE: {
    id: 'VIYAR_BELVISO_MDF_MAT_WHITE',
    name: 'BelViso MDF Lakier Mat Biały',
    brand: 'BelViso / ViyarFronts',
    hexColor: '#F3F4F6',
    hasWoodGrain: false,
    viyarCategory: 'MDF_PAINTED_FRONT',
    frontMillingProfile: 'FLAT',
  },
  VIYAR_BELVISO_JPULL_CASHMERE: {
    id: 'VIYAR_BELVISO_JPULL_CASHMERE',
    name: 'BelViso MDF Uchwyt Frezowany J-Pull Kaszmir',
    brand: 'BelViso / ViyarFronts',
    hexColor: '#C7BDB3',
    hasWoodGrain: false,
    viyarCategory: 'MDF_MILLED_FRONT',
    frontMillingProfile: 'BELVISO_JPULL',
  },
  VIYAR_BELVISO_FRAME_ANTHRACITE: {
    id: 'VIYAR_BELVISO_FRAME_ANTHRACITE',
    name: 'BelViso MDF Ramiak Shaker Antracyt',
    brand: 'BelViso / ViyarFronts',
    hexColor: '#353942',
    hasWoodGrain: false,
    viyarCategory: 'MDF_MILLED_FRONT',
    frontMillingProfile: 'BELVISO_SHAKER_FRAME',
  },
  VIYAR_FENIX_NTM_BLACK: {
    id: 'VIYAR_FENIX_NTM_BLACK',
    name: 'Fenix NTM 0720 Nero Ingo',
    brand: 'Arpa Fenix (Viyar.pl)',
    hexColor: '#181A1F',
    hasWoodGrain: false,
    viyarCategory: 'COMPACT_FENIX',
    frontMillingProfile: 'FLAT',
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

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(normalized, 16);
  if (Number.isNaN(num)) {
    return { r: 210, g: 212, b: 216 };
  }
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
    const waveY =
      Math.sin(ny * Math.PI * 2 * 1.0 + p1) * 6.5 +
      Math.sin(ny * Math.PI * 2 * 3.0 + p2) * 2.2;

    for (let x = 0; x < size; x++) {
      let wx = x + waveY;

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

      const ringSharp = Math.pow(Math.abs(ringField), 1.65) * (ringField < 0 ? -1 : 1);
      const finePore = (rand() - 0.5) * 9 * (y % 7 === 0 ? 1.5 : 0.7);

      const delta = ringSharp * 26 * contrast + finePore - knotDarken;

      const idx = (y * size + x) * 4;
      data[idx] = clampByte(base.r + delta * 1.05);
      data[idx + 1] = clampByte(base.g + delta * 0.88);
      data[idx + 2] = clampByte(base.b + delta * 0.68);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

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

function createMicroTextureCanvas(
  baseHex: string,
  seed: number,
  speckle: number
): HTMLCanvasElement {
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
  private customDecorsMap = new Map<string, MaterialDecorSpec>();

  public readonly edgeLineDefault: THREE.LineBasicMaterial;
  public readonly edgeLineSelected: THREE.LineBasicMaterial;
  public readonly edgeLineCollision: THREE.LineBasicMaterial;
  public readonly edgeLineGhost: THREE.LineBasicMaterial;

  public readonly aluminiumMaterial: THREE.MeshStandardMaterial;
  public readonly chromeRodMaterial: THREE.MeshStandardMaterial;
  public readonly darkSteelMaterial: THREE.MeshStandardMaterial;
  public readonly golaProfileMaterial: THREE.MeshStandardMaterial;
  public readonly applianceGlassMaterial: THREE.MeshStandardMaterial;
  public readonly applianceWhiteMaterial: THREE.MeshStandardMaterial;
  public readonly windowGlassMaterial: THREE.MeshStandardMaterial;
  public readonly plumbingPipeMaterial: THREE.MeshStandardMaterial;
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
    this.applianceWhiteMaterial = new THREE.MeshStandardMaterial({
      color: 0xe9edf2,
      metalness: 0.08,
      roughness: 0.32,
      envMapIntensity: 0.85,
    });
    this.windowGlassMaterial = new THREE.MeshStandardMaterial({
      color: 0x93b4d8,
      metalness: 0.18,
      roughness: 0.08,
      transparent: true,
      opacity: 0.34,
      envMapIntensity: 1.4,
      depthWrite: false,
    });
    this.plumbingPipeMaterial = new THREE.MeshStandardMaterial({
      color: 0x3b4250,
      metalness: 0.15,
      roughness: 0.68,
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

  public syncCustomDecors(customDecors?: MaterialDecorSpec[]): void {
    this.customDecorsMap.clear();
    if (!customDecors) return;
    for (const d of customDecors) {
      if (d && d.id) {
        this.customDecorsMap.set(d.id, d);
      }
    }
  }

  public resolveDecorSpec(decorId: DecorId): MaterialDecorSpec {
    const custom = this.customDecorsMap.get(decorId);
    if (custom) return custom;
    const builtin = (VIEWPORT_DECOR_SPECS as Record<string, MaterialDecorSpec | undefined>)[
      decorId
    ];
    return builtin ?? VIEWPORT_DECOR_SPECS.WHITE_ALPINE;
  }

  private getOrCreateCanvas(
    spec: MaterialDecorSpec,
    grainMode: GrainMode
  ): HTMLCanvasElement | null {
    if (spec.isReflective || spec.isGlass) {
      return null;
    }

    if (spec.id === 'HDF_RAW' || spec.viyarCategory === 'HDF_BOARD') {
      const key = `HDF_${spec.hexColor}`;
      let c = this.baseCanvases.get(key);
      if (!c) {
        c = createMicroTextureCanvas(spec.hexColor, 777, 22);
        this.baseCanvases.set(key, c);
      }
      return c;
    }

    if (!spec.hasWoodGrain || grainMode === 'NONE') {
      const key = `MATTE_${spec.id}_${spec.hexColor}`;
      let c = this.baseCanvases.get(key);
      if (!c) {
        c = createMicroTextureCanvas(spec.hexColor, hashString(spec.id), 6);
        this.baseCanvases.set(key, c);
      }
      return c;
    }

    const key = `WOOD_${spec.id}_${spec.hexColor}`;
    let c = this.baseCanvases.get(key);
    if (!c) {
      const idUpper = spec.id.toUpperCase();
      const seed =
        spec.id === 'OAK_ARTISAN'
          ? 1042
          : spec.id === 'OAK_HALIFAX' || idUpper.includes('H1180')
            ? 2089
            : spec.id === 'WALNUT_WARM'
              ? 3191
              : (hashString(spec.id) % 9000) + 1100;
      const contrast =
        idUpper.includes('HALIFAX') || idUpper.includes('H1180') || idUpper.includes('K003')
          ? 1.24
          : idUpper.includes('WALNUT')
            ? 0.92
            : 1.06;
      const hasKnots = !idUpper.includes('WALNUT');
      c = createWoodCanvas(spec.hexColor, seed, contrast, hasKnots);
      this.baseCanvases.set(key, c);
    }
    return c;
  }

  /**
   * Returns a cached PBR material for the given DecorId and GrainMode,
   * supporting built-in V1/Viyar decors AND user-created custom Viyar boards/fronts.
   */
  public getBoardMaterial(
    decorId: DecorId,
    grainMode: GrainMode = 'LENGTH',
    options?: { ghost?: boolean; uvOffsetY?: number; darkenFactor?: number }
  ): THREE.MeshStandardMaterial {
    const spec = this.resolveDecorSpec(decorId);
    const ghost = Boolean(options?.ghost);
    const uvOffsetKey = options?.uvOffsetY !== undefined ? options.uvOffsetY.toFixed(2) : '0';
    const darkKey = options?.darkenFactor !== undefined ? options.darkenFactor.toFixed(2) : '1';
    const key = `${spec.id}__${spec.hexColor}__${spec.hasWoodGrain ? 'W' : 'M'}__${grainMode}__${ghost ? 'ghost' : 'solid'}__${uvOffsetKey}__${darkKey}`;

    const existing = this.materials.get(key) as THREE.MeshStandardMaterial | undefined;
    if (existing) return existing;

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
    } else if (spec.isGlass || spec.viyarCategory === 'GLASS_MIRROR') {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.hexColor),
        metalness: 0.14,
        roughness: 0.07,
        envMapIntensity: 1.45,
        transparent: ghost,
        opacity: ghost ? 0.18 : 1,
      });
    } else {
      const canvas = this.getOrCreateCanvas(spec, grainMode);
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
        spec.id === 'HDF_RAW' || spec.viyarCategory === 'HDF_BOARD'
          ? 0.86
          : spec.viyarCategory === 'COMPACT_FENIX'
            ? 0.76
            : spec.viyarCategory === 'ACRYLIC_AGT_FRONT'
              ? 0.36
              : spec.hasWoodGrain
                ? 0.54
                : 0.56;

      const tint =
        options?.darkenFactor !== undefined
          ? new THREE.Color(options.darkenFactor, options.darkenFactor, options.darkenFactor)
          : tex
            ? new THREE.Color(0xffffff)
            : new THREE.Color(spec.hexColor);

      if (!tex && options?.darkenFactor !== undefined) {
        tint.copy(new THREE.Color(spec.hexColor)).multiplyScalar(options.darkenFactor);
      }

      mat = new THREE.MeshStandardMaterial({
        map: tex ?? null,
        color: tint,
        roughness,
        metalness: 0.04,
        envMapIntensity: spec.viyarCategory === 'ACRYLIC_AGT_FRONT' ? 0.75 : 0.45,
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
    this.customDecorsMap.clear();

    this.edgeLineDefault.dispose();
    this.edgeLineSelected.dispose();
    this.edgeLineCollision.dispose();
    this.edgeLineGhost.dispose();
    this.aluminiumMaterial.dispose();
    this.chromeRodMaterial.dispose();
    this.darkSteelMaterial.dispose();
    this.golaProfileMaterial.dispose();
    this.applianceGlassMaterial.dispose();
    this.applianceWhiteMaterial.dispose();
    this.windowGlassMaterial.dispose();
    this.plumbingPipeMaterial.dispose();
    this.countertopMaterial.dispose();
    this.collisionOverlayMaterial.dispose();
    this.roofPlaneMaterial.dispose();
    this.wallMaterial.dispose();
    this.floorMaterial.dispose();
  }
}
