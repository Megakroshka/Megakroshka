// Case "Банк": a card turns in space, a scoring ring fills around it, then a summary packet
// travels along a path to the operator node and unfolds into a panel.
import { run, glowSprite, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;

  scene.add(new THREE.AmbientLight(0x8090c0, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(6, 10, 12);
  scene.add(key);
  const rim = new THREE.PointLight(accent, 60, 40);
  rim.position.set(-6, 2, -4);
  scene.add(rim);

  // Star dust
  const dust = new THREE.BufferGeometry();
  const n = 1400, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = (Math.random() - 0.5) * 120;
    arr[i * 3 + 1] = (Math.random() - 0.5) * 60;
    arr[i * 3 + 2] = -Math.random() * 80 + 10;
  }
  dust.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dustPts = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0x8fa0c8, size: 0.08, transparent: true, opacity: 0.6 }));
  scene.add(dustPts);

  // Card
  const card = new THREE.Group();
  const shape = roundRect(new THREE.Shape(), -4.3, -2.7, 8.6, 5.4, 0.45);
  const cardGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
  cardGeo.translate(0, 0, -0.06);
  const face = new THREE.CanvasTexture(cardFace(accent.getStyle()));
  face.colorSpace = THREE.SRGBColorSpace;
  const uv = cardGeo.attributes.uv;
  const posA = cardGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (posA.getX(i) + 4.3) / 8.6, (posA.getY(i) + 2.7) / 5.4);
  const cardMesh = new THREE.Mesh(cardGeo, [
    new THREE.MeshStandardMaterial({ map: face, metalness: 0.35, roughness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: accent, metalness: 0.6, roughness: 0.3 }),
  ]);
  card.add(cardMesh);
  scene.add(card);

  // Scoring ring: segments around the card.
  const segs = 64, filled = 0.74;
  const segGeo = new THREE.BoxGeometry(0.16, 0.7, 0.16);
  const ring = new THREE.Group();
  const segMats = [];
  for (let i = 0; i < segs; i++) {
    const a = Math.PI / 2 - (i / segs) * Math.PI * 2;
    const m = new THREE.MeshBasicMaterial({ color: 0x2a3550, transparent: true, opacity: 0 });
    const b = new THREE.Mesh(segGeo, m);
    b.position.set(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 0);
    b.rotation.z = a - Math.PI / 2;
    ring.add(b);
    segMats.push(m);
  }
  scene.add(ring);

  // Operator node
  const op = new THREE.Group();
  op.position.set(20, 0.5, -8);
  const opCore = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16), new THREE.MeshStandardMaterial({ color: 0x1b2640, emissive: accent, emissiveIntensity: 0.25, roughness: 0.4 }));
  const headset = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 12, 48, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.6 }));
  headset.rotation.z = -0.1 * Math.PI;
  const opGlow = glowSprite(THREE, accent, 6);
  op.add(opCore, headset, opGlow);
  scene.add(op);

  // Path from card to operator
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2, 0, 0.5), new THREE.Vector3(8, 4, -1), new THREE.Vector3(14, 3, -6), new THREE.Vector3(18.6, 0.8, -8),
  ]);
  const pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)),
    new THREE.LineDashedMaterial({ color: accent, dashSize: 0.35, gapSize: 0.25, transparent: true, opacity: 0 }));
  pathLine.computeLineDistances();
  scene.add(pathLine);
  const packet = glowSprite(THREE, accent, 1.8);
  const packetCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
  scene.add(packet, packetCore);

  // Summary panel next to the operator
  const panelTex = new THREE.CanvasTexture(panelFace(accent.getStyle()));
  panelTex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  panel.position.set(15.5, 3.6, -6.5);
  panel.lookAt(26, 5, 6);
  scene.add(panel);


  // Collections, drawn in light like the rest of the case: a wireframe bank receives a stream
  // of glowing $ and ₸ notes and coins; bundles of notes pile up in front of it.
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // Textured light: the page canvas is transparent, so additive black would paint dark squares.
  // Use the texture's brightness as its alpha instead.
  const lit = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, alphaMap: map, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });
  const vault = new THREE.Group();
  vault.position.set(-6, -1.5, -20);
  const wire = new THREE.LineBasicMaterial({ color: 0xc7d0e0, transparent: true, opacity: 0.85 });
  const fill = new THREE.MeshBasicMaterial({ color: accent, opacity: 0.05, ...add });
  const part = (geo, x, y, z) => {
    const g = new THREE.Group();
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), wire), new THREE.Mesh(geo, fill));
    g.position.set(x, y, z);
    vault.add(g);
    return g;
  };
  part(new THREE.BoxGeometry(9, 0.6, 5), 0, 0.3, 0);
  part(new THREE.BoxGeometry(8.6, 0.3, 4.6), 0, 0.75, 0.1);
  part(new THREE.BoxGeometry(9.4, 0.5, 5.2), 0, 5.2, 0);
  const roofGeo = new THREE.CylinderGeometry(3.3, 3.3, 9.4, 3, 1);
  roofGeo.rotateZ(Math.PI / 2); roofGeo.scale(1, 0.45, 0.8);
  part(roofGeo, 0, 6.35, 0);
  for (let k = 0; k < 5; k++) part(new THREE.CylinderGeometry(0.32, 0.36, 4.2, 10), -3.4 + k * 1.7, 3.0, 1.6);
  // Big glowing ₸ on the pediment
  const signTex = new THREE.CanvasTexture(coinLine('₸', '#8ef0cf'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), lit(signTex));
  sign.position.set(0, 6.4, 2.35);
  vault.add(sign);
  const door = glowSprite(THREE, accent, 5);
  door.position.set(0, 2.2, 2.2);
  vault.add(door);
  scene.add(vault);

  // Notes and coins are line-art textures on light-emitting planes.
  const usdTex = new THREE.CanvasTexture(noteLine('usd')), kztTex = new THREE.CanvasTexture(noteLine('kzt'));
  const noteGeo = new THREE.PlaneGeometry(2.3, 1.0);
  const coinGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const nCoins = 40;
  const coinsT = new THREE.InstancedMesh(coinGeo, lit(new THREE.CanvasTexture(coinLine('₸', '#ffd27a'))), nCoins / 2);
  const coinsU = new THREE.InstancedMesh(coinGeo, lit(new THREE.CanvasTexture(coinLine('$', '#ffd27a'))), nCoins / 2);
  const coins = { setMatrixAt: (k, m) => (k % 2 ? coinsT : coinsU).setMatrixAt(k >> 1, m), instanceMatrix: {} };
  Object.defineProperty(coins.instanceMatrix, 'needsUpdate', { set: v => { coinsT.instanceMatrix.needsUpdate = v; coinsU.instanceMatrix.needsUpdate = v; } });
  scene.add(coinsT, coinsU);
  const nNotes = 36;
  const usdNotes = new THREE.InstancedMesh(noteGeo, lit(usdTex), nNotes / 2);
  const kztNotes = new THREE.InstancedMesh(noteGeo, lit(kztTex), nNotes / 2);
  scene.add(usdNotes, kztNotes);
  const source = new THREE.Vector3(8, 1, -27);
  const sink = new THREE.Vector3(-6, 0.9, -17.6);
  const flowSeed = Array.from({ length: nCoins + nNotes }, () => [Math.random(), (Math.random() - 0.5) * 3, Math.random() * 6]);
  // Bundles: wire boxes with a lit note on top and a band across.
  const bundleGeo = new THREE.BoxGeometry(1.9, 0.82, 0.22);
  const bandGeo = new THREE.PlaneGeometry(0.3, 0.84);
  const bandMat = new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.35, ...add });
  const stack = [];
  for (let k = 0; k < 15; k++) {
    const b = new THREE.Group();
    const usd = k % 2 === 0;
    b.add(new THREE.LineSegments(new THREE.EdgesGeometry(bundleGeo), new THREE.LineBasicMaterial({ color: usd ? 0x7ee0a1 : 0x6fd6e8, transparent: true, opacity: 0.9 })));
    for (let l = 0; l < 3; l++) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.82), lit(usd ? usdTex : kztTex, { opacity: l === 2 ? 1 : 0.25 }));
      face.position.z = -0.1 + l * 0.1 + 0.011;
      b.add(face);
    }
    const bandM = new THREE.Mesh(bandGeo, bandMat); bandM.position.z = 0.115; b.add(bandM);
    b.rotation.x = -Math.PI / 2;
    const col = k % 3, row = Math.floor(k / 3);
    b.position.set(-1.6 + col * 2.0, -1.35 + row * 0.23, -15.6 + (row % 2) * 0.25);
    b.rotation.z = (Math.random() - 0.5) * 0.12;
    scene.add(b);
    stack.push(b);
  }
  const dummy = new THREE.Object3D();
  const tmp = new THREE.Vector3();
  let packetPos = curve.getPoint(0);

  return {
    keys: [
      { pos: [9, 2.5, 18], look: [-6.5, 0, 0] },
      { pos: [-3, 1.5, 13], look: [-3.5, 0, 0] },
      { pos: [5, 2, 21], look: [-5, 0, 0] },
      { pos: [10, 7, -1], look: [-10.5, 1.5, -19.5] },
      { pos: [12, 9, 22], look: [9, 1.5, -4] },
      { pos: [27, 5, 7], look: [14, 2.5, -6] },
    ],
    anchors: [
      null,
      new THREE.Vector3(0, 3.2, 0),
      new THREE.Vector3(0, 7.2, 0),
      new THREE.Vector3(-6, 8.6, -20),
      () => packetPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
      new THREE.Vector3(15.5, 5.8, -6.5),
    ],
    update(t, raw) {
      // Collections chapter sits between scoring and handoff: the older timeline pauses there.
      const s = raw <= 2.2 ? raw : raw < 3.2 ? 2.2 : raw - 1;
      const fCol = band(raw, 2.45, 2.9) * (1 - band(raw, 3.45, 3.85));
      vault.scale.setScalar(0.6 + 0.4 * fCol);
      vault.visible = fCol > 0.01;
      door.material.opacity = fCol * (0.5 + 0.25 * Math.sin(t * 3));
      for (let k = 0; k < nCoins + nNotes; k++) {
        const [off, side, spin] = flowSeed[k];
        const u = (t * 0.22 + off) % 1;
        dummy.position.lerpVectors(source, sink, u);
        dummy.position.y += Math.sin(u * Math.PI) * 5 + Math.sin(t * 2 + spin) * 0.2;
        dummy.position.z += side * Math.sin(u * Math.PI);
        if (k < nCoins) dummy.rotation.set(t * 2 + spin, t * 1.5 + spin, spin);
        else dummy.rotation.set(-0.9 + Math.sin(t * 1.3 + spin) * 0.5, spin + Math.sin(t * 0.7 + spin) * 0.6, Math.sin(t * 1.1 + spin) * 0.3);
        dummy.scale.setScalar(fCol * Math.min(1, Math.sin(u * Math.PI) * 3));
        dummy.updateMatrix();
        if (k < nCoins) coins.setMatrixAt(k, dummy.matrix);
        else { const n = k - nCoins; (n % 2 ? kztNotes : usdNotes).setMatrixAt(n >> 1, dummy.matrix); }
      }
      coins.instanceMatrix.needsUpdate = true;
      usdNotes.instanceMatrix.needsUpdate = true;
      kztNotes.instanceMatrix.needsUpdate = true;
      const grown = band(raw, 2.6, 3.3) * stack.length;
      stack.forEach((b, k) => { const g = Math.min(1, Math.max(0, grown - k)); b.scale.setScalar(Math.max(0.001, g * fCol)); b.visible = g * fCol > 0.01; });

      // Card motion: gentle float, turns toward the viewer, then steps aside at handoff.
      const fHand = band(s, 2.3, 3.0);
      card.rotation.y = -0.5 + Math.sin(t * 0.4) * 0.12 + band(s, 0.3, 1.2) * 0.6 - fHand * 0.3;
      card.rotation.x = -0.12 + Math.sin(t * 0.6) * 0.04;
      card.position.y = Math.sin(t * 0.8) * 0.15;
      card.scale.setScalar(1 - fHand * 0.25);

      const fRing = band(s, 1.2, 2.0);
      const fill = band(s, 1.5, 2.2) * filled;
      ring.rotation.z = (1 - fRing) * 0.6;
      ring.scale.setScalar(0.85 + 0.15 * fRing);
      const ringOut = (1 - band(s, 2.6, 3.2)) * (1 - fCol);
      segMats.forEach((m, i) => {
        const on = i / segs < fill;
        m.color.set(on ? accent : 0x2a3550);
        m.opacity = fRing * ringOut * (on ? 1 : 0.6);
      });

      pathLine.material.opacity = band(s, 2.2, 2.7) * 0.8;
      const travel = band(s, 2.4, 3.3);
      const loop = s > 3.3 ? (t * 0.35) % 1 : travel;
      packetPos = curve.getPoint(loop);
      packet.position.copy(packetPos);
      packetCore.position.copy(packetPos);
      packetCore.rotation.set(t, t * 1.3, 0);
      const vis = band(s, 2.3, 2.6);
      packet.material.opacity = vis;
      packetCore.material.opacity = vis;

      const fOp = band(s, 2.0, 2.8);
      op.scale.setScalar(0.4 + 0.6 * fOp);
      opGlow.material.opacity = fOp * (0.6 + 0.2 * Math.sin(t * 2));
      headset.rotation.y = Math.sin(t * 0.7) * 0.3;

      const fPanel = band(s, 3.3, 3.9);
      panel.material.opacity = fPanel;
      panel.scale.set(1, 0.2 + 0.8 * fPanel, 1);

      dustPts.rotation.y = t * 0.01;
      tmp.set(0, 0, 0);
    },
  };
});

