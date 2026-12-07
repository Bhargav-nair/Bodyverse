import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { HabitContribution, ScoreBand, SystemId, TwinDaySnapshot } from '../engine/types';
import {
  CATALOG_BY_KEY,
  mapEntryToBodyverseSystem,
  MODEL_ATTRIBUTION,
  PICK_PRIORITY,
  type AnatomySex,
  type OpenAnatomySystem,
} from './twin3d/anatomyMapping';

interface BodyTwin3DProps {
  snapshot: TwinDaySnapshot;
  baselineSnapshot?: TwinDaySnapshot;
  selectedSystem: SystemId;
  viewMode: 'inside' | 'outside';
  theme: 'light' | 'dark';
  onSelectSystem: (id: SystemId) => void;
  onWebGLUnsupported?: () => void;
}

interface IndexedPart {
  key: string;
  label: string;
  bodyverseSystem: SystemId | 'skin';
  openSystem: OpenAnatomySystem;
  naturalColor: string;
  meshes: THREE.Mesh[];
  materials: THREE.MeshStandardMaterial[];
  center: THREE.Vector3;
}

interface ThreadVisual {
  tube: THREE.Mesh;
  bead: THREE.Mesh;
  orb: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  speed: number;
  phase: number;
}

const REPRESENTATIVE_KEY: Record<SystemId, string> = {
  nervous: 'brain',
  respiratory: 'lung_r',
  cardiovascular: 'heart',
  digestive: 'stomach',
  muscular: 'deltoid_r',
  skeletal: 'spine_thoracic',
};

const noRaycast: THREE.Mesh['raycast'] = () => {};

function bandHex(band: ScoreBand, theme: 'light' | 'dark'): string {
  switch (band) {
    case 'thriving':
      return theme === 'dark' ? '#24B4A5' : '#169C8E';
    case 'steady':
      return theme === 'dark' ? '#8C9BB3' : '#58657E';
    case 'strained':
      return theme === 'dark' ? '#E5AC3E' : '#D89B2B';
    case 'overloaded':
      return theme === 'dark' ? '#EA4858' : '#DC3546';
  }
}

function formatDayOffset(offset: number): string {
  if (offset === 0) return 'Today';
  return `${Math.abs(offset)}d ago`;
}

function formatHabitLabel(label: string): string {
  const clean = label.replace(/^Yesterday\s+/i, '');
  return clean.length > 22 ? `${clean.slice(0, 20)}…` : clean;
}

