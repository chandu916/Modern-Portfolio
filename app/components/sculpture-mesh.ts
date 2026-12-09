// A closed, twisted band swept along a trefoil. The lighting panels are defined
// in view space so their reflections move across the metal as the object turns.
type Vector = [number, number, number];
const tau = Math.PI * 2;
const rings = 384;
const sides = 80;

function subtract(a: Vector, b: Vector): Vector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vector, b: Vector): Vector {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(v: Vector): Vector {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
}

function center(t: number): Vector {
  const radius = 0.82 + 0.34 * Math.cos(3 * t);
  return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), 0.49 * Math.sin(3 * t)];
}

export function createMesh() {
  const stride = 8;
  const row = sides + 1;
  const vertices = new Float32Array((rings + 1) * row * stride);
  const indices = new Uint16Array(rings * sides * 6);
  const section = Array.from({ length: row }, (_, j) => {
    const v = (j / sides) * tau;
    const c = Math.cos(v);
    const s = Math.sin(v);
    return [0.31 * Math.sign(c) * Math.abs(c) ** 0.72, 0.17 * Math.sign(s) * Math.abs(s) ** 0.72];
  });

  for (let i = 0; i <= rings; i++) {
    const t = (i / rings) * tau;
    const origin = center(t);
    const tangent = unit(subtract(center(t + 0.001), center(t - 0.001)));
    const radial = unit(cross(tangent, [0, 0, 1]));
    const upright = cross(radial, tangent);
    const twist = 0.34 + 0.53 * Math.sin(3 * t + 0.35);
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    for (let j = 0; j <= sides; j++) {
      const [width, depth] = section[j];
      const x = width * cos - depth * sin;
      const z = width * sin + depth * cos;
      const offset = (i * row + j) * stride;
      for (let c = 0; c < 3; c++) {
        vertices[offset + c] = origin[c] + x * radial[c] + z * upright[c];
      }
      vertices[offset + 6] = i / rings;
      vertices[offset + 7] = j / sides;
    }
  }

  function difference(a: number, b: number): Vector {
    return [vertices[a] - vertices[b], vertices[a + 1] - vertices[b + 1], vertices[a + 2] - vertices[b + 2]];
  }
  let index = 0;
  for (let i = 0; i <= rings; i++) {
    const next = ((i + 1) % rings) * row;
    const prev = ((i + rings - 1) % rings) * row;
    for (let j = 0; j <= sides; j++) {
      const a = i * row + j;
      const along = difference((next + j) * stride, (prev + j) * stride);
      const across = difference((i * row + (j + 1) % sides) * stride, (i * row + (j + sides - 1) % sides) * stride);
      vertices.set(unit(cross(along, across)), a * stride + 3);
      if (i === rings || j === sides) continue;
      const b = a + row;
      indices.set([a, b, a + 1, a + 1, b, b + 1], index);
      index += 6;
    }
  }
  return { vertices, indices };
}

export const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform float turn;
uniform vec2 tilt;
uniform vec2 aspect;
varying vec3 N;
varying vec3 P;
varying vec2 coords;
mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
vec3 pose(vec3 p) {
  p.xz = rotate(-0.24 + turn * 0.78 + tilt.x) * p.xz;
  p.yz = rotate(-0.40 + sin(turn * 1.8) * 0.17 + tilt.y) * p.yz;
  p.xy = rotate(-0.64 + turn * 0.46) * p.xy;
  return p;
}
void main() {
  P = pose(position);
  N = pose(normal);
  coords = uv;
  float w = 1.0 - P.z * 0.095;
  gl_Position = vec4(P.xy * aspect * 0.66, -P.z * 0.25, w);
}`;

export const fragmentSource = `
precision highp float;
varying vec3 N;
varying vec3 P;
varying vec2 coords;
float panel(vec3 r, vec3 axis, float edge, float softness) {
  return smoothstep(edge - softness, edge + softness, dot(r, normalize(axis)));
}
void main() {
  vec3 n = normalize(N);
  vec3 view = normalize(vec3(0.0, 0.0, 10.5) - P);
  vec3 r = reflect(-view, n);
  float sweep = dot(r, normalize(vec3(-0.45, 0.78, 0.14)));
  vec3 env = mix(vec3(0.029, 0.032, 0.032), vec3(0.24, 0.25, 0.245), smoothstep(-0.83, 0.65, r.y));
  env += vec3(1.05, 1.04, 0.96) * smoothstep(0.24, 0.58, sweep) * (1.0 - 0.72 * smoothstep(0.78, 0.87, sweep));
  env += vec3(0.94, 0.66, 0.34) * panel(r, vec3(0.84, -0.30, 0.12), 0.61, 0.14);
  env += vec3(1.35, 1.38, 1.35) * panel(r, vec3(-0.91, -0.32, -0.43), 0.79, 0.11);
  env += vec3(0.50, 0.57, 0.64) * panel(r, vec3(0.14, -0.96, -0.28), 0.76, 0.15);
  float fresnel = pow(1.0 - max(0.0, dot(n, view)), 2.5);
  env += vec3(0.20, 0.19, 0.16) * fresnel;
  // Exposure falls off behind the front-facing loops.
  env *= 0.70 + 0.30 * smoothstep(-0.70, 0.56, P.z);
  float edge = abs(cos(coords.y * 6.2831853));
  float fluted = smoothstep(0.22, 0.62, edge);
  float groove = pow(0.5 + 0.5 * cos(coords.y * 6.2831853 * 76.0), 3.4);
  env *= 1.0 - 0.34 * groove * fluted;
  float inlay = 1.0 - smoothstep(0.0017, 0.0037, abs(coords.y - 0.170));
  env *= mix(vec3(0.95, 0.94, 0.91), vec3(1.16, 0.77, 0.36), inlay);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  vec3 film = 1.0 - exp(-env * 1.52);
  gl_FragColor = vec4(pow(film, vec3(0.58)) + grain * 0.012, 1.0);
}`;
