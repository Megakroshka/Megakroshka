// Case "Клиника": a slow DNA helix; service capsules orbit it; a 3D week calendar shows free
// slots, two are offered, the chosen one lifts out and turns into the confirmed booking.
import { run, glowSprite, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;
  const center = new THREE.Vector3(8, 0, -2);

  scene.add(new THREE.AmbientLight(0x9aa4c8, 0.8));
  const dl = new THREE.DirectionalLight(0xffffff, 1.3);
  dl.position.set(4, 12, 12);
  scene.add(dl);
  const pl = new THREE.PointLight(accent, 60, 30);
  pl.position.set(10, 6, 6);
  scene.add(pl);

  // DNA helix: two strands of glowing points and rungs between them
  const helix = new THREE.Group();
  helix.position.copy(center);
  const turns = 3.2, n = 140, H = 13, R = 1.9;
  const strand = [], rungs = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = u * turns * Math.PI * 2, y = u * H - H / 2;
    strand.push(Math.cos(a) * R, y, Math.sin(a) * R, Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R);
    if (i % 5 === 0) rungs.push(Math.cos(a) * R, y, Math.sin(a) * R, Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(strand, 3));
  helix.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: accent, size: 0.22, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rungs, 3));
  helix.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc7d0e0, transparent: true, opacity: 0.35 })));
  scene.add(helix);

  // Soft floating particles
  const dustN = 500, dpos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) {
    dpos[i * 3] = center.x + (Math.random() - 0.5) * 40;
    dpos[i * 3 + 1] = (Math.random() - 0.5) * 20;
    dpos[i * 3 + 2] = center.z + (Math.random() - 0.5) * 30;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffd1e3, size: 0.08, transparent: true, opacity: 0.5 }));
  scene.add(dust);

  // Service capsules orbiting the helix
  const caps = [0, 1, 2, 3, 4].map(k => {
    const chosen = k === 3;
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.1, 8, 16),
      new THREE.MeshStandardMaterial({ color: chosen ? accent : 0xdfe6f5, emissive: chosen ? accent : 0x000000, emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.1 }));
    m.userData = { a: k / 5 * Math.PI * 2, y: -2 + k * 1.1, chosen };
    if (chosen) m.add(glowSprite(THREE, accent, 3));
    scene.add(m);
    return m;
  });

  // Week calendar: 5 days x 4 times; some busy, two offered, one chosen
  const cal = new THREE.Group();
  cal.position.set(center.x + 1, 3.5, center.z + 6);
  cal.rotation.y = -0.35;
  const busy = new Set([0, 2, 5, 6, 9, 11, 12, 15, 17, 18]);
  const offered = [13, 14];
  const chosenSlot = 13;
  const tiles = [];
  for (let d = 0; d < 5; d++) for (let h = 0; h < 4; h++) {
    const i = d * 4 + h;
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.18), new THREE.MeshStandardMaterial({ color: 0x24324f, roughness: 0.5, transparent: true }));
    m.position.set((d - 2) * 1.75, (1.5 - h) * 1.1, 0);
    m.userData = { i, home: m.position.clone(), busy: busy.has(i), offered: offered.includes(i) };
    cal.add(m);
    tiles.push(m);
  }
  const confTex = new THREE.CanvasTexture(confirmFace(accent.getStyle()));
  confTex.colorSpace = THREE.SRGBColorSpace;
  const conf = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.5), new THREE.MeshBasicMaterial({ map: confTex, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  conf.position.set(0, 0.2, 1.6);
  cal.add(conf);
  scene.add(cal);

  const col = new THREE.Color(), tmp = new THREE.Vector3();
  const freeCol = new THREE.Color(0x3c5a86), busyCol = new THREE.Color(0x161f33);

  return {
    keys: [
      { pos: [20, 3, 20], look: [-2, 0, -2] },
      { pos: [16, 2, 12], look: [3, 0, -2] },
      { pos: [20, 5, 16], look: [4, 1, -1] },
      { pos: [14, 4.5, 16], look: [4, 3.5, 3] },
      { pos: [12, 4, 13], look: [5, 3.6, 4] },
    ],
    anchors: [
      null,
      center.clone().add(new THREE.Vector3(0, 7.2, 0)),
      () => caps[3].position.clone().add(tmp.set(0, 1.3, 0)),
      () => tiles[offered[1]].getWorldPosition(tmp).add(new THREE.Vector3(0, 0.8, 0)),
      () => conf.getWorldPosition(tmp).add(new THREE.Vector3(0, 1.6, 0)),
    ],
    update(t, s) {
      helix.rotation.y = t * 0.25;
      helix.position.y = Math.sin(t * 0.5) * 0.2;
      dust.rotation.y = t * 0.02;
      const fHelix = 1 - band(s, 2.6, 3.2) * 0.6;
      helix.children[0].material.opacity = 0.95 * fHelix;

      const fCaps = band(s, 1.2, 1.9) * (1 - band(s, 2.6, 3.0));
      caps.forEach(m => {
        const u = m.userData;
        const a = u.a + t * 0.3;
        const r = 4.2 + (u.chosen ? band(s, 1.6, 2.1) * 1.4 : 0);
        m.position.set(center.x + Math.cos(a) * r, u.y + Math.sin(t + u.a) * 0.2, center.z + Math.sin(a) * r);
        m.rotation.set(0.4 + Math.sin(t + u.a) * 0.3, a, 0.6);
        m.scale.setScalar(Math.max(0.001, fCaps));
        m.visible = fCaps > 0.01;
      });

      const fCal = band(s, 2.3, 2.9);
      const fOffer = band(s, 2.6, 3.1);
      const fPick = band(s, 3.3, 3.8);
      cal.visible = fCal > 0.01;
      tiles.forEach((m, k) => {
        const u = m.userData;
        const appear = band(s, 2.3 + k * 0.015, 2.7 + k * 0.015);
        m.position.copy(u.home);
        m.position.z = (1 - appear) * -3;
        m.material.opacity = appear;
        col.copy(u.busy ? busyCol : freeCol);
        if (u.offered) col.lerp(accent, fOffer * (u.i === chosenSlot ? 1 : 0.55 * (1 - fPick)));
        m.material.color.copy(col);
        m.material.emissive = m.material.emissive || new THREE.Color();
        m.material.emissive.copy(u.offered ? accent : busyCol).multiplyScalar(u.offered ? 0.3 * fOffer : 0);
        if (u.i === chosenSlot) {
          m.position.z += fPick * 1.4;
          m.scale.setScalar(1 + fPick * 0.25);
        } else m.material.opacity = appear * (1 - fPick * 0.6);
      });
      conf.material.opacity = band(s, 3.55, 4);
      conf.position.y = 0.2 + Math.sin(t * 1.2) * 0.08;
    },
  };
});

function confirmFace(accent) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 380;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(13,22,38,0.95)';
  g.beginPath(); g.roundRect(4, 4, 632, 372, 30); g.fill();
  g.strokeStyle = accent; g.lineWidth = 4; g.stroke();
  g.fillStyle = accent;
  g.beginPath(); g.arc(80, 92, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#0d1626'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(64, 92); g.lineTo(76, 104); g.lineTo(98, 80); g.stroke();
  g.fillStyle = '#e8edf7';
  g.font = '700 40px "Golos Text", system-ui, sans-serif';
  g.fillText('Запись подтверждена', 134, 106);
  g.fillStyle = '#93a0b8';
  g.font = '500 32px "Golos Text", system-ui, sans-serif';
  g.fillText('Четверг', 50, 210);
  g.fillStyle = '#e8edf7';
  g.font = '800 72px "Golos Text", system-ui, sans-serif';
  g.fillText('10:00', 50, 300);
  return c;
}
