// Case "Граф сценария": a dense prompt monolith breaks into dialogue nodes; nodes split into
// model nodes (spheres) and code nodes (cubes); test pulses run the paths, a failing one turns green.
import { run, glowSprite, floorGrid, ease } from '../case.js';

run(({ THREE, scene, accent }) => {
  const { band } = ease;
  const agent = new THREE.Color('#6e8bff');
  const fail = new THREE.Color('#ff6b7a');

  scene.add(new THREE.AmbientLight(0x8090c0, 0.7));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4);
  dl.position.set(-6, 12, 10);
  scene.add(dl);
  scene.add(floorGrid(THREE, accent, 120, -6));

  // Monolith with prompt-like text lines
  const monoTex = new THREE.CanvasTexture(promptFace());
  monoTex.colorSpace = THREE.SRGBColorSpace;
  const mono = new THREE.Mesh(new THREE.BoxGeometry(4.4, 10, 0.8),
    new THREE.MeshStandardMaterial({ map: monoTex, color: 0xffffff, roughness: 0.6, transparent: true }));
  scene.add(mono);
  const monoEdges = new THREE.LineSegments(new THREE.EdgesGeometry(mono.geometry), new THREE.LineBasicMaterial({ color: accent, transparent: true }));
  mono.add(monoEdges);

  const N = [
    [-12, 0, 0, 'm'], [-8, 2.4, 1, 'm'], [-8, -2.2, -1, 'c'], [-4, 3.6, 0, 'm'], [-4, 0, 2, 'c'],
    [-4, -3.4, -1, 'm'], [0, 2.2, -1.5, 'c'], [0, -1, 1.5, 'm'], [0, -4, 0, 'c'], [4, 3.4, 1, 'm'],
    [4, 0, -1, 'c'], [4, -3, 1.5, 'm'], [8, 0.6, 0, 'c'], [11.5, 0, 0, 'm'],
  ];
  const E = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6], [4, 6], [4, 7], [5, 7], [5, 8], [6, 9], [6, 10], [7, 10], [8, 11], [9, 12], [10, 12], [11, 12], [12, 13]];
  const PATHS = [[0, 1, 3, 6, 9, 12, 13], [0, 2, 5, 8, 11, 12, 13], [0, 1, 4, 7, 10, 12, 13], [0, 2, 4, 6, 10, 12, 13], [0, 2, 5, 7, 10, 12, 13]];

  const sphere = new THREE.SphereGeometry(0.55, 24, 12);
  const cube = new THREE.BoxGeometry(0.85, 0.85, 0.85);
  const nodes = N.map(([x, y, z, type]) => {
    const isCode = type === 'c';
    const m = new THREE.Mesh(isCode ? cube : sphere, new THREE.MeshStandardMaterial({ color: 0xdfe6f5, emissive: 0x000000, roughness: 0.35 }));
    m.userData = {
      target: new THREE.Vector3(x, y, z),
      from: new THREE.Vector3((Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 0.6),
      code: isCode, spin: Math.random() * 6,
    };
    scene.add(m);
    return m;
  });

  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(E.length * 6), 3));
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x8fa0c8, transparent: true, opacity: 0 });
  scene.add(new THREE.LineSegments(edgeGeo, edgeMat));

  const pulses = PATHS.map((path, k) => {
    const sp = glowSprite(THREE, accent, 1.4);
    sp.userData = { path, offset: k / PATHS.length, failing: k === 1 };
    scene.add(sp);
    return sp;
  });

  const tmp = new THREE.Vector3(), col = new THREE.Color();

  return {
    keys: [
      { pos: [7, 3, 22], look: [-5, 0, 0] },
      { pos: [5, 2, 13], look: [-2.5, 0.5, 0] },
      { pos: [2, 5, 27], look: [-4, 0, 0] },
      { pos: [12, 7, 19], look: [-5, 0, 0] },
      { pos: [8, 13, 23], look: [-1, -1, 0] },
    ],
    anchors: [
      null,
      new THREE.Vector3(0, 5.6, 0),
      () => nodes[3].position.clone().add(tmp.set(0, 1, 0)),
      () => nodes[6].position.clone().add(tmp.set(0, 1, 0)),
      () => nodes[13].position.clone().add(tmp.set(0, 1, 0)),
    ],
    update(t, s) {
      const fBreak = band(s, 1.15, 2.0);
      mono.material.opacity = 1 - band(s, 1.1, 1.6);
      monoEdges.material.opacity = mono.material.opacity;
      mono.scale.set(1 + fBreak * 0.3, 1 + fBreak * 0.1, 1);
      mono.visible = mono.material.opacity > 0.01;
      mono.rotation.y = -0.35 + Math.sin(t * 0.3) * 0.08;

      const fType = band(s, 2.25, 2.9);
      nodes.forEach((m, i) => {
        const u = m.userData;
        m.position.lerpVectors(u.from, u.target, fBreak);
        m.position.y += Math.sin(t * 0.9 + i) * 0.08 * fBreak;
        m.visible = fBreak > 0.02;
        m.scale.setScalar(0.3 + 0.7 * fBreak);
        m.rotation.set(t * 0.3 + u.spin, t * 0.4 + u.spin, 0);
        col.set(0xdfe6f5).lerp(u.code ? accent : agent, fType);
        m.material.color.copy(col);
        m.material.emissive.copy(col).multiplyScalar(0.25 * fType);
      });

      const p = edgeGeo.attributes.position.array;
      E.forEach(([a, b], k) => {
        const A = nodes[a].position, B = nodes[b].position;
        p.set([A.x, A.y, A.z, B.x, B.y, B.z], k * 6);
      });
      edgeGeo.attributes.position.needsUpdate = true;
      edgeMat.opacity = band(s, 1.6, 2.2) * 0.5;

      const fTest = band(s, 3.1, 3.5);
      const fixed = band(s, 3.6, 4.0);
      pulses.forEach(sp => {
        const { path, offset, failing } = sp.userData;
        const u = ((t * 0.18 + offset) % 1) * (path.length - 1);
        const i = Math.floor(u);
        sp.position.lerpVectors(nodes[path[i]].position, nodes[path[i + 1]].position, u - i);
        sp.material.color.copy(failing ? fail.clone().lerp(accent, fixed) : accent);
        sp.material.opacity = fTest;
      });
    },
  };
});

function promptFace() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 580;
  const g = c.getContext('2d');
  g.fillStyle = '#121f35';
  g.fillRect(0, 0, 256, 580);
  for (let y = 18; y < 570; y += 11) {
    const w = 40 + Math.random() * 180;
    g.fillStyle = Math.random() < 0.08 ? 'rgba(142,240,207,0.8)' : 'rgba(200,210,230,0.35)';
    g.fillRect(16, y, w, 4);
  }
  return c;
}
