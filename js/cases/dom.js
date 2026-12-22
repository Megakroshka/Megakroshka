// Case "Подбор жилья": a night city. Ghost complexes (made-up RAG answers) flicker, then filters
// sink the city down to one district, a request rises to the API ring, three real complexes light up.
import { run, glowSprite, floorGrid, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;
  const cols = 24, rows = 15, gap = 2.3;
  const rnd = mulberry(7);

  const district = (x, z) => x > 3 && x < 17 && z > -7 && z < 6;
  const lots = [];
  const ghosts = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i - cols / 2) * gap + (rnd() - 0.5) * 0.5;
    const z = (j - rows / 2) * gap + (rnd() - 0.5) * 0.5;
    if (Math.abs(z) < 1.4 || Math.abs(x + 6) < 1.2) continue; // streets
    if (rnd() < 0.08) { if (ghosts.length < 6 && Math.abs(x) < 14) ghosts.push([x, z]); continue; }
    const d = Math.hypot(x * 0.8, z);
    const h = 0.8 + rnd() * 2.2 + Math.max(0, 7 - d * 0.35) * rnd();
    lots.push({ x, z, h, w: 1.1 + rnd() * 0.6, inD: district(x, z), match: false });
  }
  if (!ghosts.length) ghosts.push([-2, 8]);
  const inD = lots.filter(l => l.inD);
  inD.forEach(l => { l.match = rnd() < 0.3; });
  const finals = inD.filter(l => l.match).sort((a, b) => b.h - a.h).slice(0, 3);
  finals.forEach(l => { l.final = true; l.h = Math.max(l.h, 5 + rnd() * 2); });

  // Buildings: instanced boxes with a lit-window shader.
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAccent: { value: accent } },
    vertexShader: `
      varying vec3 vLocal; varying vec3 vN; varying vec3 vScale; varying vec3 vColor; varying vec3 vSeed;
      void main() {
        vLocal = position; vN = normal;
        vScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vColor = instanceColor;
        vSeed = instanceMatrix[3].xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uAccent;
      varying vec3 vLocal; varying vec3 vN; varying vec3 vScale; varying vec3 vColor; varying vec3 vSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float side = 1.0 - abs(vN.y);
        vec2 uv = abs(vN.x) > 0.5 ? vec2(vLocal.z * vScale.z, vLocal.y * vScale.y) : vec2(vLocal.x * vScale.x, vLocal.y * vScale.y);
        vec2 cell = floor(uv * vec2(3.0, 2.6));
        vec2 f = fract(uv * vec2(3.0, 2.6));
        float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.75);
        float lit = step(0.55, hash(cell + vSeed.xz * 3.1));
        float glow = clamp(vColor.g * 2.0 - 1.0, 0.0, 1.0);
        vec3 body = vec3(0.09, 0.13, 0.22) * (0.6 + 0.4 * vLocal.y) * vColor.r;
        vec3 w = mix(vec3(0.55, 0.62, 0.8), uAccent, 0.75) * win * lit * side * vColor.r;
        vec3 edge = uAccent * glow * (0.35 + 0.65 * side) * (0.6 + 0.4 * sin(uTime * 3.0 + vSeed.x));
        float rim = smoothstep(0.92, 1.0, vLocal.y) * (1.0 - side);
        gl_FragColor = vec4(body + w * 0.9 + edge * 0.8 + uAccent * rim * glow, 1.0);
      }`,
  });
  const city = new THREE.InstancedMesh(geo, mat, lots.length);
  city.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(lots.length * 3), 3);
  scene.add(city);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x0a1220 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  scene.add(ground, floorGrid(THREE, accent, 120, 0));

  // District outline on the ground.
  const outline = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([[3, -7], [17, -7], [17, 6], [3, 6]].map(([x, z]) => new THREE.Vector3(x, 0.05, z))),
    new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0 }));
  scene.add(outline);

  // Ghost complexes: wireframes that flicker, then vanish.
  const ghostMat = new THREE.LineBasicMaterial({ color: 0xff6b7a, transparent: true, opacity: 0 });
  const ghostObjs = ghosts.map(([x, z], k) => {
    const h = 3 + k % 3 * 1.5;
    const bg = new THREE.BoxGeometry(1.4, h, 1.4);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(bg), ghostMat.clone());
    e.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xff6b7a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })));
    e.position.set(x, h / 2, z);
    scene.add(e);
    return e;
  });

  // API ring above the district and request beams.
  const center = new THREE.Vector3(10, 0, -0.5);
  const ring = new THREE.Group();
  ring.position.set(center.x, 15, center.z);
  const torus = new THREE.Mesh(new THREE.TorusGeometry(3, 0.06, 8, 96), new THREE.MeshBasicMaterial({ color: accent, transparent: true }));
  torus.rotation.x = Math.PI / 2;
  const torus2 = torus.clone();
  torus2.scale.setScalar(0.7);
  torus2.material = torus.material.clone();
  const core = glowSprite(THREE, accent, 4);
  ring.add(torus, torus2, core);
  scene.add(ring);

  const beamMat = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0 });
  const matches = inD.filter(l => l.match);
  const beams = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(
    matches.flatMap(l => [new THREE.Vector3(l.x, l.h, l.z), ring.position.clone()])), beamMat);
  scene.add(beams);
  const packets = matches.slice(0, 8).map(() => { const s = glowSprite(THREE, accent, 0.9); scene.add(s); return s; });

  // Light pillars on the three final complexes.
  const pillarMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const pillars = finals.map(l => {
    const pg = new THREE.CylinderGeometry(0.7, 0.7, 30, 24, 1, true); pg.translate(0, 15, 0);
    const p = new THREE.Mesh(pg, pillarMat.clone());
    p.position.set(l.x, l.h, l.z);
    scene.add(p);
    return p;
  });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();

  const anchors = [
    null,
    new THREE.Vector3(ghosts[0][0], 6, ghosts[0][1]),
    new THREE.Vector3(center.x, 1.5, -7),
    () => ring.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
    new THREE.Vector3(finals[0].x, finals[0].h + 0.6, finals[0].z),
  ];

  return {
    keys: [
      { pos: [30, 24, 40], look: [-6, 0, 2] },
      { pos: [10, 10, 24], look: [-6, 2, 2] },
      { pos: [6, 30, 22], look: [2, 0, -1] },
      { pos: [26, 18, 30], look: [4, 8, 0] },
      { pos: [30, 10, 22], look: [-1, 4, -1] },
    ],
    anchors,
    update(t, s) {
      mat.uniforms.uTime.value = t;
      const fDistrict = band(s, 1.4, 2.1);
      const fMatch = band(s, 2.2, 2.9);
      const fFinal = band(s, 3.35, 3.95);

      lots.forEach((l, i) => {
        let k = 1, light = 1, glow = 0;
        if (!l.inD) { k = 1 - 0.8 * fDistrict; light = 1 - 0.75 * fDistrict; }
        else if (!l.match) { k = 1 - 0.6 * fMatch; light = 1 - 0.6 * fMatch; glow = 0.55 * fDistrict * (1 - fMatch); }
        else { glow = 0.55 * fDistrict; if (!l.final) { light = 1 - 0.5 * fFinal; glow *= 1 - fFinal; } else glow = Math.max(glow, fFinal); }
        sc.set(l.w, Math.max(0.05, l.h * k), l.w);
        ps.set(l.x, 0, l.z);
        city.setMatrixAt(i, m4.compose(ps, q, sc));
        col.setRGB(light, 0.5 + glow * 0.5, 0);
        city.setColorAt(i, col);
      });
      city.instanceMatrix.needsUpdate = true;
      city.instanceColor.needsUpdate = true;

      const ghostVis = 1 - band(s, 1.2, 1.7);
      ghostObjs.forEach((g, k) => {
        const flick = 0.45 + 0.55 * (Math.sin(t * 9 + k * 2.3) > 0.1 ? 1 : 0.2);
        g.material.opacity = ghostVis * flick * (0.4 + band(s, 0.4, 1) * 0.6);
        g.children[0].material.opacity = g.material.opacity * 0.35;
        g.visible = ghostVis > 0.01;
      });

      outline.material.opacity = fDistrict * 0.9 * (1 - fFinal * 0.6);

      const fApi = band(s, 2.4, 3.0) * (1 - band(s, 3.6, 4));
      torus.material.opacity = fApi;
      torus2.material.opacity = fApi * 0.6;
      core.material.opacity = fApi;
      torus.rotation.z = t * 0.6;
      torus2.rotation.z = -t * 0.9;
      ring.scale.setScalar(0.6 + 0.4 * fApi);
      beamMat.opacity = fApi * 0.35;
      packets.forEach((p, k) => {
        const l = matches[k];
        const u = (t * 0.5 + k / packets.length) % 1;
        p.position.set(l.x, l.h, l.z).lerp(ring.position, u);
        p.material.opacity = fApi * Math.sin(u * Math.PI);
      });

      pillars.forEach((p, k) => {
        p.material.opacity = fFinal * (0.16 + 0.05 * Math.sin(t * 2 + k));
        p.scale.set(1, 0.2 + 0.8 * fFinal, 1);
      });
    },
  };
});

function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
