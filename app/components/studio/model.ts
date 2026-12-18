import {
  DirectionalLight, Group, HemisphereLight, Mesh, OrthographicCamera, PlaneGeometry, PMREMGenerator,
  Scene, SkinnedMesh, WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { disposeModel, finishModel, loadModel } from "../../avatar/model";
import { createBedroom } from "./bedroom";
import { createDesk } from "./desk";
import { createBooks, createChair, contact, finish } from "./furniture";
import { createMotion } from "./motion";
import { mix, smooth, type Pose } from "./routine";

export async function createStudio(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw Error("WebGL unavailable");
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const actor = await loadModel("./models/studio.glb?v=1", signal, loader);
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  finishModel(actor, renderer);
  // The skeleton walks outside its bind-pose bounds. Culling individual
  // skinned parts there would make them disappear on the way to bed.
  actor.traverse(mesh => { if (mesh instanceof SkinnedMesh) mesh.frustumCulled = false; });
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .03);
  pmrem.dispose();
  room.dispose();
  const camera = new OrthographicCamera(-4.3, 4.3, 3.5, -3.5, .05, 70);
  const scene = new Scene();
  scene.environment = environment.texture;
  const motion = createMotion(actor);
  const office = createDesk();
  const books = createBooks();
  const chair = createChair();
  const furniture = new Group();
  const bedroom = createBedroom(furniture);
  const floor = new Mesh(new PlaneGeometry(55, 38), finish(0x171221));
  floor.position.set(6, -6.04, 13);
  floor.rotation.x = -Math.PI / 2;
  const shadow = contact(furniture, 0, -6.03, 0, 3.4, 2.2);
  contact(furniture, 0, -6.03, 1.9, 11, 5);
  contact(furniture, 12.3, -6.03, 0, 14, 6);
  furniture.add(office.desk, books.shelf, chair, floor);
  scene.add(actor, furniture);
  function light(color: number, x: number, y: number, z: number) {
    const lamp = new DirectionalLight(color);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    return lamp;
  }
  const key = light(0xffe5d0, -4, 6, 7);
  const screen = light(0xd5e5ff, 1, -.4, 5);
  const rim = light(0x9caaff, 4, 2, -4);
  const sun = light(0xffae67, -4, 1, -4);
  const bounce = new HemisphereLight(0xffebda, 0xcf927c, .57);
  scene.add(bounce);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio, Math.sqrt(1550000 / (w * h)));
    renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
  }

  function draw(p: Pose, day: number, night: number) {
    const { bed: t, code } = p;
    const { leave, lie, asleep, progress, sit } = motion(p, books.update(p));
    bedroom(t);
    floor.visible = t > .24;
    chair.position.z = -1.35 * leave;
    chair.rotation.y = -.39 * leave;
    shadow.position.set(progress.x, -6.022, progress.z * leave - 1.2 * sit);
    shadow.visible = t > .1 && t < 7.1;
    office.light(code, .28 * night + .72 * leave);
    const roomChange = smooth(.03, 2.45, t);
    key.intensity = 1.83 + day * .2 - night * .49 - .86 * asleep;
    screen.intensity = .47 + (.31 + .04 * Math.sin(7 * p.time)) * code - .24 * asleep;
    rim.intensity = 2.88 + night * .9 - 1.68 * asleep;
    sun.intensity = 3.38 - .48 * day - night * 1.34 - asleep * 1.3;
    bounce.intensity = .54 + day * .14 - .22 * asleep;
    scene.environmentIntensity = .21 - .115 * asleep;

    // Pull out far enough to show the footfalls. Follow the hips, then
    // settle on the pillow as the body shifts from vertical to horizontal.
    const wide = smooth(.03, 1.72, t) - smooth(6.03, 9.24, t);
    camera.zoom = 1 - .54 * wide - .267 * sit;
    const centerX = progress.x + .48 * Math.sin(Math.PI * progress.x / 11.82) + 2.82 * lie;
    const centerY = mix(-1, -1.78, roomChange) - .52 * sit - .97 * lie + .09 * code;
    const centerZ = .91 * code;
    const pitch = .134 + .158 * code + .041 * wide + .123 * lie + .009 * p.lookY;
    const yaw = -.041 * p.lookX - 1.19 * code + .046 * roomChange - .144 * lie;
    camera.position.set(centerX + 25 * Math.sin(yaw), centerY + 25 * Math.sin(pitch),
      centerZ + 25 * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(centerX, centerY, centerZ);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  resize();
  return { draw, resize, dispose() {
    disposeModel(scene);
    environment.dispose();
    renderer.dispose();
  } };
}
