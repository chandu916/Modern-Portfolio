import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh,
  MeshStandardMaterial, TorusGeometry, TubeGeometry, Vector3,
} from "three";

// Measures are in bind-space. Model one side and reflect its winding for the other.
const { PI, abs, cos, exp, max, min, pow, sin } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const ease = v => {
  const t = min(1, max(0, v));
  return t * t * (3 - 2 * t);
};
const between = (lo, hi, v) => ease((v - lo) / (hi - lo));
const bell = v => exp(-v * v);
const samples = (n, sample) => Array.from({length: n + 1}, (_, i) => sample(i / n));

// Shape-preserving cubic interpolation between tailoring measurements.
function profile(rows) {
  return (v, column) => {
    let i = 0;
    while (i < rows.length - 2 && v > rows[i + 1][0]) i++;
    const slope = j => (rows[j + 1][column] - rows[j][column]) / (rows[j + 1][0] - rows[j][0]);
    const tangent = j => {
      if (j === 0 || j === rows.length - 1) return slope(i);
      const a = slope(j - 1), b = slope(j);
      return a * b > 0 ? 2 * a * b / (a + b) : 0;
    };
    const width = rows[i + 1][0] - rows[i][0];
    const t = min(1, max(0, (v - rows[i][0]) / width));
    return mix(rows[i][column], rows[i + 1][column], ease(t)) +
      width * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
  };
}

// Parametric patches are shaded at vertices, including occlusion under the hem.
function patch(columns, rows, sample, reverse = false) {
  const positions = [], colors = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const [x, y, z, light = 1] = sample(i / columns, j / rows);
      positions.push(x, y, z);
      colors.push(light, light, light);
      if (!i || !j) continue;
      const d = j * (columns + 1) + i, a = d - columns - 2;
      if (reverse) indices.push(a, d - 1, a + 1, a + 1, d - 1, d);
      else indices.push(a, a + 1, d - 1, a + 1, d, d - 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function welt(points, width, closed = false) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)), closed);
  return new TubeGeometry(curve, points.length + 2, width, 5, closed);
}

// Distance below the crown datum, outer silhouette, center seam, half depth, sagittal shift.
const leg = profile([
  [3.46, .69, 0, .403, .000],
  [3.76, .757, 0, .438, -.014],
  [3.92, .764, 0, .447, -.026],
  [4.09, .76, 0, .443, -.026],
  [4.252, .75, 0, .403, -.008],
  [4.41, .742, .023, .37, .020],
  [4.81, .718, .081, .317, .048],
  [5.18, .716, .135, .29, .065],
  [5.46, .711, .159, .292, .075],
  [5.65, .713, .17, .28, .043],
  [5.95, .728, .189, .283, -.005],
  [6.19, .715, .218, .256, -.023],
  [6.6, .698, .258, .233, -.018],
  [6.78, .707, .266, .234, -.015],
  [6.93, .711, .273, .226, -.009],
  [7.06, .714, .28, .225, -.004],
]);

// At the yoke each leg is a half ellipse. The inner seam closes below the seat.
function trouser(u, d, over = 0, side = 1) {
  const span = PI / 2 * (1 + between(3.66, 4.252, d));
  const angle = u * span;
  const c = cos(angle), s = sin(angle);
  const radius = (leg(d, 1) - leg(d, 2)) / (1 - cos(span));
  const fore = max(0, s), rear = max(0, -s), out = max(0, c);
  // Tension folds across hip, knee and instep with shallow compression ridges behind.
  const fold = (line, scale) => {
    const t = (d - line) / scale;
    return bell(t) - .66 * bell(t + 1.22);
  };
  const crease =
    .023 * fore * fold(4.16 - .18 * c, .065) +
    .009 * fore * fold(4.37 + .1 * c, .075) +
    .019 * (fore + .55 * out) * fold(5.24 - side * .11 * c, .08) +
    .026 * rear * fold(5.38 + .145 * c, .075) +
    .032 * rear * fold(5.59 - .085 * c, .073) +
    .022 * (fore + .55 * out) * fold(5.7 + side * .127 * c, .07) +
    .014 * (out + rear) * fold(6.44 + side * .12 * s, .067) +
    .022 * fold(6.67 + side * .115 * c, .07) +
    .017 * fold(6.8 - .06 * c, .06);
  const hem = between(6.84, 6.88, d) - between(7, 7.04, d);
  const size = over + crease + .014 * hem - .034 * between(7.00, 7.06, d);
  const seam = 1 - between(.84, 1, abs(u)) * (1 - between(4.252, 4.34, d));
  const x = leg(d, 2) + radius * (c - cos(span)) + size * c * seam;
  const z = leg(d, 4) + s * (leg(d, 3) + size);
  const y = -d + between(6.52, 6.95, d) * (.032 * s + .018 * c * side);
  const shadow = .52 + .48 * between(3.76, 4.21, d);
  const fade = shadow * (1 + 3.1 * crease + .16 * hem + .12 * fore * bell((d - 4.8) / .45)
    - .36 * max(0, -c) ** 3 - .21 * bell((d - 6.858) / .026));
  return [x, y, z, fade];
}

