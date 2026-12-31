// How much drawing work is one frame? Every material is replaced for one picture by one that adds 1 to a pixel each time
// its shader runs, with the same shapes, the same order and the same depth test. The sum is the number of runs.
//   atoms     runs of the atom shader, the expensive one
//   rest      runs of all the others: floor, sky, controllers, panels
//   plain     runs of a shader that only fills in one colour: the tunnel of R5.0. Counted by themselves, because they cost next to nothing
//   triangles in this picture
// The flat squares of R1.0 to R3.0 work out their own depth, so the chip has to run the shader for all of each square, seen
// or not. They are counted like that. Counted at one sample for each pixel, and scaled to the picture of the Quest 3.
(() => {
  const N = 1024, QUEST = 1680 * 1760 * 1.15 * 1.15, made = new Map();       // the size of one eye's picture on the headset, with the page's own scale
  let target = null;
  window.COST = page => {
    const { THREE, renderer, scene, rig } = page, square = m => !!m.isShaderMaterial && /gl_FragDepth/.test(m.fragmentShader);
    const atom = m => !!m.isShaderMaterial && (square(m) || /vCen/.test(m.fragmentShader)), plain = m => !!m.isShaderMaterial && /vDark/.test(m.fragmentShader);
    target ||= new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat });
    const counter = m => {
      if (made.has(m)) return made.get(m);
      const own = m.isShaderMaterial, to = atom(m) ? '1.0, 0.0, 0.0' : plain(m) ? '0.0, 0.0, 1.0' : '0.0, 1.0, 0.0', fragmentShader = `precision highp float; void main(){ gl_FragColor = vec4(${to}, 1.0); }`;
      const c = own ? new THREE.ShaderMaterial({ defines: m.defines, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader, side: m.side })
        : new THREE.ShaderMaterial({ side: m.side, fragmentShader, vertexShader: 'void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }' });
      Object.assign(c, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: !square(m) && m.depthTest, depthWrite: !square(m) && m.depthWrite });
      if (own) c.onBeforeRender = (...a) => { m.onBeforeRender(...a); c.uniformsNeedUpdate = true; };
      made.set(m, c); return c;
    };
    const kept = [], bg = scene.background, tone = renderer.toneMapping, shadow = renderer.shadowMap.enabled, eyes = renderer.xr.getCamera().cameras, out = { atoms: 0, rest: 0, plain: 0, triangles: 0, calls: 0, layers: 0 };
    const views = eyes.map(e => { const c = new THREE.PerspectiveCamera(); c.projectionMatrix.copy(e.projectionMatrix); c.projectionMatrixInverse.copy(e.projectionMatrix).invert(); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(rig.matrixWorld, e.matrix); c.matrixWorld.copy(c.matrix); c.matrixWorldAutoUpdate = false; c.matrixWorldInverse.copy(c.matrix).invert(); return c; });
    scene.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) { kept.push([o, o.material, o.onAfterRender]); o.material = counter(o.material); o.onAfterRender = () => {}; } });
    scene.background = null; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false; renderer.xr.enabled = false;
    const px = new Uint16Array(N * N * 4), was = renderer.getRenderTarget(); let seen = 0;
    for (const c of views) {
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, c); renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
      for (let i = 0; i < px.length; i += 4) { const a = px[i] && THREE.DataUtils.fromHalfFloat(px[i]), b = px[i + 1] && THREE.DataUtils.fromHalfFloat(px[i + 1]), c = px[i + 2] && THREE.DataUtils.fromHalfFloat(px[i + 2]); out.atoms += a; out.rest += b; out.plain += c; if (a) seen++; }
      out.triangles += renderer.info.render.triangles; out.calls += renderer.info.render.calls;
    }
    renderer.setRenderTarget(was); renderer.xr.enabled = true; renderer.toneMapping = tone; renderer.shadowMap.enabled = shadow; scene.background = bg;
    for (const [o, m, f] of kept) { o.material = m; o.onAfterRender = f; }
    out.layers = out.atoms / Math.max(seen, 1); out.atoms *= QUEST / (N * N) / 1e6; out.rest *= QUEST / (N * N) / 1e6; out.plain *= QUEST / (N * N) / 1e6;
    return out;
  };
})();
