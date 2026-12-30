// The Alpine world. Everything is built from simple shapes here, so there are no image or model files.
import * as THREE from './vendor/three.js';
import {LENGTH} from './route.js';
import {pointAt} from './track.js';

const ROAD = 4, SKY = 0x9fcdf0;
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mat = (color, extra) => new THREE.MeshLambertMaterial({color, flatShading: true, ...extra});

// Road samples, binned so "how far is the nearest road?" is quick.
const CELL = 80, bins = new Map();
for (let d = 0; d < LENGTH; d += 4) {
  const p = pointAt(d), key = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL);
  if (!bins.has(key)) bins.set(key, []);
  bins.get(key).push(p);
}
function nearestRoad(x, z) {
  let best = Infinity, y = 0;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const p of bins.get((cx + i) + ',' + (cz + j)) || []) {
    const dist = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (dist < best) { best = dist; y = p.y; }
  }
  return {dist: Math.sqrt(best), y};
}
function groundAt(x, z) {
  const road = nearestRoad(x, z);
  const hills = 26 * Math.sin(x / 97) * Math.cos(z / 131) + 14 * Math.sin((x + z) / 53) + 5 * Math.sin(x / 19) * Math.sin(z / 23);
  const rise = smooth(25, 150, road.dist);
  const base = Number.isFinite(road.dist) ? road.y : 20;
  const wild = base + rise * (35 + hills) + 2 * smooth(12, 30, road.dist) * Math.sin(x / 11) * Math.sin(z / 13);
  return {y: Number.isFinite(road.dist) ? wild - 0.7 : base + 40 + hills, road: road.dist};
}

function terrain(scene) {
  const material = mat(0xffffff, {vertexColors: true}), size = 240, step = 8;
  const grass = new THREE.Color(0x5d8c4a), dark = new THREE.Color(0x46703d), rock = new THREE.Color(0x7d7a78), snow = new THREE.Color(0xf4f8ff);
  const reach = Math.ceil((LENGTH / 6.28 * 1.35 + 250) / size);
  for (let cx = -reach; cx < reach; cx++) for (let cz = -reach; cz < reach; cz++) {
    const n = size / step, geo = new THREE.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2);
    geo.translate((cx + 0.5) * size, 0, (cz + 0.5) * size);
    const pos = geo.attributes.position, colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), g = groundAt(x, z);
      pos.setY(i, g.y);
      const patch = Math.sin(x / 41) * Math.sin(z / 37);
      const c = grass.clone().lerp(dark, smooth(-0.2, 0.6, patch)).lerp(rock, smooth(55, 72, g.y + patch * 9)).lerp(snow, smooth(76, 88, g.y + patch * 9));
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, material));
  }
}

function ribbon(offset, width, lift, color, dash = 0) {
  const pos = [], index = [], step = 3, n = Math.ceil(LENGTH / step);
  for (let i = 0; i <= n; i++) {
    const d = i * LENGTH / n, p = pointAt(d), q = pointAt(d + 1);
    const nx = -(q.z - p.z), nz = q.x - p.x, len = Math.hypot(nx, nz) || 1;
    for (const side of [offset - width / 2, offset + width / 2]) pos.push(p.x + nx / len * side, p.y + lift, p.z + nz / len * side);
    if (i < n && (!dash || i % dash === 0)) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat(color, {side: THREE.DoubleSide}));
}

// Puts a copy of the geometry at each [x, y, z, scale].
function scatter(scene, geo, material, places) {
  const mesh = new THREE.InstancedMesh(geo, material, places.length), o = new THREE.Object3D();
  places.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  scene.add(mesh);
}