function pants(add, side, m) {
  const at = (u, d, over) => trouser(u, d, over, side);
  const cloth = patch(40, 100, (u, v) => at(2 * u - 1, mix(3.46, 7.06, v)));
  // Share the normal at the stitched front and rear center lines.
  const normal = cloth.getAttribute("normal"), pos = cloth.getAttribute("position");
  for (let i = 0; i < pos.count; i += 41) {
    if (pos.getY(i) > -4.252) {
      for (const j of [i, i + 40]) {
        const v = new Vector3().fromBufferAttribute(normal, j);
        v.x *= between(4.05, 4.24, -pos.getY(i));
        v.normalize();
        normal.setXYZ(j, ...v);
      }
    } else {
      const v = new Vector3().fromBufferAttribute(normal, i)
        .add(new Vector3().fromBufferAttribute(normal, i + 40)).normalize();
      normal.setXYZ(i, ...v);
      normal.setXYZ(i + 40, ...v);
    }
  }
  add("Denim", cloth, m.indigo);
  add("Outseam", welt(samples(66, t => at(.005, mix(3.68, 6.87, t), .002)), .006), m.twist);
  add("Cuff", welt(samples(40, t => at(2 * t - 1, 6.904, .004)), .005), m.topstitch);

  // Set-in slant hand pockets and curved patch pockets on the seat.
  const slash = (v, delta) => at(.28 * pow(1 - v, 1.44) + .049, 3.72 + .45 * v + delta, .006);
  add("Pocket opening", welt(samples(16, t => slash(t, 0)), .014), m.ink);
  add("Pocket piping", welt(samples(16, t => slash(t, .022)), .007), m.topstitch);
  const back = (u, v, over = 0) => at(
    -.778 + .515 * u + .122 * v,
    3.864 + .402 * v - .04 * u - .066 * v * abs(2 * u - 1) ** 1.55,
    over + .011
  );
  add("Patch pocket", patch(18, 10, back), m.wash);
  add("Patch pocket rim", welt(samples(15, t => back(t, .03, .002)), .009), m.twist);
  for (const end of [0, 1]) {
    add("Pocket fell", welt(samples(12, t => back(end, t, .001)), .005), m.topstitch);
  }
  add("Pocket chevron", welt(samples(20, t => back(t, .96, .002)), .005), m.topstitch);
}


// The shoe last runs heel-to-toe, along local +Z. Its cross-section changes
// from a round padded heel to a low, broad toe box.
const last = profile([
  [-.387, .001, .013], [-.376, .088, .19], [-.34, .172, .352],
  [-.25, .231, .409], [-.12, .241, .388], [.036, .228, .368],
  [.21, .234, .331], [.39, .259, .249], [.55, .272, .188],
  [.686, .256, .175], [.819, .211, .133], [.88, .128, .095],
  [.907, .064, .056], [.914, .001, .012],
]);
const roll = z => .073 * between(.556, 1, z) + .035 * between(-.264, -.448, z);
const waist = z => -.024 * between(.346, .908, z);
const sPow = (v, p) => Math.sign(v) * pow(abs(v), p);
const quarter = (a, z, extra = 0) => {
  const c = max(.001, cos(a)), s = sin(a);
  const x = waist(z) + (last(z, 1) + extra) * sPow(s, .87);
  const y = .134 + roll(z) + (last(z, 2) + extra) * pow(c, .78);
  const value = 1 - .47 * bell(z / .283) * pow(c, 1.5) - .135 * bell((y - .164) / .043);
  return [x, y, z, value];
};

