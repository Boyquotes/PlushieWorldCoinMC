import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

/** CoinMarketCap's logo (from simple-icons, CC0), in a square this wide. */
const VIEW_SIZE = 24;
const PATH =
  'M20.738 14.341c-.419.265-.912.298-1.286.087-.476-.27-.738-.898-.738-1.774v-2.618c0-1.264-.5-2.164-1.336-2.407-1.416-.413-2.482 1.32-2.882 1.972l-2.498 4.05v-4.95c-.028-1.14-.398-1.821-1.1-2.027-.466-.135-1.161-.081-1.837.953l-5.597 8.987A9.875 9.875 0 0 1 2.326 12c0-5.414 4.339-9.818 9.672-9.818 5.332 0 9.67 4.404 9.67 9.818.004.018.002.034.003.053.05 1.049-.29 1.883-.933 2.29zm3.08-2.34-.001-.055C23.787 5.353 18.497 0 11.997 0 5.48 0 .177 5.383.177 12c0 6.616 5.303 12 11.82 12 2.991 0 5.846-1.137 8.037-3.2.435-.41.46-1.1.057-1.541a1.064 1.064 0 0 0-1.519-.059 9.56 9.56 0 0 1-6.574 2.618c-2.856 0-5.425-1.263-7.197-3.268l5.048-8.105v3.737c0 1.794.696 2.374 1.28 2.544.584.17 1.476.054 2.413-1.468.998-1.614 2.025-3.297 3.023-4.88v2.276c0 1.678.672 3.02 1.843 3.68 1.056.597 2.384.543 3.465-.14 1.312-.828 2.018-2.354 1.944-4.193z';

const BLUE = 0x3861fb;
const WHITE = 0xffffff;
const THICKNESS = 0.5;
const DISC_SEGMENTS = 40;
/** How much of the disc the logo covers. */
const COVER = 0.76;
/** The logo stands this far out of the disc. */
const LIFT = 0.03;

/** A disc with the logo on both its faces, upright, facing +Z and -Z. */
export function createCmcLogo(radius: number): THREE.Object3D {
  const logo = new THREE.Group();
  // Unlit, to shine at night.
  const discMaterial = new THREE.MeshBasicMaterial({ color: BLUE });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, THICKNESS, DISC_SEGMENTS), discMaterial);
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  logo.add(disc);

  const geometry = createShape((2 * radius * COVER) / VIEW_SIZE);
  const material = new THREE.MeshBasicMaterial({ color: WHITE, side: THREE.DoubleSide });
  for (const facing of [1, -1]) {
    const face = new THREE.Mesh(geometry, material);
    face.position.z = facing * (THICKNESS / 2 + LIFT);
    if (facing < 0) face.rotation.y = Math.PI;
    logo.add(face);
  }
  return logo;
}

/** Around its middle; SVG's Y goes down. */
function createShape(scale: number): THREE.ShapeGeometry {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${PATH}"/></svg>`);
  const shapes = paths.flatMap((path) => SVGLoader.createShapes(path));
  return new THREE.ShapeGeometry(shapes)
    .translate(-VIEW_SIZE / 2, -VIEW_SIZE / 2, 0)
    .scale(scale, -scale, 1);
}
