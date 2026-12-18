import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { NEON_THEMES } from "../../data/missions";
import { Board3DDescriptor, NeonAccentId, UpgradeLevels } from "../../types/game";
import {
  createNeonCoreMonument,
  createNeonGridTexture,
  createNeonKnight,
  createRoundedTileGeometry,
} from "./proceduralModels";

interface NeonArenaCanvasProps {
  board: Board3DDescriptor;
  neonTheme: NeonAccentId;
  upgrades: UpgradeLevels;
  cameraPreset: "overview" | "board" | "low" | "shooter";
  resetCameraTrigger: number;
  onTileClick?: (index: number) => void;
  onShooterTargetClick?: (targetId: string) => void;
}

// Reusable module-scope math objects (zero GC in render loop)
const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _camTargetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _beamStart = new THREE.Vector3(0, 0.35, 4.6);
const _beamEnd = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

const STATE_COLOR: Record<string, { base: number; emissive: number; intensity: number; lift: number }> = {
  idle: { base: 0x131a2a, emissive: 0x0f172a, intensity: 0.14, lift: 0 },
  lit: { base: 0x0ea5e9, emissive: 0x22d3ee, intensity: 1.05, lift: 0.16 },
  found: { base: 0x059669, emissive: 0x10b981, intensity: 0.9, lift: 0.1 },
  wrong: { base: 0x7f1d1d, emissive: 0xef4444, intensity: 0.85, lift: -0.04 },
  hint: { base: 0xd97706, emissive: 0xf59e0b, intensity: 1.05, lift: 0.16 },
  relay: { base: 0x0284c7, emissive: 0x38bdf8, intensity: 0.85, lift: 0.08 },
  hazard: { base: 0x6b1d2f, emissive: 0xf43f5e, intensity: 0.8, lift: 0.02 },
  claimed: { base: 0x065f46, emissive: 0x10b981, intensity: 0.75, lift: 0.05 },
  wall: { base: 0x0b1220, emissive: 0x090d16, intensity: 0.04, lift: 0.42 },
  core: { base: 0xb45309, emissive: 0xf59e0b, intensity: 1.0, lift: 0.08 },
  valid: { base: 0x162033, emissive: 0x38bdf8, intensity: 0.55, lift: 0.04 },
};

interface TileEntry {
  group: THREE.Group;
  body: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  prop?: THREE.Mesh;
  labelMesh?: THREE.Mesh;
  lastLabel?: string;
  targetY: number;
  index: number;
}

