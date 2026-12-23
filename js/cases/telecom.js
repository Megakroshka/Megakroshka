// Case "Сотовая связь": a cell tower sends signal waves over a field of phones; tariff columns
// rise and the fitting one lights up; service satellites orbit; an application packet flies home.
import { run, glowSprite, floorGrid, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;
  const towerPos = new THREE.Vector3(6, 0, 0);

  scene.add(new THREE.AmbientLight(0x8a96c0, 0.7));
  const dl = new THREE.DirectionalLight(0xffffff, 1.2);
  dl.position.set(-6, 14, 10);
  scene.add(dl);
  scene.add(floorGrid(THREE, accent, 140, 0));

  // Lattice tower
  const tower = new THREE.Group();
  tower.position.copy(towerPos);
  const pts = [];
  const H = 12, levels = 10;
  const w = y => 1.6 * (1 - y / H) + 0.25;
  const corners = y => [[w(y), w(y)], [-w(y), w(y)], [-w(y), -w(y)], [w(y), -w(y)]];
  for (let l = 0; l < levels; l++) {
    const y0 = l * H / levels, y1 = (l + 1) * H / levels;
    const a = corners(y0), b = corners(y1);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      pts.push(a[k][0], y0, a[k][1], b[k][0], y1, b[k][1]);
      pts.push(a[k][0], y0, a[k][1], b[n][0], y1, b[n][1]);
      pts.push(b[k][0], y1, b[k][1], b[n][0], y1, b[n][1]);
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  tower.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xaab6d4, transparent: true, opacity: 0.8 })));
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xdfe6f5, roughness: 0.4 });
  for (let k = 0; k < 3; k++) {
    const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.12), panelMat);
    const a = k / 3 * Math.PI * 2;
    pnl.position.set(Math.cos(a) * 0.55, H - 0.6, Math.sin(a) * 0.55);
    pnl.rotation.y = -a + Math.PI / 2;
    tower.add(pnl);
  }
  const beacon = glowSprite(THREE, accent, 2.2);
  beacon.position.y = H + 0.4;
  tower.add(beacon);
  scene.add(tower);

  // Field of phones (points) that light up when a wave passes
  const N = 1600;
  const pos = new Float32Array(N * 3), dist = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 3 + Math.sqrt(Math.random()) * 34, a = Math.random() * Math.PI * 2;
    pos[i * 3] = towerPos.x + Math.cos(a) * r;
    pos[i * 3 + 1] = 0.08;
    pos[i * 3 + 2] = Math.sin(a) * r * 0.75;
    dist[i] = r;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('aDist', new THREE.BufferAttribute(dist, 1));
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: accent }, uOn: { value: 0 } },
    vertexShader: `attribute float aDist; uniform float uTime; varying float vGlow;
      void main() {
        float w = fract(uTime * 0.35 - aDist / 28.0);
        vGlow = smoothstep(0.9, 1.0, w) + 0.12;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (3.5 + vGlow * 9.0) * (40.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOn; varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 c = mix(vec3(0.55, 0.62, 0.8), uColor, clamp(vGlow * 1.4, 0.0, 1.0));
        gl_FragColor = vec4(c, (1.0 - d * 2.0) * (0.45 + vGlow) * uOn);
      }`,
  });
  scene.add(new THREE.Points(pg, pmat));

  // Expanding signal rings
  const rings = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), new THREE.MeshBasicMaterial({ color: accent, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    r.position.set(towerPos.x, 0.1, 0);
    scene.add(r);
    return r;
  });

  // Tariff columns
  const tariffs = [3.5, 6.5, 9.5, 5];
  const best = 1;
  const cols = tariffs.map((h, k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1.4), new THREE.MeshStandardMaterial({ color: k === best ? accent : 0x2a3a5c, emissive: k === best ? accent : 0x000000, emissiveIntensity: 0.35, transparent: true }));
    m.geometry.translate(0, 0.5, 0);
    m.position.set(towerPos.x + 5 + k * 2.2, 0, 5);
    m.userData.h = h;
    scene.add(m);
    return m;
  });

  // Service satellites
  const sats = [0, 1, 2, 3, 4].map(k => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(k % 2 ? new THREE.OctahedronGeometry(0.45) : new THREE.IcosahedronGeometry(0.45), new THREE.MeshStandardMaterial({ color: k === 2 ? accent : 0xc7d0e0, emissive: k === 2 ? accent : 0x000000, emissiveIntensity: 0.5 }));
    g.add(core);
    if (k === 2) g.add(glowSprite(THREE, accent, 2.4));
    g.userData = { a: k / 5 * Math.PI * 2, r: 4.5, y: 8 + (k % 2) * 1.2 };
    scene.add(g);
    return g;
  });

  // Application packet: from a phone to the tower top
  const from = new THREE.Vector3(towerPos.x + 11, 0.2, 8);
  const top = towerPos.clone().setY(H);
  const curve = new THREE.QuadraticBezierCurve3(from, new THREE.Vector3(towerPos.x + 9, 10, 5), top);
  const path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)), new THREE.LineDashedMaterial({ color: accent, dashSize: 0.4, gapSize: 0.25, transparent: true, opacity: 0 }));
  path.computeLineDistances();
  scene.add(path);
  const pkt = glowSprite(THREE, accent, 1.6);
  scene.add(pkt);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.1), new THREE.MeshStandardMaterial({ color: 0x1a2438, emissive: accent, emissiveIntensity: 0.4 }));
  phone.position.copy(from).setY(0.9);
  scene.add(phone);

  const tmp = new THREE.Vector3();

  return {
    keys: [
      { pos: [20, 9, 30], look: [-3, 4, 0] },
      { pos: [14, 5, 22], look: [-1, 5, 0] },
      { pos: [26, 8, 25], look: [7, 3, 3] },
      { pos: [18, 12, 18], look: [1, 7.5, 0] },
      { pos: [14, 8, 28], look: [1, 5, 3] },
    ],
    anchors: [
      null,
      top.clone().add(new THREE.Vector3(0, 1.4, 0)),
      () => cols[best].position.clone().add(tmp.set(0, cols[best].scale.y + 0.8, 0)),
      () => sats[2].position.clone().add(tmp.set(0, 1, 0)),
      () => pkt.position.clone().add(tmp.set(0, 1, 0)),
    ],
    update(t, s) {
      pmat.uniforms.uTime.value = t;
      pmat.uniforms.uOn.value = band(s, -0.5, 0.6);
      beacon.material.opacity = 0.6 + 0.4 * Math.sin(t * 4);
      rings.forEach((r, k) => {
        const u = (t * 0.35 + k / 3) % 1;
        r.scale.setScalar(1 + u * 32);
        r.material.opacity = (1 - u) * 0.5;
      });

      const fT = band(s, 1.3, 2.0) * (1 - band(s, 2.6, 3.0));
      cols.forEach((c, k) => {
        c.scale.y = Math.max(0.01, c.userData.h * band(s, 1.3 + k * 0.08, 2.0 + k * 0.08));
        c.material.opacity = Math.max(0.0, fT);
        c.visible = fT > 0.01;
      });

      const fS = band(s, 2.3, 2.9) * (1 - band(s, 3.5, 3.9));
      sats.forEach((g, k) => {
        const u = g.userData;
        const a = u.a + t * 0.4;
        const pull = k === 2 ? band(s, 2.7, 3.1) : 0;
        g.position.set(towerPos.x + Math.cos(a) * u.r * (1 + pull * 0.6), u.y + pull * 1.5, Math.sin(a) * u.r * (1 + pull * 0.6));
        g.scale.setScalar(fS);
        g.visible = fS > 0.01;
        g.children[0].rotation.set(t, t * 1.3, 0);
      });

      const fA = band(s, 3.3, 3.8);
      path.material.opacity = fA * 0.8;
      phone.scale.setScalar(Math.max(0.01, fA));
      const u = (t * 0.4) % 1;
      pkt.position.copy(curve.getPoint(u));
      pkt.material.opacity = fA;
    },
  };
});