function sneaker(add, m) {
  // A beveled rubber outsole and two-stage midsole share a curved toe spring.
  function sole(rows) {
    const shell = patch(64, rows.length - 1, (u, v) => {
      const [height, over, scale, shade] = rows[Math.round(v * (rows.length - 1))];
      const a = u * 2 * PI, z = .2635 + .6505 * sin(a);
      const x = waist(z) + (abs(cos(a)) < 1e-5 ? 0 : Math.sign(cos(a)) *
        (last(z, 1) + over * pow(abs(cos(a)), .72)));
      return [x * scale, height + roll(z) * scale, .264 + (z - .264) * scale, shade];
    });
    const normal = shell.getAttribute("normal");
    for (let i = 0; i < normal.count; i += 65) {
      const v = new Vector3().fromBufferAttribute(normal, i)
        .add(new Vector3().fromBufferAttribute(normal, i + 64)).normalize();
      normal.setXYZ(i, ...v);
      normal.setXYZ(i + 64, ...v);
    }
    return shell;
  }
  add("Gum rubber", sole([
    [.072, .012, 1.018, .72], [.049, .025, 1.026, 1], [.015, .025, 1.026, 1],
    [.001, .019, 1.013, .92], [0, .002, .976, .83], [0, 0, 0, .74],
  ]), m.gum);
  add("Foxing", sole([
    [.166, -.007, .966, .72], [.168, .011, 1.008, .96], [.152, .024, 1.027, 1],
    [.085, .028, 1.031, 1], [.079, .025, 1.026, .82], [.068, .027, 1.03, 1],
    [.049, .026, 1.026, .9], [.044, .016, 1.013, .79],
  ]), m.ivory);
  add("Leather", patch(28, 46, (u, v) => {
    const z = .2635 - .6505 * cos(v * PI);
    return quarter((u - .5) * PI, z);
  }, true), m.leather);

  const cap = (u, v) => {
    const a = (u - .5) * PI;
    return quarter(a, mix(.757 - .244 * sin(a) ** 2, .913, sin(v * PI / 2)), .012);
  };
  add("Toe bumper", patch(24, 12, cap, true), m.stone);
  add("Bumper stitch", welt(samples(24, u => cap(u, .062)), .0044), m.ivory);
  const back = (u, v) => {
    const a = (u - .5) * PI;
    return quarter(a, mix(-.386, -.209 + .169 * sin(a) ** 2, 1 - cos(v * PI / 2)), .012);
  };
  add("Heel counter", patch(24, 12, back, true), m.stone);
  add("Heel stitch", welt(samples(24, t => back(t, .976)), .0046), m.ivory);

  // Perforations sit on the curved vamp between the eyelets and toe guard.
  for (const row of [0, 1]) {
    for (let i = -3; i <= 3; i++) {
      add("Vent", patch(9, 2, (u,v) => {
        const r = .001 + .01 * v;
        const a = .156 * i + sin(2 * PI * u) * r / .24;
        const z = .58 + row * .06 - .003 * i * i + cos(2 * PI * u) * r;
        return quarter(a, z, .006 + .002 * v);
      }, true), m.stone);
    }
  }

  // Soft tongue, contrasting heel tab, and collar roll.
  const tongue = (u, v) => {
    const [x, y, z, value] = quarter((u - .5) * 1.34, mix(.049, .529, v), .021);
    return [x, y + .123 * bell(v / .22), z, min(1, value * 1.21)];
  };
  add("Tongue", patch(14, 15, tongue, true), m.ivory);
  add("Tongue binding", welt(samples(12, u => tongue(u, .03)), .014), m.ivory);
  const heelTab = (u, v) => {
    const a = (u - .5) * 2.51;
    return quarter(a, mix(-.377, -.225 + .035 * sin(a) ** 2, v), .027);
  };
  add("Heel tab", patch(16, 10, heelTab, true), m.navy);
  const collar = samples(32, u => {
    const a = 2 * PI * u;
    return [.205 * cos(a), .472 + .059 * sin(a) ** 2 + .02 * sin(a), -.047 + .234 * sin(a)];
  });
  add("Ankle lining", patch(24, 4, (u, v) => {
    const a = 2 * PI * u;
    return [.151 * cos(a), .669 - v * .224, .003 + .151 * sin(a), .83];
  }), m.ink);
  add("Padded collar", welt(collar.slice(0, -1), .044, true), m.ivory);
  add("Heel pull", welt([[0,.388,-.361], [0,.48,-.352], [0,.563,-.318], [0,.507,-.288]], .027), m.gum);

  for (const s of [-1, 1]) {
    const saddle = (u, v) => {
      const a = mix(.58, 1.47, u);
      const start = -.078 + .195 * u;
      const end = .413 + .104 * u;
      return quarter(s * a, mix(start, end, v), .012);
    };
    add("Saddle", patch(10, 12, saddle, s > 0), m.stone);
    add("Saddle edge", welt(samples(10, u => saddle(u, .976)), .0044), m.ivory);
    // Curved contrast inlay between the heel counter and lace stay.
    add("Quarter accent", patch(5, 12, (u, v) => {
      const z = mix(-.28, .273, v);
      return quarter(s * mix(.775 + .18 * u, 1.25 + .138 * u, ease(v)), z, .024);
    }, s > 0), m.navy);
    const facing = (u,v) => quarter(s * mix(.433, .741, u), mix(.115, .492, v), .029);
    add("Lace stay", patch(6, 14, facing, s > 0), m.leather);
    add("Stay stitch", welt(samples(14, t => facing(.903, t)), .004), m.stone);
    for (let i = 0; i < 5; i++) {
      const z = .146 + .079 * i;
      const a = s * .568;
      const center = new Vector3(...quarter(a, z, .036).slice(0,3));
      const da = new Vector3(...quarter(a + .01, z, .036).slice(0,3)).sub(center);
      const dz = new Vector3(...quarter(a, z + .01, .036).slice(0,3)).sub(center);
      const n = dz.cross(da).normalize();
      const eyelet = new TorusGeometry(.019, .0045, 5, 10);
      eyelet.lookAt(n);
      eyelet.translate(...center);
      add("Eyelet", eyelet, m.gum);
      if (i === 4) break;
      add("Lace", welt(samples(13, t => {
        const crown = pow(sin(t * PI), .4);
        return quarter(s * mix(-.568, .568, t), z + .079 * t, .023 + crown * (.038 + s * .012));
      }), .0165), m.ivory);
    }
  }
}