function roundRect(s, x, y, w, h, r) {
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function cardFace(accent) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 643;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 643);
  grd.addColorStop(0, '#1b1f45');
  grd.addColorStop(0.55, '#3a2d78');
  grd.addColorStop(1, accent);
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 643);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 2;
  for (let k = 0; k < 14; k++) {
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16) {
      const y = 380 + k * 14 + Math.sin(x / 90 + k * 0.5) * 40 * Math.sin(x / 400);
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  const chip = g.createLinearGradient(110, 230, 250, 330);
  chip.addColorStop(0, '#f3d79a'); chip.addColorStop(1, '#b8924a');
  g.fillStyle = chip;
  g.beginPath(); g.roundRect(110, 230, 140, 105, 16); g.fill();
  g.strokeStyle = 'rgba(80,60,20,0.5)';
  g.beginPath(); g.moveTo(110, 282); g.lineTo(250, 282); g.moveTo(180, 230); g.lineTo(180, 335); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.font = '600 46px "Golos Text", system-ui, sans-serif';
  g.fillText('••••  ••••  ••••  2026', 110, 470);
  g.font = '500 30px "Golos Text", system-ui, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText('AI AGENT', 110, 560);
  return c;
}

function panelFace(accent) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(13,22,38,0.92)';
  g.beginPath(); g.roundRect(4, 4, 760, 504, 28); g.fill();
  g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
  g.font = '700 40px "Golos Text", system-ui, sans-serif';
  g.fillStyle = '#e8edf7';
  g.fillText('Сводка разговора', 44, 84);
  const rows = [['Продукт', 'кредит наличными'], ['Этап', 'заявка не завершена'], ['Вопросы', 'ставка, срок'], ['Язык', 'русский']];
  rows.forEach(([k, v], i) => {
    const y = 170 + i * 82;
    g.font = '500 28px "Golos Text", system-ui, sans-serif';
    g.fillStyle = '#93a0b8';
    g.fillText(k, 44, y);
    g.font = '600 32px "Golos Text", system-ui, sans-serif';
    g.fillStyle = i === 0 ? accent : '#e8edf7';
    g.fillText(v, 270, y);
  });
  return c;
}

