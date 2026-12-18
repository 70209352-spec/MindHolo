import * as THREE from "three";

export function createNeonGridTexture(
  primaryHex: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, size, size);

  const color = new THREE.Color(primaryHex);
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);

  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.08)`;
  ctx.lineWidth = 1.5;
  const step = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.22)`;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRoundedTileGeometry(
  size: number,
  height: number,
  radius: number
): THREE.ExtrudeGeometry {
  const half = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export interface NeonCoreRig {
  group: THREE.Group;
  crystal: THREE.Mesh;
  rings: THREE.Mesh[];
  satellites: THREE.Mesh[];
  coreMaterial: THREE.MeshStandardMaterial;
  ringMaterial: THREE.MeshStandardMaterial;
}

export function createNeonCoreMonument(
  primaryHex: number,
  secondaryHex: number
): NeonCoreRig {
  const group = new THREE.Group();

  // 1. Base plinth (grounded at y = 0)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.78,
    roughness: 0.34,
  });
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.98, 0.24, 8),
    plinthMat
  );
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Lathe stator pedestal
  const points = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.2, 0),
    new THREE.Vector2(1.0, 0.22),
    new THREE.Vector2(0.62, 0.42),
    new THREE.Vector2(0.8, 0.56),
    new THREE.Vector2(0.01, 0.56),
  ];
  const statorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.48,
  });
  const stator = new THREE.Mesh(new THREE.LatheGeometry(points, 20), statorMat);
  stator.position.y = 0.24;
  group.add(stator);

  // 3. Subtle base neon trim ring
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: primaryHex,
    emissiveIntensity: 0.85,
    metalness: 0.35,
    roughness: 0.25,
  });
  const baseCollar = new THREE.Mesh(
    new THREE.TorusGeometry(1.54, 0.028, 12, 48),
    ringMaterial
  );
  baseCollar.rotation.x = Math.PI / 2;
  baseCollar.position.y = 0.26;
  group.add(baseCollar);

  // 4. Sculpted centerpiece crystal
  const coreMaterial = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: primaryHex,
    emissiveIntensity: 0.95,
    metalness: 0.25,
    roughness: 0.2,
  });
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.54, 0),
    coreMaterial
  );
  crystal.position.y = 1.85;
  group.add(crystal);

  // 5. Two clean concentric rings (less busy, architectural)
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    emissive: secondaryHex,
    emissiveIntensity: 0.65,
    metalness: 0.45,
    roughness: 0.28,
  });

  const ringRadii = [0.98, 1.34];
  const rings = ringRadii.map((radius, idx) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.024, 12, 56),
      idx === 1 ? secondaryMat : ringMaterial
    );
    mesh.position.y = 1.85;
    mesh.rotation.set(idx * 0.65, idx * 0.8, 0);
    group.add(mesh);
    return mesh;
  });

  // 6. Four upgrade node satellites
  const satellites = Array.from({ length: 4 }).map((_, i) => {
    const sat = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      i % 2 === 0 ? ringMaterial : secondaryMat
    );
    sat.position.set(
      Math.cos((i * Math.PI) / 2) * 1.8,
      1.85,
      Math.sin((i * Math.PI) / 2) * 1.8
    );
    group.add(sat);
    return sat;
  });

  return { group, crystal, rings, satellites, coreMaterial, ringMaterial };
}

export function createNeonKnight(primaryHex: number): THREE.Group {
  const knight = new THREE.Group();

  // 1. Weighted lathe pedestal base (bottom at y = 0)
  const basePts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.38, 0),
    new THREE.Vector2(0.34, 0.11),
    new THREE.Vector2(0.24, 0.18),
    new THREE.Vector2(0.28, 0.24),
    new THREE.Vector2(0.01, 0.24),
  ];
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.85,
    roughness: 0.25,
  });
  const base = new THREE.Mesh(new THREE.LatheGeometry(basePts, 20), darkMetal);
  knight.add(base);

  // 2. Neon base trim ring
  const neonMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: primaryHex,
    emissiveIntensity: 1.8,
    metalness: 0.25,
    roughness: 0.2,
  });
  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.025, 10, 32),
    neonMat
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.08;
  knight.add(trim);

  // 3. Sculpted extruded horse crest silhouette
  const crestShape = new THREE.Shape();
  crestShape.moveTo(-0.16, 0);
  crestShape.lineTo(0.18, 0);
  crestShape.lineTo(0.14, 0.28);
  crestShape.lineTo(0.25, 0.42);
  crestShape.lineTo(0.18, 0.56);
  crestShape.lineTo(0.04, 0.64);
  crestShape.lineTo(-0.08, 0.56);
  crestShape.lineTo(-0.18, 0.34);
  crestShape.lineTo(-0.16, 0);

  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  crestGeo.translate(0, 0, -0.09);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.6,
    roughness: 0.35,
  });
  const crest = new THREE.Mesh(crestGeo, bodyMat);
  crest.position.y = 0.22;
  knight.add(crest);

  // 4. Glowing neon visor eye strip
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.24), neonMat);
  visor.position.set(0.12, 0.66, 0);
  knight.add(visor);

  // 5. Dorsal mane ridge
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.21), neonMat);
  mane.position.set(-0.12, 0.52, 0);
  mane.rotation.z = 0.22;
  knight.add(mane);

  return knight;
}
