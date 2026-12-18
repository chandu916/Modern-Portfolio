import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Euler, Group, Mesh, MeshStandardMaterial,
  Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type Ring = [height: number, radius: number, depth: number, offsetZ?: number, shade?: number];
const up = new Vector3(0, 1, 0);

// Circular sections with shared vertices around the seam. Cloth folds use a
// little baked occlusion so that the garment still reads in soft room light.
function surface(rows: number, sides: number, fill: (row: number, angle: number) => number[]) {
  const vertices = new Float32Array(rows * sides * 3);
  const colors = new Float32Array(vertices.length);
  const faces: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < sides; i++) {
      const index = row * sides + i;
      const [x, y, z, light = 1] = fill(row, 2 * Math.PI * i / sides);
      vertices.set([x, y, z], index * 3);
      colors.fill(light, index * 3, index * 3 + 3);
      if (row === 0) continue;
      const next = row * sides + (i + 1) % sides;
      faces.push(index - sides, next - sides, index, index, next - sides, next);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function shape(rings: Ring[], sides = 32) {
  return surface(rings.length, sides, (row, angle) => {
    const [y, width, depth, z = 0, light = 1] = rings[row];
    return [Math.sin(angle) * width, y, Math.cos(angle) * depth + z, light];
  });
}

function cord(path: Point[], radius: number) {
  const curve = new CatmullRomCurve3(path.map(point => new Vector3(...point)));
  return new TubeGeometry(curve, 24, radius, 8);
}

function oval(width: number, height: number, depth: number) {
  return new SphereGeometry(1, 20, 14).scale(width, height, depth);
}

// Batch rigid details in local space, keeping the elbow, wrist and finger
// pivots independent. Materials are shared across both sides of the body.
function attach(parent: Group, material: MeshStandardMaterial, ...parts: BufferGeometry[]) {
  if (parts.length === 1) {
    parent.add(new Mesh(parts[0], material));
    return;
  }
  for (const geometry of parts) {
    geometry.deleteAttribute("uv");
    if (!geometry.hasAttribute("color")) {
      const light = new Float32Array(geometry.getAttribute("position").count * 3).fill(1);
      geometry.setAttribute("color", new BufferAttribute(light, 3));
    }
  }
  parent.add(new Mesh(mergeGeometries(parts), material));
  for (const geometry of parts) geometry.dispose();
}

function sweater(body: Group, cotton: MeshStandardMaterial, rib: MeshStandardMaterial, skin: MeshStandardMaterial) {
  const lining = new MeshStandardMaterial({ color: 0x432738, roughness: 1 });
  const metal = new MeshStandardMaterial({ color: 0xb19a78, metalness: .46, roughness: .38 });
  const torso = shape([
    [-1.86, 0, 0], [-1.83, .39, .26], [-1.775, .446, .288, 0, .78],
    [-1.745, .486, .31], [-1.69, .49, .32], [-1.665, .467, .314, 0, .87],
    [-1.6, .478, .33], [-1.45, .462, .327], [-1.26, .45, .31],
    [-1.07, .464, .32], [-.935, .49, .323], [-.83, .533, .305, 0, .91],
    [-.745, .53, .278, 0, .86], [-.695, .475, .248, 0, .83],
    [-.666, .324, .2, 0, .72], [-.61, .188, .145, 0, .55], [-.612, 0, 0],
  ], 56);
  const pocket = shape([
    [-1.75, .21, .03], [-1.725, .312, .073], [-1.66, .316, .087],
    [-1.558, .266, .104], [-1.4, .186, .108], [-1.385, .158, .1],
  ]).translate(0, 0, .249);
  const neck = shape([
    [-.81, .175, .155, 0, .46], [-.635, .163, .158, 0, .83],
    [-.54, .177, .167, 0, .64], [-.34, .211, .18, 0, .42],
  ]);
  attach(body, skin, neck);
  attach(body, lining, shape([
    [-.788, .226, .29], [-.713, .21, .28], [-.644, .197, .235],
    [-.616, .17, .183], [-.606, .162, .159], [-.63, .157, .153],
  ]));

  // The hood wraps behind the head; its edge slopes into the overlapping V.
  const hoodProfile = [
    [.19, -.055, .58], [.23, .005, .54], [.27, .065, .67], [.31, .093, .89],
    [.35, .084, 1], [.39, .042, 1], [.421, -.025, .98], [.424, -.066, .91],
    [.407, -.094, .8], [.432, -.122, .96], [.43, -.158, .93],
    [.388, -.192, .7], [.32, -.215, .64], [.19, -.17, .58],
  ];
  const hood = surface(hoodProfile.length, 64, (row, angle) => {
    const [radius, y, shade] = hoodProfile[hoodProfile.length - 1 - row];
    const front = Math.cos(angle);
    const drop = .16 * front + .15 * Math.pow(Math.max(0, front), 8);
    return [radius * Math.sin(angle), -.48 - drop + y, radius * .884 * front - .019, shade];
  });
  const fabric = [torso, hood, pocket];
  const trim = [
    shape([[-1.866, 0, 0], [-1.866, .419, .251], [-1.852, .438, .28],
      [-1.77, .448, .29], [-1.756, .443, .28]]),
  ];
  const hardware: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    trim.push(cord([
      [side * .351, -.708, .172], [side * .344, -.808, .233],
      [side * .344, -.923, .233], [side * .386, -1.08, .176],
    ], .006));
    trim.push(cord([
      [side * .16, -1.402, .326], [side * .204, -1.498, .326],
      [side * .263, -1.633, .314], [side * .286, -1.693, .291],
    ], .009));
    const x = side * .132;
    const end = -1.178 + .055 * side;
    hardware.push(new TorusGeometry(.023, .006, 8, 20).translate(x, -.816, .347));
    fabric.push(cord([
      [x, -.816, .348], [x, -.835, .368], [x * 1.1, -.907, .368],
      [x * 1.29, -1.042, .322], [x * 1.27, end, .325],
    ], .014));
    hardware.push(shape([
      [-.057, 0, 0], [-.056, .013, .013], [-.05, .016, .016],
      [.004, .016, .016], [.006, .013, .013],
    ], 12).translate(x * 1.27, end, .325));
  }
  attach(body, rib, ...trim);
  attach(body, cotton, ...fabric);
  attach(body, metal, ...hardware);
}

