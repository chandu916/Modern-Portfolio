import {
  DirectionalLight, DoubleSide, HemisphereLight, Mesh, OrthographicCamera,
  PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, WebGLRenderer,
} from "three";
import { disposeModel, finishModel, loadModel } from "./model";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export type View = {
  angle: number;
  elevation: number;
  zoom: number;
  full: boolean;
};

export const neutral: View = { angle: 0, elevation: 0, zoom: 1, full: false };

// The orbit moves the camera around an unposed rig. There is no render loop
// while the pointer is at rest, and no deformation in response to input.
export async function turntable(canvas: HTMLCanvasElement, url: string, signal: AbortSignal) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) throw Error("WebGL unavailable");
  const model = await loadModel(url, signal);
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  finishModel(model, renderer);
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .031);
  pmrem.dispose();
  room.dispose();

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 60);
  scene.environment = environment.texture;
  scene.environmentIntensity = .19;
  scene.add(model, camera);
  function softbox(color: number, intensity: number, x: number, y: number, z: number) {
    const light = new DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    camera.add(light, light.target);
  }
  softbox(0xffe4d1, 2.04, -4, 6, 7);
  softbox(0xffedef, .66, 4, 2, 4);
  softbox(0x9389ff, 3.5, 4, 2, -4);
  softbox(0xffb968, 3.55, -4, 1, -4);
  scene.add(new HemisphereLight(0xffead3, 0xfeb393, .54));

  const ground = new Mesh(new PlaneGeometry(5.8, 3.7), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `varying vec2 p;
      void main() { p = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p;
      void main() { gl_FragColor = vec4(.009, .013, .027, .78 * exp(-24. * dot(p, p))); }`,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -7.605;
  scene.add(ground);

  let last = neutral;
  let width = 0;
  let height = 0;
  function show(view: View) {
    last = view;
    if (!height || !width) return;
    const { angle, elevation, zoom, full } = view;
    const ratio = width / height;
    const half = (full ? Math.max(4.85, 1.7 / ratio) : Math.max(1.53, 1.2 / ratio)) / zoom;
    camera.left = -half * ratio;
    camera.right = half * ratio;
    camera.top = half;
    camera.bottom = -half;
    const center = full ? -3.31 : -.055 - .37 / zoom;
    const pitch = (elevation + (full ? 5 : 0)) * Math.PI / 180;
    const yaw = -angle * Math.PI / 180;
    const radius = 15 * Math.cos(pitch);
    camera.position.set(Math.sin(yaw) * radius, center + 15 * Math.sin(pitch), Math.cos(yaw) * radius);
    camera.lookAt(0, center, 0);
    camera.updateProjectionMatrix();
    ground.visible = full && pitch > .01;
    renderer.render(scene, camera);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!height || !width) return;
    const dpr = Math.min(2, window.devicePixelRatio, Math.sqrt(2100000 / (width * height)));
    renderer.setSize(Math.round(width * dpr), Math.round(height * dpr), false);
    show(last);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    show,
    dispose() {
      observer.disconnect();
      disposeModel(model);
      ground.geometry.dispose();
      ground.material.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
