import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildEvVan } from './buildEvVan.js';
import { buildCharger } from './buildCharger.js';
import { LANDING_VEHICLES, STATUS_META } from '../data/landingVehicles.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range01 = (v, a, b) => clamp01((v - a) / (b - a));
const smoothstep = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Slope geometry function: flat launch pad near z=0, gentle downhill slope along +Z,
// flattening smoothly at the closing arrival bay near z=76..92.
const SLOPE_START = 3.2;
const SLOPE_END = 72;
const SLOPE_RAMP = 5.5;
const SLOPE_GRADE = 0.095; // subtle architectural incline

function trackY(z) {
  if (z <= SLOPE_START) return 0;
  const total = SLOPE_END - SLOPE_START;
  const maxDrop = SLOPE_GRADE * (total - SLOPE_RAMP);
  if (z >= SLOPE_END) return -maxDrop;
  const t = z - SLOPE_START;
  if (t < SLOPE_RAMP) {
    return (-SLOPE_GRADE * t * t) / (2 * SLOPE_RAMP);
  }
  const mid = total - SLOPE_RAMP;
  if (t < mid) {
    return -SLOPE_GRADE * (t - SLOPE_RAMP * 0.5);
  }
  const d = t - mid;
  return -maxDrop + (SLOPE_GRADE * (SLOPE_RAMP - d) * (SLOPE_RAMP - d)) / (2 * SLOPE_RAMP);
}

function trackSlopeAngle(z) {
  const eps = 0.25;
  const dy = trackY(z + eps) - trackY(z - eps);
  return Math.atan2(-dy, eps * 2); // positive pitch = nose tilted down
}

// Track Z position for each of the 6 vehicle marker stations
export const STATION_Z = [14.5, 24.0, 33.5, 43.0, 52.5, 62.0];
const VAN_END_Z = 76.5;

function detectSoftwareGl(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const param = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof param === 'string' && /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(param)) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Scroll-driven 3D scene engine for the VoltOps landing page.
 * Pure imperative Three.js mounted on a dedicated container element.
 */
