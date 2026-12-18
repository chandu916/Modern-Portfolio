import { Group, Mesh, type Object3D, ShaderMaterial, SkinnedMesh, Texture, type WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Two studio lights reflected by the curved lenses. View-space normals
// keep the reflections moving with the orbit, including in profile.
const opticalVertex = `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 viewNormal;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    viewNormal = normalMatrix * objectNormal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.);
  }
`;
const opticalFragment = `
  varying vec3 viewNormal;
  void main() {
    vec3 n = normalize(viewNormal);
    vec3 r = reflect(vec3(0., 0., -1.), n);
    vec2 key = (r.xy - vec2(-.16, .49)) * vec2(6.4, 8.8);
    float spot = (1. - smoothstep(.5, 1.2, length(key))) * smoothstep(.4, .8, r.z);
    float strip = (1. - smoothstep(.018, .055, abs(r.x - .76 + .11 * r.y)))
                * smoothstep(.1, .26, r.y) * (1. - smoothstep(.43, .52, r.y)) * step(.1, r.z);
    float edge = .08 * pow(1. - abs(n.z), 2.);
    gl_FragColor = vec4(mix(vec3(.22,.56,.83), vec3(1.), spot),
                         .026 + .47 * spot + .21 * strip + edge);
    #include <colorspace_fragment>
  }
`;

export function disposeModel(group: Object3D) {
  const textures = new Set<Texture>();
  group.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      for (const mat of [node.material].flat()) {
        for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
          if (tex) textures.add(tex);
        }
        mat.dispose();
      }
    }
    if (node instanceof SkinnedMesh) node.skeleton.dispose();
  });
  for (const tex of textures) {
    tex.dispose();
    tex.image?.close?.();
  }
}

export async function loadModel(url: string, signal: AbortSignal, loader = new GLTFLoader()) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("Model unavailable");
  const { scene: model } = await loader.parseAsync(await response.arrayBuffer(), "");
  if (signal.aborted) {
    disposeModel(model);
    throw signal.reason;
  }
  return model;
}

export function finishModel(model: Group, renderer: WebGLRenderer) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  model.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const material = mesh.material;
    if (material.name === "Optical glass") {
      mesh.material = new ShaderMaterial({
        vertexShader: opticalVertex, fragmentShader: opticalFragment,
        transparent: true, depthWrite: false,
      });
      material.dispose();
    }
    for (const tex of [material.map, material.normalMap, material.roughnessMap]) {
      if (tex) tex.anisotropy = anisotropy;
    }
  });
}
