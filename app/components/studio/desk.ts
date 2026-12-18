import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3,
  CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Material, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function walnut() {
  return paint(1024, 320, ctx => {
    const wash = ctx.createLinearGradient(0, 0, 1024, 60);
    ["#352127", "#58322a", "#56342f", "#4f3538", "#714538"].forEach((c, i) => wash.addColorStop(i / 4, c));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1024, 320);
    let seed = 175;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 850; i++) {
      const y = random() * 320;
      const x = random() * 1100 - 245;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 70, y + 4, x + 132, y - 6 * random(), x + random() * 600, y);
      ctx.strokeStyle = random() > .6 ? "#f5c78222" : "#21101244";
      ctx.lineWidth = .26 + random() ** 4 * 2;
      ctx.stroke();
    }
    // Bake the pools of light and contact shadows into the fixed desktop.
    ctx.scale(1024 / 7.5, 320 / 2.23);
    ctx.translate(4.1, -.82);
    function spot(x: number, z: number, w: number, d: number, color: string, stop = 0) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(w, d);
      const grad = ctx.createRadialGradient(0, 0, stop, 0, 0, 1);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color.slice(0, 7) + "00");
      ctx.fillStyle = grad;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    spot(2.3, 2.52, 1.55, 2, "#ffbc6668");
    spot(2.25, 3, .23, 2.1, "#ffbf6fa5");
    spot(-.95, 2.8, .34, 2, "#e39e6f55");
    spot(2.47, 2.48, .79, .59, "#0e0914ec", .47);
    spot(2.22, 2.45, .23, .17, "#020209ee", .31);
    spot(2.64, 2.61, .23, .17, "#020209ee", .31);
    spot(3.02, 1.26, .52, .48, "#100c14d9", .51);
    spot(1.55, 2.03, .43, .46, "#100b17ef", .49);
    spot(1.55, 2.03, .305, .318, "#000108ff", .68);
    spot(-.08, 1.76, 1.8, 1.04, "#110e18dc", .42);
    ctx.translate(.12, 1.54);
    ctx.rotate(-.12);
    ctx.shadowColor = "#0c0312";
    ctx.shadowBlur = 6;
    ctx.fillStyle = "#0b0715cc";
    ctx.fillRect(-1, -.61, 2, 1.2);
  });
}

function add(parent: Group, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function lathe(profile: [number, number][]) {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 48);
}

function alloy(color: number, roughness = .31, metalness = .55) {
  return new MeshStandardMaterial({ color, roughness, metalness });
}

function shell(w: number, h: number, radius: number, thickness: number) {
  const shape = new Shape();
  const x = w / 2 - radius, y = h / 2 - radius;
  const q = Math.PI / 2;
  shape.absarc(x, y, radius, 0, q, false);
  shape.absarc(-x, y, radius, q, 2 * q, false);
  shape.absarc(-x, -y, radius, 2 * q, 3 * q, false);
  shape.absarc(x, -y, radius, 3 * q, 4 * q, false);
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness - .02, bevelSize: .01, bevelThickness: .01, bevelSegments: 3, curveSegments: 5,
  }).center();
  const { uv, position } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, .5 + position.getX(i) / (w + .02), .5 + position.getY(i) / (h + .02));
  }
  return geo;
}

function laptop(desk: Group, graphite: Material, rubber: Material) {
  const laptop = new Group();
  laptop.position.set(.12, 0, 1.54);
  laptop.rotation.y = .12;
  desk.add(laptop);
  const aluminium = alloy(0x848595, .28, .68);
  add(laptop, shell(2, 1.2, .071, .079), aluminium, 0, .053).rotation.x = -Math.PI / 2;
  add(laptop, new RoundedBoxGeometry(.66, .005, .238, 1), graphite, 0, .094, -.455);
  add(laptop, new RoundedBoxGeometry(.65, .006, .228, 1), aluminium, 0, .095, -.455);
  add(laptop, new BoxGeometry(1.72, .008, .634), rubber, 0, .093, 0);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 15; col++) {
      if (!row && col > 4 && col < 10) continue;
      const space = !row && col === 4;
      const x = (col + (space ? 2.5 : 0) - 7) * .113;
      add(laptop, new BoxGeometry(space ? .668 : .104, .02, .089), graphite, x, .107, (row - 2.5) * .103);
    }
  }
  const hinge = new Group();
  laptop.add(hinge);
  hinge.position.set(0, .082, .54);
  hinge.rotation.x = .23;
  add(hinge, new CylinderGeometry(.038, .038, 1.79, 16), rubber).rotation.z = Math.PI / 2;
  const metal = paint(512, 320, ctx => {
    const grad = ctx.createLinearGradient(0, 0, 490, 348);
    ["#c69f78", "#76717e", "#525569", "#6a7498", "#42445f"].forEach((c, i) => grad.addColorStop(i / 4, c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);
    const edge = ctx.createLinearGradient(0, 0, 0, 320);
    edge.addColorStop(0, "#b8cdffac");
    edge.addColorStop(.018, "#ffffff11");
    edge.addColorStop(.14, "#ffffff00");
    edge.addColorStop(.72, "#120e2700");
    edge.addColorStop(1, "#120e2796");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 ? "#26162206" : "#ffffff05";
      ctx.fillRect(0, i, 512, 1);
    }
  });
  const lid = new MeshStandardMaterial({ map: metal, metalness: .55, roughness: .39 });
  add(hinge, shell(2, 1.25, .076, .048), lid, 0, .635);
  add(hinge, shell(1.985, 1.243, .073, .021), rubber, 0, .635, -.027);
  const display = new MeshBasicMaterial({ color: 0x5379be });
  add(hinge, new PlaneGeometry(1.92, 1.16), display, 0, .64, -.039).rotation.y = Math.PI;
  const logo = paint(256, 192, ctx => {
    ctx.beginPath();
    ctx.moveTo(96, 72); ctx.lineTo(58, 96); ctx.lineTo(96, 120);
    ctx.moveTo(143, 56); ctx.lineTo(112, 136);
    ctx.moveTo(160, 72); ctx.lineTo(198, 96); ctx.lineTo(160, 120);
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#ffffff";
    ctx.shadowColor = "#ccdbff";
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.stroke();
  });
  const mark = new MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false });
  add(hinge, new PlaneGeometry(.44, .33), mark, 0, .635, .025);
  return { mark, display };
}

