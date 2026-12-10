import {
  AtticBlueprintLines,
  CabinetModule,
  EngineeringWarning,
  RoomFixture,
  RoomFixtureKind,
  StolarzProject,
} from '../types/domain';
import { round1 } from './partBuilder';

export const MIN_WASHER_VIBRATION_CLEARANCE_MM = 15;

interface FixtureTemplateSpec {
  codePrefix: string;
  name: string;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  yMm: number;
  clearanceMm: number;
  doorSwingMm?: number;
}

const FIXTURE_TEMPLATES: Record<RoomFixtureKind, FixtureTemplateSpec> = {
  FRIDGE_FREESTANDING: {
    codePrefix: 'AGD-LOD',
    name: 'Lodówka wolnostojąca',
    widthMm: 600,
    heightMm: 1850,
    depthMm: 650,
    yMm: 0,
    clearanceMm: 25,
    doorSwingMm: 600,
  },
  WASHING_MACHINE: {
    codePrefix: 'AGD-PR',
    name: 'Pralka automatyczna 60',
    widthMm: 600,
    heightMm: 850,
    depthMm: 600,
    yMm: 0,
    clearanceMm: 15,
    doorSwingMm: 520,
  },
  TUMBLE_DRYER: {
    codePrefix: 'AGD-SUS',
    name: 'Suszarka bębnowa 60',
    widthMm: 600,
    heightMm: 850,
    depthMm: 600,
    yMm: 0,
    clearanceMm: 15,
    doorSwingMm: 520,
  },
  TV_SCREEN: {
    codePrefix: 'RTV-TV',
    name: 'Telewizor 65" OLED',
    widthMm: 1450,
    heightMm: 840,
    depthMm: 65,
    yMm: 1050,
    clearanceMm: 20,
  },
  DISHWASHER_STANDALONE: {
    codePrefix: 'AGD-ZM',
    name: 'Zmywarka wolnostojąca 60',
    widthMm: 600,
    heightMm: 850,
    depthMm: 600,
    yMm: 0,
    clearanceMm: 5,
    doorSwingMm: 620,
  },
  RANGE_COOKER_HOOD: {
    codePrefix: 'AGD-KUCH',
    name: 'Kuchenka z płytą i okapem',
    widthMm: 600,
    heightMm: 850,
    depthMm: 600,
    yMm: 0,
    clearanceMm: 5,
    doorSwingMm: 480,
  },
  WINDOW_SILL: {
    codePrefix: 'OKN',
    name: 'Okno z parapetem O1',
    widthMm: 1400,
    heightMm: 1400,
    depthMm: 200,
    yMm: 900,
    clearanceMm: 0,
    doorSwingMm: 650,
  },
  ROOM_DOOR: {
    codePrefix: 'DRZ',
    name: 'Drzwi pokojowe 80',
    widthMm: 800,
    heightMm: 2050,
    depthMm: 100,
    yMm: 0,
    clearanceMm: 0,
    doorSwingMm: 800,
  },
  PLUMBING_STACK: {
    codePrefix: 'PION',
    name: 'Pion kanalizacyjny 20×20',
    widthMm: 200,
    heightMm: 2600,
    depthMm: 200,
    yMm: 0,
    clearanceMm: 10,
  },
  RADIATOR: {
    codePrefix: 'GRZ',
    name: 'Grzejnik ścienny płytowy',
    widthMm: 900,
    heightMm: 600,
    depthMm: 120,
    yMm: 150,
    clearanceMm: 50,
  },
};

function generateUniqueFixtureCode(
  prefix: string,
  existingFixtures: RoomFixture[]
): string {
  const used = new Set(existingFixtures.map((f) => f.code.toUpperCase()));
  let idx = 1;
  while (used.has(`${prefix}${idx}`.toUpperCase())) {
    idx += 1;
  }
  return `${prefix}${idx}`;
}

/**
 * Creates a real-world dimensioned Polish appliance / RTV / architectural obstacle fixture.
 */
