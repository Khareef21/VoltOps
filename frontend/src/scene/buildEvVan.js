import * as THREE from 'three';

/**
 * Builds a sleek procedural electric commercial cargo van matching the dark
 * metallic EV van reference. Grounded so the bottoms of the tires rest flush at y = 0.
 * Forward direction is +Z, right side (charge port side facing charger) is +X.
 */
export function buildEvVan() {
  const root = new THREE.Group();
  root.name = 'ev_van';

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4046,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const bodyDarkMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    metalness: 0.45,
    roughness: 0.5,
  });

  const claddingMat = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    metalness: 0.1,
    roughness: 0.82,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101820,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.9,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141516,
    metalness: 0.05,
    roughness: 0.9,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x25282c,
    metalness: 0.65,
    roughness: 0.38,
  });

  const alloyHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x6f7782,
    metalness: 0.85,
    roughness: 0.28,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf0fdfa,
    emissive: 0xcffafe,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.1,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xdc2626,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.1,
  });

  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x141618,
    roughness: 0.7,
    metalness: 0.2,
  });

  const portInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0f1214,
    roughness: 0.65,
    metalness: 0.3,
  });

  const portRingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Van dimensions (meters-like scale)
  const wheelRadius = 0.36;
  const wheelWidth = 0.24;
  const halfTrack = 0.86;
  const frontAxleZ = 1.46;
  const rearAxleZ = -1.36;
  const bodyWidth = 1.88;

  // Suspended chassis group (gentle suspension pitch when braking/accelerating)
  const chassis = new THREE.Group();
  chassis.name = 'ev_van_chassis';
  root.add(chassis);

  // Side silhouette profile extruded along X (length along Z, height along Y)
  // Shape X maps to +Z (inverted after rotateY(-Math.PI/2) -> shape X = -Z, so careful)
  const profile = new THREE.Shape();
  // Coordinates: x = local Z position, y = height above ground
  profile.moveTo(-2.12, 0.32);
  profile.lineTo(2.14, 0.32);
  profile.quadraticCurveTo(2.26, 0.34, 2.27, 0.48);
  profile.lineTo(2.26, 0.86);
  profile.quadraticCurveTo(2.24, 1.01, 2.04, 1.07);
  // Sloped hood
  profile.lineTo(1.42, 1.21);
  // Angled windshield
  profile.lineTo(0.84, 1.92);
  profile.quadraticCurveTo(0.72, 2.02, 0.52, 2.03);
  // Flat commercial van roof with subtle crown
  profile.lineTo(-1.92, 2.02);
  profile.quadraticCurveTo(-2.1, 2.0, -2.14, 1.82);
  profile.lineTo(-2.18, 0.48);
  profile.quadraticCurveTo(-2.17, 0.34, -2.12, 0.32);

  const extrudeWidth = bodyWidth - 0.14;
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 16,
  });
  // Center extrusion around Z=0 before rotating so shape X -> +Z
  bodyGeo.translate(0, 0, -extrudeWidth / 2);
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassis.add(bodyMesh);

  // Lower dark bumper & rocker skirt
  const skirtGeo = new THREE.BoxGeometry(bodyWidth + 0.02, 0.16, 4.44);
  const skirt = new THREE.Mesh(skirtGeo, claddingMat);
  skirt.position.set(0, 0.33, 0.04);
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  chassis.add(skirt);

  // Front bumper molding
  const frontBumperGeo = new THREE.BoxGeometry(bodyWidth + 0.06, 0.24, 0.32);
  const frontBumper = new THREE.Mesh(frontBumperGeo, claddingMat);
  frontBumper.position.set(0, 0.44, 2.18);
  frontBumper.castShadow = true;
  chassis.add(frontBumper);

  // Rear bumper molding
  const rearBumperGeo = new THREE.BoxGeometry(bodyWidth + 0.06, 0.24, 0.22);
  const rearBumper = new THREE.Mesh(rearBumperGeo, claddingMat);
  rearBumper.position.set(0, 0.42, -2.14);
  rearBumper.castShadow = true;
  chassis.add(rearBumper);

  // Subtle closed EV front grille panel
  const grilleGeo = new THREE.BoxGeometry(1.18, 0.26, 0.05);
  const grille = new THREE.Mesh(grilleGeo, bodyDarkMat);
  grille.position.set(0, 0.72, 2.275);
  chassis.add(grille);

  // Teal VoltOps accent trim line across nose
  const noseAccentMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.3,
  });
  const noseAccent = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.02), noseAccentMat);
  noseAccent.position.set(0, 0.87, 2.285);
  chassis.add(noseAccent);

  // Headlights (left & right)
  const headGeo = new THREE.BoxGeometry(0.36, 0.11, 0.08);
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(headGeo, headlightMat);
    hl.position.set(side * 0.68, 0.9, 2.25);
    hl.rotation.y = side * -0.18;
    chassis.add(hl);
  }

  // Vertical rear taillights (just like the cargo van reference)
  const tailGeo = new THREE.BoxGeometry(0.11, 0.56, 0.08);
  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(tailGeo, taillightMat);
    tl.position.set(side * 0.86, 0.88, -2.18);
    chassis.add(tl);
  }

  // Rear high-mount brake strip
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.03), taillightMat);
  chmsl.position.set(0, 1.98, -2.07);
  chassis.add(chmsl);

  // Windshield pane
  const windShape = new THREE.Shape();
  windShape.moveTo(-0.76, 0);
  windShape.lineTo(0.76, 0);
  windShape.lineTo(0.68, 0.86);
  windShape.lineTo(-0.68, 0.86);
  windShape.closePath();
  const windGeo = new THREE.ExtrudeGeometry(windShape, {
    depth: 0.02,
    bevelEnabled: false,
  });
  windGeo.translate(0, 0, -0.01);
  const windshield = new THREE.Mesh(windGeo, glassMat);
  windshield.position.set(0, 1.24, 1.44);
  windshield.rotation.x = -0.685;
  chassis.add(windshield);

  // Front side cab windows (left & right)
  const cabWinShape = new THREE.Shape();
  cabWinShape.moveTo(0.48, 1.22);
  cabWinShape.lineTo(1.36, 1.22);
  cabWinShape.lineTo(0.84, 1.83);
  cabWinShape.lineTo(0.48, 1.83);
  cabWinShape.closePath();
  const cabWinGeo = new THREE.ExtrudeGeometry(cabWinShape, {
    depth: 0.02,
    bevelEnabled: false,
  });
  cabWinGeo.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(cabWinGeo, glassMat);
    win.position.set(side * (bodyWidth / 2 - 0.005), 0, 0);
    if (side === -1) win.position.x -= 0.02;
    chassis.add(win);
  }

  // Sliding cargo door seam & rear door center seam (subtle realism without clutter)
  for (const side of [-1, 1]) {
    const doorSeamRear = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.46, 0.018), seamMat);
    doorSeamRear.position.set(side * (bodyWidth / 2 + 0.002), 1.12, -1.04);
    chassis.add(doorSeamRear);

    const doorSeamFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.46, 0.018), seamMat);
    doorSeamFront.position.set(side * (bodyWidth / 2 + 0.002), 1.12, 0.36);
    chassis.add(doorSeamFront);

    // Side body crease line
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 3.65), bodyDarkMat);
    crease.position.set(side * (bodyWidth / 2 + 0.002), 1.14, -0.35);
    chassis.add(crease);

    // Door handles
    const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.16), claddingMat);
    handle1.position.set(side * (bodyWidth / 2 + 0.012), 1.07, 0.62);
    chassis.add(handle1);

    const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.14), claddingMat);
    handle2.position.set(side * (bodyWidth / 2 + 0.012), 1.07, 0.16);
    chassis.add(handle2);

    // Side mirrors
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.06), claddingMat);
    mirrorArm.position.set(side * (bodyWidth / 2 + 0.07), 1.27, 1.14);
    chassis.add(mirrorArm);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.19, 0.09), bodyDarkMat);
    mirrorCap.position.set(side * (bodyWidth / 2 + 0.16), 1.32, 1.11);
    mirrorCap.castShadow = true;
    chassis.add(mirrorCap);
  }

  // Rear cargo double doors split line & subtle handles
  const rearCenterSeam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.5, 0.018), seamMat);
  rearCenterSeam.position.set(0, 1.22, -2.185);
  chassis.add(rearCenterSeam);

  for (const side of [-1, 1]) {
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.016), glassMat);
    rWin.position.set(side * 0.42, 1.56, -2.175);
    chassis.add(rWin);
  }

  const rearHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.04), claddingMat);
  rearHandle.position.set(0.08, 1.12, -2.195);
  chassis.add(rearHandle);

  // Subtle roof rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 2.55), bodyDarkMat);
    rail.position.set(side * 0.66, 2.08, -0.62);
    chassis.add(rail);
  }

  // Charge port bay on front-right fender (+X side, matching the reference van!)
  const portGroup = new THREE.Group();
  portGroup.name = 'charge_port';
  portGroup.position.set(bodyWidth / 2 + 0.004, 1.02, 1.62);
  chassis.add(portGroup);

  const portRecess = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.24), portInteriorMat);
  portRecess.position.set(-0.015, 0, 0);
  portGroup.add(portRecess);

  const portSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.04, 18),
    alloyHighlightMat,
  );
  portSocket.rotation.z = Math.PI / 2;
  portSocket.position.set(0.002, 0, 0);
  portGroup.add(portSocket);

  const portRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.064, 0.011, 10, 24),
    portRingMat,
  );
  portRing.rotation.y = Math.PI / 2;
  portRing.position.set(0.016, 0, 0);
  portGroup.add(portRing);

  // Hinged charge port lid pivoted along its rear edge (-Z local edge)
  const lidPivot = new THREE.Group();
  lidPivot.name = 'charge_port_lid_pivot';
  lidPivot.position.set(0.022, 0, -0.125);
  portGroup.add(lidPivot);

  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.23, 0.25), bodyMat);
  lidMesh.position.set(0, 0, 0.125);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);

  // Tiny teal inner lip on the lid
  const lidInner = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.17, 0.19), bodyDarkMat);
  lidInner.position.set(-0.012, 0, 0.125);
  lidPivot.add(lidInner);

  // Anchor point where the charging cable plug seats (local to portGroup)
  const socketAnchor = new THREE.Object3D();
  socketAnchor.position.set(0.065, 0, 0);
  portGroup.add(socketAnchor);

  // Wheel arch flares (4 dark cladding arches)
  const archGeo = new THREE.CylinderGeometry(
    wheelRadius + 0.085,
    wheelRadius + 0.085,
    0.09,
    24,
    1,
    false,
    0,
    Math.PI,
  );
  archGeo.rotateZ(Math.PI / 2);

  const wheelPositions = [
    [-halfTrack, wheelRadius, frontAxleZ],
    [halfTrack, wheelRadius, frontAxleZ],
    [-halfTrack, wheelRadius, rearAxleZ],
    [halfTrack, wheelRadius, rearAxleZ],
  ];

  // Dark wheel well backing cylinders so there's never a see-through gap
  const wellGeo = new THREE.CylinderGeometry(wheelRadius + 0.06, wheelRadius + 0.06, 0.3, 20);
  wellGeo.rotateZ(Math.PI / 2);

  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelWidth + 0.015, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.24, wheelRadius * 0.24, wheelWidth + 0.035, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelWidth + 0.028, 0.036, wheelRadius * 1.12);

  for (const [wx, wy, wz] of wheelPositions) {
    const well = new THREE.Mesh(wellGeo, claddingMat);
    well.position.set(wx > 0 ? wx - 0.05 : wx + 0.05, wy + 0.03, wz);
    chassis.add(well);

    const arch = new THREE.Mesh(archGeo, claddingMat);
    arch.position.set(wx > 0 ? bodyWidth / 2 + 0.01 : -bodyWidth / 2 - 0.01, wy + 0.01, wz);
    chassis.add(arch);

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);
    root.add(wheelGroup);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheelGroup.add(rim);

    const hub = new THREE.Mesh(hubGeo, alloyHighlightMat);
    wheelGroup.add(hub);

    // Subtle 5-spoke dark steel/alloy pattern so rolling motion reads unmistakably
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyHighlightMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    wheels.push(wheelGroup);
  }

  // Soft radial contact shadow directly beneath the van
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 512;
  const sctx = shadowCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(128, 256, 30, 128, 256, 220);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 512);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 5.4),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  const colorAmber = new THREE.Color(0xf59e0b);
  const colorGreen = new THREE.Color(0x22c55e);
  const colorTeal = new THREE.Color(0x5eead4);
  const workColor = new THREE.Color();

  /**
   * @param {number} openAmount 0 = closed, 1 = open hinged outward
   * @param {number} chargeState 0 = amber/idle, 1 = green/complete
   * @param {number} wheelAngle cumulative wheel spin in radians
   * @param {number} pitch subtle acceleration pitch
   */
  function update({ openAmount = 0, chargeState = 0, isPlugged = true, wheelAngle = 0, pitch = 0 }) {
    // Hinged lid swings forward-outward (+X) around rear vertical hinge
    lidPivot.rotation.y = openAmount * 1.42;

    if (isPlugged) {
      workColor.copy(colorAmber).lerp(colorGreen, chargeState);
    } else {
      workColor.copy(colorTeal).lerp(colorAmber, Math.max(0, 1 - openAmount) * 0.4);
    }
    portRingMat.color.copy(workColor);
    portRingMat.emissive.copy(workColor);

    chassis.rotation.x = pitch;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].rotation.x = wheelAngle;
    }
  }

  function setTheme(isDark) {
    bodyMat.color.setHex(isDark ? 0x3b4046 : 0x2c3239);
    contactShadow.material.opacity = isDark ? 0.75 : 0.36;
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    shadowTex.dispose();
  }

  return {
    root,
    socketAnchor,
    wheelRadius,
    update,
    setTheme,
    dispose,
  };
}
