import { BufferAttribute } from "three";

// Orthographic depth maps sampled over a Fibonacci sphere. The projection
// keeps the character upright, so a narrow atlas covers the whole body.
const width = 864, height = 2048, scale = 216, samples = 80;

function project(part, depth, cos, sin, up, radial) {
  const { position, index, x, y, z } = part;
  for (let i = 0; i < x.length; i++) {
    const a = position[3*i], b = position[3*i+1] + 3.35, c = position[3*i+2];
    const forward = sin*a + cos*c;
    x[i] = width/2 + scale*(cos*a - sin*c);
    y[i] = height/2 + scale*(radial*b - up*forward);
    z[i] = radial*forward + up*b;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i+1], c = index[i+2];
    const ax = x[a], ay = y[a], az = z[a];
    const bx = x[b]-ax, by = y[b]-ay, bz = z[b]-az;
    const cx = x[c]-ax, cy = y[c]-ay, cz = z[c]-az;
    const det = bx*cy - by*cx;
    if (Math.abs(det) < 1e-7) continue;
    const x0 = Math.ceil(Math.min(ax,x[b],x[c])), x1 = Math.floor(Math.max(ax,x[b],x[c]));
    const y0 = Math.ceil(Math.min(ay,y[b],y[c])), y1 = Math.floor(Math.max(ay,y[b],y[c]));
    for (let v = y0; v <= y1; v++) {
      for (let u = x0; u <= x1; u++) {
        const p = ((u-ax)*cy - (v-ay)*cx)/det;
        const q = ((v-ay)*bx - (u-ax)*by)/det;
        if (p < 0 || q < 0 || p+q > 1) continue;
        const at = v*width + u;
        depth[at] = Math.max(depth[at], az + p*bz + q*cz);
      }
    }
  }
}

function accumulate(part, depth, dx, dy, dz) {
  const { normal, x, y, z, total, blocked } = part;
  for (let i = 0; i < x.length; i++) {
    const dot = dx*normal[i*3] + dy*normal[i*3+1] + dz*normal[i*3+2];
    if (dot <= 0) continue;
    const weight = dot * (1 + .45*dy);
    total[i] += weight;
    const distance = depth[Math.round(y[i])*width + Math.round(x[i])] - z[i];
    // Bias grazing angles to prevent self-shadow acne. Soften occlusion
    // from distant objects to keep the bake local to folds and crevices.
    if (distance*dot > .005) blocked[i] += weight / (1 + .82*distance);
  }
}

// One-ring smoothing suppresses the sampling pattern on broad surfaces.
function shade({ geometry, material, index, total, blocked }) {
  if (["Sclera", "Catchlight", "Hazel irises"].includes(material.name)) return;
  const strength = material.name === "Complexion" ? .62 : .78;
  const sum = new Float32Array(total.length);
  const count = new Uint16Array(total.length);
  for (let i = 0; i < total.length; i++) blocked[i] /= total[i] || 1;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i+1], c = index[i+2];
    sum[a] += blocked[b] + blocked[c];
    sum[b] += blocked[c] + blocked[a];
    sum[c] += blocked[a] + blocked[b];
    count[a] += 2; count[b] += 2; count[c] += 2;
  }
  const colors = geometry.attributes.color?.array || new Float32Array(total.length*3).fill(1);
  for (let i = 0; i < total.length; i++) {
    const ao = (blocked[i] * 6 + sum[i]) / (6 + count[i]);
    const light = 1 - strength * ao;
    for (let j = 0; j < 3; j++) colors[3*i+j] *= light;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  material.vertexColors = true;
}

export function bakeAmbient(meshes) {
  const depth = new Float32Array(width*height);
  const parts = meshes.filter(m => !m.material.transparent).map(({geometry, material}) => {
    const { position, normal } = geometry.attributes;
    const buffer = () => new Float32Array(position.count);
    return {
      geometry, material, position: position.array, normal: normal.array,
      index: geometry.index.array, x: buffer(), y: buffer(), z: buffer(),
      total: buffer(), blocked: buffer(),
    };
  });
  for (let i = 0; i < samples; i++) {
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const up = 1 - (2*i + 1) / samples, radial = Math.sqrt(1 - up*up);
    depth.fill(-Infinity);
    for (const part of parts) project(part, depth, cos, sin, up, radial);
    for (const part of parts) accumulate(part, depth, sin*radial, up, cos*radial);
  }
  for (const part of parts) shade(part);
}