export function createVoltOpsScene({
  container,
  initialDark = true,
  onFrame,
  onContextLost,
  onContextRestored,
}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    '3D scene of an electric fleet van charging at a pedestal station, unplugging, and driving past six vehicle status bays.',
  );
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });

  const isSoftwareGl = detectSoftwareGl(renderer.getContext());
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const darkBg = new THREE.Color(0x161614);
  const lightBg = new THREE.Color(0xe8e7e2);
  scene.background = initialDark ? darkBg.clone() : lightBg.clone();
  scene.fog = new THREE.FogExp2(initialDark ? 0x161614 : 0xe8e7e2, 0.022);

  // Studio IBL reflections via RoomEnvironment on every device
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 180);

  // Three-point architectural lighting rig
  const hemi = new THREE.HemisphereLight(0xdceeff, 0x262421, initialDark ? 0.95 : 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, initialDark ? 2.4 : 2.1);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 36;
  const sBound = 9;
  keyLight.shadow.camera.left = -sBound;
  keyLight.shadow.camera.right = sBound;
  keyLight.shadow.camera.top = sBound;
  keyLight.shadow.camera.bottom = -sBound;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x5eead4, initialDark ? 1.15 : 0.6);
  rimLight.position.set(-8, 5, -10);
  scene.add(rimLight);

  // Subtle sculpted roadway slope ribbon + architectural lane lines
  const roadLen = 112;
  const roadZStart = -16;
  const roadSegs = 120;
  const roadWidth = 10.5;
  const roadGeo = new THREE.PlaneGeometry(roadWidth, roadLen, 8, roadSegs);
  roadGeo.rotateX(-Math.PI / 2);
  roadGeo.translate(0, 0, roadZStart + roadLen / 2);
  const posAttr = roadGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const z = posAttr.getZ(i);
    posAttr.setY(i, trackY(z));
  }
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    color: initialDark ? 0x20201d : 0xdcdad3,
    roughness: 0.78,
    metalness: 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Wide surrounding ground apron following the exact same slope
  const groundGeo = new THREE.PlaneGeometry(90, roadLen + 20, 4, 80);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, -0.03, roadZStart + roadLen / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const z = gPos.getZ(i);
    gPos.setY(i, trackY(z) - 0.035);
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    color: initialDark ? 0x171715 : 0xe7e5df,
    roughness: 0.95,
    metalness: 0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Crisp subtle edge curb rails along both sides of the slope
  const edgeRailMat = new THREE.MeshStandardMaterial({
    color: initialDark ? 0x2f3235 : 0xc2c0b8,
    roughness: 0.55,
    metalness: 0.25,
  });

  const buildSlopeLine = (xOffset, width, heightOffset, mat) => {
    const geo = new THREE.PlaneGeometry(width, roadLen, 1, roadSegs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(xOffset, heightOffset, roadZStart + roadLen / 2);
    const attr = geo.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      attr.setY(i, trackY(attr.getZ(i)) + heightOffset);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  buildSlopeLine(-roadWidth / 2 + 0.12, 0.08, 0.012, edgeRailMat);
  buildSlopeLine(roadWidth / 2 - 0.12, 0.08, 0.012, edgeRailMat);

  // Subtle dashed center lane ticks for crisp sense of speed
  const dashMat = new THREE.MeshBasicMaterial({
    color: initialDark ? 0x3b3d3b : 0xb8b5ac,
    transparent: true,
    opacity: 0.65,
  });
  const dashGeo = new THREE.PlaneGeometry(0.08, 1.35);
  dashGeo.rotateX(-Math.PI / 2);
  const dashCount = 24;
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < dashCount; i++) {
    const z = -6 + i * 3.8;
    dummy.position.set(0, trackY(z) + 0.014, z);
    dummy.rotation.set(trackSlopeAngle(z), 0, 0);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  scene.add(dashes);

  // Subtle bay floor outline around the charger launch pad
  const padMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.28,
  });
  const padEdges = [
    [0, 3.05, 3.4, 0.045],
    [0, -3.05, 3.4, 0.045],
    [-1.7, 0, 0.045, 6.14],
    [1.7, 0, 0.045, 6.14],
  ];
  for (const [px, pz, sx, sz] of padEdges) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), padMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(px, 0.015, pz);
    scene.add(bar);
  }

  // Stop bay line at the end of the slope
  const endLine = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.1), padMat);
  endLine.rotation.x = -Math.PI / 2;
  endLine.position.set(0, trackY(VAN_END_Z + 2.4) + 0.018, VAN_END_Z + 2.4);
  scene.add(endLine);

  // Hero EV Cargo Van + Pedestal Charger
  const van = buildEvVan();
  scene.add(van.root);

  const charger = buildCharger();
  charger.root.position.set(2.18, 0, 1.62);
  scene.add(charger.root);
  scene.add(charger.plugGroup);
  scene.add(charger.cableMesh);

  // Six minimalist architectural bay markers along the slope (one per vehicle)
  // No photos — pure sculptural plinth + status bar whose world anchor projects to DOM panels
  const stationAnchors = [];
  const stationMeshes = [];
  const pillarGeo = new THREE.BoxGeometry(0.14, 1.55, 0.14);
  const plinthGeo = new THREE.BoxGeometry(0.54, 0.08, 0.54);
  const capStripGeo = new THREE.BoxGeometry(0.16, 0.34, 0.16);
  const markerMat = new THREE.MeshStandardMaterial({
    color: initialDark ? 0x26292b : 0xb8b6ae,
    roughness: 0.42,
    metalness: 0.6,
  });

  LANDING_VEHICLES.forEach((v, idx) => {
    const z = STATION_Z[idx];
    const side = idx % 2 === 0 ? -1 : 1; // alternate left/right like board-ride-portfolio
    const x = side * 3.1;
    const y = trackY(z);
    const meta = STATUS_META[v.statusKey] || STATUS_META.planned;

    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const pBase = new THREE.Mesh(plinthGeo, markerMat);
    pBase.position.y = 0.04;
    pBase.castShadow = !isSoftwareGl;
    pBase.receiveShadow = true;
    grp.add(pBase);

    const pillar = new THREE.Mesh(pillarGeo, markerMat);
    pillar.position.y = 0.81;
    pillar.castShadow = !isSoftwareGl;
    grp.add(pillar);

    const statusMat = new THREE.MeshStandardMaterial({
      color: meta.color,
      emissive: meta.color,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const cap = new THREE.Mesh(capStripGeo, statusMat);
    cap.position.y = 1.42;
    grp.add(cap);

    // Subtle ground guide strip pointing toward the vehicle lane
    const tick = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.05),
      new THREE.MeshBasicMaterial({
        color: meta.color,
        transparent: true,
        opacity: 0.45,
      }),
    );
    tick.rotation.x = -Math.PI / 2;
    tick.position.set(-side * 0.9, 0.015, 0);
    grp.add(tick);

    scene.add(grp);
    stationMeshes.push(grp);

    const anchor = new THREE.Object3D();
    anchor.position.set(side * 2.95, y + 1.85, z);
    scene.add(anchor);
    stationAnchors.push(anchor);
  });

  // Subtle architectural overhead light strip portal framing the start bay
  const portalMat = new THREE.MeshStandardMaterial({
    color: initialDark ? 0x1d1f21 : 0xc6c4bc,
    roughness: 0.55,
    metalness: 0.45,
  });
  const portalStripMat = new THREE.MeshBasicMaterial({ color: 0xe6fffb });
  const portalLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.22), portalMat);
  portalLeft.position.set(-3.4, 1.8, -0.8);
  portalLeft.castShadow = !isSoftwareGl;
  scene.add(portalLeft);
  const portalRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.22), portalMat);
  portalRight.position.set(3.4, 1.8, -0.8);
  portalRight.castShadow = !isSoftwareGl;
  scene.add(portalRight);
  const portalTop = new THREE.Mesh(new THREE.BoxGeometry(6.98, 0.22, 0.42), portalMat);
  portalTop.position.set(0, 3.6, -0.8);
  portalTop.castShadow = !isSoftwareGl;
  scene.add(portalTop);
  const portalLightBar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.035, 0.08), portalStripMat);
  portalLightBar.position.set(0, 3.48, -0.8);
  scene.add(portalLightBar);

  // Subtle overhead distance ribs along the slope for spatial depth
  const ribGeo = new THREE.BoxGeometry(0.08, 0.04, 0.08);
  for (let i = 0; i < 6; i++) {
    const z = STATION_Z[i];
    const y = trackY(z);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(ribGeo, portalMat);
      post.position.set(side * 5.1, y + 0.02, z);
      scene.add(post);
    }
  }

  // Pre-allocated math helpers for zero GC in loop
  const socketWorldPos = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const currentCamPos = new THREE.Vector3(6.0, 2.35, 5.4);
  const currentLook = new THREE.Vector3(0.75, 1.05, 0.7);
  const tmpProj = new THREE.Vector3();
  const panelProjections = LANDING_VEHICLES.map(() => ({
    x: 0,
    y: 0,
    visible: false,
    focus: 0,
    entered: false,
  }));

  // Theme handling
  let isDark = initialDark;
  function setDark(nextDark) {
    isDark = nextDark;
    const bgHex = nextDark ? 0x161614 : 0xe8e7e2;
    scene.background.setHex(bgHex);
    scene.fog.color.setHex(bgHex);
    hemi.intensity = nextDark ? 0.95 : 1.35;
    keyLight.intensity = nextDark ? 2.4 : 2.1;
    rimLight.intensity = nextDark ? 1.15 : 0.6;
    roadMat.color.setHex(nextDark ? 0x20201d : 0xdcdad3);
    groundMat.color.setHex(nextDark ? 0x171715 : 0xe7e5df);
    edgeRailMat.color.setHex(nextDark ? 0x2f3235 : 0xc2c0b8);
    dashMat.color.setHex(nextDark ? 0x3b3d3b : 0xb8b5ac);
    markerMat.color.setHex(nextDark ? 0x26292b : 0xb8b6ae);
    portalMat.color.setHex(nextDark ? 0x1d1f21 : 0xc6c4bc);
    portalStripMat.color.setHex(nextDark ? 0xe6fffb : 0x5eead4);
    van.setTheme(nextDark);
    charger.setTheme(nextDark);
  }

  // Spring state for charging cable release recoil
  let springPos = 0;
  let springVel = 0;

  // Scroll & damped state
  let targetProgress = 0;
  let smoothProgress = 0;
  let lastVanZ = 0;
  let wheelAngle = 0;
  let pitchSmooth = 0;
  let width = 1;
  let height = 1;
  let rafId = 0;
  let running = true;
  let lastTime = performance.now();
  let lastScrollVelocity = 0;
  let needsInitialSnap = true;
  const maxEntered = new Array(LANDING_VEHICLES.length).fill(false);

  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, rect.width || window.innerWidth);
    height = Math.max(1, rect.height || window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  resize();

  function setTargetProgress(p) {
    targetProgress = clamp01(p);
  }

  // Context loss / restore resilience
  const handleLost = (e) => {
    e.preventDefault();
    running = false;
    onContextLost?.();
  };
  const handleRestored = () => {
    running = true;
    lastTime = performance.now();
    onContextRestored?.();
    schedule();
  };
  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  function step(now) {
    if (!running) return;
    const rawDt = (now - lastTime) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    lastTime = now;

    // Smooth exponential damping on scroll progress (matches board-ride-portfolio feel)
    const damp = 1 - Math.exp(-8.5 * dt);
    const prevSmooth = smoothProgress;
    if (needsInitialSnap) {
      smoothProgress = targetProgress;
    } else {
      smoothProgress += (targetProgress - smoothProgress) * damp;
    }
    const p = smoothProgress;
    lastScrollVelocity = (smoothProgress - prevSmooth) / dt;

    // === TIMELINE CHOREOGRAPHY ===
    // 1. HERO:      0.00 .. 0.06  (parked, plugged, amber light, 35%)
    // 2. CHARGING:  0.06 .. 0.20  (battery counts 35% -> 100%, light turns green)
    // 3. UNPLUG:    0.20 .. 0.28  (spring recoil cable release, light returns amber, lid opens)
    // 4. DRIVE:     0.28 .. 0.78  (drives down slope past 6 vehicle bays)
    // 5. FEATURES:  0.78 .. 0.89  (diagonal paper wipe transition, van keeps rolling)
    // 6. CLOSING:   0.89 .. 1.00  (van slows & stops at end of slope)

    const chargeT = easeInOutCubic(range01(p, 0.06, 0.19));
    const batteryPct = 35 + chargeT * 65;

    // Charger light: amber at hero, smoothly green during/end of charging, back to amber on unplug
    const greenIn = smoothstep(range01(p, 0.12, 0.19));
    const greenOut = 1 - smoothstep(range01(p, 0.205, 0.255));
    const greenBlend = greenIn * greenOut;

    let chargerMode = 'charging';
    if (p >= 0.215) chargerMode = 'unplugged';
    else if (greenBlend > 0.45) chargerMode = 'green';

    // Spring-driven unplug motion (target flips 0 -> 1 at p = 0.205)
    const unplugTarget = p >= 0.205 ? 1 : 0;
    const stiffness = 135;
    const damping = 12.5;
    const force = -stiffness * (springPos - unplugTarget) - damping * springVel;
    springVel += force * dt;
    springPos += springVel * dt;
    const unplugT = needsInitialSnap ? unplugTarget : springPos;

    // Charge port lid swings open right as cable detaches and stays open while departing,
    // softly closing once cruising past the first bay
    const lidOpen = smoothstep(range01(p, 0.21, 0.27));
    const lidClose = 1 - smoothstep(range01(p, 0.36, 0.44));
    const openAmount = Math.max(0, lidOpen * lidClose);

    // Van travel along the slope Z axis
    const driveT = range01(p, 0.285, 0.94);
    // Smooth S-curve acceleration & gentle braking stop at the end
    const driveEase =
      driveT < 0.08
        ? (driveT * driveT) / (2 * 0.08 * 0.92)
        : driveT > 0.88
          ? 1 - ((1 - driveT) * (1 - driveT)) / (2 * 0.12 * 0.92)
          : (driveT - 0.04) / 0.92;
    const vanZ = clamp01(driveEase) * VAN_END_Z;
    const vanY = trackY(vanZ);
    const slopeAngle = trackSlopeAngle(vanZ);

    // Calculate speed & wheel rotation
    const dz = vanZ - lastVanZ;
    lastVanZ = vanZ;
    wheelAngle += dz / van.wheelRadius;

    // Subtle suspension pitch when accelerating or braking
    const speedNorm = Math.min(1, Math.abs(lastScrollVelocity) * 6);
    const targetPitch = Math.abs(dz) > 0.0005 ? (driveT > 0.82 ? 0.032 : -0.02) * speedNorm : 0;
    pitchSmooth += (targetPitch - pitchSmooth) * (1 - Math.exp(-7 * dt));

    van.root.position.set(0, vanY, vanZ);
    van.root.rotation.set(slopeAngle, 0, 0);
    van.root.updateMatrixWorld(true);

    // Update van parts
    van.update({
      openAmount,
      chargeState: greenBlend,
      isPlugged: p < 0.215,
      wheelAngle,
      pitch: pitchSmooth,
    });

    // Update charger & cable
    van.socketAnchor.getWorldPosition(socketWorldPos);
    charger.update({
      pct: batteryPct,
      greenBlend,
      mode: chargerMode,
      unplugT: Math.max(-0.08, Math.min(1.18, unplugT)),
      socketWorldPos,
    });

    // Follow key light shadow frustum tightly with the van
    keyLight.position.set(6.5, vanY + 10.5, vanZ + 5.5);
    keyLight.target.position.set(0, vanY, vanZ + 1);

    // === CAMERA CHOREOGRAPHY ===
    // Smoothly morph between:
    // - Hero shot: crisp 3/4 side showing both van & pedestal charger, negative space top-right for wordmark
    // - Charging close-in: focuses nicely on charger display + cable + charge port lid
    // - Chase drive shot: low cinematic 3/4 tracking shot gliding past the 6 bays
    // - Closing shot: calm architectural front-3/4 pullback as van stops
    const toChargeCam = smoothstep(range01(p, 0.05, 0.14));
    const toUnplugCam = smoothstep(range01(p, 0.19, 0.28));
    const toDriveCam = smoothstep(range01(p, 0.28, 0.37));
    const toCloseCam = smoothstep(range01(p, 0.86, 0.97));

    // Hero shot
    let cx = 6.2;
    let cy = 2.35;
    let cz = 5.4;
    let lx = 0.65;
    let ly = 1.08;
    let lz = 0.55;

    // Blend toward charging detail shot (charger display & charge port clearly visible)
    cx = THREE.MathUtils.lerp(cx, 4.35, toChargeCam);
    cy = THREE.MathUtils.lerp(cy, 1.72, toChargeCam);
    cz = THREE.MathUtils.lerp(cz, 4.85, toChargeCam);
    lx = THREE.MathUtils.lerp(lx, 1.38, toChargeCam);
    ly = THREE.MathUtils.lerp(ly, 1.24, toChargeCam);
    lz = THREE.MathUtils.lerp(lz, 1.62, toChargeCam);

    // Slight pullback during unplug spring action so both plug & open lid shine
    cx = THREE.MathUtils.lerp(cx, 5.1, toUnplugCam * (1 - toDriveCam));
    cy = THREE.MathUtils.lerp(cy, 1.9, toUnplugCam * (1 - toDriveCam));
    cz = THREE.MathUtils.lerp(cz, 4.55, toUnplugCam * (1 - toDriveCam));

    // Blend into dynamic chasing 3/4 view down the slope
    const chaseSide = 4.6 + Math.sin(p * 10.5) * 0.65;
    const chaseX = chaseSide;
    const chaseY = vanY + 2.55;
    const chaseZ = vanZ - 6.6;
    const chaseLX = 0;
    const chaseLY = vanY + 1.05;
    const chaseLZ = vanZ + 3.2;

    cx = THREE.MathUtils.lerp(cx, chaseX, toDriveCam);
    cy = THREE.MathUtils.lerp(cy, chaseY, toDriveCam);
    cz = THREE.MathUtils.lerp(cz, chaseZ, toDriveCam);
    lx = THREE.MathUtils.lerp(lx, chaseLX, toDriveCam);
    ly = THREE.MathUtils.lerp(ly, chaseLY, toDriveCam);
    lz = THREE.MathUtils.lerp(lz, chaseLZ, toDriveCam);

    // Closing serene architectural stop shot (van framed cleanly on right, copy left)
    const closeX = 5.4;
    const closeY = vanY + 2.1;
    const closeZ = vanZ + 6.4;
    const closeLX = -1.1;
    const closeLY = vanY + 1.1;
    const closeLZ = vanZ - 0.4;

    cx = THREE.MathUtils.lerp(cx, closeX, toCloseCam);
    cy = THREE.MathUtils.lerp(cy, closeY, toCloseCam);
    cz = THREE.MathUtils.lerp(cz, closeZ, toCloseCam);
    lx = THREE.MathUtils.lerp(lx, closeLX, toCloseCam);
    ly = THREE.MathUtils.lerp(ly, closeLY, toCloseCam);
    lz = THREE.MathUtils.lerp(lz, closeLZ, toCloseCam);

    desiredCamPos.set(cx, cy, cz);
    desiredLook.set(lx, ly, lz);

    if (needsInitialSnap) {
      currentCamPos.copy(desiredCamPos);
      currentLook.copy(desiredLook);
      needsInitialSnap = false;
    } else {
      const camDamp = 1 - Math.exp(-6.2 * dt);
      currentCamPos.lerp(desiredCamPos, camDamp);
      currentLook.lerp(desiredLook, camDamp);
    }

    camera.position.copy(currentCamPos);
    camera.lookAt(currentLook);

    // Subtle FOV breathing on drive speed
    const targetFov = 42 + Math.min(4, Math.abs(dz) * 5.2);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5 * dt));
      camera.updateProjectionMatrix();
    }

    // Project 3D anchor positions for the 6 vehicle panels
    for (let i = 0; i < stationAnchors.length; i++) {
      const dist = Math.abs(vanZ - STATION_Z[i]);
      const proj = panelProjections[i];
      // Show panel gracefully as van approaches & passes
      const activeRange = 9.2;
      const focus = clamp01(1 - dist / activeRange);
      if (focus > 0.16) maxEntered[i] = true;

      tmpProj.copy(stationAnchors[i].position).project(camera);
      const sx = (tmpProj.x * 0.5 + 0.5) * width;
      const sy = (-tmpProj.y * 0.5 + 0.5) * height;
      const inFront = tmpProj.z >= -1 && tmpProj.z <= 1;

      proj.x = sx;
      proj.y = sy;
      proj.focus = easeOutCubic(focus);
      proj.visible = inFront && focus > 0.04 && p > 0.28 && p < 0.84;
      proj.entered = maxEntered[i];
    }

    renderer.render(scene, camera);

    onFrame?.({
      progress: p,
      batteryPct,
      greenBlend,
      chargerMode,
      isUnplugged: unplugT > 0.35,
      vanZ,
      panelProjections,
      isDark,
    });

    schedule();
  }

  function schedule() {
    if (!running) return;
    if (isSoftwareGl) {
      // Pace frames politely on software WebGL so UI stays responsive
      rafId = requestAnimationFrame((now) => setTimeout(() => step(now), 28));
    } else {
      rafId = requestAnimationFrame(step);
    }
  }

  schedule();

  function dispose() {
    running = false;
    cancelAnimationFrame(rafId);
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', handleRestored);
    van.dispose();
    charger.dispose();
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    envRT.dispose();
    renderer.dispose();
    if (canvas.parentElement === container) {
      container.removeChild(canvas);
    }
  }

  return {
    resize,
    setTargetProgress,
    setDark,
    dispose,
  };
}