export function addLower(rig) {
  const material = (name, color, roughness) =>
    new MeshStandardMaterial({ name, color, roughness, vertexColors: true });
  const m = {
    indigo: material("Midnight denim", 0x273449, .92),
    wash: material("Pocket denim", 0x29364a, .89),
    ink: material("Pocket lining", 0x101823, .98),
    twist: material("Indigo thread", 0x36465b, .88),
    topstitch: material("Denim piping", 0x47566b, .85),
    gum: material("Natural rubber", 0xb78151, .79),
    ivory: material("Shoe trim", 0xfff2d9, .81),
    leather: material("Nappa", 0xf7efdf, .59),
    stone: material("Stone suede", 0xd3c5b3, .94),
    navy: material("Marine suede", 0x28354b, .83),
  };
  for (const side of [1, -1]) {
    const suffix = side > 0 ? "L" : "R";
    function weights(x, y) {
      const thigh = "thigh" + suffix, shin = "shin" + suffix;
      if (-y < 4.56) {
        const t = between(3.73, 4.39, -y) * between(0, .12, abs(x));
        return [["hips", 1 - t], [thigh, t]];
      }
      const bend = between(5.142, 5.745, -y);
      return [[thigh, 1 - bend], [shin, bend]];
    }
    function footWeights(x, y, z) {
      const toe = between(.38, .65, z);
      return [["foot" + suffix, 1 - toe], ["toe" + suffix, toe]];
    }
    function place(parent, name, geometry, material, skin) {
      if (!geometry.hasAttribute("color")) {
        const rgb = new Float32Array(geometry.attributes.position.count * 3).fill(1);
        geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
      }
      const mesh = new Mesh(geometry, material);
      mesh.name = name + " " + suffix;
      mesh.userData.weights = skin;
      mesh.scale.x = side;
      parent.add(mesh);
      return mesh;
    }
    pants((name, geometry, material) => {
      const part = place(rig.hips, name, geometry, material, weights);
      part.position.copy(rig.hips.worldToLocal(new Vector3()));
    }, side, m);
    const foot = rig["foot" + suffix];
    sneaker((name, geometry, material) => {
      const part = place(foot, name, geometry, material, footWeights);
      part.position.y = -.47;
      part.rotation.y = .126 * side;
    }, m);
  }
}