export function createDefaultFixture(
  kind: RoomFixtureKind,
  existingFixtures: RoomFixture[] = []
): RoomFixture {
  const tpl = FIXTURE_TEMPLATES[kind];
  const code = generateUniqueFixtureCode(tpl.codePrefix, existingFixtures);
  const id = `fix-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const sameElevationPeers = existingFixtures.filter(
    (f) => f.rotationDeg === 0 && Math.abs(f.yMm - tpl.yMm) < 300
  );
  const nextXMm =
    sameElevationPeers.length > 0
      ? Math.max(
          ...sameElevationPeers.map(
            (f) => f.xMm + f.widthMm + Math.max(0, f.clearanceMm)
          )
        )
      : 0;

  return {
    id,
    code,
    name: tpl.name,
    kind,
    xMm: round1(nextXMm),
    yMm: tpl.yMm,
    zMm: 0,
    rotationDeg: 0,
    widthMm: tpl.widthMm,
    heightMm: tpl.heightMm,
    depthMm: tpl.depthMm,
    clearanceMm: tpl.clearanceMm,
    doorSwingMm: tpl.doorSwingMm,
  };
}

/**
 * Solves attic roof geometry (`kneeWallHeightMm`, `slopeRunMm`, `slopeAngleDeg`)
 * by exact linear interpolation through two blueprint contour lines
 * (typically `LINIA H=140cm` at `d1` and `LINIA H=220cm` at `d2` from the knee wall).
 */
export function solveAtticSlopeFromBlueprintLines(
  lines: AtticBlueprintLines,
  ceilingHeightMm: number
): {
  kneeWallHeightMm: number;
  slopeRunMm: number;
  slopeAngleDeg: number;
} {
  const safeCeiling = Math.max(1800, ceilingHeightMm);

  const p1 = {
    d: Math.max(0, lines.line1DistanceFromWallMm),
    h: Math.max(100, lines.line1HeightMm),
  };
  const p2 = {
    d: Math.max(0, lines.line2DistanceFromWallMm),
    h: Math.max(100, lines.line2HeightMm),
  };

  const [lowPt, highPt] = p1.d <= p2.d ? [p1, p2] : [p2, p1];
  const deltaD = highPt.d - lowPt.d;
  const deltaH = highPt.h - lowPt.h;

  if (deltaD < 1 || deltaH <= 1) {
    return {
      kneeWallHeightMm: round1(Math.min(safeCeiling - 200, lowPt.h)),
      slopeRunMm: round1(Math.max(300, highPt.d)),
      slopeAngleDeg: 35,
    };
  }

  const tanAlpha = deltaH / deltaD;
  const hasExplicitKneeOverride =
    typeof lines.kneeWallOverrideMm === 'number' &&
    Number.isFinite(lines.kneeWallOverrideMm) &&
    lines.kneeWallOverrideMm >= 0 &&
    lines.kneeWallOverrideMm < safeCeiling - 50;

  const rawKneeHeight = hasExplicitKneeOverride
    ? lines.kneeWallOverrideMm!
    : lowPt.h - tanAlpha * lowPt.d;
  const kneeWallHeightMm = round1(
    Math.max(0, Math.min(safeCeiling - 100, rawKneeHeight))
  );

  // Horizontal run from knee wall (x = 0) until sloped plane reaches `safeCeiling`
  const rawSlopeRun =
    rawKneeHeight >= 0
      ? (safeCeiling - kneeWallHeightMm) / tanAlpha
      : lowPt.d + (safeCeiling - lowPt.h) / tanAlpha;

  const slopeRunMm = round1(Math.max(100, rawSlopeRun));
  const slopeAngleDeg = round1((Math.atan2(deltaH, deltaD) * 180) / Math.PI);

  return {
    kneeWallHeightMm,
    slopeRunMm,
    slopeAngleDeg,
  };
}

export interface Aabb3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

function getModuleTotalHeightMm(mod: CabinetModule): number {
  if (mod.zone === 'KITCHEN') {
    const isStanding = (mod.yMm || 0) <= 10 && !mod.kind.startsWith('WALL_');
    const plinth = isStanding ? Math.max(0, mod.trims?.plinthHeightMm ?? 0) : 0;
    return plinth + mod.heightMm;
  }
  return mod.heightMm;
}

function transformLocalBoxToWorldAabb(
  originX: number,
  originY: number,
  originZ: number,
  rotationDeg: number,
  widthMm: number,
  depthMm: number,
  lx0: number,
  lx1: number,
  ly0: number,
  ly1: number,
  lz0: number,
  lz1: number
): Aabb3D {
  let rotOriginX = originX;
  let rotOriginZ = originZ;
  let rotYRad = 0;

  if (rotationDeg === 90) {
    rotOriginX = originX;
    rotOriginZ = originZ + widthMm;
    rotYRad = Math.PI / 2;
  } else if (rotationDeg === -90) {
    rotOriginX = originX + depthMm;
    rotOriginZ = originZ;
    rotYRad = -Math.PI / 2;
  } else if (rotationDeg === 180) {
    rotOriginX = originX + widthMm;
    rotOriginZ = originZ + depthMm;
    rotYRad = Math.PI;
  }

  const cos = Math.cos(rotYRad);
  const sin = Math.sin(rotYRad);

  const corners = [
    [lx0, lz0],
    [lx1, lz0],
    [lx0, lz1],
    [lx1, lz1],
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const [lx, lz] of corners) {
    const wx = rotOriginX + lx * cos + lz * sin;
    const wz = rotOriginZ - lx * sin + lz * cos;
    if (wx < minX) minX = wx;
    if (wx > maxX) maxX = wx;
    if (wz < minZ) minZ = wz;
    if (wz > maxZ) maxZ = wz;
  }

  return {
    minX: round1(minX),
    maxX: round1(maxX),
    minY: round1(originY + ly0),
    maxY: round1(originY + ly1),
    minZ: round1(minZ),
    maxZ: round1(maxZ),
  };
}

export function getModuleWorldAabbs(mod: CabinetModule): Aabb3D[] {
  const totalH = getModuleTotalHeightMm(mod);
  const armA = transformLocalBoxToWorldAabb(
    mod.xMm,
    mod.yMm,
    mod.zMm,
    mod.rotationDeg,
    mod.widthMm,
    mod.depthMm,
    0,
    mod.widthMm,
    0,
    totalH,
    0,
    mod.depthMm
  );

  if (mod.kind === 'BASE_CORNER_L') {
    const w2 = Math.max(mod.depthMm + 150, mod.secondaryWidthMm ?? 900);
    const armB = transformLocalBoxToWorldAabb(
      mod.xMm,
      mod.yMm,
      mod.zMm,
      mod.rotationDeg,
      mod.widthMm,
      mod.depthMm,
      Math.max(0, mod.widthMm - mod.depthMm),
      mod.widthMm,
      0,
      totalH,
      0,
      w2
    );
    return [armA, armB];
  }

  return [armA];
}

export function getFixtureWorldAabb(fix: RoomFixture): Aabb3D {
  return transformLocalBoxToWorldAabb(
    fix.xMm,
    fix.yMm,
    fix.zMm,
    fix.rotationDeg,
    fix.widthMm,
    fix.depthMm,
    0,
    fix.widthMm,
    0,
    fix.heightMm,
    0,
    fix.depthMm
  );
}

function getBoxOverlap1D(
  minA: number,
  maxA: number,
  minB: number,
  maxB: number
): number {
  return Math.min(maxA, maxB) - Math.max(minA, minB);
}

function getBoxClearGap1D(
  minA: number,
  maxA: number,
  minB: number,
  maxB: number
): number {
  return Math.max(0, Math.max(minA - maxB, minB - maxA));
}

function getDoorOrWindowInwardZoneAabb(
  fix: RoomFixture,
  fixBox: Aabb3D,
  project: StolarzProject,
  projectionDepthMm: number
): Aabb3D {
  const isRotatedY = fix.rotationDeg === 90 || fix.rotationDeg === -90;
  if (!isRotatedY) {
    const onBackWall = (fixBox.minZ + fixBox.maxZ) / 2 <= project.roomDepthMm / 2;
    return {
      minX: fixBox.minX,
      maxX: fixBox.maxX,
      minY: fixBox.minY,
      maxY: fixBox.maxY,
      minZ: onBackWall ? fixBox.minZ : fixBox.minZ - projectionDepthMm,
      maxZ: onBackWall ? fixBox.maxZ + projectionDepthMm : fixBox.maxZ,
    };
  }

  const onLeftWall = (fixBox.minX + fixBox.maxX) / 2 <= project.roomWidthMm / 2;
  return {
    minX: onLeftWall ? fixBox.minX : fixBox.minX - projectionDepthMm,
    maxX: onLeftWall ? fixBox.maxX + projectionDepthMm : fixBox.maxX,
    minY: fixBox.minY,
    maxY: fixBox.maxY,
    minZ: fixBox.minZ,
    maxZ: fixBox.maxZ,
  };
}

/**
 * Evaluates 3D collisions and architectural clearances between `project.modules` and `project.fixtures`:
 * - `FIXTURE_COLLISION`: 3D AABB intersection (> 2mm) or cabinet inside `ROOM_DOOR` swing arc
 * - `WASHER_CLEARANCE_LOW`: Washing machine enclosed/adjacent with vibration clearance < 15 mm
 * - `WINDOW_BLOCKED`: Tall/wall cabinet rising above window sill directly across `WINDOW_SILL` daylight zone
 */
export function collectFixtureAndRoomCollisionWarnings(
  project: StolarzProject
): EngineeringWarning[] {
  const fixtures = project.fixtures ?? [];
  if (fixtures.length === 0) return [];

  const warnings: EngineeringWarning[] = [];
  let seq = 0;

  for (const fix of fixtures) {
    const fixBox = getFixtureWorldAabb(fix);

    // Standalone check if user configured washing machine clearance below 15mm while enclosed or standalone
    let washerFlaggedWithModule = false;

    for (const mod of project.modules) {
      const modBoxes = getModuleWorldAabbs(mod);
      let collidedWithThisModule = false;

      // 1. Direct 3D AABB physical overlap check (`FIXTURE_COLLISION` — except `WINDOW_SILL` which reports dedicated `WINDOW_BLOCKED`)
      if (fix.kind !== 'WINDOW_SILL') {
        for (const mBox of modBoxes) {
          const ovX = getBoxOverlap1D(mBox.minX, mBox.maxX, fixBox.minX, fixBox.maxX);
          const ovY = getBoxOverlap1D(mBox.minY, mBox.maxY, fixBox.minY, fixBox.maxY);
          const ovZ = getBoxOverlap1D(mBox.minZ, mBox.maxZ, fixBox.minZ, fixBox.maxZ);

          if (ovX > 2 && ovY > 2 && ovZ > 2) {
            collidedWithThisModule = true;
            seq += 1;
            warnings.push({
              id: `fix-col-${seq}`,
              severity: 'ERROR',
              moduleId: mod.id,
              moduleCode: mod.code,
              fixtureId: fix.id,
              fixtureCode: fix.code,
              code: 'FIXTURE_COLLISION',
              title: `Kolizja szafki ${mod.code} z obiektem ${fix.code} (${fix.name})`,
              message: `Bryła modułu "${mod.name}" przenika się z obiektem "${fix.name}" o ${round1(Math.min(ovX, ovZ))} mm w rzucie poziomym.`,
              recommendation:
                'Przesuń szafkę myszką w widoku 3D / Rzut 2D (przyciąganie uwzględni bezpieczny dystans) lub skoryguj jej szerokość.',
            });
            break;
          }
        }
      }

      // 1b. Room Door swing-zone obstruction check (`FIXTURE_COLLISION`)
      if (
        !collidedWithThisModule &&
        fix.kind === 'ROOM_DOOR' &&
        (fix.doorSwingMm ?? 0) > 50
      ) {
        const swingBox = getDoorOrWindowInwardZoneAabb(
          fix,
          fixBox,
          project,
          fix.doorSwingMm!
        );
        for (const mBox of modBoxes) {
          const ovX = getBoxOverlap1D(mBox.minX, mBox.maxX, swingBox.minX, swingBox.maxX);
          const ovY = getBoxOverlap1D(mBox.minY, mBox.maxY, swingBox.minY, swingBox.maxY);
          const ovZ = getBoxOverlap1D(mBox.minZ, mBox.maxZ, swingBox.minZ, swingBox.maxZ);
          if (ovX > 15 && ovY > 15 && ovZ > 15) {
            collidedWithThisModule = true;
            seq += 1;
            warnings.push({
              id: `fix-door-swing-${seq}`,
              severity: 'WARNING',
              moduleId: mod.id,
              moduleCode: mod.code,
              fixtureId: fix.id,
              fixtureCode: fix.code,
              code: 'FIXTURE_COLLISION',
              title: `Szafka ${mod.code} blokuje strefę otwierania drzwi ${fix.code}`,
              message: `Moduł "${mod.name}" wchodzi w promień otwierania skrzydła drzwiowego (${fix.doorSwingMm} mm).`,
              recommendation:
                'Odsadź zabudowę poza promień otwierania drzwi lub zmień kierunek otwierania drzwi.',
            });
            break;
          }
        }
      }

      // 2. Washing-machine spin vibration gap check (`WASHER_CLEARANCE_LOW` < 15 mm)
      if (!collidedWithThisModule && fix.kind === 'WASHING_MACHINE') {
        const requiredGap = Math.max(
          MIN_WASHER_VIBRATION_CLEARANCE_MM,
          fix.clearanceMm || 0
        );

        for (const mBox of modBoxes) {
          const ovY = getBoxOverlap1D(mBox.minY, mBox.maxY, fixBox.minY, fixBox.maxY);
          const ovZ = getBoxOverlap1D(mBox.minZ, mBox.maxZ, fixBox.minZ, fixBox.maxZ);
          const ovX = getBoxOverlap1D(mBox.minX, mBox.maxX, fixBox.minX, fixBox.maxX);

          const gapX = getBoxClearGap1D(mBox.minX, mBox.maxX, fixBox.minX, fixBox.maxX);
          const gapZ = getBoxClearGap1D(mBox.minZ, mBox.maxZ, fixBox.minZ, fixBox.maxZ);

          // Adjacent side-by-side along X or along Z
          const sideGapAlongX = ovY > 20 && ovZ > 50 ? gapX : Infinity;
          const sideGapAlongZ = ovY > 20 && ovX > 50 ? gapZ : Infinity;
          const minLateralGap = Math.min(sideGapAlongX, sideGapAlongZ);

          if (
            minLateralGap < requiredGap ||
            (minLateralGap <= 30 && fix.clearanceMm < MIN_WASHER_VIBRATION_CLEARANCE_MM)
          ) {
            washerFlaggedWithModule = true;
            const reportedGap = round1(
              Math.min(minLateralGap, fix.clearanceMm)
            );
            seq += 1;
            warnings.push({
              id: `washer-gap-${seq}`,
              severity: 'WARNING',
              moduleId: mod.id,
              moduleCode: mod.code,
              fixtureId: fix.id,
              fixtureCode: fix.code,
              code: 'WASHER_CLEARANCE_LOW',
              title: `Zbyt mały luz wibracyjny pralki ${fix.code} przy szafce ${mod.code}`,
              message: `Odstęp między pralką "${fix.name}" a korpusem "${mod.name}" wynosi ${reportedGap} mm (wymagane min. ${MIN_WASHER_VIBRATION_CLEARANCE_MM} mm luzu na wirowanie).`,
              recommendation: `Odsadź bok szafki o min. ${MIN_WASHER_VIBRATION_CLEARANCE_MM} mm od pralki i zamknij szczelinę blendą z uszczelką elastyczną.`,
            });
            break;
          }
        }
      }

      // 3. Tall / Wall Cabinets Blocking Window Light (`WINDOW_BLOCKED`)
      if (!collidedWithThisModule && fix.kind === 'WINDOW_SILL') {
        const daylightZone = getDoorOrWindowInwardZoneAabb(
          fix,
          fixBox,
          project,
          Math.max(480, fix.doorSwingMm ?? 650)
        );

        for (const mBox of modBoxes) {
          // Base cabinets <= sill height (+25mm tolerance) sit cleanly beneath the window sill;
          // WALL_MEZZANINE or wall units mounted cleanly above the window lintel (`minY >= fixBox.maxY - 25`,
          // or ceiling mezzanine bridge spanning above upper sash) do not block window light.
          const risesAboveWindowSill = mBox.maxY > fixBox.minY + 25;
          const belowWindowTop =
            mod.kind === 'WALL_MEZZANINE'
              ? mBox.minY < fixBox.maxY - 160
              : mBox.minY < fixBox.maxY - 25;

          if (risesAboveWindowSill && belowWindowTop) {
            const ovX = getBoxOverlap1D(
              mBox.minX,
              mBox.maxX,
              daylightZone.minX,
              daylightZone.maxX
            );
            const ovZ = getBoxOverlap1D(
              mBox.minZ,
              mBox.maxZ,
              daylightZone.minZ,
              daylightZone.maxZ
            );

            if (ovX > 25 && ovZ > 25) {
              seq += 1;
              warnings.push({
                id: `win-block-${seq}`,
                severity: 'WARNING',
                moduleId: mod.id,
                moduleCode: mod.code,
                fixtureId: fix.id,
                fixtureCode: fix.code,
                code: 'WINDOW_BLOCKED',
                title: `Zabudowa wysoka ${mod.code} przesłania światło okna ${fix.code}`,
                message: `Moduł "${mod.name}" (wys. górna ${mBox.maxY} mm) wchodzi w światło okna "${fix.name}" (parapet na wys. ${fix.yMm} mm) na szerokości ${round1(Math.max(ovX, ovZ))} mm.`,
                recommendation:
                  'Zastąp wysoki słupek / szafkę górną niską szafką podokienną poniżej poziomu parapetu lub przesuń moduł poza ościeże okna.',
              });
              break;
            }
          }
        }
      }
    }

    // If user explicitly lowered washing machine clearanceMm < 15mm even without an adjacent cabinet yet
    if (
      fix.kind === 'WASHING_MACHINE' &&
      !washerFlaggedWithModule &&
      fix.clearanceMm < MIN_WASHER_VIBRATION_CLEARANCE_MM
    ) {
      seq += 1;
      warnings.push({
        id: `washer-cfg-${seq}`,
        severity: 'WARNING',
        fixtureId: fix.id,
        fixtureCode: fix.code,
        code: 'WASHER_CLEARANCE_LOW',
        title: `Luz wibracyjny pralki ${fix.code} poniżej 15 mm`,
        message: `W parametrach pralki "${fix.name}" ustawiono luz boczny ${fix.clearanceMm} mm (< ${MIN_WASHER_VIBRATION_CLEARANCE_MM} mm).`,
        recommendation: `Zwiększ parametr luzu montażowego pralki do min. ${MIN_WASHER_VIBRATION_CLEARANCE_MM}–20 mm przed zabudową pod blatem.`,
      });
    }
  }

  return warnings;
}
