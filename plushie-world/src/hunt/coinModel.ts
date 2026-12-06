import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAYER_HEIGHT } from '../player/PlayerController.ts';
import { PRICE_BOXES } from '../world/layout.ts';

/** Half the plushie's height. */
export const COIN_DIAMETER = PLAYER_HEIGHT / 2;
const RADIUS = COIN_DIAMETER / 2;
const THICKNESS = 0.116;
const HALF_THICKNESS = THICKNESS / 2;
const SEGMENTS = 40;
/** Medallion disc nestled inside the raised 3D rim, with clear separation from the inner floor to avoid z-fighting. */
const FACE_RADIUS = RADIUS * 0.785;
const FACE_Z = HALF_THICKNESS * 0.68;
const FACE_PIXELS = 512;

export interface MapCoinVariant {
  id: number;
  symbol: string;
  name: string;
  accent: string;
  glyph: string;
}

const CRYPTO_STYLE: Readonly<Record<string, { accent: string; glyph: string }>> = {
  BTC: { accent: '#f7931a', glyph: '₿' },
  XRP: { accent: '#23292f', glyph: 'XRP' },
  TRX: { accent: '#eb0029', glyph: 'TRX' },
  SOL: { accent: '#8c45ff', glyph: 'SOL' },
  LINK: { accent: '#2a5ada', glyph: 'LINK' },
  HYPE: { accent: '#0ea88d', glyph: 'HYPE' },
  BNB: { accent: '#e8ad0c', glyph: 'BNB' },
  ADA: { accent: '#0b45c7', glyph: 'ADA' },
  DOGE: { accent: '#c2a029', glyph: 'Ð' },
  ETH: { accent: '#627eea', glyph: 'Ξ' },
};

/** The cryptos present on the map, available to appear randomly on collectible coins. */
export const MAP_COIN_VARIANTS: readonly MapCoinVariant[] = PRICE_BOXES.map(({ id, symbol, name, color }) => {
  const style = CRYPTO_STYLE[symbol];
  return {
    id,
    symbol,
    name,
    accent: style?.accent ?? `#${color.toString(16).padStart(6, '0')}`,
    glyph: style?.glyph ?? symbol,
  };
});

export interface CoinFaceVariant {
  variant: MapCoinVariant;
  material: THREE.MeshStandardMaterial;
  setLogo(image: CanvasImageSource): void;
  dispose(): void;
}

export interface CoinAssets {
  bodyGeometry: THREE.BufferGeometry;
  faceGeometry: THREE.BufferGeometry;
  bodyMaterial: THREE.MeshStandardMaterial;
  dropBodyMaterial: THREE.MeshStandardMaterial;
  faces: readonly CoinFaceVariant[];
  dispose(): void;
}

/**
 * Builds the shared sculpted 3D coin geometries, metallic gold materials, and one refined
 * crypto-medallion face material per crypto present on the map.
 */
export function createCoinAssets(): CoinAssets {
  const bodyGeometry = createCoinBodyGeometry();
  const faceGeometry = createCoinFaceGeometry();
  const hasDom = typeof document !== 'undefined';

  const envMap = hasDom ? createCoinEnvMap() : null;
  const rimTextures = hasDom ? createCoinRimTextures() : null;

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd24a,
    emissive: 0xc97b04,
    emissiveIntensity: 0.18,
    metalness: envMap ? 0.72 : 0.25,
    roughness: 0.24,
    envMap,
    envMapIntensity: 1.25,
    map: rimTextures?.colorMap ?? null,
    bumpMap: rimTextures?.bumpMap ?? null,
    bumpScale: 0.02,
  });

  const dropBodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffe26a,
    emissive: 0xf5a60a,
    emissiveIntensity: 0.28,
    metalness: envMap ? 0.68 : 0.22,
    roughness: 0.2,
    envMap,
    envMapIntensity: 1.35,
    map: rimTextures?.colorMap ?? null,
    bumpMap: rimTextures?.bumpMap ?? null,
    bumpScale: 0.02,
  });

  const faces = MAP_COIN_VARIANTS.map((variant) => createCoinFaceVariant(variant, envMap, hasDom));

  return {
    bodyGeometry,
    faceGeometry,
    bodyMaterial,
    dropBodyMaterial,
    faces,
    dispose() {
      bodyGeometry.dispose();
      faceGeometry.dispose();
      bodyMaterial.dispose();
      dropBodyMaterial.dispose();
      envMap?.dispose();
      rimTextures?.colorMap.dispose();
      rimTextures?.bumpMap.dispose();
      for (const face of faces) face.dispose();
    },
  };
}

/**
 * Sculpted minted-coin silhouette: recessed face floor, angled inner chamfer, raised beveled rim crown,
 * polished outer chamfer, and reeded cylindrical edge, oriented with faces along +Z and -Z.
 */