interface ShooterEntry {
  id: string;
  group: THREE.Group;
  disc: THREE.Mesh;
  ring: THREE.Mesh;
  discMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  sprite: THREE.Sprite;
  spriteMat: THREE.SpriteMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

export const NeonArenaCanvas: React.FC<NeonArenaCanvasProps> = ({
  board,
  neonTheme,
  upgrades,
  cameraPreset,
  resetCameraTrigger,
  onTileClick,
  onShooterTargetClick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef(board);
  const upgradesRef = useRef(upgrades);
  const onTileClickRef = useRef(onTileClick);
  const onShooterTargetClickRef = useRef(onShooterTargetClick);
  const presetRef = useRef(cameraPreset);

  boardRef.current = board;
  upgradesRef.current = upgrades;
  onTileClickRef.current = onTileClick;
  onShooterTargetClickRef.current = onShooterTargetClick;
  presetRef.current = cameraPreset;

  const sceneHooksRef = useRef<{
    rebuildBoard: () => void;
    updateColors: (themeId: NeonAccentId) => void;
    triggerCameraPreset: (preset: "overview" | "board" | "low" | "shooter") => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return true;
      const ext = probe.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);
    scene.fog = new THREE.FogExp2(0x090d16, 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(0, 7.6, 9.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 19;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.target.set(0, 0.6, 0);

    // Cancel camera tween if user drags camera manually
    let transitioningCam = false;
    controls.addEventListener("start", () => {
      transitioningCam = false;
    });

    // Theme & 3-point Neon Lighting Rig
    const themeObj =
      NEON_THEMES.find((t) => t.id === neonTheme) ?? NEON_THEMES[0];

    const hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x090d16, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.35);
    keyLight.position.set(7, 14, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 35;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const neonLightA = new THREE.PointLight(themeObj.primaryHex, 9, 20, 1.5);
    neonLightA.position.set(-5.5, 4.5, 4.5);
    scene.add(neonLightA);

    const neonLightB = new THREE.PointLight(themeObj.secondaryHex, 8, 20, 1.5);
    neonLightB.position.set(5.5, 4.0, -4.5);
    scene.add(neonLightB);

    // Ground Grid Floor
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let gridTexture = createNeonGridTexture(themeObj.primaryHex, maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTexture,
      roughness: 0.65,
      metalness: 0.2,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(75, 75), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle ambient floating particles (InstancedMesh)
    const MOTE_COUNT = 16;
    const moteGeo = new THREE.OctahedronGeometry(0.035, 0);
    const moteMat = new THREE.MeshStandardMaterial({
      color: themeObj.primaryHex,
      emissive: themeObj.primaryHex,
      emissiveIntensity: 0.7,
    });
    const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
    const moteSeeds = Array.from({ length: MOTE_COUNT }, (_, i) => ({
      angle: (i / MOTE_COUNT) * Math.PI * 2,
      radius: 5.8 + (i % 5) * 1.2,
      yBase: 0.9 + ((i * 1.37) % 4.5),
      speed: 0.08 + (i % 4) * 0.025,
      scale: 0.65 + (i % 3) * 0.2,
    }));
    moteSeeds.forEach((s, idx) => {
      _dummy.position.set(
        Math.cos(s.angle) * s.radius,
        s.yBase,
        Math.sin(s.angle) * s.radius
      );
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      motesMesh.setMatrixAt(idx, _dummy.matrix);
    });
    motesMesh.instanceMatrix.needsUpdate = true;
    motesMesh.computeBoundingSphere();
    motesMesh.frustumCulled = false;
    scene.add(motesMesh);

    // Ambient Hero Monument (shown in menus / ambient scenes)
    const coreMonument = createNeonCoreMonument(
      themeObj.primaryHex,
      themeObj.secondaryHex
    );
    scene.add(coreMonument.group);

    // Holographic Cipher Rings (shown in Vault Cipher 3D)
    const cipherGroup = new THREE.Group();
    const cipherRings = [0, 1, 2, 3].map((i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: themeObj.primaryHex,
        emissive: themeObj.primaryHex,
        emissiveIntensity: 0.65,
        metalness: 0.45,
        roughness: 0.3,
      });
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95 + i * 0.36, 0.045, 14, 56),
        mat
      );
      ring.position.y = 1.6;
      cipherGroup.add(ring);
      return { ring, mat };
    });
    cipherGroup.visible = false;
    scene.add(cipherGroup);

    // Interactive 3D Board Group (Signal Matrix, Power Grid, Knight's Citadel)
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const knightPiece = createNeonKnight(themeObj.primaryHex);
    knightPiece.visible = false;
    scene.add(knightPiece);
    const knightTargetPos = new THREE.Vector3(0, 0.24, 0);

    // 3D Precision Shooter Range Group
    const shooterGroup = new THREE.Group();
    shooterGroup.visible = false;
    scene.add(shooterGroup);

    const launcherMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: themeObj.primaryHex,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.3,
    });
    const launcherPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 0.22, 16),
      launcherMat
    );
    launcherPad.position.set(0, 0.11, 4.6);
    shooterGroup.add(launcherPad);

    const sharedBeamGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 8);
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0,
    });
    const laserBeam = new THREE.Mesh(sharedBeamGeo, laserMat);
    laserBeam.visible = false;
    scene.add(laserBeam);
    let beamLife = 0;

    const sharedTargetDiscGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 20);
    sharedTargetDiscGeo.rotateX(Math.PI / 2);
    const sharedTargetRingGeo = new THREE.TorusGeometry(0.68, 0.045, 10, 32);

    let shooterEntries: ShooterEntry[] = [];
    let shooterMeshes: THREE.Mesh[] = [];
    let hoveredTargetId: string | null = null;

    let tileEntries: TileEntry[] = [];
    let clickableMeshes: THREE.Mesh[] = [];
    let hoveredIndex: number | null = null;
    let lastGridKey = "";

    const sharedPropCoreGeo = new THREE.OctahedronGeometry(0.22, 0);
    const sharedWallGeo = new THREE.BoxGeometry(0.76, 0.72, 0.76);
    const labelTextureCache = new Map<string, THREE.CanvasTexture>();
    let currentTileGeo: THREE.ExtrudeGeometry | null = null;
    let currentLabelGeo: THREE.PlaneGeometry | null = null;

    const getLabelTexture = (text: string): THREE.CanvasTexture => {
      const existing = labelTextureCache.get(text);
      if (existing) return existing;
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, 256, 256);
      const fontSize = text.length >= 4 ? 76 : text.length === 3 ? 92 : 112;
      ctx.font = `700 ${fontSize}px 'JetBrains Mono', monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "rgba(9, 13, 22, 0.88)";
      ctx.strokeText(text, 128, 132);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(text, 128, 132);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      labelTextureCache.set(text, tex);
      return tex;
    };

    const fireLaserTo = (targetPos: THREE.Vector3, colorHex: number) => {
      _beamEnd.copy(targetPos);
      _beamDir.subVectors(_beamEnd, _beamStart);
      const length = _beamDir.length();
      if (length < 0.05) return;
      _beamMid.addVectors(_beamStart, _beamEnd).multiplyScalar(0.5);
      laserBeam.position.copy(_beamMid);
      laserBeam.scale.set(1, length, 1);
      laserBeam.quaternion.setFromUnitVectors(_upVec, _beamDir.normalize());
      laserMat.color.setHex(colorHex);
      laserMat.opacity = 0.92;
      laserBeam.visible = true;
      beamLife = 0.22;
    };

    const clearShooterTargets = () => {
      for (const entry of shooterEntries) {
        entry.discMat.dispose();
        entry.ringMat.dispose();
        entry.spriteMat.dispose();
        shooterGroup.remove(entry.group);
      }
      shooterEntries = [];
      shooterMeshes = [];
      hoveredTargetId = null;
    };

    const clearBoardGroup = () => {
      for (const entry of tileEntries) {
        entry.mat.dispose();
        if (entry.prop) {
          (entry.prop.material as THREE.Material).dispose();
        }
        if (entry.labelMesh) {
          (entry.labelMesh.material as THREE.Material).dispose();
        }
      }
      tileEntries = [];
      clickableMeshes = [];
      while (boardGroup.children.length > 0) {
        boardGroup.remove(boardGroup.children[0]);
      }
      if (currentTileGeo) {
        currentTileGeo.dispose();
        currentTileGeo = null;
      }
      if (currentLabelGeo) {
        currentLabelGeo.dispose();
        currentLabelGeo = null;
      }
    };

    const rebuildBoard = () => {
      const desc = boardRef.current;
      const showCore = desc.kind === "ambient" || desc.kind === "alchemy";
      coreMonument.group.visible = showCore;
      cipherGroup.visible = desc.kind === "cipher";
      knightPiece.visible = desc.kind === "knight";
      shooterGroup.visible = desc.kind === "shooter";

      if (desc.kind === "shooter") {
        clearBoardGroup();
        lastGridKey = "";
        clearShooterTargets();

        const targets = desc.shooterTargets ?? [];
        targets.forEach((t, idx) => {
          const isHit = t.state === "hit";
          const isWrong = t.state === "wrong";
          const isHint = t.state === "hint";

          const baseHex = isHit
            ? 0x059669
            : isWrong
            ? 0x7f1d1d
            : isHint
            ? 0xb45309
            : 0x131a2a;
          const accentHex = isHit
            ? 0x10b981
            : isWrong
            ? 0xef4444
            : isHint
            ? 0xf59e0b
            : 0x22d3ee;

          const tGroup = new THREE.Group();
          tGroup.position.set(t.x, t.y, t.z);

          const discMat = new THREE.MeshStandardMaterial({
            color: baseHex,
            emissive: accentHex,
            emissiveIntensity: isHint || isHit ? 0.65 : 0.2,
            metalness: 0.45,
            roughness: 0.35,
          });
          const disc = new THREE.Mesh(sharedTargetDiscGeo, discMat);
          disc.userData.targetId = t.id;
          tGroup.add(disc);

          const ringMat = new THREE.MeshStandardMaterial({
            color: accentHex,
            emissive: accentHex,
            emissiveIntensity: isHint || isHit ? 1.0 : 0.65,
            metalness: 0.35,
            roughness: 0.25,
          });
          const ring = new THREE.Mesh(sharedTargetRingGeo, ringMat);
          tGroup.add(ring);

          const spriteMat = new THREE.SpriteMaterial({
            map: getLabelTexture(t.label),
            transparent: true,
            depthTest: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.position.set(0, 0, 0.14);
          sprite.scale.set(1.05, 1.05, 1);
          sprite.raycast = () => {};
          tGroup.add(sprite);

          shooterGroup.add(tGroup);
          if (!isHit) {
            shooterMeshes.push(disc);
          }
          shooterEntries.push({
            id: t.id,
            group: tGroup,
            disc,
            ring,
            discMat,
            ringMat,
            sprite,
            spriteMat,
            baseX: t.x,
            baseY: t.y,
            baseZ: t.z,
            phase: idx * 1.15,
          });
        });
        return;
      }

      clearShooterTargets();

      if (desc.kind !== "grid" && desc.kind !== "knight") {
        clearBoardGroup();
        lastGridKey = "";
        return;
      }

      const gridKey = `${desc.kind}:${desc.gridSize}:${desc.cells.length}`;
      if (gridKey !== lastGridKey) {
        clearBoardGroup();
        lastGridKey = gridKey;

        const size = desc.gridSize;
        const tileSize = size >= 6 ? 0.96 : size === 5 ? 1.08 : 1.24;
        const spacing = size >= 6 ? 1.12 : size === 5 ? 1.26 : 1.44;
        const offset = ((size - 1) * spacing) / 2;
        currentTileGeo = createRoundedTileGeometry(tileSize, 0.18, 0.12);
        currentLabelGeo = new THREE.PlaneGeometry(tileSize * 0.82, tileSize * 0.82);

        for (let i = 0; i < size * size; i++) {
          const row = Math.floor(i / size);
          const col = i % size;
          const x = col * spacing - offset;
          const z = row * spacing - offset;

          const tileGroup = new THREE.Group();
          tileGroup.position.set(x, 0, z);

          const mat = new THREE.MeshStandardMaterial({
            color: 0x111827,
            emissive: 0x0f172a,
            emissiveIntensity: 0.35,
            metalness: 0.55,
            roughness: 0.3,
          });
          const body = new THREE.Mesh(currentTileGeo, mat);
          body.castShadow = !isSoftwareGl;
          body.receiveShadow = true;
          body.userData.tileIndex = i;
          tileGroup.add(body);

          boardGroup.add(tileGroup);
          clickableMeshes.push(body);
          tileEntries.push({
            group: tileGroup,
            body,
            mat,
            targetY: 0,
            index: i,
          });
        }
      }

      // Sync visual states for every tile
      const size = desc.gridSize;
      const spacing = size >= 6 ? 1.12 : size === 5 ? 1.26 : 1.44;
      const offset = ((size - 1) * spacing) / 2;

      desc.cells.forEach((cell, i) => {
        const entry = tileEntries[i];
        if (!entry) return;
        const cfg = STATE_COLOR[cell.state] ?? STATE_COLOR.idle;
        entry.mat.color.setHex(cfg.base);
        entry.mat.emissive.setHex(cfg.emissive);
        entry.mat.emissiveIntensity = cfg.intensity;
        entry.targetY = cfg.lift;

        // Manage floating crystals or wall pillars on tiles
        const needsCoreProp = cell.state === "core" || cell.state === "relay";
        const needsWallProp = cell.state === "wall";

        if (needsCoreProp || needsWallProp) {
          const desiredKind = needsWallProp ? "wall" : "core";
          if (!entry.prop || entry.prop.userData.propKind !== desiredKind) {
            if (entry.prop) {
              entry.group.remove(entry.prop);
              (entry.prop.material as THREE.Material).dispose();
            }
            const propMat = new THREE.MeshStandardMaterial({
              color: needsWallProp ? 0x1e293b : 0xf59e0b,
              emissive: needsWallProp ? 0x090d16 : 0xf59e0b,
              emissiveIntensity: needsWallProp ? 0.08 : 1.0,
              metalness: needsWallProp ? 0.65 : 0.3,
              roughness: needsWallProp ? 0.45 : 0.2,
            });
            const propMesh = new THREE.Mesh(
              needsWallProp ? sharedWallGeo : sharedPropCoreGeo,
              propMat
            );
            propMesh.position.y = needsWallProp ? 0.56 : 0.55;
            propMesh.userData.propKind = desiredKind;
            entry.group.add(propMesh);
            entry.prop = propMesh;
          }
        } else if (entry.prop) {
          entry.group.remove(entry.prop);
          (entry.prop.material as THREE.Material).dispose();
          entry.prop = undefined;
        }

        // Manage crisp top-face labels (e.g., numbered puzzle tiles)
        if (cell.label) {
          if (!entry.labelMesh && currentLabelGeo) {
            const labelMat = new THREE.MeshBasicMaterial({
              map: getLabelTexture(cell.label),
              transparent: true,
              depthWrite: false,
            });
            const labelMesh = new THREE.Mesh(currentLabelGeo, labelMat);
            labelMesh.rotation.x = -Math.PI / 2;
            labelMesh.position.y = 0.226;
            labelMesh.raycast = () => {};
            entry.group.add(labelMesh);
            entry.labelMesh = labelMesh;
            entry.lastLabel = cell.label;
          } else if (entry.labelMesh && entry.lastLabel !== cell.label) {
            const mat = entry.labelMesh.material as THREE.MeshBasicMaterial;
            mat.map = getLabelTexture(cell.label);
            mat.needsUpdate = true;
            entry.lastLabel = cell.label;
          }
          if (entry.labelMesh) {
            const mat = entry.labelMesh.material as THREE.MeshBasicMaterial;
            mat.opacity = cell.state === "found" || cell.state === "claimed" ? 0.35 : 0.95;
          }
        } else if (entry.labelMesh) {
          entry.group.remove(entry.labelMesh);
          (entry.labelMesh.material as THREE.Material).dispose();
          entry.labelMesh = undefined;
          entry.lastLabel = undefined;
        }
      });

      if (desc.kind === "knight" && typeof desc.knightIndex === "number") {
        const kr = Math.floor(desc.knightIndex / size);
        const kc = desc.knightIndex % size;
        knightTargetPos.set(kc * spacing - offset, 0.28, kr * spacing - offset);
      }
    };

    const updateColors = (themeId: NeonAccentId) => {
      const t = NEON_THEMES.find((item) => item.id === themeId) ?? NEON_THEMES[0];
      neonLightA.color.setHex(t.primaryHex);
      neonLightB.color.setHex(t.secondaryHex);
      coreMonument.coreMaterial.color.setHex(t.primaryHex);
      coreMonument.coreMaterial.emissive.setHex(t.primaryHex);
      coreMonument.ringMaterial.color.setHex(t.primaryHex);
      coreMonument.ringMaterial.emissive.setHex(t.primaryHex);
      moteMat.color.setHex(t.primaryHex);
      moteMat.emissive.setHex(t.primaryHex);
      launcherMat.emissive.setHex(t.primaryHex);

      const newGrid = createNeonGridTexture(t.primaryHex, maxAniso);
      floorMat.map = newGrid;
      floorMat.needsUpdate = true;
      gridTexture.dispose();
      gridTexture = newGrid;
    };

    const triggerCameraPreset = (preset: "overview" | "board" | "low" | "shooter") => {
      if (preset === "board") {
        _camTargetPos.set(0, 7.2, 6.2);
        _lookTarget.set(0, 0.1, 0.2);
      } else if (preset === "shooter") {
        _camTargetPos.set(0, 2.7, 9.4);
        _lookTarget.set(0, 1.9, -0.5);
      } else if (preset === "low") {
        _camTargetPos.set(4.8, 3.2, 6.8);
        _lookTarget.set(0, 1.4, 0);
      } else {
        _camTargetPos.set(0, 5.2, 8.6);
        _lookTarget.set(0, 1.35, 0);
      }
      transitioningCam = true;
    };

    sceneHooksRef.current = { rebuildBoard, updateColors, triggerCameraPreset };
    rebuildBoard();
    triggerCameraPreset(presetRef.current);

    // Post-Processing (GPU Bloom)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.28,
        0.3,
        0.88
      );
      composer.addPass(bloomPass);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting pointer events with drag threshold
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastMoveRaycast = 0;

    const updateMouseCoords = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return;

      updateMouseCoords(e.clientX, e.clientY);
      _raycaster.setFromCamera(_mouse, camera);

      if (boardRef.current.kind === "shooter") {
        if (shooterMeshes.length > 0) {
          const hits = _raycaster.intersectObjects(shooterMeshes, false);
          if (hits.length > 0) {
            const targetId = hits[0].object.userData.targetId;
            fireLaserTo(hits[0].point, 0x22d3ee);
            if (typeof targetId === "string") {
              onShooterTargetClickRef.current?.(targetId);
            }
            return;
          }
        }
        const missPoint = new THREE.Vector3();
        _raycaster.ray.at(9.5, missPoint);
        fireLaserTo(missPoint, 0x64748b);
        return;
      }

      if (clickableMeshes.length === 0) return;
      const hits = _raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tileIndex;
        if (typeof idx === "number") {
          onTileClickRef.current?.(idx);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const isShooter = boardRef.current.kind === "shooter";
      if (!isShooter && clickableMeshes.length === 0) {
        hoveredIndex = null;
        hoveredTargetId = null;
        renderer.domElement.style.cursor = "grab";
        return;
      }
      const now = performance.now();
      if (now - lastMoveRaycast < 40) return;
      lastMoveRaycast = now;

      updateMouseCoords(e.clientX, e.clientY);
      _raycaster.setFromCamera(_mouse, camera);

      if (isShooter) {
        const hits = _raycaster.intersectObjects(shooterMeshes, false);
        if (hits.length > 0) {
          const id = hits[0].object.userData.targetId;
          hoveredTargetId = typeof id === "string" ? id : null;
        } else {
          hoveredTargetId = null;
        }
        renderer.domElement.style.cursor = "crosshair";
        return;
      }

      const hits = _raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.tileIndex;
        hoveredIndex = typeof idx === "number" ? idx : null;
        renderer.domElement.style.cursor = "pointer";
      } else {
        hoveredIndex = null;
        renderer.domElement.style.cursor = "grab";
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Animation loop (paced via afterDraw on software WebGL)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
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

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (transitioningCam) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _camTargetPos.x,
          4.5,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _camTargetPos.y,
          4.5,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _camTargetPos.z,
          4.5,
          delta
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _lookTarget.x,
          4.5,
          delta
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _lookTarget.y,
          4.5,
          delta
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _lookTarget.z,
          4.5,
          delta
        );
        if (camera.position.distanceTo(_camTargetPos) < 0.05) {
          transitioningCam = false;
        }
      }

      controls.update();

      // Animate Hero Monument & Upgrade Satellites
      if (coreMonument.group.visible) {
        const upg = upgradesRef.current;
        const totalUpg =
          upg.chrono +
          upg.insight +
          upg.shield +
          upg.amplifier +
          upg.starBoost +
          upg.firstWin +
          upg.precision +
          upg.salvage;
        coreMonument.crystal.rotation.y += delta * (0.7 + totalUpg * 0.05);
        coreMonument.crystal.position.y = 1.95 + Math.sin(elapsed * 2.1) * 0.14;
        coreMonument.rings.forEach((ring, i) => {
          ring.rotation.x += delta * (0.35 + i * 0.15);
          ring.rotation.y += delta * (0.45 - i * 0.12);
        });
        coreMonument.satellites.forEach((sat, idx) => {
          const levelForSlot =
            idx === 0
              ? upg.chrono + upg.starBoost
              : idx === 1
              ? upg.insight + upg.firstWin
              : idx === 2
              ? upg.shield + upg.salvage
              : upg.amplifier + upg.precision;
          sat.visible = levelForSlot > 0 || boardRef.current.kind === "alchemy";
          const a = elapsed * (0.8 + levelForSlot * 0.12) + (idx * Math.PI) / 2;
          sat.position.set(
            Math.cos(a) * 2.1,
            1.95 + Math.sin(elapsed * 2.5 + idx) * 0.22,
            Math.sin(a) * 2.1
          );
          sat.rotation.y += delta * 1.4;
        });
      }

      // Animate Holographic Cipher Rings
      if (cipherGroup.visible) {
        const locked = boardRef.current.cipherProgress ?? 0;
        cipherRings.forEach((item, idx) => {
          const isLocked = idx < locked;
          if (isLocked) {
            item.ring.rotation.x = THREE.MathUtils.damp(item.ring.rotation.x, 0, 5, delta);
            item.ring.rotation.y = THREE.MathUtils.damp(item.ring.rotation.y, 0, 5, delta);
            item.mat.color.setHex(0x10b981);
            item.mat.emissive.setHex(0x10b981);
            item.mat.emissiveIntensity = 1.05;
          } else {
            item.ring.rotation.x += delta * (0.45 + idx * 0.15);
            item.ring.rotation.y += delta * (0.6 - idx * 0.1);
            item.mat.color.setHex(themeObj.primaryHex);
            item.mat.emissive.setHex(themeObj.primaryHex);
            item.mat.emissiveIntensity = 0.65;
          }
        });
      }

      // Animate Board Tiles (hover lift + rotating energy prisms)
      for (let i = 0; i < tileEntries.length; i++) {
        const entry = tileEntries[i];
        const hoverBoost = hoveredIndex === entry.index ? 0.1 : 0;
        entry.group.position.y = THREE.MathUtils.damp(
          entry.group.position.y,
          entry.targetY + hoverBoost,
          10,
          delta
        );
        if (entry.prop && entry.prop.userData.propKind === "core") {
          entry.prop.rotation.y += delta * 1.6;
          entry.prop.position.y = 0.55 + Math.sin(elapsed * 2.6 + i) * 0.06;
        }
      }

      // Smoothly glide & hop Knight piece
      if (knightPiece.visible) {
        const dist = knightPiece.position.distanceTo(knightTargetPos);
        knightPiece.position.x = THREE.MathUtils.damp(
          knightPiece.position.x,
          knightTargetPos.x,
          9,
          delta
        );
        knightPiece.position.z = THREE.MathUtils.damp(
          knightPiece.position.z,
          knightTargetPos.z,
          9,
          delta
        );
        const hopHeight = dist > 0.15 ? Math.min(0.95, dist * 0.4) : 0;
        knightPiece.position.y = THREE.MathUtils.damp(
          knightPiece.position.y,
          knightTargetPos.y + hopHeight,
          10,
          delta
        );
      }

      // Animate floating 3D shooter targets & laser beam
      if (shooterGroup.visible) {
        for (let i = 0; i < shooterEntries.length; i++) {
          const entry = shooterEntries[i];
          entry.group.position.x =
            entry.baseX + Math.sin(elapsed * 0.9 + entry.phase) * 0.22;
          entry.group.position.y =
            entry.baseY + Math.cos(elapsed * 1.4 + entry.phase) * 0.16;
          const targetScale = hoveredTargetId === entry.id ? 1.13 : 1.0;
          const s = THREE.MathUtils.damp(entry.group.scale.x, targetScale, 10, delta);
          entry.group.scale.setScalar(s);
          entry.group.lookAt(camera.position);
        }
      }

      if (beamLife > 0) {
        beamLife = Math.max(0, beamLife - delta);
        laserMat.opacity = (beamLife / 0.22) * 0.92;
        if (beamLife <= 0) {
          laserBeam.visible = false;
        }
      }

      // Drift ambient neon motes
      for (let i = 0; i < MOTE_COUNT; i++) {
        const s = moteSeeds[i];
        const a = s.angle + elapsed * s.speed * 0.25;
        _dummy.position.set(
          Math.cos(a) * s.radius,
          s.yBase + Math.sin(elapsed * 1.3 + i) * 0.35,
          Math.sin(a) * s.radius
        );
        _dummy.rotation.y = elapsed * s.speed;
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        motesMesh.setMatrixAt(i, _dummy.matrix);
      }
      motesMesh.instanceMatrix.needsUpdate = true;

      if (isSoftwareGl || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      controls.dispose();
      clearBoardGroup();
      clearShooterTargets();
      for (const tex of labelTextureCache.values()) {
        tex.dispose();
      }
      labelTextureCache.clear();
      gridTexture.dispose();
      floorMat.dispose();
      floor.geometry.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      sharedPropCoreGeo.dispose();
      sharedWallGeo.dispose();
      sharedBeamGeo.dispose();
      laserMat.dispose();
      sharedTargetDiscGeo.dispose();
      sharedTargetRingGeo.dispose();
      launcherPad.geometry.dispose();
      launcherMat.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    sceneHooksRef.current?.rebuildBoard();
  }, [board]);

  useEffect(() => {
    sceneHooksRef.current?.updateColors(neonTheme);
  }, [neonTheme]);

  useEffect(() => {
    sceneHooksRef.current?.triggerCameraPreset(cameraPreset);
  }, [cameraPreset, resetCameraTrigger]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full select-none"
      aria-label="3D Neon Game Arena"
    />
  );
};
