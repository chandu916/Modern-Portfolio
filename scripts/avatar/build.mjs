// Build the complete model with node scripts/avatar/build.mjs.
// Add --ao to bake ambient shadows into vertex colors in the bind pose.
// To inspect the sculpt in isolation:
// GLTF_OUT=/tmp/head.glb node scripts/avatar/build.mjs --head-only
// The model is authored in a neutral pose, Y up, facing +Z.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  Bone, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Scene, Skeleton, SkinnedMesh,
  Uint8BufferAttribute, Uint16BufferAttribute, Vector3,
} from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addHead } from "./head.mjs";
import { bakeAmbient } from "./ambient.mjs";

// GLTFExporter uses the browser FileReader API to assemble its binary chunks.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

function makeRig(scene) {
  const rig = {};
  function joint(name, parent, x, y, z) {
    const bone = new Bone();
    bone.name = name;
    bone.position.copy(parent.worldToLocal(new Vector3(x, y, z)));
    parent.add(bone);
    rig[name] = bone;
    return bone;
  }
  const hips = joint("hips", scene, 0, -3.76, 0);
  const spine = joint("spine", hips, 0, -2.91, 0);
  const chest = joint("chest", spine, 0, -1.93, 0);
  const neck = joint("neck", chest, 0, -1.17, -.04);
  joint("head", neck, 0, -.42, -.08);
  for (const s of [1, -1]) {
    const side = s === 1 ? "L" : "R";
    const shoulder = joint("shoulder" + side, chest, s * .32, -1.38, 0);
    const arm = joint("upperArm" + side, shoulder, s * .96, -1.4, 0);
    const elbow = joint("forearm" + side, arm, s * 1.14, -2.48, -.025);
    joint("hand" + side, elbow, s * 1.23, -3.47, .17);
    const thigh = joint("thigh" + side, hips, s * .41, -3.81, 0);
    const knee = joint("shin" + side, thigh, s * .455, -5.46, .075);
    const ankle = joint("foot" + side, knee, s * .51, -7.13, -.02);
    joint("toe" + side, ankle, s * .57, -7.4, .46);
  }
  scene.updateMatrixWorld(true);
  return rig;
}

// Transform each piece into the common bind space before combining pieces.
// Rigid details inherit the nearest joint. Cloth and skin can specify up to
// four contributions at each world-space vertex via mesh.userData.weights.
function bake(mesh, joints) {
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const maps = mesh.material.userData.maps;
  if (maps && !geometry.hasAttribute("uv")) {
    throw new Error(`Missing UVs on mapped material ${mesh.material.name}`);
  }
  for (const key of Object.keys(geometry.attributes)) {
    if (key === "uv" && maps) continue;
    if (key !== "position" && key !== "normal" && key !== "color") geometry.deleteAttribute(key);
  }
  const { position } = geometry.attributes;
  if (!geometry.index) geometry.setIndex(Array.from({ length: position.count }, (_, i) => i));
  if (mesh.matrixWorld.determinant() < 0) {
    const index = geometry.index.array;
    for (let i = 0; i < index.length; i += 3) {
      [index[i], index[i + 1]] = [index[i + 1], index[i]];
    }
  }
  if (!geometry.attributes.normal) geometry.computeVertexNormals();

  let parent = mesh.parent;
  while (parent && !parent.isBone) parent = parent.parent;
  const rigid = [[parent?.name, 1]];
  const indices = new Uint8Array(position.count * 4);
  const weights = new Uint8Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const influences = mesh.userData.weights?.(position.getX(i), position.getY(i), position.getZ(i)) ?? rigid;
    const sum = influences.reduce((a, [, value]) => a + value, 0);
    if (!Number.isFinite(sum) || sum <= 0 || influences.length > 4) {
      throw new Error(`Invalid weights on ${mesh.name}: ${JSON.stringify(influences)}`);
    }
    // Quantize cumulative weights so the packed four bytes sum to exactly 255.
    let total = 0;
    let packed = 0;
    let slot = i * 4;
    for (const [name, weight] of influences) {
      if (!joints.has(name) || weight < 0) throw new Error(`Invalid joint or weight: ${name} ${weight}`);
      total += weight;
      const next = Math.round(255 * total / sum);
      if (next > packed) {
        indices[slot] = joints.get(name);
        weights[slot++] = next - packed;
      }
      packed = next;
    }
  }
  geometry.setAttribute("skinIndex", new Uint8BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new Uint8BufferAttribute(weights, 4, true));
  return geometry;
}

// Preserve linear-space dark tones and highlights within glTF's [0,1]
// color range. A material may have vertex intensities above 1, e.g. denim
// thread catching the light. Move that headroom into the base color first.
function packColors(geometry, material) {
  const color = geometry.attributes.color;
  if (!color) return;
  const gains = [1, 1, 1];
  for (let i = 0; i < color.array.length; i++) {
    gains[i % 3] = Math.max(gains[i % 3], color.array[i]);
  }
  const base = material.color.toArray();
  for (let i = 0; i < 3; i++) {
    gains[i] = Math.min(gains[i], 1 / base[i]);
    base[i] *= gains[i];
  }
  material.color.fromArray(base);
  const packed = Uint16Array.from(color.array, (v, i) =>
    Math.round(65535 * Math.min(1, Math.max(0, v / gains[i % 3])))
  );
  geometry.setAttribute("color", new Uint16BufferAttribute(packed, 3, true));
}

