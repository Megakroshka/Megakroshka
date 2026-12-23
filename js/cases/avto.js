// Case "Подбор автомобиля": a night garage. Cars are built from side silhouettes with rounded
// edges and clear-coat paint lit by an environment map; Prius and Sportage are real models (GLB). On the
// podium the visitor picks a car on the garage panel, or the garage cycles cars at random.
import { run, glowSprite, ease } from '../case.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Side silhouettes (x along the car, front is +x; y up), metres.
const MODELS = [
  // glb: a real model (Sketchfab, CC BY) replaces the silhouette once it loads; length in metres.
  { name: 'Toyota Prius', color: 0x8e959e, fits: true, glb: '../../models/prius.glb', length: 4.55, belt: 0.98, wheel: 0.36, track: 0.78, wheelX: 1.38,
    profile: [[-2.3, 0.36], [-2.34, 0.8], [-2.24, 1.04], [-1.6, 1.22], [-0.35, 1.47], [0.35, 1.42], [1.15, 1.02], [2.0, 0.84], [2.34, 0.62], [2.3, 0.36]],
    stats: [0.95, 0.45, 0.5], light: 'split' },
  { name: 'Kia Sportage', color: 0xe8ebf0, fits: false, glb: '../../models/sportage.glb', parts: 3, length: 4.6, belt: 1.12, wheel: 0.42, track: 0.8, wheelX: 1.36,
    profile: [[-2.2, 0.42], [-2.26, 1.0], [-2.12, 1.6], [0.55, 1.66], [1.22, 1.16], [2.1, 1.02], [2.26, 0.66], [2.2, 0.42]],
    stats: [0.55, 0.65, 0.68], light: 'split' },
];