// The sleeve is a single continuous tube from shoulder to wrist. Using
// rounded corners around the elbow avoids a seam opening up during a wave.
function sleeve(body: Group, side: number, cotton: MeshStandardMaterial) {
  const shoulder = new Vector3(side * .437, -.808, 0);
  const elbow = new Vector3();
  const wrist = new Vector3();
  const profile = [
    [-.27, .002, .75], [-.245, .075, .88], [-.175, .137, .95],
    [-.075, .178, 1], [.06, .193, 1], [.21, .185, 1],
    [.45, .168, 1], [.688, .16, 1], [.79, .166, 1], [.88, .16, .9],
    [.955, .173, .97], [1.045, .177, 1], [1.115, .159, .91], [1.17, .158, .94],
    [1.28, .167, 1], [1.39, .166, .98], [1.57, .155, 1],
    [1.68, .14, .94], [1.725, .148, 1], [1.79, .141, 1], [1.838, .111, .76],
    [1.881, .097, .75],
  ];
  const sides = 24;
  const geometry = surface(profile.length, sides, row => [0, 0, 0, profile[row][2]]);
  const position = geometry.getAttribute("position");
  const mesh = new Mesh(geometry, cotton);
  mesh.frustumCulled = false;
  body.add(mesh);
  const offsets = profile.map(([t, radius]) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = Math.PI * 2 * i / sides;
      const wrinkle = Math.sin(t * 16 + angle * 2) * Math.min(.004, radius * .1);
      return [Math.sin(angle) * (radius + wrinkle), Math.cos(angle) * radius];
    })
  );
  const direction = new Vector3();
  const normal = new Vector3();
  const cross = new Vector3();
  const center = new Vector3();
  const upper = new Vector3();
  const lower = new Vector3();
  function bend() {
    upper.subVectors(elbow, shoulder);
    lower.subVectors(wrist, elbow);
    cross.crossVectors(upper, lower).normalize();
    for (let row = 0; row < profile.length; row++) {
      const t = profile[row][0];
      const delta = Math.max(0, Math.min(1, (t - .69) / .62));
      const after = t > 1.31 ? t - 1 : .31 * delta * delta;
      center.copy(shoulder).addScaledVector(upper, t - after).addScaledVector(lower, after);
      direction.lerpVectors(upper, lower, delta).normalize();
      normal.crossVectors(cross, direction);
      for (let i = 0; i < sides; i++) {
        const [width, depth] = offsets[row][i];
        position.setXYZ(row * sides + i,
          center.x + width * cross.x + depth * normal.x,
          center.y + width * cross.y + depth * normal.y,
          center.z + width * cross.z + depth * normal.z);
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { elbow, wrist, bend };
}

function arm(body: Group, side: number, cotton: MeshStandardMaterial, rib: MeshStandardMaterial, skin: MeshStandardMaterial) {
  const { elbow, wrist, bend } = sleeve(body, side, cotton);
  const cuff = new Group();
  const hand = new Group();
  hand.scale.x = side;
  body.add(cuff, hand);
  const axis = new Vector3();
  attach(cuff, rib, shape([
    [-.127, .096, .096], [-.12, .11, .11], [-.1, .113, .113],
    [-.014, .106, .106], [0, .098, .098], [.004, .073, .073, 0, .68], [-.02, .06, .06, 0, .34],
    [-.04, .06, .06, 0, .31], [-.04, 0, 0, 0, .3],
  ]));
  const palm = shape([
    [-.089, .068, .062], [.002, .078, .062], [.065, .115, .065],
    [.134, .137, .064], [.207, .139, .056], [.24, .131, .048],
    [.255, .096, .03], [.265, 0, 0],
  ]);
  const thumb = new Group();
  thumb.position.set(-.077, .088, .009);
  hand.add(thumb);
  attach(hand, skin, palm);
  attach(thumb, skin, shape([
    [-.035, .026, .032], [0, .05, .044], [.083, .041, .04, .004],
    [.119, .037, .036, .017], [.176, .034, .033, .032], [.198, .024, .024, .036], [.206, 0, 0, .038],
  ], 16));
  const lengths = [.228, .254, .232, .173];
  const fingers = lengths.map((length, i) => {
    const digit = new Group();
    digit.position.set((i - 1.5) * .067, i === 3 ? .189 : .213, 0);
    const radius = i === 3 ? .031 : .036;
    attach(digit, skin, shape([
      [-.029, .022, .023], [0, radius, radius], [length * .23, radius, radius],
      [length * .48, radius * .95, radius * .88, .004],
      [length * .64, radius * .89, radius * .84, .008],
      [length - .033, radius * .85, radius * .85, .017],
      [length - .015, radius * .78, radius * .75, .022],
      [length - .004, radius * .46, radius * .48, .025], [length, 0, 0, .026],
    ], 14));
    hand.add(digit);
    return digit;
  });

  const palmsDown = new Quaternion().setFromEuler(new Euler(Math.PI / 2, -.4 * side, 0, "YXZ"));
  const grip = new Quaternion().setFromEuler(new Euler(-.06, -2.16 * side, -.82 * side, "YXZ"));
  return (time: number, wave: number, type: number, walk: number, reach: number, read: number) => {
    const hello = side === 1 ? wave : 0;
    const book = side === -1 ? reach : 0;
    const step = side * Math.sin(time * 6.5) * walk * (1 - read);
    const lift = Math.sin(hello * Math.PI);
    const sway = Math.sin(time * 10);
    const tap = Math.sin(time * 15 + side * 1.3);
    elbow.set(
      side * (.589 + .33 * hello + .118 * lift + .038 * type + .34 * book + .067 * read),
      -1.304 + .37 * hello + .086 * type + .336 * book + .055 * step * step - .045 * read,
      .012 + .21 * hello + .128 * type + .31 * book + .225 * step + .074 * read,
    );
    wrist.set(
      side * (.626 + (.364 + .095 * sway) * hello + .107 * lift - .26 * type + .408 * book - .22 * read),
      -1.828 + 1.555 * hello + (.51 + .014 * tap) * type + 1.07 * book + .089 * step * step + .63 * read,
      .147 + .188 * hello + .497 * lift + .378 * type + .643 * book + .387 * step + .317 * read,
    );
    bend();
    cuff.position.copy(wrist);
    cuff.quaternion.setFromUnitVectors(up, axis.subVectors(wrist, elbow).normalize());
    hand.position.copy(wrist);
    hand.rotation.set(
      2.92 - 2.92 * hello - 1.255 * type - 2.76 * book - step * .28,
      side * (1.23 - 1.23 * hello - 1.64 * type - 1.19 * book),
      (.19 * sway - .11) * hello + book * 1.35,
      "YXZ",
    );
    // Bring the free hand forward before curling it around the book cover.
    if (side === 1 && read > 0) {
      hand.quaternion.slerp(palmsDown, Math.min(1, read * 2));
      hand.quaternion.slerp(grip, Math.max(0, read * 2 - 1));
    } else if (read > 0) {
      hand.quaternion.slerp(grip, read);
    }
    thumb.rotation.z = .55 + .415 * hello + .145 * type;
    thumb.rotation.x = .46 - .34 * hello + .464 * book;
    fingers.forEach((digit, i) => {
      const strike = Math.max(0, Math.cos(time * 14 + i * 2 + side));
      digit.rotation.x = .53 - .49 * hello + (.2 * strike - .29) * type + .21 * book;
      digit.rotation.z = (1.5 - i) * (.039 + .142 * hello + .043 * type);
    });
  };
}

function leg(body: Group, side: number, denim: MeshStandardMaterial, cotton: MeshStandardMaterial) {
  const hip = new Group();
  hip.position.set(side * .211, -1.866, 0);
  const knee = new Group();
  knee.position.y = -.682;
  body.add(hip);
  hip.add(knee);
  attach(hip, denim, shape([
    [-.801, .02, .02], [-.786, .11, .125], [-.7, .158, .168],
    [-.44, .176, .18], [-.16, .2, .227], [.1, .195, .228],
  ]));
  attach(knee, denim, shape([
    [-.766, .134, .14], [-.704, .13, .13], [-.679, .148, .146],
    [-.643, .154, .15], [-.604, .132, .142], [-.29, .172, .171],
    [-.07, .164, .167], [.075, .157, .15], [.141, 0, 0],
  ]));
  attach(knee, cotton,
    shape([
      [-.922, 0, 0, .085], [-.918, .156, .295, .085],
      [-.871, .168, .299, .085], [-.853, .161, .286, .08, .79],
      [-.784, .146, .262, .064], [-.739, .134, .166], [-.71, .123, .124],
    ]),
    cord([[-.11, -.782, .179], [0, -.747, .166], [.11, -.782, .179]], .012),
    cord([[-.11, -.8, .218], [0, -.763, .203], [.11, -.8, .218]], .012),
  );
  return (time: number, walk: number) => {
    const step = time * 6.5;
    const swing = side * Math.sin(step);
    const bend = .512 * Math.max(0, side * Math.cos(step));
    hip.rotation.x = (swing * .471 - bend * .5) * walk;
    knee.rotation.x = bend * walk;
  };
}

export function createEngineer() {
  const body = new Group();
  const cotton = new MeshStandardMaterial({ color: 0xffeacc, vertexColors: true, roughness: .93 });
  const rib = new MeshStandardMaterial({ color: 0xe7cda8, vertexColors: true, roughness: 1 });
  const skin = new MeshStandardMaterial({ color: 0xe49260, vertexColors: true, roughness: .69 });
  const denim = new MeshStandardMaterial({ color: 0x21334b, roughness: .9 });
  sweater(body, cotton, rib, skin);
  attach(body, denim, oval(.411, .23, .236).translate(0, -1.882, 0));
  const arms = [-1, 1].map(side => arm(body, side, cotton, rib, skin));
  const legs = [-1, 1].map(side => leg(body, side, denim, cotton));
  const pose = (time: number, wave: number, type: number, walk: number, reach: number, read = 0) => {
    for (const animate of arms) animate(time, wave, type, walk, reach, read);
    for (const animate of legs) animate(time, walk);
  };
  pose(0, 0, 0, 0, 0);
  return { body, pose };
}