// Generate the tangent frame after transformation into bind space. A collapsed
// UV triangle at a pole can leave a vertex without a tangent. Give those
// vertices a unit vector perpendicular to their normal for a valid glTF basis.
function prepareTangents(geometry) {
  geometry.computeTangents();
  const { normal, tangent } = geometry.attributes;
  const n = new Vector3(), t = new Vector3();
  for (let i = 0; i < tangent.count; i++) {
    if (t.fromBufferAttribute(tangent, i).lengthSq() > .99) continue;
    n.fromBufferAttribute(normal, i);
    if (Math.abs(n.y) < .9) t.set(-n.z, 0, n.x);
    else t.set(n.y, -n.x, 0);
    t.normalize();
    tangent.setXYZW(i, t.x, t.y, t.z, 1);
  }
}

// The procedural maps are already encoded as PNG with glTF's top-left UV
// origin. Embed the original bytes directly without relying on a DOM canvas.
function pngMaps(writer) {
  const { json } = writer;
  const byMaterial = new Map(), textures = new Map();
  let sampler;
  async function texture(bytes) {
    if (textures.has(bytes)) return textures.get(bytes);
    const bufferView = await writer.processBufferViewImage(new Blob([bytes]));
    json.bufferViews[bufferView].byteLength = bytes.byteLength;
    const source = (json.images ??= []).push({ bufferView, mimeType: "image/png" }) - 1;
    sampler ??= writer.processSampler({
      magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter,
      wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    });
    const index = (json.textures ??= []).push({ sampler, source }) - 1;
    textures.set(bytes, index);
    return index;
  }
  return {
    beforeParse(roots) {
      for (const root of roots) root.traverse(({ material }) => {
        if (!material?.userData.maps) return;
        byMaterial.set(material, material.userData.maps);
        delete material.userData.maps; // Exclude raw bytes from material.extras.
      });
    },
    async writeMaterialAsync(material, definition) {
      const maps = byMaterial.get(material);
      if (!maps) return;
      const pbr = definition.pbrMetallicRoughness;
      if (maps.color) pbr.baseColorTexture = { index: await texture(maps.color) };
      if (maps.roughness) pbr.metallicRoughnessTexture = { index: await texture(maps.roughness) };
      if (maps.normal) {
        definition.normalTexture = { index: await texture(maps.normal), scale: maps.normalScale ?? 1 };
      }
    },
  };
}

function skin(scene, rig) {
  scene.updateMatrixWorld(true);
  const bones = Object.values(rig);
  if (bones.length > 256) throw new Error("Rig exceeds the packed joint index range");
  const joints = new Map(Object.keys(rig).map((name, i) => {
    bones[i].name = name;
    return [name, i];
  }));
  const groups = new Map();
  let pieces = 0;
  scene.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const { material } = mesh;
    const geometry = bake(mesh, joints);
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(geometry);
    pieces++;
  });
  // Strip temporary modeling groups (for instance the face origin) so
  // authoring tools see a contiguous, bone-only hierarchy on import.
  for (const bone of bones) {
    if (bone.parent === scene || bone.parent.isBone) continue;
    let joint = bone.parent;
    while (!joint.isBone) joint = joint.parent;
    joint.attach(bone);
  }
  for (const parent of [scene, ...bones]) {
    for (const child of [...parent.children]) if (!child.isBone) parent.remove(child);
  }
  const skeleton = new Skeleton(bones);
  let triangles = 0;
  for (const [material, geometries] of groups) {
    const geometry = mergeGeometries(geometries);
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      if (!attribute.array.every(Number.isFinite)) {
        throw Error("Invalid " + name + " in " + material.name);
      }
    }
    if (material.userData.maps?.normal) prepareTangents(geometry);
    const mesh = new SkinnedMesh(geometry, material);
    mesh.name = material.name || `Part_${scene.children.length}`;
    mesh.bind(skeleton);
    scene.add(mesh);
    triangles += mesh.geometry.index.count / 3;
  }
  const meshes = scene.children.filter(object => object.isSkinnedMesh);
  if (process.argv.includes("--ao")) bakeAmbient(meshes);
  for (const mesh of meshes) packColors(mesh.geometry, mesh.material);
  console.log(`${bones.length} joints, ${triangles} triangles, ${pieces} parts in ${groups.size} batches`);
}

const scene = new Scene();
scene.name = "Chandhan";
const rig = makeRig(scene);
addHead(rig);
if (!process.argv.includes("--head-only")) {
  const { addUpper } = await import("./upper.mjs");
  const { addLower } = await import("./lower.mjs");
  addUpper(rig);
  addLower(rig);
}
skin(scene, rig);

const exporter = new GLTFExporter();
exporter.register(pngMaps);
// Each batch shares the same skeleton and identity bind matrix. Emit one
// glTF skin so DCC tools import a single armature for the entire character.
exporter.register(writer => ({
  writeNode(object, node) {
    if (object.isSkinnedMesh && writer.skins.length > 1) {
      writer.skins.pop();
      node.skin = 0;
    }
  },
}));
const glb = await exporter.parseAsync(scene, { binary: true, trs: true });
const output = process.env.GLTF_OUT || fileURLToPath(new URL("../../public/models/chandhan.glb", import.meta.url));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, new Uint8Array(glb));
console.log(`Wrote ${output} (${(glb.byteLength / 1048576).toFixed(2)} MiB)`);
