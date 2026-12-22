// Case "Telegram-бот": a phone sends messages; bot, API and database containers fly in one by one,
// messages run the chain, and a compose platform locks the three together.
import { run, glowSprite, floorGrid, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;

  scene.add(new THREE.AmbientLight(0x8090c0, 0.75));
  const dl = new THREE.DirectionalLight(0xffffff, 1.5);
  dl.position.set(-4, 12, 10);
  scene.add(dl);
  const pl = new THREE.PointLight(accent, 50, 40);
  pl.position.set(4, 6, 6);
  scene.add(pl);
  scene.add(floorGrid(THREE, accent, 120, -2));

  // Phone
  const phone = new THREE.Group();
  phone.position.set(-11, 0.6, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5, 0.3), new THREE.MeshStandardMaterial({ color: 0x1a2438, roughness: 0.4, metalness: 0.4 }));
  const scrTex = new THREE.CanvasTexture(chatFace(accent.getStyle()));
  scrTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.6), new THREE.MeshBasicMaterial({ map: scrTex }));
  screen.position.z = 0.16;
  phone.add(body, screen);
  phone.rotation.y = 0.35;
  scene.add(phone);

  // Containers
  const defs = [
    { label: 'bot', x: -3, color: accent, enter: [0.45, 1.2] },
    { label: 'FastAPI', x: 4.5, color: new THREE.Color('#8ef0cf'), enter: [1.45, 2.2] },
    { label: 'MySQL', x: 12, color: new THREE.Color('#ffb066'), enter: [2.45, 3.2] },
  ];
  const boxes = defs.map((d, k) => {
    const tex = new THREE.CanvasTexture(containerFace(d.label, d.color.getStyle()));
    tex.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshStandardMaterial({ color: d.color.clone().multiplyScalar(0.35), roughness: 0.5, metalness: 0.3 });
    const front = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.2 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 3), [side, side, side, side, front, side]);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: d.color }));
    m.add(edges);
    m.userData = {
      ...d,
      home: new THREE.Vector3(d.x, 0, 0),
      from: new THREE.Vector3(d.x + (k - 1) * 2.5, 6.5 + (k % 2) * 2.2, -7 - k * 2),
      rot: new THREE.Euler(0.9 * (k % 2 ? 1 : -1), 1.4, 0.6),
    };
    scene.add(m);
    return m;
  });

  // Compose platform
  const plate = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 6.5), new THREE.MeshStandardMaterial({ color: 0x14203a, roughness: 0.6, transparent: true, opacity: 0 }));
  plate.position.set(4.5, -1.75, 0);
  scene.add(plate);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(24.6, 4.8, 6.8)),
    new THREE.LineDashedMaterial({ color: accent, dashSize: 0.5, gapSize: 0.3, transparent: true, opacity: 0 }));
  frame.computeLineDistances();
  frame.position.set(4.5, 0.4, 0);
  scene.add(frame);

  // Messages running the chain: phone → bot → api → db and back.
  const hops = [
    new THREE.Vector3(-10.6, 1.2, 0.3), new THREE.Vector3(-5.6, 0.6, 0), new THREE.Vector3(-0.4, 0.6, 0),
    new THREE.Vector3(2, 0.6, 0), new THREE.Vector3(7, 0.6, 0), new THREE.Vector3(9.5, 0.6, 0),
  ];
  const segOn = [0.9, 1.9, 2.9]; // stage at which each link appears
  const links = [[0, 1], [2, 3], [4, 5]].map(([a, b]) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([hops[a], hops[b]]), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0 }));
    scene.add(l);
    return l;
  });
  const msgs = Array.from({ length: 6 }, (_, k) => {
    const s = glowSprite(THREE, k % 2 ? 0xffffff : accent, 1.1);
    s.userData.offset = k / 6;
    scene.add(s);
    return s;
  });

  return {
    keys: [
      { pos: [6, 6, 27], look: [-5, 0, 0] },
      { pos: [-6, 3, 14], look: [-13, 0.5, 0] },
      { pos: [8, 4, 18], look: [-6.5, 0, 0] },
      { pos: [18, 5, 17], look: [0.5, 0, 0] },
      { pos: [8, 15, 30], look: [1, -1, 0] },
    ],
    anchors: [
      null,
      new THREE.Vector3(-11, 3.6, 0),
      new THREE.Vector3(4.5, 2.2, 0),
      new THREE.Vector3(12, 2.2, 0),
      new THREE.Vector3(4.5, 3.4, 0),
    ],
    update(t, s) {
      phone.position.y = 0.6 + Math.sin(t * 0.9) * 0.15;
      boxes.forEach((m, k) => {
        const u = m.userData;
        const f = band(s, u.enter[0], u.enter[1]);
        m.position.lerpVectors(u.from, u.home, f);
        m.position.y += Math.sin(t * 0.8 + k) * (0.08 + 0.3 * (1 - f)) * (1 - band(s, 3.3, 3.8));
        m.rotation.set(u.rot.x * (1 - f), u.rot.y * (1 - f), u.rot.z * (1 - f));
      });

      const fPlate = band(s, 3.3, 3.9);
      plate.material.opacity = fPlate;
      frame.material.opacity = fPlate * 0.9;
      frame.scale.setScalar(1.15 - 0.15 * fPlate);

      links.forEach((l, k) => { l.material.opacity = band(s, segOn[k], segOn[k] + 0.4) * 0.6; });
      const reach = s < 1.1 ? 1 : s < 2.1 ? 3 : 5; // how far the chain is built
      msgs.forEach(m => {
        const u = (t * 0.25 + m.userData.offset) % 1;
        const span = reach;
        const ping = u < 0.5 ? u * 2 : 2 - u * 2; // forth and back
        const x = ping * span;
        const i = Math.min(Math.floor(x), span - 1);
        m.position.lerpVectors(hops[i], hops[i + 1], x - i);
        m.material.opacity = band(s, 0.8, 1.1) * 0.9;
      });
    },
  };
});