// Line-art notes for an additive (light) material: black background stays invisible.
function noteLine(kind) {
  const W = 1024, H = 445;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const usd = kind === 'usd';
  const ink = usd ? '#a8f5c4' : '#9be8f5', ink2 = usd ? '#5fbf86' : '#f0b75a';
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = usd ? 'rgba(126,224,161,.28)' : 'rgba(111,214,232,.28)'; g.fillRect(16, 16, W - 32, H - 32);
  g.strokeStyle = ink; g.lineWidth = 14; g.strokeRect(16, 16, W - 32, H - 32);
  g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80);
  g.strokeStyle = ink2; g.lineWidth = 3; g.globalAlpha = 0.9;
  for (let k = 0; k < 10; k++) {
    g.beginPath();
    for (let x = 40; x <= W - 40; x += 6) { const y = H / 2 + Math.sin(x / 40 + k * 0.6) * (40 + k * 12); x > 40 ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 1;
  const cx = usd ? W / 2 : W * 0.66, cy = H / 2;
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(cx, cy, 118, 150, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = ink; g.lineWidth = 5; g.stroke();
  g.lineWidth = 1.5;
  for (let k = 0; k < 24; k++) { g.beginPath(); g.ellipse(cx, cy, 96, 34, k * Math.PI / 24, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, 70, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 130px Georgia, serif'; g.fillText(usd ? '$' : '₸', cx, cy + 6);
  g.fillStyle = ink;
  const big = usd ? '100' : '10 000';
  g.font = `900 ${usd ? 112 : 86}px Georgia, serif`;
  g.textAlign = 'left'; g.fillText(big, 64, 104);
  g.textAlign = 'right'; g.fillText(big, W - 64, H - 96);
  g.font = '700 30px Georgia, serif'; g.textAlign = 'left';
  g.fillText(usd ? 'ONE HUNDRED DOLLARS' : 'ОН МЫҢ ТЕҢГЕ', 64, H - 70);
  if (!usd) { g.font = '900 160px Georgia, serif'; g.fillText('₸', 80, H / 2 + 20); }
  return c;
}

function coinLine(sym, ink) {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(255,210,122,.45)'); r.addColorStop(0.85, 'rgba(255,210,122,.2)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, S, S);
  g.strokeStyle = ink; g.lineWidth = 8;
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2); g.stroke();
  g.fillStyle = ink; g.font = '900 140px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sym, S / 2, S / 2 + 8);
  return c;
}