export function createCoinBodyGeometry(): THREE.BufferGeometry {
  const r = RADIUS;
  const h = HALF_THICKNESS;
  // Ordered from -Y to +Y so LatheGeometry normals face outward; indices 7..8 form the outer reeded band (v in [7/15, 8/15]).
  const profile = [
    new THREE.Vector2(0.001, -0.56 * h),
    new THREE.Vector2(0.76 * r, -0.56 * h),
    new THREE.Vector2(0.78 * r, -0.62 * h),
    new THREE.Vector2(0.82 * r, -0.95 * h),
    new THREE.Vector2(0.845 * r, -1.0 * h),
    new THREE.Vector2(0.935 * r, -1.0 * h),
    new THREE.Vector2(0.97 * r, -0.92 * h),
    new THREE.Vector2(1.0 * r, -0.72 * h),
    new THREE.Vector2(1.0 * r, 0.72 * h),
    new THREE.Vector2(0.97 * r, 0.92 * h),
    new THREE.Vector2(0.935 * r, 1.0 * h),
    new THREE.Vector2(0.845 * r, 1.0 * h),
    new THREE.Vector2(0.82 * r, 0.95 * h),
    new THREE.Vector2(0.78 * r, 0.62 * h),
    new THREE.Vector2(0.76 * r, 0.56 * h),
    new THREE.Vector2(0.001, 0.56 * h),
  ];
  const geometry = new THREE.LatheGeometry(profile, SEGMENTS);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Front (+Z) and back (-Z) recessed medallion discs merged into one geometry; the back disc is rotated
 * around Y so the crypto logo reads upright and unmirrored from both sides.
 */
export function createCoinFaceGeometry(): THREE.BufferGeometry {
  const front = new THREE.CircleGeometry(FACE_RADIUS, SEGMENTS);
  front.translate(0, 0, FACE_Z);

  const back = new THREE.CircleGeometry(FACE_RADIUS, SEGMENTS);
  back.rotateY(Math.PI);
  back.translate(0, 0, -FACE_Z);

  const merged = mergeGeometries([front, back], false);
  front.dispose();
  back.dispose();
  if (!merged) throw new Error('Could not merge coin face geometries.');
  return merged;
}

function createCoinFaceVariant(
  variant: MapCoinVariant,
  envMap: THREE.Texture | null,
  hasDom: boolean
): CoinFaceVariant {
  if (!hasDom) {
    const material = new THREE.MeshStandardMaterial({
      color: variant.accent,
      emissive: variant.accent,
      emissiveIntensity: 0.2,
      metalness: 0.15,
      roughness: 0.35,
    });
    return {
      variant,
      material,
      setLogo: () => {},
      dispose: () => material.dispose(),
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FACE_PIXELS;
  const context = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  paintCoinFace(context, variant, null);
  texture.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.24,
    metalness: 0.18,
    roughness: 0.3,
    envMap,
    envMapIntensity: 0.65,
  });

  return {
    variant,
    material,
    setLogo(image: CanvasImageSource) {
      paintCoinFace(context, variant, image);
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

/**
 * Paints a refined collector-coin medallion face: radial brushed gold, subtle guilloché rays,
 * beaded pearl border, fine engraved rings, golden bezel, and the crypto's inlaid logo.
 */
function paintCoinFace(
  ctx: CanvasRenderingContext2D,
  variant: MapCoinVariant,
  logoImage: CanvasImageSource | null
) {
  const size = ctx.canvas.width;
  const c = size / 2;
  const r = size / 2;

  ctx.clearRect(0, 0, size, size);

  // 1. Rich radial brushed gold base with subtle ambient occlusion near the 3D raised rim.
  const baseGrad = ctx.createRadialGradient(c - r * 0.22, c - r * 0.24, r * 0.06, c, c, r);
  baseGrad.addColorStop(0, '#fff2bc');
  baseGrad.addColorStop(0.45, '#f6c53b');
  baseGrad.addColorStop(0.84, '#d99812');
  baseGrad.addColorStop(0.95, '#b67508');
  baseGrad.addColorStop(1, '#8c5504');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. Subtle sunburst guilloché shimmer rays radiating from the center.
  ctx.save();
  ctx.translate(c, c);
  const rayCount = 36;
  const rayStep = (Math.PI * 2) / rayCount;
  for (let i = 0; i < rayCount; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.94, i * rayStep, (i + 0.5) * rayStep);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 210, 0.11)' : 'rgba(130, 74, 0, 0.06)';
    ctx.fill();
  }
  ctx.restore();

  // 3. Soft recessed shadow under the raised 3D rim lip.
  const rimShadow = ctx.createRadialGradient(c, c, r * 0.86, c, c, r);
  rimShadow.addColorStop(0, 'rgba(92, 52, 0, 0)');
  rimShadow.addColorStop(0.75, 'rgba(92, 52, 0, 0.22)');
  rimShadow.addColorStop(1, 'rgba(65, 34, 0, 0.45)');
  ctx.fillStyle = rimShadow;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // 4. Sculpted beaded pearl ring around the coin perimeter.
  const beadCount = 48;
  const beadRingRadius = r * 0.885;
  const beadRadius = size * 0.0135;
  for (let i = 0; i < beadCount; i++) {
    const angle = (i / beadCount) * Math.PI * 2;
    const bx = c + Math.cos(angle) * beadRingRadius;
    const by = c + Math.sin(angle) * beadRingRadius;

    ctx.beginPath();
    ctx.arc(bx + 1.2, by + 1.4, beadRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(110, 62, 0, 0.45)';
    ctx.fill();

    const beadGrad = ctx.createRadialGradient(
      bx - beadRadius * 0.35,
      by - beadRadius * 0.35,
      beadRadius * 0.1,
      bx,
      by,
      beadRadius
    );
    beadGrad.addColorStop(0, '#fff9de');
    beadGrad.addColorStop(0.55, '#f6c844');
    beadGrad.addColorStop(1, '#ba7c0a');
    ctx.beginPath();
    ctx.arc(bx, by, beadRadius, 0, Math.PI * 2);
    ctx.fillStyle = beadGrad;
    ctx.fill();
  }

  // 5. Fine double engraved hairline rings.
  drawEngravedRing(ctx, c, r * 0.815, 2.2);
  drawEngravedRing(ctx, c, r * 0.775, 1.5);

  // 6. Central sculpted bezel framing the crypto emblem.
  const bezelOuter = r * 0.725;
  const medallionRadius = r * 0.655;

  // Soft cast shadow beneath bezel.
  ctx.save();
  ctx.beginPath();
  ctx.arc(c + 2, c + 3, bezelOuter + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(95, 52, 0, 0.32)';
  ctx.fill();
  ctx.restore();

  // Beveled golden collar around the emblem.
  const bezelGrad = ctx.createLinearGradient(c - bezelOuter, c - bezelOuter, c + bezelOuter, c + bezelOuter);
  bezelGrad.addColorStop(0, '#fff8d6');
  bezelGrad.addColorStop(0.32, '#f8cc4b');
  bezelGrad.addColorStop(0.68, '#c6830a');
  bezelGrad.addColorStop(1, '#fae082');
  ctx.beginPath();
  ctx.arc(c, c, bezelOuter, 0, Math.PI * 2);
  ctx.fillStyle = bezelGrad;
  ctx.fill();

  // Crisp inner lip between gold bezel and inlaid medallion.
  ctx.beginPath();
  ctx.arc(c, c, medallionRadius + 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(105, 58, 0, 0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 7. Inlaid circular medallion with either the official crypto logo or a refined emblem fallback.
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, medallionRadius, 0, Math.PI * 2);
  ctx.clip();

  if (logoImage) {
    // Pearlescent ivory backdrop so every dark, light, or colorful crypto logo pops day and night.
    const pearl = ctx.createRadialGradient(
      c - medallionRadius * 0.25,
      c - medallionRadius * 0.28,
      medallionRadius * 0.08,
      c,
      c,
      medallionRadius
    );
    pearl.addColorStop(0, '#ffffff');
    pearl.addColorStop(0.75, '#f6f8fb');
    pearl.addColorStop(1, '#e6ebf2');
    ctx.fillStyle = pearl;
    ctx.fillRect(c - medallionRadius, c - medallionRadius, medallionRadius * 2, medallionRadius * 2);

    // Draw official logo generously centered inside a crisp circular inlay (handles both round and square PNGs).
    const logoRadius = medallionRadius * 0.86;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, logoRadius, 0, Math.PI * 2);
    ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, logoRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImage, c - logoRadius, c - logoRadius, logoRadius * 2, logoRadius * 2);
    ctx.restore();

    // Subtle brand-colored hairline accent inside the pearl edge.
    ctx.beginPath();
    ctx.arc(c, c, medallionRadius - 4, 0, Math.PI * 2);
    ctx.strokeStyle = variant.accent;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    // Refined brand-colored enamel fallback until the API logo image finishes loading.
    const enamel = ctx.createRadialGradient(
      c - medallionRadius * 0.28,
      c - medallionRadius * 0.3,
      medallionRadius * 0.06,
      c,
      c,
      medallionRadius
    );
    enamel.addColorStop(0, lightenHex(variant.accent, 0.24));
    enamel.addColorStop(0.62, variant.accent);
    enamel.addColorStop(1, darkenHex(variant.accent, 0.32));
    ctx.fillStyle = enamel;
    ctx.fillRect(c - medallionRadius, c - medallionRadius, medallionRadius * 2, medallionRadius * 2);

    ctx.beginPath();
    ctx.arc(c, c, medallionRadius - 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const glyph = variant.glyph;
    const fontSize = glyph.length === 1 ? Math.round(medallionRadius * 1.15) : glyph.length <= 3 ? Math.round(medallionRadius * 0.56) : Math.round(medallionRadius * 0.44);
    ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillText(glyph, c, c + 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(glyph, c, c + 1);
  }

  // Subtle curved enamel gloss sheen across the upper-left of the medallion.
  const gloss = ctx.createLinearGradient(
    c - medallionRadius * 0.7,
    c - medallionRadius * 0.9,
    c + medallionRadius * 0.2,
    c + medallionRadius * 0.25
  );
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
  gloss.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
  gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.ellipse(c - medallionRadius * 0.14, c - medallionRadius * 0.36, medallionRadius * 0.82, medallionRadius * 0.56, -0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEngravedRing(ctx: CanvasRenderingContext2D, center: number, radius: number, width: number) {
  ctx.beginPath();
  ctx.arc(center, center, radius + 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 248, 212, 0.55)';
  ctx.lineWidth = width;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(center, center, radius - 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(115, 66, 0, 0.38)';
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * Equirectangular warm studio reflection texture so metallic gold rims gleam realistically
 * while spinning without ever looking dark in a scene that has no global environment map.
 */
function createCoinEnvMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#fffdf5');
  sky.addColorStop(0.24, '#ffe8a8');
  sky.addColorStop(0.48, '#ffd466');
  sky.addColorStop(0.54, '#fff4cf');
  sky.addColorStop(0.72, '#d89b28');
  sky.addColorStop(1, '#9e6c1a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp studio softbox specular bands that sweep across the spinning coin bevels.
  const bands = [
    { x: 24, w: 34, alpha: 0.92 },
    { x: 118, w: 22, alpha: 0.78 },
    { x: 192, w: 40, alpha: 0.88 },
  ];
  for (const { x, w, alpha } of bands) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.5, `rgba(255, 252, 238, ${alpha})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 10, w, 72);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates reeded-edge bump and subtle gold albedo textures aligned with the LatheGeometry UVs
 * (outer cylindrical edge sits symmetrically around v = 0.5).
 */
function createCoinRimTextures(): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const width = 512;
  const height = 256;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d')!;

  // Smooth satin base for the beveled rim crowns.
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, width, height);

  const rimTint = colorCtx.createLinearGradient(0, 0, 0, height);
  rimTint.addColorStop(0, '#d8b468');
  rimTint.addColorStop(0.24, '#fff2c4');
  rimTint.addColorStop(0.36, '#ffe69a');
  rimTint.addColorStop(0.5, '#f2c249');
  rimTint.addColorStop(0.64, '#ffe69a');
  rimTint.addColorStop(0.76, '#fff2c4');
  rimTint.addColorStop(1, '#d8b468');
  colorCtx.fillStyle = rimTint;
  colorCtx.fillRect(0, 0, width, height);

  // Fine milled vertical reeds strictly across the outer edge band (v in [7/15, 8/15], i.e. 0.455..0.545).
  const reedTop = Math.floor(height * 0.445);
  const reedHeight = Math.ceil(height * 0.11);
  const reedCount = 84;
  for (let x = 0; x < width; x++) {
    const wave = 0.5 + 0.5 * Math.cos((x / width) * reedCount * Math.PI * 2);
    // Sharpen ridges slightly so milled grooves catch crisp specular highlights.
    const ridge = Math.pow(wave, 1.35);
    const bumpValue = Math.round(52 + ridge * 195);
    bumpCtx.fillStyle = `rgb(${bumpValue}, ${bumpValue}, ${bumpValue})`;
    bumpCtx.fillRect(x, reedTop, 1, reedHeight);

    const shade = Math.round(196 + ridge * 59);
    const warmBlue = Math.round(118 + ridge * 85);
    colorCtx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.92)}, ${warmBlue})`;
    colorCtx.fillRect(x, reedTop, 1, reedHeight);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 4;

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.anisotropy = 4;

  return { colorMap, bumpMap };
}

function lightenHex(hex: string, amount: number): string {
  const color = new THREE.Color(hex);
  color.lerp(new THREE.Color(0xffffff), amount);
  return `#${color.getHexString()}`;
}

function darkenHex(hex: string, amount: number): string {
  const color = new THREE.Color(hex);
  color.lerp(new THREE.Color(0x000000), amount);
  return `#${color.getHexString()}`;
}