run(({ THREE, scene, camera, renderer, accent }) => {
  const { band } = ease;

  // Environment for reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene.add(new THREE.AmbientLight(0x7d88b0, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(8, 14, 10);
  scene.add(key);
  const rim = new THREE.PointLight(accent, 25, 26);
  rim.position.set(7, 8, 3);
  scene.add(rim);

  // Garage floor: glossy, with neon strips
  const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64), new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.7, roughness: 0.28 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const neonMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55 });
  [-6, 14].forEach(z => {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.08), neonMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(8, 0.01, z);
    scene.add(strip);
  });
  for (let k = 0; k < 6; k++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xdfe6f5 }));
    bar.position.set(-4 + k * 6, 9, -4);
    scene.add(bar);
  }

  const cars = MODELS.map((m, i) => {
    const c = makeCar(THREE, m);
    c.userData.home = new THREE.Vector3(3.5 + i * 6, 0, -1.5 - i * 0.8);
    c.userData.pw = 0;
    const label = nameSprite(THREE, m.name, '#c7d0e0');
    label.position.y = 2.6;
    c.add(label);
    c.userData.label = label;
    scene.add(c);
    // Each car stands on its own platform; the filter lights the ring instead of hiding the car.
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 0.18, 48), new THREE.MeshStandardMaterial({ color: 0x18213a, metalness: 0.75, roughness: 0.3 }));
    base.position.copy(c.userData.home).setY(0.09);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.04, 8, 72), new THREE.MeshBasicMaterial({ color: 0x5a6478, transparent: true }));
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(c.userData.home).setY(0.19);
    scene.add(base, ring);
    c.userData.ring = ring;
    c.userData.base = base;
    return c;
  });
  // Real models load after the page is up; until then the silhouettes stand in.
  const loader = new GLTFLoader();
  MODELS.forEach((m, i) => {
    if (!m.glb) return;
    const onModel = gltf => {
      const car = cars[i];
      const model = gltf.scene;
      const pivot = new THREE.Group(), outer = new THREE.Group();
      pivot.add(model); outer.add(pivot);
      let size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      if (size.z > size.x) model.rotation.y = m.yaw ?? Math.PI / 2;  // length along +x, like the silhouettes
      pivot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(pivot), c = box.getCenter(new THREE.Vector3());
      size = box.getSize(new THREE.Vector3());
      pivot.position.set(-c.x, -box.min.y, -c.z);
      outer.scale.setScalar(m.length / size.x);
      model.traverse(o => {
        if (!o.isMesh || !o.material) return;
        [].concat(o.material).forEach(mt => {
          mt.envMapIntensity = 1.2;
          // The Prius ships with the author's nickname on its plates: swap in a Kazakhstan plate.
          if (mt.name === 'metal_white' && mt.map) {
            const plate = new THREE.CanvasTexture(kzPlate());
            plate.flipY = mt.map.flipY; plate.colorSpace = THREE.SRGBColorSpace; plate.anisotropy = 8;
            mt.map = plate; mt.needsUpdate = true;
          }
        });
      });
      car.children.filter(ch => ch !== car.userData.label).forEach(ch => car.remove(ch));
      car.add(outer);
      car.userData.wheels = [];
    };
    const onErr = err => console.warn('model', m.name, err);
    if (!m.parts) { loader.load(m.glb, onModel, undefined, onErr); return; }
    // Big model is stored in parts (upload limit); glue them back before parsing.
    Promise.all(Array.from({ length: m.parts }, (_, k) =>
      fetch(m.glb.replace('.glb', `.part${k + 1}.bin`)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })))
      .then(bufs => {
        const all = new Uint8Array(bufs.reduce((n, b) => n + b.byteLength, 0));
        let off = 0; bufs.forEach(b => { all.set(new Uint8Array(b), off); off += b.byteLength; });
        loader.parse(all.buffer, '', onModel, onErr);
      }).catch(onErr);
  });
  // Parking bay beside the road: the car that was not chosen parks here for the test drive.
  const parkPos = new THREE.Vector3(13, 0.02, 0.8);
  const park = new THREE.Group();
  park.position.copy(parkPos);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe8edf7, transparent: true, opacity: 0 });
  [[-1.5, 0, 0.1, 5.6], [1.5, 0, 0.1, 5.6], [0, -2.75, 3.1, 0.1]].forEach(([x, z, w, l]) => {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineMat);
    ln.rotation.x = -Math.PI / 2; ln.position.set(x, 0, z);
    park.add(ln);
  });
  const pSign = nameSprite(THREE, 'P  Парковка', '#e8edf7');
  pSign.position.set(0, 2.9, -2.6);
  pSign.material.opacity = 0;
  park.add(pSign);
  scene.add(park);

  let chaseCar = null;
  const t0 = performance.now(), unit = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dir = new THREE.Vector3();
  const carPos = new THREE.Vector3(), camTarget = new THREE.Vector3(), lookTarget = new THREE.Vector3(), side = new THREE.Vector3(), camLook = new THREE.Vector3(), camDir = new THREE.Vector3();
  const ringOn = new THREE.Color(accent), ringOff = new THREE.Color(0x5a6478), ringDim = new THREE.Color(0x2a3040);

  // Podium
  const podiumPos = new THREE.Vector3(7, 0, 7);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.22, 64), new THREE.MeshStandardMaterial({ color: 0x141d31, metalness: 0.8, roughness: 0.25 }));
  disc.position.copy(podiumPos).setY(0.11);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.05, 8, 96), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0 }));
  halo.rotation.x = Math.PI / 2;
  halo.position.copy(podiumPos).setY(0.23);
  scene.add(disc, halo);
  const arcs = [0, 1, 2].map(k => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(4.4 + k * 0.6, 0.025, 6, 80, Math.PI * (0.6 + k * 0.25)), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0 }));
    a.position.copy(podiumPos).setY(1.1 + k * 0.5);
    a.rotation.x = Math.PI / 2;
    scene.add(a);
    return a;
  });

  // Road and test-drive slot
  const road = new THREE.Group();
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(7, 120), new THREE.MeshStandardMaterial({ color: 0x141c2c, roughness: 0.9, transparent: true, opacity: 0 }));
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.y = 0.25;
  road.add(asphalt);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe8edf7, transparent: true, opacity: 0 });
  const dashes = Array.from({ length: 24 }, (_, k) => {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.6), dashMat);
    d.rotation.x = -Math.PI / 2;
    d.position.set(0, 0.27, -60 + k * 5);
    road.add(d);
    return d;
  });
  // The road runs across the garage through the podium, clear of the two platforms behind it.
  road.position.set(podiumPos.x, 0, podiumPos.z);
  road.rotation.y = Math.PI / 2;
  scene.add(road);
  const slotTex = new THREE.CanvasTexture(slotFace(accent.getStyle()));
  slotTex.colorSpace = THREE.SRGBColorSpace;
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshBasicMaterial({ map: slotTex, transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false }));
  slot.position.set(podiumPos.x - 3, 4.2, podiumPos.z - 9);
  const slotGlow = glowSprite(THREE, accent, 5);
  slotGlow.position.copy(slot.position).add(new THREE.Vector3(0, 0, -0.2));
  scene.add(slotGlow, slot);

  // ---------- Garage panel: pick a car, or the garage picks at random ----------
  let selected = 0, userPicked = false, lastSwap = 0, spinStart = 0;
  const panel = buildPanel(MODELS, i => select(i, true));
  function select(i, byUser) {
    if (byUser) userPicked = true;
    if (i === selected) { panel.show(selected, userPicked); return; }
    selected = (i + MODELS.length) % MODELS.length;
    spinStart = performance.now();
    userYaw = 0; yawVel = 0;
    panel.show(selected, userPicked);
    const gen = ['Тойоты Приус', 'Киа Спортейдж'][selected];
    document.querySelectorAll('[data-car-gen]').forEach(n => { n.textContent = gen; });
  }
  panel.show(0, false);

  // Mouse in the garage: click a car to pick it, drag sideways to turn the car on the podium.
  let garageLive = false, userYaw = 0, yawVel = 0, drag = null, hoverCar = -1;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const skip = el => el.closest('a, button, input, .garage, .say, .chips, .top');
  function carAt(e) {
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(cars, true).find(h => h.object.type !== 'Sprite');
    if (!hit) return -1;
    let o = hit.object;
    while (o && !cars.includes(o)) o = o.parent;
    return o ? cars.indexOf(o) : -1;
  }
  addEventListener('pointerdown', e => {
    if (!garageLive || e.button !== 0 || skip(e.target)) return;
    drag = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false };
  });
  addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.last;
      if (Math.abs(e.clientX - drag.x) > 6) { drag.moved = true; document.body.classList.add('dragging'); }
      if (drag.moved) { userYaw += dx * 0.012; yawVel = dx * 0.012; }
      drag.last = e.clientX;
      return;
    }
    if (!garageLive || skip(e.target)) { if (hoverCar !== -1) { hoverCar = -1; document.body.style.cursor = ''; } return; }
    hoverCar = carAt(e);
    document.body.style.cursor = hoverCar >= 0 ? 'pointer' : 'grab';
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    document.body.classList.remove('dragging');
    if (wasDrag) { userPicked = true; panel.show(selected, true); return; }
    const i = carAt(e);
    if (i >= 0) select(i, true);
  });

  const tmp = new THREE.Vector3();

  return {
    keys: [
      { pos: [12, 10, 34], look: [2, 1, -1] },
      { pos: [9.5, 4.8, 15], look: [2.2, 1, -2] },
      { pos: [10, 9, 15], look: [2.5, 0.5, -2] },
      { pos: [18, 5.5, 19], look: [4.2, 0.4, 5.6] },
      { pos: [14, 6, 19], look: [2, 1.5, 0] },
    ],
    anchors: [
      null,
      () => cars[selected].position.clone().add(tmp.set(0, 3.3, 0)),
      () => cars[0].position.clone().lerp(cars[1].position, 0.5).add(tmp.set(0, 3.3, 0)),
      podiumPos.clone().add(new THREE.Vector3(0, 3.6, 0)),
      () => slot.position.clone().add(tmp.set(0, 1.5, 0)),
    ],
    update(t, s) {
      const now = performance.now();
      const fFilter = band(s, 1.4, 2.1);
      const fPodium = band(s, 2.3, 3.0);
      const fRoad = band(s, 3.3, 3.9);
      // The garage panel and mouse work on «Какая машина нужна» (cars on their platforms)
      // and on «Детали» (chosen car on the podium).
      const pickOn = s > 0.6 && s < 1.4;
      const garageOn = pickOn || (s > 2.55 && s < 3.45);
      panel.visible(garageOn);
      garageLive = garageOn;
      if (!garageOn && document.body.style.cursor) document.body.style.cursor = '';
      if (!drag) { userYaw += yawVel; yawVel *= 0.92; }
      if (garageOn && !userPicked && now - lastSwap > 3800) {
        lastSwap = now;
        let r = selected;
        while (r === selected) r = Math.floor(Math.random() * MODELS.length);
        select(r, false);
      }
      if (!garageOn) lastSwap = now - 2000;

      // Each car and its platform move as one unit. Logic:
      //  · on load the units rise out of the floor on a lift (time-based, not scroll);
      //  · the chosen unit glides to the podium and docks on the turntable; when the choice
      //    changes, the old unit leaves first and the new one follows, so they never cross;
      //  · on the test drive the chosen car drives off its platform onto the road (the empty
      //    platform glides home), the other car drives off its platform into the parking bay.
      const busy = cars.some((c, k) => k !== selected && c.userData.pw > 0.35);
      const fPark = band(s, 3.25, 3.8);
      cars.forEach((c, i) => {
        const u = c.userData, m = MODELS[i];
        const isSel = i === selected;
        const rise = ease.smooth(ease.clamp((now - t0 - 700 - i * 260) / 1100, 0, 1));
        u.pw += ((isSel && !busy ? fPodium : 0) - u.pw) * 0.06;
        u.sw = (u.sw || 0) + ((isSel && pickOn ? 1 : 0) - (u.sw || 0)) * 0.08;
        const pwE = ease.smooth(u.pw);

        // Unit (platform) position: home → podium, lifted onto the turntable at the podium.
        const plat = isSel ? pwE * (1 - fRoad) : pwE;
        unit.lerpVectors(u.home, podiumPos, plat);
        const uy = -2 * (1 - rise) + 0.22 * plat;
        u.base.position.set(unit.x, uy + 0.09, unit.z);
        u.ring.position.set(unit.x, uy + 0.19, unit.z);
        u.base.visible = u.ring.visible = rise > 0.001;

        // Ring: lit for the picked car and for cars that pass the filter.
        u.ring.material.color.copy(ringOff).lerp(m.fits ? ringOn : ringDim, fFilter);
        u.ring.material.opacity = m.fits ? 0.6 + 0.4 * fFilter * (0.75 + 0.25 * Math.sin(t * 3 + i)) : 0.6;
        if (u.sw > 0.01) { u.ring.material.color.lerp(ringOn, u.sw); u.ring.material.opacity = Math.max(u.ring.material.opacity, 0.6 + 0.4 * u.sw); }

        // The car turns on its platform when picked or shown on the podium.
        const spin = isSel ? Math.min(1, (now - spinStart) / 1400) : 1;
        const arrive = (1 - ease.smooth(spin)) * Math.PI * 1.2;
        const turn = Math.max(pwE, u.sw);
        const showY = -0.5 + turn * (t * 0.3 + arrive + (isSel ? userYaw : 0));
        c.position.set(unit.x, uy + 0.18, unit.z);
        c.rotation.y = showY;

        if (isSel) {
          if (fRoad > 0) {
            // Drive off the podium platform into the right lane (towards -x, so right is -z).
            const from = tmp.lerpVectors(u.home, podiumPos, pwE).setY(0.4);
            const lane = tmp2.set(podiumPos.x, 0.26, podiumPos.z - 1.75);
            c.position.lerpVectors(from, lane, fRoad);
            c.position.y += Math.sin(t * 11) * 0.006 * fRoad;
            c.rotation.y = showY + (Math.PI - showY) * fRoad;
          }
          chaseCar = c;
        } else if (fPark > 0) {
          // Drive off the platform into the bay: turn towards it, roll, then straighten nose-out.
          dir.subVectors(parkPos, u.home);
          const heading = Math.atan2(-dir.z, dir.x);
          const roll = ease.smooth(ease.clamp((fPark - 0.2) / 0.6, 0, 1));
          c.position.lerpVectors(tmp.copy(u.home).setY(0.18), tmp2.copy(parkPos).setY(0.02), roll);
          const r1 = ease.smooth(ease.clamp(fPark / 0.3, 0, 1)), r2 = ease.smooth(ease.clamp((fPark - 0.7) / 0.3, 0, 1));
          c.rotation.y = showY + (heading - showY) * r1 + (-Math.PI / 2 - heading) * r2;
        }
        c.visible = rise > 0.001;
        u.label.material.opacity = (fPodium > 0.3 ? 0 : (m.fits ? 1 : 1 - fFilter * 0.65)) * rise;
      });

      halo.material.opacity = fPodium * (0.6 + 0.3 * Math.sin(t * 2)) * (1 - fRoad);
      disc.rotation.y = t * 0.3 * fPodium;
      arcs.forEach((a, k) => {
        a.material.opacity = band(s, 2.6 + k * 0.1, 3.0 + k * 0.1) * (1 - fRoad) * 0.7;
        a.rotation.z = t * (0.3 + k * 0.15) * (k % 2 ? -1 : 1);
      });
      asphalt.material.opacity = fRoad;
      lineMat.opacity = band(s, 3.3, 3.55) * 0.85;
      pSign.material.opacity = band(s, 3.3, 3.55) * (1 - band(s, 3.9, 4.2) * 0.4);
      park.visible = s > 3.05;
      dashMat.opacity = fRoad * 0.8;
      dashes.forEach((d, k) => { d.position.z = -60 + ((k * 5 + t * 14) % 120); });
      disc.visible = fRoad < 0.95;
      slot.material.opacity = band(s, 3.5, 4);
      slotGlow.material.opacity = band(s, 3.5, 4) * 0.6;
      slot.position.set(podiumPos.x - 3, 4.2 + Math.sin(t * 1.2) * 0.15, podiumPos.z - 9);
      slot.rotation.set(0, 0, 0);
      slot.scale.setScalar(1);
      slotGlow.position.copy(slot.position).add(tmp.set(0, 0, -0.2));

      // Third-person camera on the test drive: it swings in beside the car, then slides
      // round to the front, as in a racing game. The car sits right of centre, clear of the text.
      const fCam = band(s, 3.35, 3.75);
      if (fCam > 0 && chaseCar) {
        const orbit = band(s, 3.68, 3.98);
        const ang = orbit * Math.PI / 2;            // 0: beside the car (+z side), 90°: behind it (+x)
        const dist = 9.5 - orbit * 1.0;
        carPos.copy(chaseCar.position);
        camTarget.set(carPos.x + Math.sin(ang) * dist, carPos.y + 1.7 + orbit * 0.6 + Math.sin(t * 1.7) * 0.05, carPos.z + Math.cos(ang) * dist);
        lookTarget.copy(carPos).setY(carPos.y + 0.75);
        // Shift the aim left so the car lands right of centre.
        side.subVectors(lookTarget, camTarget).normalize().cross(camera.up).normalize();
        lookTarget.addScaledVector(side, -3.2);
        camLook.copy(camera.position).add(camDir.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(10));
        camera.position.lerp(camTarget, fCam);
        camLook.lerp(lookTarget, fCam);
        camera.lookAt(camLook);
        // The booking card rides above the car and faces the camera.
        camDir.subVectors(carPos, camTarget).setY(0).normalize();
        slot.position.lerp(tmp.copy(carPos).addScaledVector(camDir, 4).addScaledVector(side, 1.5).setY(carPos.y + 2.9), fCam);
        slot.scale.setScalar(1 - 0.35 * fCam);
        slot.lookAt(camera.position);
        slotGlow.position.copy(slot.position);
      }
    },
  };
});