function lamp(desk: Group, graphite: Material, brass: Material, rubber: Material) {
  const base = new Group();
  desk.add(base);
  base.position.set(3.02, 0, 1.26);
  add(base, lathe([[0, 0], [.325, 0], [.336, .015], [.334, .08], [.306, .1], [.1, .108], [0, .108]]), graphite);
  add(base, new CylinderGeometry(.331, .331, .009, 48), brass, 0, .081);
  const start = new Vector3(0, .214, 0);
  const elbow = new Vector3(.238, 1.39, .06);
  const end = new Vector3(-.418, 2.024, .236);
  function rod(a: Vector3, b: Vector3, radius: number, mat: Material) {
    const center = a.clone().lerp(b, .5);
    const joint = add(base, new CylinderGeometry(radius, radius, a.distanceTo(b), 12), mat, center.x, center.y, center.z);
    joint.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  }
  rod(new Vector3(0, .1, 0), start, .07, brass);
  for (const [a, b] of [[start, elbow], [elbow, end]]) {
    rod(a, b, .043, graphite);
    rod(a.clone().addScalar(.048), b.clone().addScalar(.048), .013, brass);
  }
  for (const p of [start, elbow, end]) {
    add(base, new CylinderGeometry(.094, .094, .144, 24), graphite, p.x, p.y, p.z).rotation.x = Math.PI / 2;
    add(base, new CylinderGeometry(.062, .064, .15, 24), brass, p.x, p.y, p.z).rotation.x = Math.PI / 2;
  }
  const shade = new Group();
  base.add(shade);
  shade.position.copy(end);
  shade.rotation.z = -.41;
  shade.rotation.x = -.425;
  add(shade, lathe([[.34, -.64], [.347, -.62], [.319, -.49], [.277, -.39], [.218, -.31],
    [.139, -.249], [.099, -.23], [.099, -.094], [.05, -.08], [.05, 0]]), graphite);
  add(shade, new CylinderGeometry(.11, .11, .042, 32), brass, 0, -.194);
  add(shade, new CylinderGeometry(.347, .339, .02, 48, 1, true), brass, 0, -.635);
  const enamel = new MeshBasicMaterial({ map: paint(12, 48, ctx => {
    const grad = ctx.createLinearGradient(0, 0, 0, 48);
    grad.addColorStop(0, "#df832e");
    grad.addColorStop(.38, "#ffbf64");
    grad.addColorStop(1, "#fff2b4");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 12, 48);
  }) });
  add(shade, lathe([[.003, -.29], [.228, -.38], [.291, -.498], [.335, -.64]]), enamel);
  add(shade, new SphereGeometry(.15, 24, 16), new MeshBasicMaterial({ color: 0xfffce3 }), 0, -.541);
  const glow = new MeshBasicMaterial({
    map: paint(128, 128, ctx => {
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gradient.addColorStop(0, "#ffbc62");
      gradient.addColorStop(.4, "#ffbc6233");
      gradient.addColorStop(1, "#ffbc6200");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
    }),
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  add(base, new PlaneGeometry(1.62, 1.62), glow, -.68, 1.48, .86);
  add(base, new TubeGeometry(new CatmullRomCurve3([
    new Vector3(0, .08, -.1), new Vector3(.3, 1.46, .007), new Vector3(-.425, 2.101, .175),
    new Vector3(-.448, 2, .185),
  ]), 24, .014, 6), rubber);
  return glow;
}

function accessories(desk: Group, brass: Material, graphite: Material, rubber: Material) {
  const mug = new Group();
  mug.position.set(1.55, 0, 2.03);
  desk.add(mug);
  const glaze = alloy(0x2d394b, .22, .08);
  add(mug, lathe([[0, 0], [.188, 0], [.213, .014], [.227, .057], [.235, .49], [.231, .506],
    [.217, .511], [.212, .5], [.209, .45]]), glaze);
  add(mug, new TubeGeometry(new CatmullRomCurve3([
    new Vector3(.22, .414, 0), new Vector3(.363, .39, 0),
    new Vector3(.374, .239, 0), new Vector3(.224, .131, 0),
  ]), 28, .034, 10), glaze);
  const coffee = paint(128, 128, ctx => {
    const foam = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    foam.addColorStop(0, "#efb47c");
    foam.addColorStop(.71, "#b65f28");
    foam.addColorStop(.95, "#eab071");
    foam.addColorStop(1, "#5f351c");
    ctx.fillStyle = foam;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#fff2d1";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const r = 7 + i * 9;
      ctx.moveTo(64 - r, 48);
      ctx.bezierCurveTo(64 - r, 36 + r * 2, 64 + r, 36 + r * 2, 64 + r, 48);
    }
    ctx.moveTo(64, 40); ctx.lineTo(64, 99);
    ctx.stroke();
  });
  const crema = new MeshStandardMaterial({ map: coffee, roughness: .37 });
  add(mug, new CylinderGeometry(.213, .212, .02, 40), crema, 0, .479);
  add(mug, new TorusGeometry(.227, .007, 6, 40), brass, 0, .506).rotation.x = Math.PI / 2;
  const band = new CatmullRomCurve3([
    new Vector3(2.22, .278, 2.371), new Vector3(2.145, .162, 2.008), new Vector3(2.44, .161, 1.757),
    new Vector3(2.969, .122, 1.997), new Vector3(3.038, .121, 2.352), new Vector3(2.7, .246, 2.545),
  ]);
  const padded = new TubeGeometry(band, 36, .113, 12);
  const points = padded.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const p = band.getPointAt(Math.floor(i / 13) / 36);
    points.setXYZ(i, p.x + (points.getX(i) - p.x) * .45, points.getY(i), p.z + (points.getZ(i) - p.z) * .45);
  }
  padded.computeVertexNormals();
  add(desk, padded, rubber);
  for (const s of [-1, 1]) {
    const ear = new Group();
    desk.add(ear);
    ear.position.set(2.43 + s * .21, .288, 2.53 + s * .08);
    ear.rotation.y = s > 0 ? .47 : -1.97;
    add(ear, new TorusGeometry(.203, .086, 12, 40), rubber, 0, 0, -.088);
    add(ear, lathe([[0, -.08], [.238, -.08], [.272, -.04], [.275, .019], [.243, .061],
      [.239, .11], [.19, .139], [.124, .148], [0, .15]]), graphite).rotation.x = Math.PI / 2;
    add(ear, new TorusGeometry(.237, .009, 6, 40), brass, 0, 0, .112);
  }
}

