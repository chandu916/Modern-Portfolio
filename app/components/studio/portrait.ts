import {
  Group, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Texture,
} from "three";

// Coordinates on the portrait, relative to the centre of its cropped texture.
// Build the forehead, cheekbones, brow, nose and beard out towards the camera.
function relief(u: number, v: number) {
  const x = (u - .5) * 2;
  const y = (v - .5) * 2;
  const bump = (cx: number, cy: number, sx: number, sy: number) =>
    Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
  const skull = .32 * Math.sqrt(Math.max(.01, 1 - (x / .76) ** 2 - (y / 1.09) ** 2));
  const curls = .17 * bump(0, .56, .84, .37) + .17 * bump(Math.abs(x), .62, .24, .34);
  const cheeks = .044 * bump(Math.abs(x), -.23, .25, .15);
  const bridge = .07 * bump(0, -.17, .085, .25);
  const nose = .093 * bump(.025, -.3, .12, .09);
  const beard = .097 * bump(0, -.65, .39, .27);
  const glasses = .062 * bump(Math.abs(x), -.13, .31, .23);
  return skull + curls + cheeks + bridge + nose + beard + glasses;
}

const vertex = `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = `
  varying vec2 coord;
  uniform sampler2D face;
  uniform float blink;
  uniform float speech;
  uniform vec2 gaze;

  void main() {
    vec2 uv = coord;
    // Keep reflections and frames stationary while the gaze tracks a target.
    vec2 centre = uv.x < .51 ? vec2(.396, .460) : vec2(.636, .465);
    vec2 eye = (uv - centre) / vec2(.064, .034);
    float eyelid = 1.0 - smoothstep(.65, 1.12, length(eye));
    float iris = 1.0 - smoothstep(.44, .98, length(eye));
    uv -= iris * vec2(.014, .010) * gaze;
    uv.y += blink * eyelid * .039 * tanh(eye.y * 12.0);
    vec2 lips = (uv - vec2(.516,.239)) / vec2(.142, .059);
    float open = (1.0 - smoothstep(.1, 1., length(lips))) * speech;
    uv.y += .016 * open;
    vec4 color = texture2D(face, uv);
    if (color.a < .04) discard;
    float line = lips.y - .25 * lips.x * lips.x;
    float mouth = 1. - smoothstep(.17,.24,length(vec2(lips.x*.34, line)));
    color.rgb = mix(color.rgb, vec3(.065,.014,.01), mouth * open);
    gl_FragColor = color;
    #include <colorspace_fragment>
  }
`;

export function createPortrait(image: HTMLImageElement) {
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  const uniforms = {
    face: { value: texture },
    blink: { value: 0 },
    speech: { value: 0 },
    gaze: { value: [0, 0] },
  };
  const geometry = new PlaneGeometry(1.13, 1.13, 112, 112);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, relief(uv.getX(i), uv.getY(i)));
  }
  const material = new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true,
  });
  const face = new Mesh(geometry, material);
  const joint = new Group();
  joint.position.y = -.43;
  face.position.y = .43;
  joint.add(face);

  function look(time: number, x: number, y: number, speech: number, tilt: number) {
    const eyelids = Math.min(time % 4.6, (time + 1.4) % 7.8);
    uniforms.blink.value = Math.max(0, 1 - Math.abs(eyelids - .09) / .09);
    uniforms.gaze.value[0] = x;
    uniforms.gaze.value[1] = y;
    uniforms.speech.value = speech;
    joint.rotation.set(-y * .32, x * .26, tilt, "YXZ");
  }

  return { joint, look, texture };
}