function makeCar(THREE, m) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: m.color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x05080f, metalness: 0.2, roughness: 0.05, clearcoat: 1 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.6 });
  const W = 1.62, bevel = 0.14;

  const pts = m.profile.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, pts[0].y);
  shape.splineThru(pts.slice(1).concat([pts[0]]));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 40, steps: 1 }), paint);
  body.geometry.translate(0, 0, -W / 2);
  g.add(body);

  // Greenhouse: the silhouette above the belt line, slightly inset, a bit wider than the body.
  const above = m.profile.filter(([, y]) => y > m.belt + 0.04);
  const xs = above.map(p => p[0]);
  const gl = [[Math.min(...xs) + 0.12, m.belt], ...above.map(([x, y]) => [x * 0.97, y - 0.05]), [Math.max(...xs) - 0.05, m.belt]];
  const gShape = new THREE.Shape();
  gShape.moveTo(gl[0][0], gl[0][1]);
  gShape.splineThru(gl.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  gShape.lineTo(gl[0][0], gl[0][1]);
  const gDepth = W + bevel * 2 - 0.22;
  const green = new THREE.Mesh(new THREE.ExtrudeGeometry(gShape, { depth: gDepth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.04, bevelSegments: 3, curveSegments: 30 }), glass);
  green.geometry.translate(0, 0, -gDepth / 2);
  g.add(green);

  // Lower trim and wheel arches
  const sill = new THREE.Mesh(new THREE.BoxGeometry(m.wheelX * 2 + 0.6, 0.14, W + bevel * 2 + 0.02), black);
  sill.position.y = m.profile[0][1] + 0.05;
  g.add(sill);

  const wheels = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(m.wheel + 0.1, 0.05, 6, 24, Math.PI), black);
    arch.position.set(sx * m.wheelX, m.wheel, sz * (W / 2 + bevel + 0.01));
    g.add(arch);
    const w = makeWheel(THREE, m.wheel);
    w.position.set(sx * m.wheelX, m.wheel, sz * m.track);
    if (sz < 0) w.rotation.y = Math.PI;
    g.add(w);
    wheels.push(w);
  });

  // Lights
  const head = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false });
  const tail = new THREE.MeshBasicMaterial({ color: 0xff2d43, toneMapped: false });
  const nose = m.profile.reduce((a, p) => (p[0] > a[0] ? p : a));
  const back = m.profile.reduce((a, p) => (p[0] < a[0] ? p : a));
  const hy = m.belt * 0.78;
  if (m.light === 'bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, W + 0.1), head);
    bar.position.set(nose[0] + bevel * 0.4, hy, 0);
    g.add(bar);
  } else {
    [1, -1].forEach(sz => {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.5), head);
      l.position.set(nose[0] + bevel * 0.4 - 0.05, hy, sz * 0.6);
      g.add(l);
    });
  }
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, W + 0.1), tail);
  tl.position.set(back[0] - bevel * 0.6, m.belt * 0.82, 0);
  g.add(tl);

  // Contact shadow
  const sh = document.createElement('canvas');
  sh.width = sh.height = 64;
  const sg = sh.getContext('2d');
  const grd = sg.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.75)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = grd; sg.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  g.userData.wheels = wheels;
  return g;
}

