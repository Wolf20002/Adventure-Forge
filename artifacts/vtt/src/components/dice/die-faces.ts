import * as THREE from "three";

export interface DieFace {
  /** Centre of the labelled face in the die's local space. */
  center: THREE.Vector3;
  /** Outward unit normal of the face. */
  normal: THREE.Vector3;
}

export interface DieGeometryData {
  geometry: THREE.BufferGeometry;
  faces: DieFace[];
  /** Plane size used when placing number labels on each face. */
  labelSize: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Group a geometry's triangles into logical faces (coplanar triangle groups)
 * and return each face's polygon centre and outward normal. Works for the
 * regular polyhedra (tetra/box/octa/dodeca/icosa).
 */
function extractFaces(geometry: THREE.BufferGeometry): DieFace[] {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const triCount = pos.count / 3;

  interface Group {
    normal: THREE.Vector3;
    verts: THREE.Vector3[];
  }
  const groups: Group[] = [];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    a.fromBufferAttribute(pos, t * 3 + 0);
    b.fromBufferAttribute(pos, t * 3 + 1);
    c.fromBufferAttribute(pos, t * 3 + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const normal = new THREE.Vector3().crossVectors(ab, ac).normalize();

    let group = groups.find((g) => g.normal.dot(normal) > 0.97);
    if (!group) {
      group = { normal: normal.clone(), verts: [] };
      groups.push(group);
    }
    for (const v of [a, b, c]) {
      if (!group.verts.some((existing) => existing.distanceToSquared(v) < 1e-6)) {
        group.verts.push(v.clone());
      }
    }
  }

  return groups.map((g) => {
    const center = new THREE.Vector3();
    for (const v of g.verts) center.add(v);
    center.divideScalar(g.verts.length);
    // For these centred, convex solids the centre direction is the outward normal.
    const normal = center.clone().normalize();
    return { center, normal };
  });
}

/** Stable ordering so face index -> value assignment is reproducible. */
function sortFaces(faces: DieFace[]): DieFace[] {
  return [...faces].sort((p, q) => {
    if (Math.abs(p.normal.y - q.normal.y) > 1e-4) return q.normal.y - p.normal.y;
    if (Math.abs(p.normal.x - q.normal.x) > 1e-4) return q.normal.x - p.normal.x;
    return q.normal.z - p.normal.z;
  });
}

/** Pentagonal trapezohedron — the classic d10 shape (also reused for d100). */
function makeD10(radius = 0.66): DieGeometryData {
  const n = 5;
  const ringY = radius * 0.28;
  const apexY = radius * 0.92;
  const top = new THREE.Vector3(0, apexY, 0);
  const bot = new THREE.Vector3(0, -apexY, 0);
  const upper: THREE.Vector3[] = [];
  const lower: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const au = (i / n) * Math.PI * 2;
    upper.push(new THREE.Vector3(Math.cos(au) * radius, ringY, Math.sin(au) * radius));
    const al = ((i + 0.5) / n) * Math.PI * 2;
    lower.push(new THREE.Vector3(Math.cos(al) * radius, -ringY, Math.sin(al) * radius));
  }

  const positions: number[] = [];
  const faces: DieFace[] = [];

  const addKite = (A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3, D: THREE.Vector3) => {
    positions.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
    positions.push(A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z);
    const center = new THREE.Vector3()
      .add(A)
      .add(B)
      .add(C)
      .add(D)
      .divideScalar(4);
    faces.push({ center, normal: center.clone().normalize() });
  };

  for (let i = 0; i < n; i++) {
    addKite(top, upper[i], lower[i], upper[(i + 1) % n]);
  }
  for (let i = 0; i < n; i++) {
    addKite(bot, lower[i], upper[(i + 1) % n], lower[(i + 1) % n]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return { geometry, faces, labelSize: radius * 0.62 };
}

/**
 * Build the geometry + labelled face descriptors for a die. `sides` of 100 is
 * rendered with d10 geometry (a percentile die); the tray expands a d100 roll
 * into a tens die and a units die.
 */
export function getDieGeometry(sides: number): DieGeometryData {
  let geometry: THREE.BufferGeometry;
  let labelSize: number;
  switch (sides) {
    case 4:
      geometry = new THREE.TetrahedronGeometry(0.82);
      labelSize = 0.46;
      break;
    case 6:
      geometry = new THREE.BoxGeometry(1, 1, 1);
      labelSize = 0.6;
      break;
    case 8:
      geometry = new THREE.OctahedronGeometry(0.74);
      labelSize = 0.46;
      break;
    case 12:
      geometry = new THREE.DodecahedronGeometry(0.66);
      labelSize = 0.4;
      break;
    case 20:
      geometry = new THREE.IcosahedronGeometry(0.66);
      labelSize = 0.34;
      break;
    case 10:
    case 100:
    default:
      return makeD10();
  }
  return { geometry, faces: sortFaces(extractFaces(geometry)), labelSize };
}

/**
 * Quaternion that orients `face` so its outward normal points straight up,
 * plus an arbitrary yaw around the vertical axis for variety.
 */
export function faceUpQuaternion(face: DieFace, yaw: number): THREE.Quaternion {
  const q = new THREE.Quaternion().setFromUnitVectors(face.normal.clone().normalize(), UP);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
  return yawQ.multiply(q);
}

/** Orientation that makes a label plane (default facing +Z) sit flat on a face. */
export function labelQuaternion(face: DieFace): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    face.normal.clone().normalize(),
  );
}
