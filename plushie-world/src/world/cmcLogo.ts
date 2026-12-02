import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { CMC_LOGO_PATH, CMC_LOGO_SIZE } from '../ui/cmcLogoPath.ts';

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

  const geometry = createShape((2 * radius * COVER) / CMC_LOGO_SIZE);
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
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${CMC_LOGO_PATH}"/></svg>`);
  const shapes = paths.flatMap((path) => SVGLoader.createShapes(path));
  return new THREE.ShapeGeometry(shapes)
    .translate(-CMC_LOGO_SIZE / 2, -CMC_LOGO_SIZE / 2, 0)
    .scale(scale, -scale, 1);
}