function makeWheel(THREE, r) {
  const w = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.24, 12, 32), new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.85 }));
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9d0dc, metalness: 1, roughness: 0.22 });
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.8, roughness: 0.4 }));
  dish.rotation.x = Math.PI / 2;
  dish.position.z = 0.06;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.1, 16), rimMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.12;
  w.add(tyre, dish, hub);
  for (let k = 0; k < 5; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 0.52, 0.05), rimMat);
    sp.geometry.translate(0, r * 0.3, 0);
    sp.rotation.z = k / 5 * Math.PI * 2;
    sp.position.z = 0.11;
    w.add(sp);
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.6, 0.025, 6, 32), rimMat);
  lip.position.z = 0.1;
  w.add(lip);
  return w;
}

function buildPanel(models, onPick) {
  const el = document.createElement('div');
  el.className = 'garage';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Выбор машины');
  el.innerHTML = `
    <button class="garage__arrow" type="button" data-step="-1" aria-label="Предыдущая машина">‹</button>
    <div class="garage__body">
      <p class="garage__mode"></p>
      <p class="garage__name" aria-live="polite"></p>
      <dl class="garage__stats">
        <dt>Экономичность</dt><dd><i></i></dd>
        <dt>Мощность</dt><dd><i></i></dd>
        <dt>Вместимость</dt><dd><i></i></dd>
      </dl>
      <div class="garage__list">${models.map((m, i) => `<button type="button" data-i="${i}">${m.name}</button>`).join('')}</div>
    </div>
    <button class="garage__arrow" type="button" data-step="1" aria-label="Следующая машина">›</button>`;
  document.body.appendChild(el);
  let cur = 0;
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.i) onPick(+b.dataset.i);
    else onPick((cur + +b.dataset.step + models.length) % models.length);
  });
  return {
    show(i, byUser) {
      cur = i;
      el.querySelector('.garage__name').textContent = models[i].name;
      el.querySelector('.garage__mode').textContent = byUser ? 'Ваш выбор' : 'Гараж выбирает сам. Нажмите, чтобы выбрать';
      el.querySelectorAll('.garage__stats i').forEach((bar, k) => { bar.style.width = `${models[i].stats[k] * 100}%`; });
      el.querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
    },
    visible(on) { el.classList.toggle('on', on); },
  };
}

