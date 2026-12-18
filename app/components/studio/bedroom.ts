import {
  Color, DoubleSide, Group, Mesh,
  MeshStandardMaterial, PlaneGeometry, SphereGeometry,
} from "three";
import { createNightstand } from "./nightstand";
import { box, contact, finish } from "./furniture";
import { smooth } from "./routine";

// A continuous duvet surface. Its free edge slides along the bed, first
// over the knees, then the shoulder. The last row hangs over the rail.
function duvet(parent: Group) {
  const geo = new PlaneGeometry(1, 1, 100, 60);
  const { position, uv } = geo.attributes;
  const color = position.clone();
  const fabric = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .95 });
  const blanket = new Mesh(geo, fabric);
  blanket.frustumCulled = false;
  parent.add(blanket);
  const indigo = new Color(0x32447a), edge = new Color(0x687cc2);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), w = uv.getY(i);
    const c = indigo.clone().lerp(edge, u > .943 ? .92 : u === 0 ? .45 : 0);
    if (Math.abs(u - .92) < .004 || Math.abs(u - .90) < .004) c.setHex(0xe3c595);
    c.multiplyScalar(.87 + .09 * Math.sin(w * 97 + u * 21) + .07 * Math.cos(w * 17 - u * 64));
    color.setXYZ(i, c.r, c.g, c.b);
  }
  geo.setAttribute("color", color);
  let last = -1;
  return (amount: number) => {
    if (last === amount) return;
    last = amount;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), w = uv.getY(i);
      const x = 4.82 + u * (2.36 + 4.43 * amount);
      const z = Math.sin((w - .5) * Math.PI) * 1.985;
      const drop = smooth(.407, .5, Math.abs(w - .5));
      const gathered = .07 * Math.sin(35 * u - z * 1.6) + .042 * Math.cos(19 * u + z * 4)
        + .02 * Math.cos(46 * u + 3 * z) + .014 * Math.sin(6 * x + 14 * z);
      const fullness = .34 + amount * (1.47 + .56 * smooth(8.15, 10.9, x));
      const arch = Math.sqrt(Math.max(0, 1 - (z / 1.97) ** 4));
      const hem = smooth(.928, .96, u);
      position.setXYZ(i, x + .12 * Math.cos(2.4 * z) * u,
        -4.1 + arch * fullness + gathered + hem * .059 - 1.12 * drop,
        z + .027 * Math.cos(55 * u + w * 8));
    }
    position.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

export function createBedroom(scene: Group) {
  const room = new Group();
  room.position.x = 2.7;
  const oak = finish(0x4a2b2b, .54);
  const brass = finish(0xe1a55f, .34, .55);
  const cloth = finish(0x38415e);
  const linen = finish(0xded7e7);
  const base = finish(0x232033);
  box(room, oak, 9.55, -5.08, 0, 9.47, .75, 3.7, .13);
  for (const x of [5.15, 13.96]) {
    for (const z of [-1.46, 1.46]) box(room, brass, x, -5.7, z, .23, .69, .23, .07);
  }
  box(room, base, 9.6, -4.84, 0, 9.47, .14, 3.74, .06);
  box(room, linen, 9.56, -4.41, 0, 9.31, .62, 3.54, .24);
  box(room, cloth, 9.56, -4.6, 0, 9.34, .045, 3.56, .02);
  box(room, oak, 14.36, -3.25, -.1, .35, 4.3, 3.67, .15);
  for (let i = 0; i < 5; i++) {
    box(room, cloth, 14.16, -2.7, -1.47 + i * .696, .37, 2.97, .695, .16);
  }
  contact(room, 12.59, -4.085, 0, 3.29, 3.41);
  const round = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), .48);
  for (const back of [false, true]) {
    const pillow = new Mesh(new SphereGeometry(1, 64, 44), back ? cloth : linen);
    room.add(pillow);
    pillow.position.set(back ? 13.02 : 12.79, back ? -3.24 : -3.84, back ? -1.21 : .12);
    pillow.rotation.x = back ? 1.22 : 0;
    pillow.rotation.z = back ? .045 : .038;
    const pos = pillow.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const x = round(pos.getX(i)), y = round(pos.getY(i)), z = round(pos.getZ(i));
      const indent = .12 * Math.exp(-3 * x * x - 4 * z * z);
      const ripple = .014 * Math.cos(16 * x + z * 8) * (x * x + z * z);
      pos.setXYZ(i, 1.14 * x, y * (.36 - indent + ripple), z * (back ? .85 : 1.41));
    }
    pillow.geometry.computeVertexNormals();
  }
  const cover = duvet(room);
  const lamp = createNightstand(room);
  scene.add(room);
  return (time: number) => {
    room.visible = time > 1.1;
    cover(smooth(7.65, 9.19, time));
    const dim = smooth(8.24, 9.4, time);
    lamp(dim);
  };
}
