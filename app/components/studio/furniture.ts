import {
  CanvasTexture, CylinderGeometry, Group, Material, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mix, smooth, type Pose } from "./routine";

export const finish = (color: number, roughness = .78, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

export function box(parent: Group, material: Material, x: number, y: number, z: number,
  w: number, h: number, d: number, radius: number) {
  const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function label(parent: Group, title: string, width: number, height: number, ink: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 " + Math.min(74, canvas.height * .69) + "px Arial";
  ctx.fillText(title, 256, canvas.height * .54, 488);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const print = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  parent.add(print);
  return print;
}

export function contact(parent: Group, x: number, y: number, z: number, w: number, d: number) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const ctx = tile.getContext("2d")!;
  const shadow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  shadow.addColorStop(0, "#0c0811de");
  shadow.addColorStop(.5, "#0c08118e");
  shadow.addColorStop(1, "#0c081100");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 64, 64);
  const shade = new Mesh(new PlaneGeometry(w, d),
    new MeshBasicMaterial({ map: new CanvasTexture(tile), transparent: true, depthWrite: false }));
  shade.position.set(x, y, z);
  shade.rotation.x = -Math.PI / 2;
  parent.add(shade);
  return shade;
}

export function createChair() {
  const chair = new Group();
  const leather = finish(0x252438);
  const frame = finish(0x424155, .36, .6);
  box(chair, leather, 0, -4.32, 0, 2.32, .4, 1.9, .18);
  box(chair, leather, 0, -2.94, -.74, 2.1, 2.98, .42, .21).rotation.x = -.08;
  box(chair, frame, 0, -5, 0, .26, 1.55, .26, .12);
  for (let i = 0; i < 5; i++) {
    const stem = new Group();
    chair.add(stem);
    stem.rotation.y = i * 2 * Math.PI / 5;
    box(stem, frame, 0, -5.65, .58, .13, .15, 1.23, .06).rotation.x = .095;
    const wheel = new Mesh(new CylinderGeometry(.15, .15, .16, 16), leather);
    wheel.position.set(0, -5.87, 1.11);
    wheel.rotation.z = Math.PI / 2;
    stem.add(wheel);
  }
  return chair;
}

export function createBooks() {
  const shelf = new Group();
  const pages = finish(0xffe8be);
  const foil = finish(0xffca76, .45, .3);
  const cover = finish(0x09636a);
  const x = -1.66;
  contact(shelf, x, -2.652, 1.62, 2, 1.6);
  for (const [i, title] of ["Clean Code", "Algorithms"].entries()) {
    const binding = new Group();
    shelf.add(binding);
    binding.position.set(x, -2.572 + .172 * i, 1.62);
    binding.rotation.y = -.06 + i * .1;
    box(binding, finish(i ? 0x173a89 : 0xe2c9ac), 0, 0, 0, 1.19, .174, .81, .034);
    box(binding, pages, 0, 0, -.04, 1.194, .114, .74, .01);
    label(binding, title, .85, .126, i ? "#d1dcf7" : "#2a2330").position.set(0, 0, .407);
  }
  // The spine is the common pivot for both covers, at rest and in the hands.
  const book = new Group();
  shelf.add(book);
  box(book, cover, 0, 0, 0, .154, 1.074, .088, .044);
  const spine = label(book, "System Design", .88, .121, "#ffe3af");
  spine.position.z = .046;
  spine.rotation.z = Math.PI / 2;
  const halves = [-1, 1].map(sign => {
    const half = new Group();
    book.add(half);
    box(half, pages, sign * .347, 0, 0, .666, 1.03, .06, .012);
    box(half, cover, sign * .35, 0, .044, .701, 1.074, .034, .014);
    if (sign === 1) {
      label(half, "SYSTEM", .48, .12, "#ffdda8").position.set(.36, .28, .063);
      label(half, "DESIGN", .48, .12, "#ffdda8").position.set(.36, .17, .063);
      for (let i = 0; i < 5; i++) {
        box(half, foil, .36, -.16, .064 + .002 * i, .38, .013, .006, .002).rotation.z = .63 * i;
      }
    }
    return half;
  });
  const grip = new Vector3();
  function update({ lift, open, time }: Pose) {
    const turn = smooth(.06, .97, lift);
    const arc = Math.sin(lift * Math.PI);
    book.position.set(mix(x, -.09, turn), mix(-2.23, -1.33, lift) + .13 * arc + .014 * open * Math.sin(time * 2),
      mix(1.968, 1.3, lift) - .36 * arc);
    book.rotation.set(.47 * lift, -.09 * lift, -Math.PI * .5 * (1 - turn) + .039 * turn, "YXZ");
    halves.forEach((half, i) => { half.rotation.y = (i ? 1 : -1) * mix(Math.PI / 2, .41, open); });
    book.updateMatrixWorld();
    // Both wrists follow the same physical book, including during the handoff.
    return (side: number) => {
      const hinge = halves[side > 0 ? 1 : 0];
      grip.set(.64 * side, side < 0 ? -.24 : mix(.28, -.24, open), .09).applyMatrix4(hinge.matrixWorld);
      const palm = mix(.095, -.205, open);
      return new Vector3(grip.x + .094 * side, grip.y + palm, grip.z - mix(.315, .195, open));
    };
  }
  return { shelf, update };
}