export function createDesk() {
  const desk = new Group();
  const graphite = alloy(0x343849);
  const brass = alloy(0xce9556, .26, .72);
  const rubber = alloy(0x171626, .59, .03);
  const edge = alloy(0x432621, .31, .03);
  add(desk, new RoundedBoxGeometry(7.5, .166, 2.23, 3, .036), edge, -.35, -.083, 1.935);
  const wood = new MeshStandardMaterial({ map: walnut(), roughness: .49 });
  add(desk, new PlaneGeometry(7.434, 2.164), wood, -.35, .001, 1.935).rotation.x = -Math.PI / 2;
  add(desk, new BoxGeometry(7.5, .008, 2.232), brass, -.35, -.116, 1.935);
  add(desk, new BoxGeometry(7.245, .32, .115), alloy(0x291a20, .47, .23), -.35, -.321, 2.89);
  for (const x of [-3.87, 3.17]) {
    for (const z of [1, 2.875]) {
      add(desk, new BoxGeometry(.159, 3.18, .16), graphite, x, -1.75, z);
    }
  }
  const { mark, display } = laptop(desk, graphite, rubber);
  const glow = lamp(desk, graphite, brass, rubber);
  accessories(desk, brass, graphite, rubber);
  // All props stay on the desk. Collapse keys, articulations, trim, etc. to
  // one draw per shared material while retaining the independently lit surfaces.
  const batches = new Map<Material, BufferGeometry[]>();
  desk.updateMatrixWorld();
  desk.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const batch = batches.get(mesh.material) ?? [];
    batch.push(geometry.applyMatrix4(mesh.matrixWorld));
    batches.set(mesh.material, batch);
  });
  desk.clear();
  for (const [material, batch] of batches) {
    add(desk, batch.length === 1 ? batch[0] : mergeGeometries(batch), material);
  }
  desk.name = "Walnut workstation";
  desk.position.y = -2.66;
  function light(code: number, night: number) {
    mark.opacity = (.84 + .16 * code) * (1 - .94 * night);
    display.color.setHex(0x5379be).multiplyScalar((.46 + .54 * code) * (1 - night));
    glow.opacity = .32 + .32 * night;
  }
  return { desk, light };
}
