// Case "Магазин цветов", drawn in light like the other cases: flowers are glowing outlines
// with sparks along them. A meadow grows, the chosen kinds stay lit, they gather into a
// wire-lattice bouquet, and the bouquet flies to a wireframe house.
import { run, glowSprite, floorGrid, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;
  scene.add(floorGrid(THREE, accent, 140, 0));

  // Soft round texture for spark points
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  // Flower head = stacked petal rings. Each ring is a closed outline around the axis whose
  // radius pulses n times (the petals) and whose height rises with radius (the cup).
  // Params per layer: [radius, petals, cup height, phase, sharpness]
  const KINDS = {
    rose:    { color: 0xff4f73, layers: [[0.22, 3, 0.32, 0, 1], [0.36, 5, 0.3, 0.6, 1], [0.5, 5, 0.24, 0.2, 1.4], [0.64, 6, 0.16, 0.9, 1.6]] },
    tulip:   { color: 0xff9447, layers: [[0.34, 3, 0.85, 0, 0.8], [0.4, 3, 0.75, 1.05, 0.8]] },
    peony:   { color: 0xff9cc8, layers: [[0.2, 5, 0.22, 0, 1], [0.34, 7, 0.24, 0.4, 1], [0.48, 9, 0.2, 0.1, 1.2], [0.62, 11, 0.14, 0.7, 1.4], [0.76, 12, 0.08, 0.3, 1.6]] },
    chrys:   { color: 0xf6f0d8, layers: [[0.34, 16, 0.14, 0, 5], [0.52, 20, 0.08, 0.15, 6], [0.68, 24, 0.02, 0.08, 7]], core: 0xffc94a },
    eustoma: { color: 0xa98bff, layers: [[0.42, 5, 0.3, 0, 1.3], [0.62, 5, 0.18, 0.63, 1.5]], core: 0xd9f27a },
  };

  function ringPoints(R, n, cup, phase, sharp) {
    const pts = [];
    for (let k = 0; k <= 180; k++) {
      const a = k / 180 * Math.PI * 2;
      const p = Math.pow(Math.abs(Math.cos(n * (a + phase) / 2)), sharp);
      const r = R * (0.45 + 0.55 * p);
      pts.push(new THREE.Vector3(Math.cos(a) * r, cup * Math.pow(r / R, 2) + (1 - p) * 0.03, Math.sin(a) * r));
    }
    return pts;
  }

  function makeFlower(kind) {
    const d = KINDS[kind];
    const col = new THREE.Color(d.color);
    const g = new THREE.Group();
    const mats = [];
    const lineMat = (c, o) => { const m = new THREE.LineBasicMaterial({ color: c, opacity: o, ...add }); m.userData.base = o; mats.push(m); return m; };
    const ptsMat = (c, size, o) => { const m = new THREE.PointsMaterial({ color: c, size, map: dot, opacity: o, ...add }); m.userData.base = o; mats.push(m); return m; };

    const stemH = 2.8 + Math.random() * 1.0;
    const bend = (Math.random() - 0.5) * 0.5;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(bend * 0.3, stemH * 0.4, 0),
      new THREE.Vector3(bend * 0.8, stemH * 0.8, 0), new THREE.Vector3(bend, stemH, 0),
    ]);
    const stemCol = new THREE.Color(0x5fd3a0);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(30)), lineMat(stemCol, 0.55)));
    // Two leaf outlines
    for (let k = 0; k < 2; k++) {
      const base = curve.getPoint(0.3 + k * 0.2), side = k ? -1 : 1, L = 0.9, W = 0.22;
      const leaf = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, v = u <= 0.5 ? u * 2 : 2 - u * 2, w = Math.sin(Math.PI * v) * W * (u <= 0.5 ? 1 : -1);
        leaf.push(new THREE.Vector3(base.x + side * v * L * 0.8, base.y + v * L * 0.6 + w, base.z + w * 0.6));
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(leaf), lineMat(stemCol, 0.45)));
    }

    const head = new THREE.Group();
    head.position.copy(curve.getPoint(1));
    head.rotation.z = -bend * 0.4;
    const spark = [];
    d.layers.forEach(([R, n, cup, phase, sharp], li) => {
      const pts = ringPoints(R, n, cup, phase, sharp);
      const c = col.clone().lerp(new THREE.Color(0xffffff), 0.35 - li * 0.06);
      head.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(c, 0.9)));
      pts.forEach((p, i) => { if (i % 4 === 0) spark.push(p); });
    });
    head.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(spark), ptsMat(col, 0.13, 0.9)));
    const core = glowSprite(THREE, d.core || col, 1.1);
    core.position.y = 0.12;
    core.material.userData.base = 0.85;
    mats.push(core.material);
    head.add(core);
    g.add(head);
    g.userData = { kind, stemH, head, mats };
    return g;
  }

  function setGlow(f, k) { f.userData.mats.forEach(m => { m.opacity = m.userData.base * k; }); }

  // ---------- Meadow ----------
  const plan = [...Array(8).fill('peony'), ...Array(8).fill('eustoma'), ...Array(6).fill('rose'), ...Array(5).fill('tulip'), ...Array(5).fill('chrys')];
  const meadowC = new THREE.Vector3(8, 0, -1);
  const flowers = plan.map((kind, i) => {
    const f = makeFlower(kind);
    const r = 1.2 + Math.sqrt(Math.random()) * 8, a = i * 2.39996;
    f.userData.home = new THREE.Vector3(meadowC.x + Math.cos(a) * r, 0, meadowC.z + Math.sin(a) * r * 0.7);
    f.userData.tilt = new THREE.Euler((Math.random() - 0.5) * 0.25, Math.random() * 6, (Math.random() - 0.5) * 0.25);
    f.userData.delay = Math.random() * 0.5;
    f.userData.chosen = kind === 'peony' || kind === 'eustoma';
    scene.add(f);
    return f;
  });
  const picked = flowers.filter(f => f.userData.chosen);

  // ---------- Bouquet: chosen flowers in a wire-lattice wrap ----------
  const bouquetC = new THREE.Vector3(4.5, 0.6, 6);
  const bouquet = new THREE.Group();
  bouquet.position.copy(bouquetC);
  scene.add(bouquet);
  const rings = [1, 6, 9];
  let idx = 0;
  rings.forEach((n, ri) => {
    for (let k = 0; k < n && idx < picked.length; k++, idx++) {
      const a = k / n * Math.PI * 2 + ri * 0.5;
      const lean = ri * 0.2;
      // Stem base deep in the cone; the lean carries the head outward to just above the rim.
      picked[idx].userData.bq = { x: Math.cos(a) * ri * 0.15, z: Math.sin(a) * ri * 0.15, rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, headY: 5.1 - ri * 0.3, cosL: Math.cos(lean) };
    }
  });
  const BQ_SCALE = 1.35;

  const wrapMat = new THREE.LineBasicMaterial({ color: accent, opacity: 0, ...add });
  const wrapPts = [];
  const rTop = 2.35, rBot = 0.3, yBot = 0.2, yTop = 3.8, seg = 18;
  const rAt = y => rBot + (rTop - rBot) * (y - yBot) / (yTop - yBot);
  for (let k = 0; k < seg; k++) {
    const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
    // Crossing diagonals make the lattice, like folded paper seen in light.
    wrapPts.push(Math.cos(a0) * rBot, yBot, Math.sin(a0) * rBot, Math.cos(a1 + 0.35) * rTop, yTop, Math.sin(a1 + 0.35) * rTop);
    wrapPts.push(Math.cos(a1) * rBot, yBot, Math.sin(a1) * rBot, Math.cos(a0 - 0.35) * rTop, yTop, Math.sin(a0 - 0.35) * rTop);
  }
  [0.25, 0.55, 1].forEach(f => {
    const y = yBot + (yTop - yBot) * f, r = rAt(y);
    for (let k = 0; k < 48; k++) {
      const a0 = k / 48 * Math.PI * 2, a1 = (k + 1) / 48 * Math.PI * 2;
      const w0 = f === 1 ? Math.sin(a0 * 9) * 0.12 : 0, w1 = f === 1 ? Math.sin(a1 * 9) * 0.12 : 0;
      wrapPts.push(Math.cos(a0) * r, y + w0, Math.sin(a0) * r, Math.cos(a1) * r, y + w1, Math.sin(a1) * r);
    }
  });
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wrapPts, 3));
  bouquet.add(new THREE.LineSegments(wg, wrapMat));
  // Faint fill so the lattice reads as a surface
  const wrapFill = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, yTop - yBot, 36, 1, true),
    new THREE.MeshBasicMaterial({ color: accent, opacity: 0, side: THREE.DoubleSide, ...add }));
  wrapFill.position.y = (yTop + yBot) / 2;
  bouquet.add(wrapFill);
  // Ribbon: a glowing knot with two loops
  const ribbonMat = new THREE.MeshBasicMaterial({ color: 0xffb3cf, opacity: 0, ...add });
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 8, 48), ribbonMat);
  knot.rotation.x = Math.PI / 2; knot.position.y = 0.95;
  const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 32), ribbonMat);
  loopL.position.set(-0.55, 1.0, 0.62); loopL.scale.set(1, 0.6, 1); loopL.rotation.set(0, 0.4, 0.5);
  const loopR = loopL.clone(); loopR.position.x = 0.55; loopR.rotation.z = -0.5;
  const bowGlow = glowSprite(THREE, 0xffb3cf, 2.2); bowGlow.position.set(0, 1, 0.6);
  bouquet.add(knot, loopL, loopR, bowGlow);
  const bqGlow = glowSprite(THREE, accent, 9); bqGlow.position.y = 4.6;
  bouquet.add(bqGlow);

  // ---------- House and delivery ----------
  const house = new THREE.Group();
  house.position.set(21, 0, -8);
  const edges = (geo, y) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xc7d0e0, opacity: 0.85, transparent: true })); l.position.y = y; return l; };
  house.add(edges(new THREE.BoxGeometry(4, 3, 3.4), 1.5));
  const roofGeo = new THREE.CylinderGeometry(2.6, 2.6, 4.4, 3); roofGeo.rotateZ(Math.PI / 2); roofGeo.scale(1, 0.6, 1);
  house.add(edges(roofGeo, 3.8));
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd38a, opacity: 0.9, ...add });
  [-0.9, 0.9].forEach(x => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), winMat); w.position.set(x, 1.8, 1.71); house.add(w); });
  const door = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.9, 1.5)), new THREE.LineBasicMaterial({ color: accent }));
  door.position.set(0, 0.75, 1.71);
  house.add(door);
  const doorGlow = glowSprite(THREE, accent, 3);
  doorGlow.position.set(0, 1, 1.9);
  house.add(doorGlow);
  scene.add(house);
  const dCurve = new THREE.QuadraticBezierCurve3(bouquetC.clone(), new THREE.Vector3(14, 9, 2), new THREE.Vector3(19.5, 0.1, -3.2));
  const dPath = new THREE.Line(new THREE.BufferGeometry().setFromPoints(dCurve.getPoints(60).map(v => v.clone().add(new THREE.Vector3(0, 3, 0)))),
    new THREE.LineDashedMaterial({ color: accent, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0 }));
  dPath.computeLineDistances();
  scene.add(dPath);

  // Drifting sparks
  const petN = 220, ppos = new Float32Array(petN * 3), pseed = [];
  for (let i = 0; i < petN; i++) pseed.push([Math.random() * 30 - 6, Math.random() * 12, Math.random() * 20 - 10, Math.random()]);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const drift = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffb3cf, size: 0.22, map: dot, opacity: 0.6, ...add }));
  scene.add(drift);

  const tmp = new THREE.Vector3(), local = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  return {
    keys: [
      { pos: [19, 6, 21], look: [-1, 2, -1] },
      { pos: [13, 4, 13], look: [3, 2.4, -1] },
      { pos: [16, 7, 16], look: [4, 2.5, 0] },
      { pos: [13, 6.5, 17], look: [1, 4.2, 5] },
      { pos: [25, 10, 19], look: [9, 3.5, -2] },
    ],
    anchors: [
      null,
      meadowC.clone().add(new THREE.Vector3(0, 5, 0)),
      () => picked[0].userData.head.getWorldPosition(tmp).add(new THREE.Vector3(0, 1, 0)),
      () => bouquet.position.clone().add(tmp.set(0, 7.6, 0)),
      house.position.clone().add(new THREE.Vector3(0, 5.4, 0)),
    ],
    update(t, s) {
      const fChoose = band(s, 1.3, 2.0);
      const fGather = band(s, 2.3, 3.0);
      const fFly = band(s, 3.3, 3.95);

      bouquet.position.copy(dCurve.getPoint(fFly));
      const bScale = (1 - fFly * 0.45) * BQ_SCALE;
      bouquet.scale.setScalar(bScale);
      bouquet.rotation.y = Math.sin(t * 0.4) * 0.25 * fGather;

      flowers.forEach((f, i) => {
        const u = f.userData;
        const grow = band(s, -0.6 + u.delay, 0.5 + u.delay);
        f.position.copy(u.home);
        f.rotation.copy(u.tilt);
        f.rotation.z += Math.sin(t * 1.1 + i) * 0.04;
        u.head.rotation.y = t * 0.25 + i;
        let sc = grow, glow = 1;
        if (u.chosen && u.bq) {
          f.position.y = fChoose * 0.8;
          // In the bouquet sixteen heads overlap, so each one dims to keep their colours from washing out to white.
          glow = (1 + fChoose * 0.3 * (1 - fGather) + Math.sin(t * 3 + i) * 0.08 * fChoose) * (1 - 0.55 * fGather);
          if (fGather > 0) {
            local.set(u.bq.x, u.bq.headY - u.stemH * u.bq.cosL, u.bq.z).multiplyScalar(bScale);
            local.applyAxisAngle(up, bouquet.rotation.y);
            tmp.copy(bouquet.position).add(local);
            f.position.lerp(tmp, fGather);
            f.rotation.set(
              f.rotation.x * (1 - fGather) + u.bq.rx * fGather,
              f.rotation.y * (1 - fGather) + bouquet.rotation.y * fGather,
              f.rotation.z * (1 - fGather) + u.bq.rz * fGather);
            sc = grow * (1 + (bScale - 1) * fGather);
          }
        } else {
          // Not chosen: fade to a faint outline, then sink away when the bouquet forms.
          glow = 1 - fChoose * 0.8;
          f.position.y = -fGather * 4.5;
        }
        setGlow(f, glow);
        f.scale.setScalar(Math.max(0.001, sc));
        f.visible = sc > 0.01 && f.position.y > -4;
      });

      const fWrap = band(s, 2.65, 3.1);
      wrapMat.opacity = fWrap * 0.75;
      wrapFill.material.opacity = fWrap * 0.06;
      ribbonMat.opacity = fWrap * 0.9;
      bowGlow.material.opacity = fWrap * 0.7;
      bqGlow.material.opacity = fGather * 0.25 + band(s, 3.3, 3.6) * 0.3;
      bouquet.visible = fGather > 0.01;

      dPath.material.opacity = band(s, 3.2, 3.6) * 0.8 * (1 - band(s, 3.95, 4));
      house.scale.setScalar(0.5 + 0.5 * band(s, 3.1, 3.6));
      house.visible = s > 3.05;
      doorGlow.material.opacity = band(s, 3.7, 4) * (0.6 + 0.3 * Math.sin(t * 3));

      const arr = pg.attributes.position.array;
      pseed.forEach(([x, y, z, k], i) => {
        arr[i * 3] = x + Math.sin(t * 0.5 + k * 9) * 1.5;
        arr[i * 3 + 1] = 12 - ((y + t * (0.4 + k * 0.4)) % 12);
        arr[i * 3 + 2] = z + Math.cos(t * 0.4 + k * 7);
      });
      pg.attributes.position.needsUpdate = true;
      drift.material.opacity = 0.25 + band(s, 0.2, 1) * 0.4;
    },
  };
});
