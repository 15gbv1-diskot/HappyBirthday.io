import * as THREE from "../../vendor/three/three.module.min.js";

const laneColors = [0x69c5ef, 0xffaa61];
const worldX = (x) => x - 50;
const worldZ = (y) => y - 32;

export function createBonkScene(map, { lanes, pads, groundView, onLost }) {
  const canvas = map.querySelector(".bonk-3d");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171e25);
  scene.add(new THREE.HemisphereLight(0xfff0cc, 0x7d92ac, 2.45));
  const sun = new THREE.DirectionalLight(0xffead1, 2.15);
  sun.position.set(-38, 65, -12);
  scene.add(sun);

  const camera = new THREE.OrthographicCamera(-60, 60, 38, -38, .1, 280);
  camera.position.set(-25, 100, 103);
  camera.lookAt(1, 0, -.5);
  camera.updateMatrixWorld();
  const boxGeo = new THREE.BoxGeometry();
  const cylinderGeo = new THREE.CylinderGeometry(.5, .5, 1, 10);
  const sphereGeo = new THREE.SphereGeometry(.5, 10, 7);
  const flatGeo = new THREE.CircleGeometry(1, 22);
  const gearGeo = new THREE.CylinderGeometry(.5, .5, 1, 7);
  const materials = new Map();
  const extraResources = [];
  const robotMeshes = new Map();
  const defenderMeshes = Array(pads.length).fill(null);
  const viewPoint = new THREE.Vector3();
  const look = new THREE.Vector3();
  let latest;

  function material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .8 }));
    return materials.get(color);
  }

  function part(parent, geometry, color, size, pos) {
    const mesh = new THREE.Mesh(geometry, typeof color === "number" ? material(color) : color);
    mesh.scale.set(...size);
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }

  const box = (parent, color, w, h, d, x, y, z) => part(parent, boxGeo, color, [w, h, d], [x, y, z]);
  const cylinder = (parent, color, w, h, d, x, y, z) => part(parent, cylinderGeo, color, [w, h, d], [x, y, z]);

  const contactMat = new THREE.MeshBasicMaterial({ color: 0x10151c, transparent: true, opacity: .43, depthWrite: false });
  extraResources.push(contactMat);
  function shadow(parent, radius, y) {
    const mesh = part(parent, flatGeo, contactMat, [radius, radius * .72, 1], [0, y, 0]);
    mesh.rotation.x = -Math.PI / 2;
  }

  function slab(w, h, d, x, y, z, color) {
    return box(scene, color, w, h, d, worldX(x), y, worldZ(z));
  }

  slab(115, 3.2, 67, 51, -2.05, 32, 0x26323b);
  slab(116, .4, 67.5, 51, -.5, 32, 0x6a6e69);
  for (let x = 1; x < 107; x += 8) slab(.15, .02, 63, x, -.28, 32, 0x3b4142);
  for (let z = 2; z < 64; z += 8) slab(109, .02, .15, 52, -.29, z, 0x3b4142);

  lanes.forEach(({ points }, lane) => {
    points.slice(1).forEach(([x, y], i) => {
      const [fromX, fromY] = points[i];
      const dx = x - fromX;
      const dz = y - fromY;
      const dist = Math.hypot(dx, dz);
      const yaw = -Math.atan2(dz, dx);
      const road = slab(dist + 5.5, .15, 8, (x + fromX) / 2, -.15, (y + fromY) / 2, 0x282e33);
      road.rotation.y = yaw;
      for (let p = 2; p < dist; p += 4.5) {
        const stripe = slab(2.4, .05, .43, fromX + dx * p / dist, -.02 + lane * .04, fromY + dz * p / dist, laneColors[lane]);
        stripe.rotation.y = yaw;
      }
    });
  });

  function crate(x, z, size = 5, height = 4) {
    slab(size, height, size, x, height * .5, z, 0x926344);
    slab(size + .12, .48, size + .1, x, height, z, 0xc18a58);
    slab(size + .1, .34, size + .14, x, .58, z, 0xd09b5f);
  }
  for (const [x, z, scale] of [[6, 29, 1], [12, 31, .75], [29, 2, 1.15], [49, 60, 1], [63, 57, .8], [91, 52, 1.4], [100, 52, .9], [97, 8, 1]]) {
    crate(x, z, 4.7 * scale, 4.1 * scale);
  }

  for (const [x, z] of [[9, 6], [25, 57], [47, 31], [66, 12], [80, 57], [107, 50]]) {
    for (let i = 0; i < 2; i++) {
      cylinder(scene, i ? 0x8e5c4d : 0x556978, 1.65, 2.2, 1.65, worldX(x + i * 1.9), 1.1, worldZ(z));
      cylinder(scene, 0xb9a278, 1.7, .14, 1.7, worldX(x + i * 1.9), 1.9, worldZ(z));
    }
  }

  const warehouse = new THREE.Group();
  warehouse.position.set(worldX(101), 0, worldZ(31));
  scene.add(warehouse);
  box(warehouse, 0x733e34, 15, 12, 27, 4, 6, 0);
  box(warehouse, 0x9b563d, 15.8, .9, 28, 4, 12.35, 0);
  for (let z = -11; z < 12; z += 2.1) box(warehouse, 0xa26448, 16, .42, .25, 4, 12.84, z);
  box(warehouse, 0x222931, .22, 7.7, 11.6, -3.58, 4, 0);
  for (let y = .4; y < 7.5; y += 1.03) box(warehouse, 0x505b5b, .28, .82, 10.1, -3.71, y, 0);
  for (const z of [-5.9, 5.9]) box(warehouse, 0xffb243, .47, 7.7, .65, -3.8, 3.85, z);
  box(warehouse, 0x302a25, .65, 1.9, 12.8, -3.92, 9.6, 0);
  for (let z = -5.6; z < 6; z += 1.65) {
    const stripe = box(warehouse, 0xf1ad47, .09, 1.2, .56, -4.27, 9.6, z);
    stripe.rotation.x = .55;
  }
  for (const x of [1, 6, 11]) box(warehouse, 0x202c34, 2.4, 2.7, .16, x, 7.8, 13.56);
  const signCanvas = document.createElement("canvas");
  signCanvas.width = 256;
  signCanvas.height = 64;
  const signInk = signCanvas.getContext("2d");
  signInk.fillStyle = "#392b25";
  signInk.fillRect(0, 0, 256, 64);
  signInk.fillStyle = "#ffe08a";
  signInk.textAlign = "center";
  signInk.font = "900 51px sans-serif";
  signInk.fillText("BONK!", 128, 50);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 2.3), new THREE.MeshBasicMaterial({ map: signTexture }));
  sign.position.set(-3.66, 11.1, 0);
  sign.rotation.y = -Math.PI / 2;
  warehouse.add(sign);
  extraResources.push(sign.geometry, sign.material, signTexture);

  const padMeshes = pads.map(([x, y]) => {
    const plinth = cylinder(scene, 0x827467, 8.5, .48, 8.5, worldX(x), .13, worldZ(y));
    cylinder(scene, 0x3d4749, 7.3, .16, 7.3, worldX(x), .44, worldZ(y));
    return plinth;
  });
  const range = new THREE.Mesh(new THREE.RingGeometry(.98, 1, 54),
    new THREE.MeshBasicMaterial({ color: 0xffdd83, transparent: true, opacity: .58, side: THREE.DoubleSide }));
  range.rotation.x = -Math.PI / 2;
  range.visible = false;
  scene.add(range);
  extraResources.push(range.geometry, range.material);

  function humanoid(type, robot) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const heavy = type === "heavy" || type === "h";
    const scout = type === "scout" || type === "f";
    const engineer = type === "engineer";
    const jacket = robot ? (heavy ? 0x52667a : 0x71899a) : engineer ? 0xbe7941 : 0xb74632;
    const pants = robot ? 0x3c4651 : 0x343b3c;
    const skin = robot ? 0xa7bec7 : 0xd7aa7a;
    const width = heavy ? 2.65 : scout ? 1.67 : 2.14;
    const height = heavy ? 1.07 : scout ? .92 : 1;
    shadow(root, heavy ? 2.2 : 1.63, robot ? .07 : .57);
    body.scale.y = height;
    box(body, jacket, width, 2.17, 1.34, 0, 3.47, 0);
    box(body, 0x312c29, width * .94, .37, 1.38, 0, 2.57, 0);
    part(body, robot ? boxGeo : sphereGeo, skin, [1.32, 1.31, 1.3], [0, 5, .05]);
    if (robot) box(body, 0x80e0f7, 1.02, .28, .12, 0, 5.1, .73);
    else {
      const hatColor = engineer ? 0xffbb4a : scout ? 0x852d28 : 0x53504c;
      cylinder(body, hatColor, 1.52, .38, 1.47, 0, 5.59, -.01);
      box(body, hatColor, 1.72, .12, .95, 0, 5.45, .45);
      if (engineer) box(body, 0x30363c, .94, .23, .21, 0, 5.06, .63);
    }
    const legs = [-1, 1].map((side) => {
      const leg = new THREE.Group();
      leg.position.set(side * width * .25, 2.42, 0);
      body.add(leg);
      box(leg, pants, .72, 1.78, .67, 0, -.85, 0);
      box(leg, 0x262b30, .85, .58, 1.11, 0, -2.05, .18);
      return leg;
    });
    const arms = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      arm.position.set(side * width * .57, 4.28, 0);
      body.add(arm);
      box(arm, jacket, .72, 1.04, .76, 0, -.4, 0);
      box(arm, robot ? skin : 0x302927, .62, .68, .69, 0, -1.2, 0);
      return arm;
    });
    let accent;
    if (!robot) {
      const tool = new THREE.Group();
      tool.position.set(.56, 3.2, .99);
      body.add(tool);
      box(tool, 0x283238, heavy ? 1.18 : .74, .66, type === "soldier" ? 2.75 : 1.93, 0, 0, .66);
      accent = part(tool, gearGeo, 0xffcd6e, [.5, .7, .5], [0, 0, 1.71]);
      accent.rotation.x = Math.PI / 2;
      accent.visible = false;
    }
    const charge = part(root, flatGeo, boostMaterial, [2.4, 2.4, 1], [0, .62, 0]);
    charge.rotation.x = -Math.PI / 2;
    charge.visible = false;
    scene.add(root);
    return { root, body, legs, arms, charge, accent };
  }

  const boostMaterial = new THREE.MeshBasicMaterial({ color: 0xffd56b, transparent: true, opacity: .45, depthWrite: false });
  extraResources.push(boostMaterial);
  const beamGeo = new THREE.BufferGeometry();
  const beamPoints = new Float32Array(2 * 3 * 24);
  const beamColors = new Float32Array(2 * 3 * 24);
  beamGeo.setAttribute("position", new THREE.BufferAttribute(beamPoints, 3));
  beamGeo.setAttribute("color", new THREE.BufferAttribute(beamColors, 3));
  const beamMaterial = new THREE.LineBasicMaterial({ vertexColors: true });
  const beams = new THREE.LineSegments(beamGeo, beamMaterial);
  beams.frustumCulled = false;
  scene.add(beams);
  extraResources.push(beamGeo, beamMaterial);
  const effectColor = new THREE.Color();

  function resize() {
    const width = map.clientWidth;
    const height = map.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const halfWidth = Math.max(64, 40 * aspect);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    if (latest) draw(latest);
  }

  function project(x, y, height = .55) {
    viewPoint.set(worldX(x), height, worldZ(y)).project(camera);
    return { x: (viewPoint.x + 1) * 50, y: (1 - viewPoint.y) * 50 };
  }

  function draw(view) {
    latest = view;
    const { state, selected, typeOf, robotPosition } = view;
    const age = state.elapsed;
    const chosen = state.turrets[selected];
    range.visible = Boolean(chosen);
    if (chosen) {
      const [x, y] = pads[selected];
      range.position.set(worldX(x), .06, worldZ(y));
      range.scale.setScalar(typeOf[chosen.type].reach + (chosen.level - 1) * 2.5);
    }
    padMeshes.forEach((pad, index) => {
      pad.material = material(index === selected ? 0xfacb74 : 0x827467);
    });
    defenderMeshes.forEach((model, index) => {
      const unit = state.turrets[index];
      if (model && (!unit || model.type !== unit.type)) {
        scene.remove(model.root);
        defenderMeshes[index] = null;
      }
    });
    state.turrets.forEach((unit, index) => {
      if (!unit) return;
      const model = defenderMeshes[index] ??= { ...humanoid(unit.type, false), type: unit.type };
      const [x, y] = pads[index];
      model.root.position.set(worldX(x), .56, worldZ(y));
      if (unit.aim) {
        look.set(worldX(unit.aim.x), .56, worldZ(unit.aim.y));
        model.root.lookAt(look);
      } else {
        model.root.rotation.y = -1.15;
      }
      const recoil = Math.max(0, 1 - (age - (unit.lastAttack ?? -5)) * 11);
      model.body.rotation.x = -recoil * .12;
      model.body.position.y = Math.sin(age * 5 + index) * .075;
      model.arms.forEach((arm) => { arm.rotation.x = -.72 - recoil * .18; });
      model.charge.visible = unit.boostUntil > age && state.phase !== "ready";
      model.charge.scale.x = model.charge.scale.y = 2.6 + Math.sin(age * 16) * .2;
      model.accent.visible = unit.level > 1 || recoil > .5;
    });
    const present = new Set(state.robots);
    for (const [robot, model] of robotMeshes) {
      if (present.has(robot)) continue;
      scene.remove(model.root);
      robotMeshes.delete(robot);
    }
    state.robots.forEach((robot) => {
      if (!robotMeshes.has(robot)) robotMeshes.set(robot, humanoid(robot.type, true));
      const model = robotMeshes.get(robot);
      const { x, y, angle } = robotPosition(robot);
      model.root.position.set(worldX(x), 0, worldZ(y));
      model.root.rotation.y = angle;
      const stride = Math.sin(robot.position * .94);
      model.body.position.y = Math.abs(stride) * .21;
      model.legs.forEach((leg, index) => { leg.rotation.x = stride * (index ? .53 : -.53); });
      model.arms.forEach((arm, index) => { arm.rotation.x = stride * (index ? -.34 : .34); });
    });
    const effects = state.effects.slice(-24);
    effects.forEach(({ x, y, target, color }, index) => {
      beamPoints.set([worldX(x), 3.1, worldZ(y), worldX(target.x), 2.8, worldZ(target.y)], index * 6);
      effectColor.set(color);
      beamColors.set([effectColor.r, effectColor.g, effectColor.b, effectColor.r, effectColor.g, effectColor.b], index * 6);
    });
    beamGeo.attributes.position.needsUpdate = true;
    beamGeo.attributes.color.needsUpdate = true;
    beamGeo.setDrawRange(0, effects.length * 2);
    renderer.render(scene, camera);
    groundView(pads.map(([x, y]) => project(x, y)));
  }

  const observer = new ResizeObserver(resize);
  observer.observe(map);
  canvas.addEventListener("webglcontextlost", onLost);
  resize();
  return {
    draw,
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      renderer.dispose();
      renderer.forceContextLoss();
      for (const value of [...materials.values(), boxGeo, cylinderGeo, sphereGeo, flatGeo, gearGeo, ...extraResources]) value.dispose();
    },
  };
}