function scenery(scene) {
  const trees = [], poles = [];
  // Trees in groups of 30 along the road, so the ones out of sight can be skipped.
  for (let start = 0; start < LENGTH; start += 250) {
    const group = [];
    for (let i = 0; i < 90; i++) {
      const d = start + random() * 250, p = pointAt(d), q = pointAt(d + 1);
      const side = (random() < 0.5 ? -1 : 1) * (8 + random() ** 1.6 * 80);
      const x = p.x - (q.z - p.z) * side, z = p.z + (q.x - p.x) * side, g = groundAt(x, z);
      if (g.road > 7 && g.y < 68) group.push([x, g.y, z, 0.7 + random() * 0.9]);
    }
    trees.push(group);
  }
  const trunk = new THREE.CylinderGeometry(0.25, 0.3, 1.6, 5).translate(0, 0.8, 0);
  const low = new THREE.ConeGeometry(2, 4, 7).translate(0, 3, 0), high = new THREE.ConeGeometry(1.4, 3, 7).translate(0, 4.8, 0);
  const tip = new THREE.ConeGeometry(0.6, 1.2, 7).translate(0, 5.75, 0);
  for (const group of trees) for (const [geo, color] of [[trunk, 0x5a3d28], [low, 0x2c5a3a], [high, 0x356b45], [tip, 0xeef5ff]]) scatter(scene, geo, mat(color), group);
  for (let d = 0; d < LENGTH; d += 25) {
    const p = pointAt(d), q = pointAt(d + 1);
    for (const side of [-ROAD - 0.6, ROAD + 0.6]) poles.push([p.x - (q.z - p.z) * side, p.y, p.z + (q.x - p.x) * side, 1]);
  }
  scatter(scene, new THREE.CylinderGeometry(0.07, 0.07, 1.2, 5).translate(0, 0.4, 0), mat(0xf6f6f6), poles);
  scatter(scene, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 5).translate(0, 1.15, 0), mat(0xe8502a), poles);

  // Start banner.
  const p = pointAt(0), q = pointAt(1), banner = new THREE.Group();
  for (const x of [-ROAD - 1, ROAD + 1]) banner.add(part(new THREE.BoxGeometry(0.4, 6, 0.4), 0x8a2f2f, x, 3, 0));
  banner.add(part(new THREE.BoxGeometry(ROAD * 2 + 2.4, 1.2, 0.3), 0xe8502a, 0, 5.6, 0));
  banner.position.set(p.x, p.y, p.z);
  banner.lookAt(q.x, p.y, q.z);
  scene.add(banner);

  // Big peaks all round the horizon. They ignore the haze so they stay visible.
  const far = LENGTH / 6.28 * 2.3;
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + random() * 0.2, h = 260 + random() * 300, r = h * (0.9 + random() * 0.4);
    const x = Math.cos(a) * (far + random() * 250), z = Math.sin(a) * (far + random() * 250);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(0x7289a8, {fog: false}));
    rock.position.set(x, h / 2 - 20, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7), mat(0xf2f7ff, {fog: false}));
    cap.position.set(x, h * 0.79 - 19, z);
    scene.add(rock, cap);
  }
}

function part(geo, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, mat(color));
  mesh.position.set(x, y, z);
  return mesh;
}
// A rod between two points, for bike tubes and limbs.
function rod(mesh, ax, ay, az, bx, by, bz) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), dir = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = dir.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
const limb = (r, color) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6), mat(color));

