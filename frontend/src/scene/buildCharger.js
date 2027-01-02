import * as THREE from 'three';

/**
 * Builds the sleek brushed-metal EV pedestal charger inspired by the attached
 * charging station image, complete with a live CanvasTexture battery % display,
 * amber↔green status LED bar, holster, and dynamic spring-animated charging cable.
 */
export function buildCharger() {
  const root = new THREE.Group();
  root.name = 'ev_charger';

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x8a8f96,
    metalness: 0.78,
    roughness: 0.34,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x16181a,
    metalness: 0.3,
    roughness: 0.52,
  });

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    metalness: 0.4,
    roughness: 0.65,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.05,
  });

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x151618,
    roughness: 0.72,
    metalness: 0.12,
  });

  const plugMat = new THREE.MeshStandardMaterial({
    color: 0x1e2124,
    roughness: 0.48,
    metalness: 0.35,
  });

  const plugAccentMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x5eead4,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  // Ground plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.48), baseMat);
  plinth.position.y = 0.04;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Main brushed steel pedestal column
  const column = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.92, 0.28), metalMat);
  column.position.y = 1.04;
  column.castShadow = true;
  column.receiveShadow = true;
  root.add(column);

  // Top bevel cap
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.3), darkTrimMat);
  cap.position.y = 2.025;
  cap.castShadow = true;
  root.add(cap);

  // Front dark glass bezel facing -X toward the parked van
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.64, 0.22), darkTrimMat);
  bezel.position.set(-0.252, 1.48, 0);
  root.add(bezel);

  // Live CanvasTexture display showing charging % counting up
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 256;
  displayCanvas.height = 512;
  const ctx = displayCanvas.getContext('2d');
  const displayTex = new THREE.CanvasTexture(displayCanvas);
  displayTex.colorSpace = THREE.SRGBColorSpace;

  const screenGeo = new THREE.PlaneGeometry(0.19, 0.48);
  const screenMat = new THREE.MeshBasicMaterial({ map: displayTex });
  // Screen mounted facing -X (towards van & camera 3/4 side)
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(-0.268, 1.5, 0);
  screen.rotation.y = -Math.PI / 2;
  root.add(screen);

  // Secondary front-facing (+Z) status display so front camera shot also reads clearly
  const frontBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.64, 0.03), darkTrimMat);
  frontBezel.position.set(0, 1.48, 0.142);
  root.add(frontBezel);

  const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.52), screenMat);
  frontScreen.position.set(0, 1.49, 0.159);
  root.add(frontScreen);

  // Status LED light bar across top front & side edges
  const ledTop = new THREE.Mesh(new THREE.BoxGeometry(0.515, 0.055, 0.295), ledMat);
  ledTop.position.set(0, 1.94, 0);
  root.add(ledTop);

  // Small holster dock on -X side facing the van
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.12), darkTrimMat);
  holster.position.set(-0.29, 0.96, 0.02);
  holster.castShadow = true;
  root.add(holster);

  // Cable origin point on charger side
  const cableOrigin = new THREE.Object3D();
  cableOrigin.position.set(-0.28, 0.88, 0.02);
  root.add(cableOrigin);

  // Coiled standby cable loop hanging on side (decorative anchor matching photo)
  const coilPts = [
    new THREE.Vector3(-0.29, 0.96, 0.05),
    new THREE.Vector3(-0.34, 0.72, 0.18),
    new THREE.Vector3(-0.33, 0.44, 0.02),
    new THREE.Vector3(-0.33, 0.68, -0.14),
    new THREE.Vector3(-0.30, 0.92, -0.04),
  ];
  const coilCurve = new THREE.CatmullRomCurve3(coilPts, false);
  const coilMesh = new THREE.Mesh(
    new THREE.TubeGeometry(coilCurve, 28, 0.018, 8, false),
    cableMat,
  );
  coilMesh.castShadow = true;
  root.add(coilMesh);

  // Dynamic plug head (moves from van socket to charger holster on unplug)
  const plugGroup = new THREE.Group();
  plugGroup.name = 'charge_plug';
  const plugBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.09), plugMat);
  plugBody.castShadow = true;
  plugGroup.add(plugBody);
  const plugNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.08, 12), darkTrimMat);
  plugNozzle.rotation.z = Math.PI / 2;
  plugNozzle.position.x = -0.085;
  plugGroup.add(plugNozzle);
  const plugBand = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.096, 0.096), plugAccentMat);
  plugBand.position.x = 0.01;
  plugGroup.add(plugBand);

  // Dynamic charging cable mesh (pre-allocated world-space control points updated via setAttribute)
  const cableSegments = 22;
  const cableRadial = 8;
  const initialCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.9, 0),
    new THREE.Vector3(-0.4, 0.4, 0),
    new THREE.Vector3(-0.8, 0.5, 0),
    new THREE.Vector3(-1.1, 1.0, 0),
  ]);
  const cableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(initialCurve, cableSegments, 0.02, cableRadial, false),
    cableMat,
  );
  cableMesh.castShadow = true;
  cableMesh.frustumCulled = false;

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const targetPlug = new THREE.Vector3();
  const holsterWorld = new THREE.Vector3();
  const colorAmber = new THREE.Color(0xf59e0b);
  const colorGreen = new THREE.Color(0x22c55e);
  const workColor = new THREE.Color();

  // Reusable curve helper
  const curvePts = [p0, p1, p2, p3];
  const cableCurve = new THREE.CatmullRomCurve3(curvePts);

  // Cache last rendered display text so canvas only redraws when pct/state changes
  let lastPct = -1;
  let lastMode = '';

  function drawScreen(pct, mode) {
    const rounded = Math.round(pct);
    if (rounded === lastPct && mode === lastMode) return;
    lastPct = rounded;
    lastMode = mode;

    ctx.fillStyle = '#0c0e10';
    ctx.fillRect(0, 0, 256, 512);

    // Subtle top divider
    const accent = mode === 'green' ? '#22c55e' : '#f59e0b';
    ctx.fillStyle = accent;
    ctx.fillRect(28, 36, 200, 6);

    ctx.font = '600 24px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(237, 236, 231, 0.65)';
    ctx.textAlign = 'center';
    ctx.fillText('BAY 01', 128, 92);

    // Percentage readout
    ctx.font = '700 84px "Schibsted Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#edece7';
    ctx.fillText(`${rounded}%`, 128, 224);

    // Progress bar
    const barX = 32;
    const barY = 266;
    const barW = 192;
    const barH = 18;
    ctx.fillStyle = '#22262a';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = accent;
    ctx.fillRect(barX, barY, Math.max(4, barW * (rounded / 100)), barH);

    // Status label
    ctx.font = '600 22px "DM Mono", monospace';
    ctx.fillStyle = accent;
    const statusText =
      mode === 'green' ? 'CHARGED' : mode === 'unplugged' ? 'UNPLUGGED' : 'CHARGING';
    ctx.fillText(statusText, 128, 344);

    // Subtle VoltOps mark
    ctx.font = '600 18px "DM Mono", monospace';
    ctx.fillStyle = 'rgba(94, 234, 212, 0.72)';
    ctx.fillText('VOLTOPS', 128, 456);

    displayTex.needsUpdate = true;
  }

  let lastUnplugT = -1;
  let lastSockX = 1e9;
  let lastSockY = 1e9;
  let lastSockZ = 1e9;

  /**
   * Updates charger light, screen percentage, and cable geometry.
   * @param {Object} params
   * @param {number} params.pct battery percentage 0..100
   * @param {number} params.greenBlend 0 = amber, 1 = green
   * @param {string} params.mode 'charging' | 'green' | 'unplugged'
   * @param {number} params.unplugT 0 = plugged into van, 1 = retracted to charger holster (with spring overshoot)
   * @param {THREE.Vector3} params.socketWorldPos world-space position of van socket
   */
  function update({ pct, greenBlend, mode, unplugT, socketWorldPos }) {
    // Update LED light bar color (amber -> green -> amber)
    workColor.copy(colorAmber).lerp(colorGreen, greenBlend);
    ledMat.color.copy(workColor);
    ledMat.emissive.copy(workColor);

    plugAccentMat.color.copy(greenBlend > 0.5 ? colorGreen : colorAmber);
    plugAccentMat.emissive.copy(greenBlend > 0.5 ? colorGreen : colorAmber);

    // Update CanvasTexture screen
    drawScreen(pct, mode);

    const moved =
      Math.abs(unplugT - lastUnplugT) > 0.0008 ||
      (unplugT < 0.99 &&
        (Math.abs(socketWorldPos.x - lastSockX) > 0.002 ||
          Math.abs(socketWorldPos.y - lastSockY) > 0.002 ||
          Math.abs(socketWorldPos.z - lastSockZ) > 0.002));

    if (!moved) return;
    lastUnplugT = unplugT;
    lastSockX = socketWorldPos.x;
    lastSockY = socketWorldPos.y;
    lastSockZ = socketWorldPos.z;

    // Compute world-space cable endpoints
    cableOrigin.getWorldPosition(p0);
    holster.getWorldPosition(holsterWorld);
    holsterWorld.x -= 0.08;
    holsterWorld.y += 0.02;

    // Smoothly move plug between van socket and charger holster using spring-eased unplugT
    targetPlug.copy(socketWorldPos).lerp(holsterWorld, unplugT);
    // Slight outward recoil bump during release
    const releaseArc = Math.sin(Math.min(1, Math.max(0, unplugT)) * Math.PI);
    targetPlug.x += releaseArc * 0.14;
    targetPlug.y += releaseArc * 0.16;

    plugGroup.position.copy(targetPlug);
    plugGroup.rotation.z = THREE.MathUtils.lerp(0, -0.58, Math.min(1, Math.max(0, unplugT)));
    plugGroup.rotation.y = THREE.MathUtils.lerp(0, 0.15, Math.min(1, Math.max(0, unplugT)));

    // Control points drape down naturally under gravity with a slight sway from release velocity
    p3.copy(targetPlug);
    p3.x += 0.06;

    const sag = 0.52 + (1 - Math.abs(unplugT - 0.5) * 2) * 0.16;
    p1.set(
      THREE.MathUtils.lerp(p0.x, p3.x, 0.32),
      Math.max(0.08, Math.min(p0.y, p3.y) - sag * 0.85),
      THREE.MathUtils.lerp(p0.z, p3.z, 0.25) + releaseArc * 0.12,
    );
    p2.set(
      THREE.MathUtils.lerp(p0.x, p3.x, 0.72),
      Math.max(0.12, Math.min(p0.y, p3.y) - sag * 0.65),
      THREE.MathUtils.lerp(p0.z, p3.z, 0.78) - releaseArc * 0.08,
    );

    const oldGeo = cableMesh.geometry;
    cableMesh.geometry = new THREE.TubeGeometry(cableCurve, cableSegments, 0.02, cableRadial, false);
    oldGeo.dispose();
  }

  function setTheme(isDark) {
    metalMat.color.setHex(isDark ? 0x8f969e : 0x565c64);
    baseMat.color.setHex(isDark ? 0x22252a : 0x333840);
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    plugGroup.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        obj.material?.dispose();
      }
    });
    cableMesh.geometry?.dispose();
    cableMesh.material?.dispose();
    displayTex.dispose();
  }

  // Initial draw
  drawScreen(35, 'charging');

  return {
    root,
    plugGroup,
    cableMesh,
    update,
    setTheme,
    dispose,
  };
}
