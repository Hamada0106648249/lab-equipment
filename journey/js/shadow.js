// Shadows. The molecules do not move once a station is framed, so the depth map from the key
// light is drawn once on arrival and then read every frame for free. This is what puts an object
// on a surface rather than in front of it.
import * as T from '../lib/three.min.js';

export const KEY = new T.Vector3(-0.42, 0.74, 0.52).normalize();

export function shadowRig(renderer, size = 2048) {
  const rt = new T.WebGLRenderTarget(size, size, {
    type: T.HalfFloatType, format: T.RGBAFormat,
    minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true, stencilBuffer: false
  });
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const mat = new T.Matrix4(), texel = new T.Vector2(1 / size, 1 / size);
  const uni = {
    uShadow: { value: rt.texture }, uShadowMat: { value: mat },
    uShadowTexel: { value: texel }, uShadowOn: { value: 0 }, uShadowBias: { value: .0010 },
    uShadowStep: { value: 0 }
  };

  // Everything that draws has a matching depth-only material hung on it, because an impostor
  // sphere is a flat quad until its fragment shader carves it out.
  const LAYER = 2;            // the shadow camera sees casters only, never the sky or the panels
  cam.layers.set(LAYER);
  function pass(scene, swap) {
    scene.traverse(o => {
      const d = o.userData && o.userData.depth;
      if (!d || !o.isMesh) return;
      if (swap) { o.userData._keep = o.material; o.material = d; o.layers.enable(LAYER); }
      else if (o.userData._keep) { o.material = o.userData._keep; o.userData._keep = null; }
    });
  }

  return {
    uniforms: uni,
    bake(scene, box) {
      if (!box || box.isEmpty()) { uni.uShadowOn.value = 0; return null; }
      const c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() * .5 + .02;
      cam.position.copy(c).addScaledVector(KEY, r + 1);
      cam.lookAt(c); cam.near = .05; cam.far = 2 * r + 2;
      cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      uni.uShadowStep.value = 2 * r / size;    // world size of one texel, for the normal offset

      const prev = renderer.getRenderTarget(), clear = new T.Color();
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha(), xr = renderer.xr.enabled;
      renderer.xr.enabled = false;                  // bake in one view, not two
      pass(scene, true);
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0xffffff, 1); renderer.clear(true, true, false);
      renderer.render(scene, cam);
      pass(scene, false);
      renderer.setRenderTarget(prev); renderer.setClearColor(clear, alpha); renderer.xr.enabled = xr;
      uni.uShadowOn.value = 1;
      return { radius: r };
    },
    off() { uni.uShadowOn.value = 0; },
    dispose() { rt.dispose(); }
  };
}

// Read by every lit shader. Four taps, offset on a rotated grid, which is enough softening for
// a map this size and cheap enough to keep on both eyes.
export const SHADOW_GLSL = /* glsl */`
uniform sampler2D uShadow; uniform mat4 uShadowMat; uniform vec2 uShadowTexel;
uniform float uShadowOn, uShadowBias, uShadowStep;
// The sample is pushed out along the surface normal by a texel or two before it is compared.
// That cures the speckle a flat depth bias only trades for a detached shadow.
float litBy(vec3 wp, vec3 nw, float ndl) {
  if (uShadowOn < 0.5) return 1.0;
  float slope = clamp(1.0 - abs(ndl), 0.0, 1.0);
  vec4 sp = uShadowMat * vec4(wp + nw * uShadowStep * (1.1 + 2.6 * slope), 1.0);
  vec3 c = sp.xyz / sp.w * 0.5 + 0.5;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float bias = uShadowBias * (1.0 + 3.0 * (1.0 - clamp(ndl, 0.0, 1.0)));
  float z = c.z - bias, s = 0.0;
  vec2 o = uShadowTexel * 1.3;
  s += step(z, texture2D(uShadow, c.xy + vec2( o.x,  o.y * 0.4)).r);
  s += step(z, texture2D(uShadow, c.xy + vec2(-o.x * 0.4,  o.y)).r);
  s += step(z, texture2D(uShadow, c.xy + vec2(-o.x, -o.y * 0.4)).r);
  s += step(z, texture2D(uShadow, c.xy + vec2( o.x * 0.4, -o.y)).r);
  return s * 0.25;
}
`;

// What a depth material writes: the light camera's own normalised depth, in the red channel.
export const DEPTH_OUT = /* glsl */`
void writeDepth(float ndc) { gl_FragColor = vec4(ndc * 0.5 + 0.5, 0.0, 0.0, 1.0); }
`;
