import {
  AdditiveBlending, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, LatheGeometry, Material, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight,
  Vector2,
} from "three";
import { box, contact, finish } from "./furniture";

function lightSpill() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, "#fff");
  glow.addColorStop(.35, "#ffffff9a");
  glow.addColorStop(.65, "#ffffff27");
  glow.addColorStop(1, "#ffffff00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);
  return new MeshBasicMaterial({
    color: 0xffae56, map: new CanvasTexture(canvas),
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
}

function parchment() {
  // Give the folds real depth and vary transmission with the distance from
  // the bulb. Darker pleat valleys stay visible when the lamp dims.
  const geometry = new CylinderGeometry(.324, .47, .61, 72, 10, true);
  const { position, uv } = geometry.attributes;
  const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  const edge = new Color(0xe49551);
  const light = new Color(0xffefbb);
  const color = new Color();
  for (let i = 0; i < position.count; i++) {
    const ridge = Math.round(72 * uv.getX(i)) % 2;
    const fold = ridge ? 1 : .947;
    position.setX(i, position.getX(i) * fold);
    position.setZ(i, position.getZ(i) * fold);
    const distance = (uv.getY(i) - .39) * 1.68;
    const hot = Math.exp(-2.35 * distance * distance) * (.73 + .26 * position.getZ(i) / .47);
    color.copy(edge).lerp(light, hot).multiplyScalar(ridge ? 1.18 : .69);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  geometry.setAttribute("color", colors);
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
}

export function createNightstand(room: Group) {
  const walnut = finish(0x54332b, .41);
  const bronze = finish(0xcd9050, .29, .72);
  const cabinet = finish(0x301b1d, .48);
  box(room, cabinet, 13.02, -4.31, -2.63, 2.38, 3.38, 1.29, .063);
  box(room, walnut, 13.02, -2.55, -2.63, 2.5, .14, 1.4, .055);
  box(room, bronze, 13.02, -2.622, -2.63, 2.42, .014, 1.32, .007);
  for (const y of [-2.98, -3.68]) {
    box(room, walnut, 13.02, y, -1.97, 2.29, .657, .068, .032);
    box(room, bronze, 13.02, y, -1.92, .61, .053, .083, .024);
  }

  const paper = finish(0xd9b991);
  contact(room, 12.46, -2.475, -2.56, 1.39, 1.21);
  for (const i of [0, 1]) {
    const book = new Group();
    book.position.set(12.48, i ? -2.22 : -2.39, -2.56);
    book.rotation.y = i ? .07 : -.07;
    room.add(book);
    const w = i ? 1.19 : 1.24, h = i ? .16 : .18;
    const cover = finish(i ? 0x164554 : 0x8c3021, .62);
    box(book, cover, 0, 0, 0, w, h, .82, .027);
    box(book, paper, 0, 0, -.04, w + .002, h - .053, .752, .008);
    for (const s of [-1, 1]) box(book, bronze, s * .47, 0, .407, .027, h - .021, .009, .004);
  }

  const lamp = new Group();
  lamp.position.set(13.6, -2.48, -2.55);
  room.add(lamp);
  contact(lamp, 0, .006, 0, .99, .92);
  function spun(material: Material, section: [number, number][]) {
    const profile = section.map(([r, y]) => new Vector2(r, y));
    lamp.add(new Mesh(new LatheGeometry(profile, 48), material));
  }
  spun(bronze, [[.25, 0], [.26, .016], [.257, .053], [.24, .069], [.122, .075],
    [.074, .38], [.074, .435], [.029, .456], [.029, .645]]);
  spun(finish(0x17314a, .21, .1), [[.13, .07], [.189, .09], [.21, .13], [.219, .19],
    [.213, .242], [.195, .28], [.141, .339], [.091, .374], [.071, .412]]);
  const shade = parchment();
  shade.position.y = .863;
  lamp.add(shade);
  spun(bronze, [[.45, .542], [.473, .548], [.473, .567], [.448, .574]]);
  spun(bronze, [[.324, 1.156], [.325, 1.174], [.31, 1.18], [.298, 1.176], [.298, 1.155]]);

  const halo = lightSpill();
  const bloom = new Mesh(new PlaneGeometry(2.66, 2.42), halo);
  bloom.position.set(.11, .65, -.613);
  lamp.add(bloom);
  const light = new PointLight(0xffae63, 4.2, 8, 1.8);
  light.position.set(13.31, -1.78, -2.13);
  room.add(light);
  return (dim: number) => {
    light.intensity = 4.2 - 3.11 * dim;
    shade.material.color.setRGB(1 - .32 * dim, 1 - .52 * dim, 1 - .64 * dim);
    halo.opacity = .39 - .2 * dim;
  };
}
