// Run after build.mjs to generate the homepage asset from the download model.
// Keep the joint hierarchy, vertex order and local coordinates for posing.
import { readFile, writeFile } from "node:fs/promises";
import { MeshoptEncoder as encoder } from "meshoptimizer";
import { MeshoptDecoder as decoder } from "three/addons/libs/meshopt_decoder.module.js";

const models = new URL("../../public/models/", import.meta.url);
const file = await readFile(new URL("chandhan.glb", models));
const end = 20 + file.readUInt32LE(12);
const model = JSON.parse(file.subarray(20, end));
const data = file.subarray(end + 8);
const extension = "EXT_meshopt_compression";
const required = [extension, "KHR_mesh_quantization"];
model.extensionsUsed.push(...required);
model.extensionsRequired = required;
await Promise.all([encoder.ready, decoder.ready]);

const primitives = model.meshes.flatMap(mesh => mesh.primitives);
const geometry = new Map();
for (const { attributes, indices, material } of primitives) {
  for (const [name, index] of Object.entries({ ...attributes, indices })) {
    const accessor = model.accessors[index];
    geometry.set(accessor.bufferView, { name, accessor, material: model.materials[material].name });
  }
}

// build.mjs writes one tightly packed stream per accessor, with each
// element aligned to four bytes. Meshopt compresses each independently.
const blocks = [];
let packed = 0;
let unpacked = 0;
const padding = n => (4 - n % 4) % 4;
for (const [index, view] of model.bufferViews.entries()) {
  let bytes = data.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  if (!geometry.has(index)) {
    // Copy embedded textures and inverse bind matrices verbatim.
    view.byteOffset = packed;
  } else {
    const { name, accessor, material } = geometry.get(index);
    const { count } = accessor;
    const mode = name === "indices" ? "TRIANGLES" : "ATTRIBUTES";
    let stride = view.byteLength / count;
    let filter;
    const floats = () => new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);

    if (name === "NORMAL" || name === "TANGENT") {
      // Octahedral encoding requires four components even for vec3 normals.
      const source = floats();
      const vectors = new Float32Array(4 * count);
      for (let i = 0; i < count; i++) {
        for (let j = 0; j < stride / 4; j++) vectors[i * 4 + j] = source[i * stride / 4 + j];
      }
      filter = "OCTAHEDRAL";
      stride = view.byteStride = 8;
      bytes = encoder.encodeFilterOct(vectors, count, stride, 11);
      accessor.componentType = 5122; // normalized signed short
      accessor.normalized = true;
      delete accessor.min;
      delete accessor.max;
    } else if (name === "TEXCOORD_0" || (name === "POSITION" &&
        !/^(Complexion|Sclera|Hazel irises|Catchlight|Lash|Waterline)/.test(material))) {
      // Leave the eyelids, eyes and face at full precision. Other coordinates
      // decode straight to the original Float32 layout without a node scale.
      filter = "EXPONENTIAL";
      bytes = encoder.encodeFilterExp(floats(), count, stride, 18, "SharedComponent");
    }

    view.buffer = 1;
    view.byteOffset = unpacked;
    view.byteLength = bytes.length;
    unpacked += bytes.length + padding(bytes.length);
    bytes = encoder.encodeGltfBuffer(bytes, count, stride, mode);
    view.extensions = {
      [extension]: { buffer: 0, byteOffset: packed, byteLength: bytes.length, byteStride: stride, count, mode, filter },
    };
    if (filter === "EXPONENTIAL") {
      // Extents must match the decoded data, including any rounding.
      const values = new Float32Array(view.byteLength / 4);
      decoder.decodeGltfBuffer(new Uint8Array(values.buffer), count, stride, bytes, mode, filter);
      const size = stride / 4;
      accessor.min = Array(size).fill(Infinity);
      accessor.max = Array(size).fill(-Infinity);
      for (let i = 0; i < values.length; i++) {
        const axis = i % size;
        accessor.min[axis] = Math.min(accessor.min[axis], values[i]);
        accessor.max[axis] = Math.max(accessor.max[axis], values[i]);
      }
    }
  }
  blocks.push(bytes, Buffer.alloc(padding(bytes.length)));
  packed += bytes.length + padding(bytes.length);
}

// Buffer 1 describes the decoded layout only. The GLB stores buffer 0.
model.buffers = [
  { byteLength: packed },
  { byteLength: unpacked, extensions: { [extension]: { fallback: true } } },
];
const json = Buffer.from(JSON.stringify(model));
const length = json.length + padding(json.length);
const header = words => Buffer.from(new Uint32Array(words).buffer);
const glb = Buffer.concat([
  header([0x46546c67, 2, 28 + length + packed, length, 0x4e4f534a]),
  json, Buffer.alloc(length - json.length, 32), header([packed, 0x004e4942]), ...blocks,
]);
await writeFile(new URL("studio.glb", models), glb);
console.log(`studio.glb: ${(glb.length / 1048576).toFixed(2)} MiB, ${Math.round(100 * glb.length / file.length)}% of original`);