function createFresnelSkinMaterial(theme: 'light' | 'dark'): THREE.ShaderMaterial {
  const isDark = theme === 'dark';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(isDark ? '#6B88B8' : '#7B93B2') },
      uRim: { value: new THREE.Color(isDark ? '#9EC5F8' : '#3C5473') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uRim;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float f = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float rim = pow(f, 2.1);
        vec3 col = mix(uColor, uRim, rim);
        float light = 0.72 + 0.28 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.6, 0.8))), 0.0);
        gl_FragColor = vec4(col * light, 0.055 + 0.44 * rim);
      }
    `,
  });
}

export function BodyTwin3D({
  snapshot,
  baselineSnapshot,
  selectedSystem,
  viewMode,
  theme,
  onSelectSystem,
  onWebGLUnsupported,
}: BodyTwin3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelHolderRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const threadsGroupRef = useRef<THREE.Group | null>(null);
  const threadVisualsRef = useRef<ThreadVisual[]>([]);
  const plumbLineRef = useRef<THREE.Line | null>(null);
  const floorRingsRef = useRef<THREE.LineLoop[]>([]);

  const partsMapRef = useRef<Map<string, IndexedPart>>(new Map());
  const skinMeshesRef = useRef<THREE.Mesh[]>([]);
  const fresnelSkinMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const opaqueSkinMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const ghostSkinMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const ghostMeshRef = useRef<THREE.Mesh | null>(null);
  const interactableMeshesRef = useRef<THREE.Mesh[]>([]);
  const heartMeshesRef = useRef<{ mesh: THREE.Mesh; center: THREE.Vector3; baseScale: THREE.Vector3 }[]>([]);
  const lungMeshesRef = useRef<{ mesh: THREE.Mesh; baseScale: THREE.Vector3 }[]>([]);

  const [sex, setSex] = useState<AnatomySex>('male');
  const [modelLoading, setModelLoading] = useState(true);
  const [modelLoadError, setModelLoadError] = useState<string | null>(null);
  const [modelReadyVersion, setModelReadyVersion] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const [hoveredPart, setHoveredPart] = useState<{
    label: string;
    system: SystemId;
    x: number;
    y: number;
  } | null>(null);

  const [habitScreenCoords, setHabitScreenCoords] = useState<
    { id: string; x: number; y: number; visible: boolean }[]
  >([]);
  const habitWorldNodesRef = useRef<{ id: string; pos: THREE.Vector3 }[]>([]);

  const autoRotateRef = useRef(false);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  const cameraLerpRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(0.16, 0.96, 2.72),
    target: new THREE.Vector3(-0.08, 0.89, 0),
    active: false,
  });

  const latestPropsRef = useRef({
    snapshot,
    baselineSnapshot,
    selectedSystem,
    viewMode,
    theme,
    onSelectSystem,
  });
  latestPropsRef.current = {
    snapshot,
    baselineSnapshot,
    selectedSystem,
    viewMode,
    theme,
    onSelectSystem,
  };

  const threads = useMemo<HabitContribution[]>(() => {
    return snapshot.contributions
      .filter((c) => c.systemId === selectedSystem)
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 4);
  }, [snapshot.contributions, selectedSystem]);

  const animateCameraTo = (pos: [number, number, number], target: [number, number, number]) => {
    cameraLerpRef.current = {
      pos: new THREE.Vector3(...pos),
      target: new THREE.Vector3(...target),
      active: true,
    };
  };

  // ── 1. INITIALIZE RENDERER, LIGHTING, CAMERA & LOOP ────────────────
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLUnsupported?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 440, container.clientHeight || 470);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 580;
    const camera = new THREE.PerspectiveCamera(37, width / height, 0.08, 30);
    camera.position.set(0.16, 0.96, 2.72);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 0.85;
    controls.enablePan = false;
    controls.minDistance = 0.75;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.target.set(-0.08, 0.89, 0);
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      cameraLerpRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Clinical Studio Lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#3d4c66', 1.25);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffffff', 1.45);
    key.position.set(2.0, 3.0, 2.5);
    scene.add(key);

    const fill = new THREE.DirectionalLight('#93c5fd', 0.65);
    fill.position.set(-2.2, 1.6, 1.4);
    scene.add(fill);

    const rim = new THREE.DirectionalLight('#47D4C4', 0.75);
    rim.position.set(-0.5, 2.2, -2.5);
    scene.add(rim);

    // Concentric floor reference rings
    const ringRadii = [0.3, 0.5, 0.74];
    const rings: THREE.LineLoop[] = [];
    for (const r of ringRadii) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.002, Math.sin(a) * r));
      }
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: '#6e788c',
        transparent: true,
        opacity: 0.22,
      });
      const loop = new THREE.LineLoop(geom, mat);
      scene.add(loop);
      rings.push(loop);
    }
    floorRingsRef.current = rings;

    // Vertical plumb line for Outside posture mode
    const plumbGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0, 1.88, 0),
    ]);
    const plumbMat = new THREE.LineDashedMaterial({
      color: '#169C8E',
      dashSize: 0.04,
      gapSize: 0.03,
      transparent: true,
      opacity: 0.65,
    });
    const plumbLine = new THREE.Line(plumbGeom, plumbMat);
    plumbLine.computeLineDistances();
    plumbLine.visible = false;
    scene.add(plumbLine);
    plumbLineRef.current = plumbLine;

    const modelHolder = new THREE.Group();
    scene.add(modelHolder);
    modelHolderRef.current = modelHolder;

    const threadsGroup = new THREE.Group();
    scene.add(threadsGroup);
    threadsGroupRef.current = threadsGroup;

    // Skin materials
    fresnelSkinMatRef.current = createFresnelSkinMaterial(latestPropsRef.current.theme);
    opaqueSkinMatRef.current = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#CFD8E6'),
      roughness: 0.54,
      metalness: 0.03,
      clearcoat: 0.08,
    });
    ghostSkinMatRef.current = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#6e788c'),
      wireframe: true,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });

    // Raycaster for organ hover + click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const pickHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactableMeshesRef.current, false);
      if (hits.length === 0) return null;

      // Prefer organs/vessels/nerves over muscles/ribs when both overlap under cursor
      const sorted = [...hits].sort((a, b) => {
        const pa = PICK_PRIORITY[(a.object.userData.openSystem as OpenAnatomySystem) ?? 'skeleton'] ?? 0;
        const pb = PICK_PRIORITY[(b.object.userData.openSystem as OpenAnatomySystem) ?? 'skeleton'] ?? 0;
        if (pa !== pb) return pb - pa;
        return a.distance - b.distance;
      });
      const best = sorted[0];
      if (!best) return null;
      const sys = best.object.userData.bodyverseSystem as SystemId | undefined;
      const label = (best.object.userData.anatomyLabel as string) ?? sys ?? '';
      if (!sys) return null;
      return {
        sys,
        label,
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (latestPropsRef.current.viewMode !== 'inside') {
        setHoveredPart(null);
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const hit = pickHit(e.clientX, e.clientY);
      if (hit) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredPart({ label: hit.label, system: hit.sys, x: hit.x, y: hit.y });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredPart(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || latestPropsRef.current.viewMode !== 'inside') return;
      const hit = pickHit(e.clientX, e.clientY);
      if (hit) {
        latestPropsRef.current.onSelectSystem(hit.sys);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(300, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation loop
    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let frameCount = 0;

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      frameCount += 1;

      const {
        snapshot: snap,
        baselineSnapshot: baseSnap,
        selectedSystem: activeSys,
        viewMode: mode,
      } = latestPropsRef.current;

      // 1. Heartbeat lub-dub pulse synced to restingHrEst BPM
      const bpm = Math.max(45, Math.min(120, snap.vitals.restingHrEst || 65));
      const beatPeriod = 60 / bpm;
      const beatPhase = (elapsed % beatPeriod) / beatPeriod;
      const lub = Math.exp(-Math.pow((beatPhase - 0.12) / 0.055, 2));
      const dub = 0.65 * Math.exp(-Math.pow((beatPhase - 0.28) / 0.05, 2));
      const heartPulse = 1 + (lub + dub) * 0.075;

      for (const h of heartMeshesRef.current) {
        h.mesh.scale.set(
          h.baseScale.x * heartPulse,
          h.baseScale.y * heartPulse,
          h.baseScale.z * heartPulse,
        );
      }

      // 2. Respiratory lung expansion (~14 breaths/min)
      const breathWave = Math.sin(elapsed * 1.45) * 0.5 + 0.5;
      for (const l of lungMeshesRef.current) {
        l.mesh.scale.set(
          l.baseScale.x * (1 + breathWave * 0.03),
          l.baseScale.y * (1 + breathWave * 0.02),
          l.baseScale.z * (1 + breathWave * 0.035),
        );
      }

      // 3. Subtle posture tilt & fullness morphing on the body holder
      if (modelHolderRef.current) {
        const posture = snap.external.postureScore;
        const slump = Math.max(0, (88 - posture) / 60);
        const targetPitch = mode === 'outside' ? slump * 0.095 : 0.0;
        const fullness = mode === 'outside' ? 0.96 + (snap.external.muscleFullness / 100) * 0.08 : 1.0;

        modelHolderRef.current.rotation.x += (targetPitch - modelHolderRef.current.rotation.x) * 0.1;
        modelHolderRef.current.scale.x += (fullness - modelHolderRef.current.scale.x) * 0.1;
        modelHolderRef.current.scale.z += (fullness - modelHolderRef.current.scale.z) * 0.1;
        modelHolderRef.current.rotation.y = Math.sin(elapsed * 0.45) * 0.025;
      }

      // Ghost baseline posture overlay in Outside mode
      if (ghostMeshRef.current) {
        const showGhost =
          mode === 'outside' &&
          Boolean(baseSnap) &&
          baseSnap?.date !== snap.date &&
          Math.abs((baseSnap?.external.postureScore ?? snap.external.postureScore) - snap.external.postureScore) >= 4;
        ghostMeshRef.current.visible = showGhost;
        if (showGhost && baseSnap) {
          const baseSlump = Math.max(0, (88 - baseSnap.external.postureScore) / 60);
          ghostMeshRef.current.rotation.x = baseSlump * 0.095;
        }
      }

      // 4. Pulse emissive intensity on selected system
      if (mode === 'inside') {
        const pulseGlow = 0.34 + 0.14 * Math.sin(elapsed * 2.8);
        for (const part of partsMapRef.current.values()) {
          if (part.bodyverseSystem === activeSys) {
            for (const m of part.materials) {
              m.emissiveIntensity = pulseGlow;
            }
          }
        }
      }

      // 5. Animate causal habit beads along 3D splines
      for (const tv of threadVisualsRef.current) {
        tv.tube.visible = mode === 'inside';
        tv.bead.visible = mode === 'inside';
        tv.orb.visible = mode === 'inside';
        if (mode === 'inside') {
          const t = (elapsed * tv.speed + tv.phase) % 1;
          tv.curve.getPointAt(t, tv.bead.position);
        }
      }

      if (mode === 'inside' && habitWorldNodesRef.current.length > 0 && frameCount % 2 === 0) {
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const projected = habitWorldNodesRef.current.map((node) => {
          const v = node.pos.clone().project(camera);
          const x = (v.x * 0.5 + 0.5) * w;
          const y = (-v.y * 0.5 + 0.5) * h;
          const visible = v.z < 1 && x > -40 && x < w + 40 && y > -20 && y < h + 20;
          return { id: node.id, x, y, visible };
        });
        setHabitScreenCoords(projected);
      }

      // 6. Smooth Camera tween & OrbitControls
      if (cameraLerpRef.current.active) {
        camera.position.lerp(cameraLerpRef.current.pos, 0.075);
        controls.target.lerp(cameraLerpRef.current.target, 0.075);
        if (camera.position.distanceTo(cameraLerpRef.current.pos) < 0.01) {
          cameraLerpRef.current.active = false;
        }
      }
      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 1.1;
      controls.update();

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineLoop) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      fresnelSkinMatRef.current?.dispose();
      opaqueSkinMatRef.current?.dispose();
      ghostSkinMatRef.current?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onWebGLUnsupported]);

  // ── 2. LOAD REAL OPEN ANATOMY 3D GLB MODEL (MALE / FEMALE) ─────────
  useEffect(() => {
    const holder = modelHolderRef.current;
    const scene = sceneRef.current;
    if (!holder || !scene) return;

    let cancelled = false;
    setModelLoading(true);
    setModelLoadError(null);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const modelPath = `/models/anatomy-${sex}.glb`;
    loader.load(
      modelPath,
      (gltf) => {
        if (cancelled) return;

        // Clear any previous loaded body
        while (holder.children.length > 0) {
          const child = holder.children[0]!;
          holder.remove(child);
          child.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry.dispose();
              if (Array.isArray(obj.material)) {
                obj.material.forEach((m) => m.dispose());
              } else if (
                obj.material !== fresnelSkinMatRef.current &&
                obj.material !== opaqueSkinMatRef.current
              ) {
                obj.material.dispose();
              }
            }
          });
        }
        if (ghostMeshRef.current && ghostMeshRef.current.parent) {
          ghostMeshRef.current.parent.remove(ghostMeshRef.current);
          ghostMeshRef.current = null;
        }

        const root = gltf.scene;
        const newParts = new Map<string, IndexedPart>();
        const newSkinMeshes: THREE.Mesh[] = [];
        const newInteractables: THREE.Mesh[] = [];
        const newHearts: { mesh: THREE.Mesh; center: THREE.Vector3; baseScale: THREE.Vector3 }[] = [];
        const newLungs: { mesh: THREE.Mesh; baseScale: THREE.Vector3 }[] = [];

        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          let owner: THREE.Object3D | null = obj;
          while (owner && !CATALOG_BY_KEY[owner.name]) owner = owner.parent;
          if (!owner) return;

          const entry = CATALOG_BY_KEY[owner.name]!;
          const bodyverseSys = mapEntryToBodyverseSystem(entry);

          if (bodyverseSys === 'skin') {
            obj.material = fresnelSkinMatRef.current!;
            obj.raycast = noRaycast;
            obj.renderOrder = 10;
            newSkinMeshes.push(obj);

            // Create lightweight wireframe ghost clone for Outside posture comparison
            if (!ghostMeshRef.current && ghostSkinMatRef.current) {
              const ghost = new THREE.Mesh(obj.geometry, ghostSkinMatRef.current);
              ghost.raycast = noRaycast;
              ghost.visible = false;
              scene.add(ghost);
              ghostMeshRef.current = ghost;
            }
            return;
          }

          const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(entry.color),
            roughness: entry.system === 'skeleton' ? 0.65 : entry.system === 'vessels' ? 0.35 : 0.48,
            metalness: 0.04,
            transparent: true,
            opacity: 0.85,
          });
          obj.material = mat;
          obj.userData.anatomyKey = entry.key;
          obj.userData.anatomyLabel = entry.label;
          obj.userData.openSystem = entry.system;
          obj.userData.bodyverseSystem = bodyverseSys;
          newInteractables.push(obj);

          if (entry.key === 'heart') {
            newHearts.push({ mesh: obj, center: new THREE.Vector3(), baseScale: obj.scale.clone() });
          } else if (entry.key === 'lung_l' || entry.key === 'lung_r') {
            newLungs.push({ mesh: obj, baseScale: obj.scale.clone() });
          }

          let part = newParts.get(entry.key);
          if (!part) {
            part = {
              key: entry.key,
              label: entry.label,
              bodyverseSystem: bodyverseSys,
              openSystem: entry.system,
              naturalColor: entry.color,
              meshes: [],
              materials: [],
              center: new THREE.Vector3(),
            };
            newParts.set(entry.key, part);
          }
          part.meshes.push(obj);
          part.materials.push(mat);
        });

        // Compute world bounding centers for each part (used to anchor causal threads)
        holder.add(root);
        holder.updateMatrixWorld(true);
        const box = new THREE.Box3();
        for (const part of newParts.values()) {
          box.makeEmpty();
          for (const m of part.meshes) box.expandByObject(m);
          box.getCenter(part.center);
        }

        partsMapRef.current = newParts;
        skinMeshesRef.current = newSkinMeshes;
        interactableMeshesRef.current = newInteractables;
        heartMeshesRef.current = newHearts;
        lungMeshesRef.current = newLungs;

        setModelLoading(false);
        setModelReadyVersion((v) => v + 1);
      },
      undefined,
      () => {
        if (cancelled) return;
        setModelLoading(false);
        setModelLoadError('Could not load 3D anatomy file.');
        onWebGLUnsupported?.();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [sex, onWebGLUnsupported]);

  // ── 3. SYNC SYSTEM COLORS, SKIN SHADER & OUTSIDE MODE ──────────────
  useEffect(() => {
    const isDark = theme === 'dark';

    // Update Fresnel skin uniforms for theme
    if (fresnelSkinMatRef.current) {
      fresnelSkinMatRef.current.uniforms.uColor?.value.set(isDark ? '#6B88B8' : '#7B93B2');
      fresnelSkinMatRef.current.uniforms.uRim?.value.set(isDark ? '#9EC5F8' : '#3C5473');
    }

    // Update opaque skin material for Outside Future-You view
    if (opaqueSkinMatRef.current) {
      const freshFactor = Math.max(0, Math.min(1, snapshot.external.freshnessProxy / 100));
      const baseColor = new THREE.Color(isDark ? '#586B89' : '#D5DCE6');
      const healthyTint = new THREE.Color(isDark ? '#24B4A5' : '#A9C8C5');
      baseColor.lerp(healthyTint, freshFactor * 0.25);
      opaqueSkinMatRef.current.color.copy(baseColor);
    }

    // Apply skin material based on Inside vs Outside
    for (const skinMesh of skinMeshesRef.current) {
      skinMesh.material = viewMode === 'inside' ? fresnelSkinMatRef.current! : opaqueSkinMatRef.current!;
      skinMesh.renderOrder = viewMode === 'inside' ? 10 : 0;
    }

    if (plumbLineRef.current) {
      plumbLineRef.current.visible = viewMode === 'outside';
    }

    floorRingsRef.current.forEach((ring) => {
      const mat = ring.material as THREE.LineBasicMaterial;
      mat.color.set(isDark ? '#475569' : '#94a3b8');
      mat.opacity = isDark ? 0.28 : 0.24;
    });

    // Style all 140+ internal structures by Bodyverse system score & selection
    for (const part of partsMapRef.current.values()) {
      if (part.bodyverseSystem === 'skin') continue;

      if (viewMode === 'outside') {
        for (const m of part.meshes) m.visible = false;
        continue;
      }

      const sys = snapshot.systems[part.bodyverseSystem];
      const highlightHex = bandHex(sys.band, theme);
      const isSelected = part.bodyverseSystem === selectedSystem;

      // Hide unselected muscles to keep internal organs crystal clear (show them when Muscular is selected)
      const shouldShow = part.bodyverseSystem !== 'muscular' || isSelected;
      for (const m of part.meshes) m.visible = shouldShow;
      if (!shouldShow) continue;

      for (const mat of part.materials) {
        if (isSelected) {
          mat.color.set(highlightHex);
          mat.emissive.set(highlightHex);
          mat.emissiveIntensity = 0.34;
          mat.opacity = part.bodyverseSystem === 'muscular' ? 0.65 : 0.96;
          mat.transparent = mat.opacity < 1;
          mat.depthWrite = mat.opacity >= 0.95;
        } else {
          mat.color.set(part.naturalColor);
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0.0;
          mat.opacity = part.bodyverseSystem === 'skeletal' ? 0.22 : 0.24;
          mat.transparent = true;
          mat.depthWrite = false;
        }
        mat.needsUpdate = true;
      }
    }
  }, [snapshot, selectedSystem, viewMode, theme, modelReadyVersion]);

  // Smooth camera transition between Inside and Outside
  useEffect(() => {
    if (viewMode === 'outside') {
      animateCameraTo([1.85, 0.98, 2.05], [0, 0.89, 0]);
    } else {
      animateCameraTo([0.16, 0.96, 2.72], [-0.08, 0.89, 0]);
    }
  }, [viewMode]);

  // ── 4. REBUILD 3D CAUSAL HABIT THREADS INTO REAL ORGAN ANCHORS ──────
  useEffect(() => {
    const group = threadsGroupRef.current;
    if (!group) return;

    for (const tv of threadVisualsRef.current) {
      tv.tube.geometry.dispose();
      (tv.tube.material as THREE.Material).dispose();
      tv.bead.geometry.dispose();
      (tv.bead.material as THREE.Material).dispose();
      tv.orb.geometry.dispose();
      (tv.orb.material as THREE.Material).dispose();
      group.remove(tv.tube, tv.bead, tv.orb);
    }
    threadVisualsRef.current = [];
    habitWorldNodesRef.current = [];

    if (viewMode !== 'inside' || threads.length === 0 || modelLoading) {
      setHabitScreenCoords([]);
      return;
    }

    const repKey = REPRESENTATIVE_KEY[selectedSystem];
    const targetPart = partsMapRef.current.get(repKey);
    const targetWorld = targetPart
      ? targetPart.center.clone()
      : new THREE.Vector3(0, 1.22, 0.04);

    const newVisuals: ThreadVisual[] = [];
    const newWorldNodes: { id: string; pos: THREE.Vector3 }[] = [];

    threads.forEach((t, idx) => {
      const startY = 1.46 - idx * 0.25;
      const startPos = new THREE.Vector3(-0.48, startY, 0.04);
      const mid1 = new THREE.Vector3(-0.26, startY * 0.85 + targetWorld.y * 0.15, 0.14);
      const mid2 = new THREE.Vector3(targetWorld.x - 0.12, targetWorld.y, targetWorld.z + 0.09);

      const curve = new THREE.CatmullRomCurve3([startPos, mid1, mid2, targetWorld.clone()]);
      const isPos = t.delta >= 0;
      const colorHex = isPos
        ? theme === 'dark' ? '#24B4A5' : '#169C8E'
        : theme === 'dark' ? '#EA4858' : '#DC3546';

      const radius = Math.min(0.0085, Math.max(0.0036, Math.abs(t.delta) * 0.00042));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 28, radius, 8, false),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.62 }),
      );
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 2.1, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      );
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 12, 12),
        new THREE.MeshBasicMaterial({ color: colorHex }),
      );
      orb.position.copy(startPos);

      group.add(tube, bead, orb);
      newVisuals.push({
        tube,
        bead,
        orb,
        curve,
        speed: 0.42 + Math.min(0.35, Math.abs(t.delta) * 0.015),
        phase: idx * 0.23,
      });
      newWorldNodes.push({ id: t.id, pos: startPos.clone() });
    });

    threadVisualsRef.current = newVisuals;
    habitWorldNodesRef.current = newWorldNodes;
  }, [threads, selectedSystem, viewMode, theme, modelLoading, modelReadyVersion]);

  const hoveredSystemData = hoveredPart ? snapshot.systems[hoveredPart.system] : null;

  return (
    <>
      {expanded ? (
        <div
          className="twin-expand-backdrop"
          onClick={() => setExpanded(false)}
          aria-hidden="true"
        />
      ) : null}
      <div
        className={`twin-3d-stage${expanded ? ' is-expanded' : ''}`}
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 52% 44%, #1A2334 0%, #0A0D12 85%)'
              : 'radial-gradient(circle at 52% 44%, #FFFFFF 0%, #E7ECF3 85%)',
        }}
      >
      {/* WebGL Canvas Mount */}
      <div
        ref={mountRef}
        aria-label={`Interactive 3D anatomical twin (${sex}) in ${viewMode} mode`}
        style={{ width: '100%', height: '100%', touchAction: 'none' }}
      />

      {/* Loading Indicator while GLB parses */}
      {modelLoading ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-subtle)',
            color: 'var(--ink-muted)',
            fontSize: '0.86rem',
            fontWeight: 500,
          }}
        >
          Loading 3D anatomical twin…
        </div>
      ) : null}

      {modelLoadError ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--signal-red-ink)',
            fontSize: '0.85rem',
            padding: '1rem',
          }}
        >
          {modelLoadError}
        </div>
      ) : null}

      {/* Crisp HTML Habit Origin Pills synced to 3D Causal Thread Anchors */}
      {!modelLoading &&
        viewMode === 'inside' &&
        threads.map((t) => {
          const coord = habitScreenCoords.find((c) => c.id === t.id);
          if (!coord || !coord.visible) return null;
          const isPos = t.delta >= 0;
          return (
            <div
              key={t.id}
              style={{
                position: 'absolute',
                left: `${Math.max(8, Math.min(coord.x - 122, 160))}px`,
                top: `${Math.max(12, Math.min(coord.y - 20, 400))}px`,
                pointerEvents: 'none',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                borderLeft: `3px solid ${isPos ? 'var(--signal-teal)' : 'var(--signal-red)'}`,
                borderRadius: '6px',
                padding: '4px 8px',
                minWidth: '116px',
                maxWidth: '142px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
              }}
            >
              <div
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {formatHabitLabel(t.habitLabel)}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '6px',
                  fontSize: '0.67rem',
                }}
              >
                <span className={isPos ? 'delta-pos' : 'delta-neg'}>
                  {t.delta >= 0 ? '+' : ''}
                  {t.delta.toFixed(1)}
                </span>
                <span style={{ color: 'var(--ink-subtle)' }}>{formatDayOffset(t.dayOffset)}</span>
              </div>
            </div>
          );
        })}

      {/* Hover Tooltip with Exact Organ Structure Name + System Score */}
      {hoveredPart && hoveredSystemData ? (
        <div
          style={{
            position: 'absolute',
            left: `${Math.min(hoveredPart.x + 12, 260)}px`,
            top: `${Math.max(8, hoveredPart.y - 38)}px`,
            pointerEvents: 'none',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: '6px',
            padding: '4px 8px',
            fontSize: '0.74rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1px',
            zIndex: 5,
          }}
        >
          <span style={{ fontWeight: 700 }}>{hoveredPart.label}</span>
          <span style={{ color: 'var(--ink-muted)', fontSize: '0.7rem' }}>
            {hoveredSystemData.name} · {Math.round(hoveredSystemData.score)}/100
          </span>
        </div>
      ) : null}

      {/* Top-right 3D Controls (Sex, Camera Views, Spin) */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          display: 'flex',
          gap: '4px',
          flexWrap: 'wrap',
          justifyContent: 'flex-end',
        }}
      >
        <div className="segmented-toggle" role="group" aria-label="Anatomy model sex" style={{ padding: '2px' }}>
          <button
            type="button"
            className="seg-btn"
            style={{ minHeight: '26px', padding: '0 7px', fontSize: '0.71rem' }}
            aria-pressed={sex === 'male'}
            onClick={() => setSex('male')}
          >
            Male
          </button>
          <button
            type="button"
            className="seg-btn"
            style={{ minHeight: '26px', padding: '0 7px', fontSize: '0.71rem' }}
            aria-pressed={sex === 'female'}
            onClick={() => setSex('female')}
          >
            Female
          </button>
        </div>

        <button
          type="button"
          className="icon-btn"
          style={{ minHeight: '30px', minWidth: 'auto', padding: '0 8px', fontSize: '0.72rem' }}
          onClick={() => animateCameraTo([0, 0.96, 2.72], [0, 0.89, 0])}
        >
          Front
        </button>
        <button
          type="button"
          className="icon-btn"
          style={{ minHeight: '30px', minWidth: 'auto', padding: '0 8px', fontSize: '0.72rem' }}
          onClick={() => animateCameraTo([2.45, 0.98, 0.45], [0, 0.89, 0])}
        >
          Side
        </button>
        <button
          type="button"
          className={autoRotate ? 'btn-primary' : 'icon-btn'}
          style={{ minHeight: '30px', minWidth: 'auto', padding: '0 8px', fontSize: '0.72rem' }}
          aria-pressed={autoRotate}
          onClick={() => setAutoRotate((v) => !v)}
        >
          Spin
        </button>
        <button
          type="button"
          className={expanded ? 'btn-primary' : 'icon-btn'}
          style={{ minHeight: '30px', minWidth: 'auto', padding: '0 8px', fontSize: '0.72rem' }}
          aria-pressed={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Close' : 'Expand'}
        </button>
      </div>

      {/* Bottom caption + CC BY 4.0 Attribution */}
      <div
        style={{
          position: 'absolute',
          bottom: '7px',
          left: '10px',
          right: '10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '8px',
          pointerEvents: 'none',
          fontSize: '0.69rem',
          color: 'var(--ink-subtle)',
        }}
      >
        <span title={MODEL_ATTRIBUTION}>
          Drag to orbit · Scroll to zoom{viewMode === 'inside' ? ' · Click any organ' : ''}
        </span>
        <span className="numeral" style={{ whiteSpace: 'nowrap' }}>
          {viewMode === 'inside'
            ? `${Math.round(snapshot.vitals.restingHrEst)} bpm pulse`
            : `Posture ${Math.round(snapshot.external.postureScore)}/100`}
        </span>
      </div>
      </div>
    </>
  );
}