function chatFace(accent) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#0f1a2e';
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#1b2a45';
  g.fillRect(0, 0, 256, 54);
  g.fillStyle = '#e8edf7';
  g.font = '600 20px "Golos Text", system-ui, sans-serif';
  g.fillText('Каталог', 18, 34);
  const bubbles = [[0, 'Покажи каталог'], [1, 'Выберите раздел:'], [0, 'Электроника'], [1, 'Вот что есть:']];
  bubbles.forEach(([bot, text], i) => {
    const y = 80 + i * 70;
    g.fillStyle = bot ? '#22324f' : accent;
    const w = 20 + text.length * 10;
    const x = bot ? 14 : 242 - w;
    g.beginPath(); g.roundRect(x, y, w, 44, 14); g.fill();
    g.fillStyle = bot ? '#e8edf7' : '#0d1626';
    g.font = '500 17px "Golos Text", system-ui, sans-serif';
    g.fillText(text, x + 10, y + 28);
  });
  [['Телефоны', 380], ['Ноутбуки', 430]].forEach(([t, y]) => {
    g.strokeStyle = accent; g.lineWidth = 2;
    g.beginPath(); g.roundRect(14, y, 228, 38, 10); g.stroke();
    g.fillStyle = accent;
    g.fillText(t, 80, y + 25);
  });
  return c;
}

function containerFace(label, color) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 307;
  const g = c.getContext('2d');
  g.fillStyle = '#121c30';
  g.fillRect(0, 0, 512, 307);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 12; x < 512; x += 28) g.fillRect(x, 0, 12, 307);
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 10);
  g.font = '800 64px "Golos Text", system-ui, sans-serif';
  g.fillStyle = '#e8edf7';
  g.fillText(label, 36, 180);
  g.font = '500 26px ui-monospace, Consolas, monospace';
  g.fillStyle = color;
  g.fillText('container', 38, 236);
  return c;
}