// Both characters face +z.
function makeRider() {
  const g = new THREE.Group();
  const wheels = [-0.55, 0.55].map(z => {
    const w = new THREE.Group();
    w.add(part(new THREE.TorusGeometry(0.34, 0.035, 6, 24).rotateY(Math.PI / 2), 0x14181d));
    for (let i = 0; i < 3; i++) { const s = part(new THREE.BoxGeometry(0.015, 0.66, 0.015), 0xaab4be); s.rotation.x = i * Math.PI / 3; w.add(s); }
    w.position.set(0, 0.37, z);
    g.add(w);
    return w;
  });
  for (const [a, b] of [[[0.37, -0.55], [0.34, -0.05]], [[0.34, -0.05], [0.85, -0.22]], [[0.37, -0.55], [0.85, -0.22]], [[0.34, -0.05], [0.82, 0.36]], [[0.85, -0.22], [0.82, 0.36]], [[0.37, 0.55], [0.98, 0.34]]]) {
    const tube = limb(0.028, 0xff6600);
    rod(tube, 0, a[0], a[1], 0, b[0], b[1]);
    g.add(tube);
  }
  const torso = limb(0.16, 0xff6600);
  rod(torso, 0, 1.0, -0.2, 0, 1.42, 0.2);
  g.add(torso, part(new THREE.IcosahedronGeometry(0.14, 1), 0xd9a47c, 0, 1.6, 0.3), part(new THREE.SphereGeometry(0.155, 8, 5, 0, 7, 0, 1.7), 0xf4f4f4, 0, 1.64, 0.29));
  for (const x of [-0.2, 0.2]) { const arm = limb(0.05, 0xff6600); rod(arm, x * 0.8, 1.36, 0.14, x, 1.0, 0.45); g.add(arm); }
  const legs = [-0.12, 0.12].map(x => ({x, thigh: limb(0.075, 0x1b2430), shin: limb(0.055, 0xd9a47c), foot: part(new THREE.BoxGeometry(0.1, 0.07, 0.2), 0xf4f4f4)}));
  for (const l of legs) g.add(l.thigh, l.shin, l.foot);
  g.userData.pose = (crank, spin) => {
    for (const w of wheels) w.rotation.x = spin;
    legs.forEach((l, i) => {
      const a = crank + i * Math.PI, fy = 0.36 + 0.17 * Math.cos(a), fz = -0.03 + 0.17 * Math.sin(a);
      const ky = (1.0 + fy) / 2 + 0.1, kz = (-0.2 + fz) / 2 + 0.24;
      rod(l.thigh, l.x, 1.0, -0.2, l.x, ky, kz);
      rod(l.shin, l.x, ky, kz, l.x, fy, fz);
      l.foot.position.set(l.x, fy - 0.02, fz + 0.04);
    });
  };
  g.userData.pose(0, 0);
  return g;
}

function makeYeti() {
  const g = new THREE.Group(), body = new THREE.Group(), fur = 0xf1f6ff, skin = 0x6f93b8;
  const lump = (r, x, y, z, color = fur, sy = 1) => { const m = part(new THREE.IcosahedronGeometry(r, 1), color, x, y, z); m.scale.y = sy; return m; };
  body.add(lump(0.75, 0, 1.75, 0, fur, 1.15), lump(0.55, 0, 2.3, 0.1), lump(0.45, 0, 2.85, 0.25),
    lump(0.3, 0, 2.8, 0.52, skin), part(new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x10151c, -0.13, 2.9, 0.8),
    part(new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x10151c, 0.13, 2.9, 0.8), part(new THREE.BoxGeometry(0.3, 0.12, 0.06), 0x3a1d24, 0, 2.66, 0.8));
  const swing = (x, y, len, r) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(part(new THREE.CylinderGeometry(r, r * 0.8, len, 7), fur, 0, -len / 2, 0), lump(r * 1.15, 0, -len, 0.05, skin));
    body.add(pivot);
    return pivot;
  };
  const arms = [swing(-0.85, 2.35, 1.45, 0.24), swing(0.85, 2.35, 1.45, 0.24)];
  const legs = [swing(-0.38, 1.25, 1.1, 0.29), swing(0.38, 1.25, 1.1, 0.29)];
  g.add(body);
  g.userData.run = (phase, reaching) => {
    const s = Math.sin(phase) * 0.8;
    legs[0].rotation.x = s; legs[1].rotation.x = -s;
    arms.forEach((a, i) => a.rotation.x = reaching ? -1.9 + Math.sin(phase + i * 3) * 0.3 : (i ? s : -s));
    body.position.y = Math.abs(Math.cos(phase)) * 0.18;
  };
  return g;
}