function nameSprite(THREE, text, color) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(13,22,38,0.82)';
  g.beginPath(); g.roundRect(4, 4, 504, 104, 52); g.fill();
  g.strokeStyle = color; g.lineWidth = 3; g.stroke();
  g.fillStyle = color;
  g.font = '700 52px "Golos Text", system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(text, 256, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  sprite.scale.set(3.4, 0.75, 1);
  return sprite;
}

function slotFace(accent) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 307;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(13,22,38,0.94)';
  g.beginPath(); g.roundRect(4, 4, 504, 299, 26); g.fill();
  g.strokeStyle = accent; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#93a0b8';
  g.font = '500 30px "Golos Text", system-ui, sans-serif';
  g.fillText('Тест-драйв', 40, 72);
  g.fillStyle = '#e8edf7';
  g.font = '800 64px "Golos Text", system-ui, sans-serif';
  g.fillText('Суббота', 40, 160);
  g.fillStyle = accent;
  g.fillText('11:00', 40, 240);
  return c;
}

// Kazakhstan-style plate drawn into the band the Prius plate mesh samples (rows 222–487 of a
// 1280×720 image). The model's UVs read that band upside down, so the drawing is flipped.
function kzPlate() {
  const W = 1280, H = 720, top = 222, h = 265;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(0, top + h); g.scale(1, -1);          // flip the band vertically
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, h);
  g.strokeStyle = '#111'; g.lineWidth = 14; g.strokeRect(10, 10, W - 20, h - 20);
  // Blue strip with sun, steppe eagle hint and KZ
  g.fillStyle = '#00a3c7'; g.fillRect(17, 17, 190, h - 34);
  g.fillStyle = '#ffd400';
  g.beginPath(); g.arc(112, 92, 34, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.beginPath(); g.moveTo(112 + Math.cos(a) * 40, 92 + Math.sin(a) * 40); g.lineTo(112 + Math.cos(a) * 52, 92 + Math.sin(a) * 52); g.lineWidth = 5; g.strokeStyle = '#ffd400'; g.stroke(); }
  g.beginPath(); g.moveTo(62, 150); g.quadraticCurveTo(112, 128, 162, 150); g.lineWidth = 7; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('KZ', 112, 205);
  // Number: digits, letters, region
  g.fillStyle = '#111'; g.font = '700 168px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'left';
  g.fillText('777 ABC', 250, h / 2 + 8);
  g.fillRect(1040, 30, 6, h - 60);
  g.font = '700 150px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center';
  g.fillText('02', 1150, h / 2 + 8);
  g.restore();
  return c;
}
