import * as THREE from 'three';

const root = document.documentElement;
const reduce = root.classList.contains('reduce');
const canvas = document.getElementById('scene');
const journey = document.querySelector('.journey');
const barItems = [...document.querySelectorAll('.stagebar span')];
const tags = [...document.querySelectorAll('.tag')];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  root.classList.add('no-webgl');
}

if (renderer) init();

function init() {
  const small = innerWidth < 760;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x0d1626, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d1626, 0.02);
  const camera = new THREE.PerspectiveCamera(small ? 55 : 45, innerWidth / innerHeight, 0.1, 220);

  /* ---- Voice terrain: a seismogram stretched into a field of points ---- */
  const geo = new THREE.PlaneGeometry(90, 56, small ? 120 : 220, small ? 72 : 130);
  geo.rotateX(-Math.PI / 2);
  const terrainMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: 3.4 * renderer.getPixelRatio() },
      uClient: { value: new THREE.Color('#8ef0cf') },
      uAgent: { value: new THREE.Color('#6e8bff') },
      uMix: { value: 0 },
      uEnergy: { value: 1 },
    },
    vertexShader: /* glsl */`
      uniform float uTime; uniform float uSize; uniform float uEnergy;
      varying float vH; varying float vDist;
      float bump(float x, float c, float w) { float t = (x - c) / w; return exp(-t * t); }
      void main() {
        vec3 p = position;
        float x = mod(p.x + uTime * 5.0 + 45.0, 90.0) - 45.0;
        float env = 0.12 + bump(x, -14.0, 4.5) + 0.75 * bump(x, -2.0, 2.8)
                  + 0.95 * bump(x, 12.0, 5.0) + 0.6 * bump(x, 27.0, 3.0);
        float carrier = sin(p.x * 2.4 + uTime * 9.0) * 0.6 + sin(p.x * 5.3 - uTime * 14.0) * 0.4;
        float band = exp(-pow(p.z / 7.5, 2.0));
        float h = env * carrier * band * 3.2 * uEnergy;
        h += sin(p.z * 0.55 + uTime * 0.7) * 0.18 + sin(p.x * 0.22 - uTime * 0.45) * 0.25;
        p.y += h;
        vH = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDist = -mv.z;
        gl_PointSize = uSize * (22.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uClient; uniform vec3 uAgent; uniform float uMix;
      varying float vH; varying float vDist;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.0, d);
        vec3 base = mix(uClient, uAgent, uMix);
        float k = clamp(abs(vH) * 0.7 + 0.32, 0.0, 1.0);
        vec3 col = mix(base * 0.5, base * 1.3, k);
        float a = glow * k * smoothstep(90.0, 18.0, vDist);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(geo, terrainMat));

  /* ---- Conversation graph ---- */
  const graph = new THREE.Group();
  scene.add(graph);
  const nodeDefs = [
    [-10, 9, -2], [-6, 11.2, -4], [-1.5, 8.6, -1], [3, 11, -3],
    [7.5, 9.2, -1.2], [11, 11.6, -4], [-3, 13.4, -6.5], [5, 6.6, -5.5],
  ];
  const mainPath = [0, 1, 2, 3, 4, 5];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [6, 2], [4, 7]];
  const nodeGeo = new THREE.SphereGeometry(0.38, 24, 16);
  const haloGeo = new THREE.SphereGeometry(0.9, 24, 16);
  const nodes = nodeDefs.map(([x, y, z]) => {
    const m = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: 0x3a4a6e }));
    const h = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
      color: 0x6e8bff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.position.set(x, y, z);
    h.position.copy(m.position);
    graph.add(m, h);
    return { m, h, v: new THREE.Vector3(x, y, z) };
  });
  const edgeMats = edges.map(([a, b]) => {
    const g = new THREE.BufferGeometry().setFromPoints([nodes[a].v, nodes[b].v]);
    const mat = new THREE.LineBasicMaterial({ color: 0x6e8bff, transparent: true, opacity: 0.18 });
    graph.add(new THREE.Line(g, mat));
    return mat;
  });
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8ef0cf }));
  graph.add(pulse);

  /* ---- API server ---- */
  const server = new THREE.Group();
  server.position.set(17, 6.5, -8);
  const boxGeo = new THREE.BoxGeometry(4.4, 0.9, 2.8);
  const edgeGeo = new THREE.EdgesGeometry(boxGeo);
  const leds = [];
  for (let i = 0; i < 3; i++) {
    const body = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0x15233d, transparent: true, opacity: 0.85 }));
    const frame = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0x6e8bff, transparent: true, opacity: 0.7 }));
    body.position.y = frame.position.y = i * 1.15;
    server.add(body, frame);
    for (let j = 0; j < 4; j++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0x8ef0cf }));
      led.position.set(-1.6 + j * 0.35, i * 1.15, 1.42);
      server.add(led);
      leds.push(led);
    }
  }
  scene.add(server);
  const serverTop = new THREE.Vector3(17, 9.6, -8);
  const curve = new THREE.QuadraticBezierCurve3(nodes[3].v, new THREE.Vector3(10, 15, -6), serverTop);
  const curveLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),
    new THREE.LineDashedMaterial({ color: 0x8ef0cf, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.45 }),
  );
  curveLine.computeLineDistances();
  scene.add(curveLine);
  const packet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8ef0cf }));
  scene.add(packet);

  /* ---- Camera path: one keyframe per stage ---- */
  const K = [
    { p: [2, 13, 30], t: [2, 3.5, -2] },
    { p: [-9, 3.6, 13], t: [3, 1, -1] },
    { p: [0, 12, 17], t: [0.5, 9.5, -2.5] },
    { p: [7, 12, 12], t: [14, 8, -6] },
    { p: [6, 4.5, 20], t: [0, 1.2, -1] },
  ].map(k => ({ p: new THREE.Vector3(...k.p), t: new THREE.Vector3(...k.t) }));
  if (small) K.forEach(k => k.p.multiplyScalar(1.15));

  const tagAnchors = [null, new THREE.Vector3(6, 3.2, 1), nodes[2].v.clone().add(new THREE.Vector3(0, 0.9, 0)),
    serverTop.clone().add(new THREE.Vector3(0, 0.8, 0)), new THREE.Vector3(5, 2.6, 0)];

  const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => {
    mouse.x = e.clientX / innerWidth - 0.5;
    mouse.y = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  let target = 0, prog = 0;
  function readScroll() {
    const r = journey.getBoundingClientRect();
    const total = journey.offsetHeight - innerHeight;
    target = Math.max(0, Math.min(1, -r.top / total)) * 4;
    return r.bottom > 0;
  }
  const smooth = x => x * x * (3 - 2 * x);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const clock = new THREE.Clock();
  let time = 3;

  function frame() {
    requestAnimationFrame(frame);
    const visible = readScroll();
    if (!visible) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduce) time += dt;
    prog += (target - prog) * (reduce ? 1 : 0.075);

    const i = Math.min(3, Math.floor(prog));
    const f = smooth(prog - i);
    pos.lerpVectors(K[i].p, K[i + 1].p, f);
    tgt.lerpVectors(K[i].t, K[i + 1].t, f);
    if (!reduce) {
      mouse.sx += (mouse.x - mouse.sx) * 0.05;
      mouse.sy += (mouse.y - mouse.sy) * 0.05;
      pos.x += mouse.sx * 2.2;
      pos.y -= mouse.sy * 1.2;
    }
    camera.position.copy(pos);
    camera.lookAt(tgt);

    terrainMat.uniforms.uTime.value = time;
    terrainMat.uniforms.uMix.value = THREE.MathUtils.smoothstep(prog, 3.1, 3.9);
    terrainMat.uniforms.uEnergy.value = 1 - 0.55 * Math.max(0, 1 - Math.abs(prog - 2.5) / 1.2);

    // Graph: the active step walks the main path
    const graphOn = Math.max(0, 1 - Math.abs(prog - 2) / 1.4);
    const walk = (time * 0.9) % mainPath.length;
    const step = Math.floor(walk);
    nodes.forEach((n, k) => {
      const idx = mainPath.indexOf(k);
      const hot = idx === step ? 1 : idx > -1 && idx < step ? 0.45 : 0.1;
      n.m.material.color.setRGB(0.23 + 0.32 * hot, 0.29 + 0.4 * hot, 0.43 + 0.57 * hot);
      n.h.material.opacity = (idx === step ? 0.28 : 0.04) * (0.4 + graphOn);
    });
    edges.forEach(([a, b], k) => {
      const ia = mainPath.indexOf(a), ib = mainPath.indexOf(b);
      const onPath = ia > -1 && ib === ia + 1 && ib <= step;
      edgeMats[k].opacity = (onPath ? 0.75 : 0.16) * (0.35 + graphOn);
    });
    const a = nodes[mainPath[step]].v, b = nodes[mainPath[Math.min(step + 1, mainPath.length - 1)]].v;
    pulse.position.lerpVectors(a, b, walk - step);

    // Packet to the server and back
    const pt = (time * 0.45) % 2;
    packet.position.copy(curve.getPoint(pt < 1 ? pt : 2 - pt));
    leds.forEach((l, k) => { l.visible = Math.sin(time * 6 + k * 1.9) > -0.3; });
    curveLine.material.opacity = 0.2 + 0.5 * Math.max(0, 1 - Math.abs(prog - 3) / 1.2);

    // Stage bar
    barItems.forEach((s, k) => {
      const fill = Math.max(0, Math.min(1, target - k + 1));
      s.style.setProperty('--fill', k === 0 ? 1 : fill.toFixed(3));
      s.classList.toggle('on', Math.round(target) === k);
    });

    // Tags pinned to 3D points
    tags.forEach(el => {
      const s = +el.dataset.stage;
      const o = Math.max(0, 1 - Math.abs(target - s) / 0.45);
      if (o <= 0) { el.style.opacity = 0; return; }
      tmp.copy(tagAnchors[s]).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * innerWidth;
      const y = (-tmp.y * 0.5 + 0.5) * innerHeight - 16;
      el.style.opacity = tmp.z < 1 ? o : 0;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });

    renderer.render(scene, camera);
  }
  frame();
}