// Stands a character on the road at this distance, facing forwards and tilted with the slope.
function place(obj, d, lateral) {
  const p = pointAt(d), q = pointAt(d + 2);
  const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
  const x = -(q.z - p.z) / len * lateral, z = (q.x - p.x) / len * lateral;
  obj.position.set(p.x + x, p.y, p.z + z);
  obj.lookAt(q.x + x, q.y, q.z + z);
}
const above = (d, height) => { const p = pointAt(d); return new THREE.Vector3(p.x, p.y + height, p.z); };

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 180, 620);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x53614a, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.6);
  sun.position.set(1, 2, 0.6);
  scene.add(sun);
  terrain(scene);
  scene.add(ribbon(0, ROAD * 2, 0.02, 0x3c434b), ribbon(0, 0.18, 0.05, 0xf5f5f5, 3), ribbon(-ROAD + 0.35, 0.15, 0.05, 0xf5f5f5), ribbon(ROAD - 0.35, 0.15, 0.05, 0xf5f5f5));
  scenery(scene);
  const rider = makeRider(), yeti = makeYeti();
  scene.add(rider, yeti);

  const camera = new THREE.PerspectiveCamera(62, 2, 0.3, 4000);
  const mirror = new THREE.PerspectiveCamera(30, 1.6, 0.5, 4000);
  let crank = 0, spin = 0, run = 0, swing = 0;

  // state: distance (m), speed (m/s), cadence (rpm), gap (m, or null for no yeti), dt (s), inset {x, y, w, h} in CSS pixels
  function render({distance, speed, cadence, gap, dt, inset}) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w > h ? 58 : 72;
    camera.updateProjectionMatrix();

    crank += cadence / 60 * Math.PI * 2 * dt;
    spin += speed / 0.34 * dt;
    run += (speed > 0.5 ? 6 + speed * 0.5 : 1.5) * dt;
    rider.userData.pose(crank, spin);
    place(rider, distance, 1);
    yeti.visible = gap !== null;
    if (yeti.visible) {
      place(yeti, distance - Math.max(gap, 2), -0.6);
      yeti.userData.run(run, gap < 15);
    }
    // When he's nearly on you the camera swings out to the side, so you can see you both.
    const near = gap === null ? 0 : 1 - smooth(10, 18, gap);
    swing += (near - swing) * Math.min(1, dt * 2.5);
    const eye = above(distance - 7.5 - swing * 3, 3.2 + swing * 0.6), p = pointAt(distance - 7.5), q = pointAt(distance - 5.5);
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    eye.x += -(q.z - p.z) / len * swing * 7;
    eye.z += (q.x - p.x) / len * swing * 7;
    camera.position.copy(eye);
    camera.lookAt(above(distance + 9 - swing * (9 + Math.min(gap || 0, 16) / 2), 0.9 + swing * 0.5));
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.render(scene, camera);

    if (!yeti.visible || !inset) return;
    // The mirror: looks back from just ahead of you, zooming in so he's always visible.
    mirror.aspect = inset.w / inset.h;
    mirror.fov = Math.min(55, Math.max(7, 2 * Math.atan(5 / (Math.max(gap, 2) + 4)) * 180 / Math.PI));
    mirror.updateProjectionMatrix();
    mirror.position.copy(above(distance + 4, 4));
    mirror.lookAt(above(distance - Math.max(gap, 2), 1.7));
    rider.visible = false;
    renderer.setScissorTest(true);
    renderer.setScissor(inset.x, h - inset.y - inset.h, inset.w, inset.h);
    renderer.setViewport(inset.x, h - inset.y - inset.h, inset.w, inset.h);
    renderer.render(scene, mirror);
    rider.visible = true;
  }
  return {render, dispose: () => renderer.dispose()};
}
