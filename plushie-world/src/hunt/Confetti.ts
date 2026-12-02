import * as THREE from 'three';

const PIECES = 700;
const PIECE_SIZE = 0.22;
const COLORS = [0xf5b301, 0x2f7fb8, 0xf0876a, 0x3ddc84, 0xff6bb5, 0xffffff];
/** Seconds during which pieces keep coming. */
const DURATION = 9;
/** Where they fall around the player, and from how high. */
const RADIUS = 11;
const SKY = 16;
const MIN_SPEED = 2.5;
const MAX_SPEED = 5;

interface Piece {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  speed: number;
  spin: number;
  falling: boolean;
}

/** Confetti falling from the sky: all in one draw call, and nothing at all the rest of the time. */
export class Confetti {
  private readonly mesh: THREE.InstancedMesh;
  private readonly pieces: Piece[] = Array.from({ length: PIECES }, createPiece);
  private timeLeft = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.PlaneGeometry(PIECE_SIZE, PIECE_SIZE * 0.6);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geometry, material, PIECES);
    // They move: their first bounds would hide them.
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    const color = new THREE.Color();
    for (let i = 0; i < PIECES; i++) this.mesh.setColorAt(i, color.set(COLORS[i % COLORS.length]));
    scene.add(this.mesh);
  }

  start(around: THREE.Vector3) {
    this.timeLeft = DURATION;
    this.mesh.visible = true;
    for (const piece of this.pieces) {
      drop(piece, around);
      // Spread over the first seconds, not in one sheet.
      piece.position.y += Math.random() * SKY;
    }
  }

  stop() {
    this.timeLeft = 0;
    this.mesh.visible = false;
  }

  update(deltaTime: number, around: THREE.Vector3) {
    if (!this.mesh.visible) return;
    this.timeLeft -= deltaTime;
    const matrix = new THREE.Matrix4();
    this.pieces.forEach((piece, index) => {
      if (piece.falling) fall(piece, deltaTime);
      if (piece.position.y < 0) {
        if (this.timeLeft > 0) drop(piece, around);
        else piece.falling = false;
      }
      matrix.makeRotationFromEuler(piece.rotation).setPosition(piece.position);
      if (!piece.falling) matrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(index, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.pieces.every((piece) => !piece.falling)) this.stop();
  }
}

function createPiece(): Piece {
  return {
    position: new THREE.Vector3(),
    rotation: new THREE.Euler(),
    speed: THREE.MathUtils.randFloat(MIN_SPEED, MAX_SPEED),
    spin: THREE.MathUtils.randFloat(2, 6),
    falling: false,
  };
}

/** Up in the sky again. */
function drop(piece: Piece, around: THREE.Vector3) {
  const angle = Math.random() * 2 * Math.PI;
  const distance = Math.sqrt(Math.random()) * RADIUS;
  piece.position.set(
    around.x + Math.cos(angle) * distance,
    around.y + SKY * THREE.MathUtils.randFloat(0.7, 1),
    around.z + Math.sin(angle) * distance
  );
  piece.falling = true;
}

function fall(piece: Piece, deltaTime: number) {
  piece.position.y -= piece.speed * deltaTime;
  piece.position.x += Math.sin(piece.position.y + piece.spin) * deltaTime;
  piece.rotation.x += piece.spin * deltaTime;
  piece.rotation.z += piece.spin * 0.7 * deltaTime;
}
