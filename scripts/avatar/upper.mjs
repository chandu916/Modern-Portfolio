import {
  Bone, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh,
  MeshStandardMaterial, TorusGeometry, TubeGeometry, Vector3,
} from 'three';

const TAU = 2 * Math.PI;
const { sin, cos, abs, pow, exp } = Math;
const V = (x, y, z) => new Vector3(x, y, z);
const saturate = x => Math.min(1, Math.max(0, x));
const ease = x => saturate(x) ** 2 * (3 - 2 * saturate(x));
const bell = x => exp(-x * x);
const blend = (a, b, amount) => [[a, 1 - amount], [b, amount]];

function finish(name, color, roughness = .91, metalness = 0) {
  const material = new MeshStandardMaterial({ color, roughness, metalness, vertexColors: true });
  material.name = name;
  return material;
}

const fleece = finish('Vanilla fleece', 0xffebc7);
const binding = finish('Ribbed cotton', 0xf4deb9);
const piping = finish('Cotton thread', 0xfce9c9);
const cord = finish('Braided tie', 0xffeed3);
const hardware = finish('Brushed brass', 0xc19a6c, .36, .48);
const lining = finish('Aubergine jersey', 0x422232);
const skin = finish('Skin • hands and neck', 0xbb7047, .7);
const nail = finish('Fingernails', 0xcf8867, .52);

// Sample a cross-section using height, then any number of radii or offsets.
function profile(rows, value) {
  let k = 1;
  while (k < rows.length - 1 && value > rows[k][0]) ++k;
  const a = rows[k-1], b = rows[k];
  const prev = rows[k-2] || a, next = rows[k+1] || b;
  const dx = b[0] - a[0];
  const t = saturate((value-a[0])/dx);
  return a.slice(1).map((v, j) => {
    const i = j+1;
    const left = (b[i]-prev[i])*dx/(b[0]-prev[0]);
    const right = (next[i]-a[i])*dx/(next[0]-a[0]);
    return v+(b[i]-v)*ease(t)+t*(1-t)*((1-t)*left-t*right);
  });
}

// The first coordinate circles the garment, the second runs down it.
// Intensity is baked only into creases and permanently covered cloth.
function grid(width, height, point, open = false) {
  const pos = [], rgb = [], index = [];
  const count = width + Number(open);
  for (let j = 0; j <= height; j++) {
    for (let i = 0; i < count; i++) {
      const [x, y, z, tone = 1] = point(i/width, j/height, i, j);
      pos.push(x, y, z);
      rgb.push(tone, tone, tone);
      if (j === 0 || i === width) continue;
      const p = j * count + i, q = j * count + (i+1) % count;
      index.push(p-count, p, q-count, q-count, p, q);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function tube(points, radius, steps = 32, sides = 8, loop = false) {
  const path = new CatmullRomCurve3(points.map(([x,y,z]) => V(x,y,z)), loop);
  return new TubeGeometry(path, steps, radius, sides, loop);
}

function samples(fn, n) {
  return Array.from({length:n+1}, (_, i) => fn(i/n));
}

function attach(rig, bone, label, geometry, material, weights) {
  const parent = rig[bone];
  const xyz = parent.getWorldPosition(new Vector3());
  geometry.translate(-xyz.x, -xyz.y, -xyz.z);
  if (!geometry.hasAttribute('color')) {
    const ones = new Float32Array(geometry.attributes.position.count*3).fill(1);
    geometry.setAttribute('color', new Float32BufferAttribute(ones, 3));
  }
  const mesh = new Mesh(geometry, material);
  mesh.name = label;
  if (weights) mesh.userData.weights = weights;
  parent.add(mesh);
}

const trunk = [
  [1.03, .35, .34], [1.1, .64, .392], [1.17, .827, .423],
  [1.265, .943, .46], [1.39, 1.015, .49], [1.63, .977, .525],
  [1.87, .908, .541], [2.16, .877, .54], [2.6, .847, .522],
  [2.94, .852, .531], [3.265, .898, .555], [3.42, .923, .566],
  [3.515, .898, .552], [3.578, .815, .481], [3.59, .78, .45],
];

function torsoWeight(x, y) {
  return y > -2.68
    ? blend('chest', 'spine', ease((-y-1.94)/.74))
    : blend('spine', 'hips', ease((-y-2.85)/.8));
}

function torsoPoint(a, t) {
  const [rx, rz] = profile(trunk,t);
  const x = sin(a), z = cos(a);
  const ax = abs(x), side = pow(ax, 4);
  const sag = .022*cos(3*a+.4) + .015*sin(5*a);
  const hip = t-3.18 - .19*(1-ax) - .07*x + .05*sin(a*6);
  const underarm = ax-.96+.36*(t-1.72);
  const drape = .026*bell(hip/.111) - .02*bell((hip+.096)/.072)
    + .025*bell((hip+.23)/.12) - .017*bell((hip+.32)/.086)
    + (.027*bell((underarm+.07)/.09) - .021*bell(underarm/.047))*bell((t-1.94)/.46)
    + .018*sin(a*8+.81*t)*bell((t-2.6)/.72)
    + (.035*sin(5*a+1.26*t)+.017*sin(10*a-.43*t))*side
    + .011*sin(a*13+2*t)*bell((t-1.35)/.29);
  const occlusion = 1 - .27*pow(ax,9)*bell((t-2.1)/.8) - .29*bell((t-1.18+.2*ax-.24*pow(z,4))/.21)
    - .17*bell((t-3.574)/.027) + Math.min(0, drape)*3;
  return [
    x*(rx+drape),
    -t+sag*ease((t-2.5)/.9)-.318*pow(Math.max(0,z),4)*ease((1.727-t)/.685),
    z*(rz+drape)+.013*bell((t-2.9)/.44),
    occlusion,
  ];
}

function torso(rig) {
  const add = (name, geo, mat = fleece) => attach(rig, 'chest', name, geo, mat, torsoWeight);
  add('Sweatshirt', grid(96, 63, (u,v) => torsoPoint(TAU*u, 1.03 + 2.56*v)));
  for (const sign of [-1,1]) {
    const seam = samples(v => torsoPoint(sign*(.692+.449*v), 1.128+.87*v), 24);
    add('Raglan seam', tube(seam, .009, 24, 6), binding);
    const rear = samples(v => torsoPoint(sign*(2.43-.411*v), 1.128+.88*v), 24);
    add('Shoulder seam', tube(rear, .009, 24, 6), binding);
  }

  const band = [
    [3.502,.775,.441,.66], [3.544,.831,.497,.79], [3.569,.853,.512,.94],
    [3.619,.857,.514,1], [3.721,.856,.51,1], [3.762,.852,.506,.98],
    [3.779,.841,.498,.95], [3.782,.797,.47,.84], [3.75,.646,.352,.7],
  ];
  add('Rib knit • waist', grid(264, band.length-1, (u,v,i,j) => {
    const [h,rx,rz,shade] = band[j], a = TAU*u;
    const rib = (i%2)*.0032;
    return [
      (rx+rib)*sin(a), -h + (.022*cos(3*a+.4) + .015*sin(5*a))*(1-.6*v),
      (rz+rib)*cos(a), shade*(i%2?.999:.913),
    ];
  }), binding);

  // Curved kangaroo-pouch pattern, traced against the radial front panel.
  const edge = [[0,.358], [.046,.412], [.146,.427], [.626,.694], [.69,.712], [.96,.712], [1,.677]];
  function pouch(u,v) {
    const s = 2*u-1;
    const [w] = profile(edge,v);
    const t = 2.538 + v*.996 - s*s*.036*(1-v);
    const a = Math.asin(s*w/profile(trunk,t)[0]);
    const [x,y,z] = torsoPoint(a,t);
    const roll = sin(v*Math.PI);
    const lip = bell((abs(s)-.986)/.087) * bell((v-.39)/.28);
    const bias = .008*cos(s*12+3*v);
    return [
      x, y, z + .01 + .056*roll*(1-.45*s*s)+ .031*lip + bias*roll,
      .99 - .065*bell((abs(s)-.88)/.056),
    ];
  }
  add('Patch pocket',grid(36,26,pouch,true));
  for(const side of [0,1]) {
    add('Pouch binding',tube(samples(v => pouch(side,v), 35),.015,36),binding);
    add('Pouch welt',tube(samples(v => pouch(side ? .974 : .026, v*.68), 17),.0053,18,6),piping);
    // Give each opening a real inner return so the side view has no gap.
    add('Pocket facing',grid(6,26,(u,v) => {
      const [x,y,z] = pouch(side,v);
      const depth = side ? u : 1-u;
      return [x,y,z-.107*depth,1-.58*depth];
    },true),binding);
  }
  add('Pouch topstitch',tube(samples(u => pouch(u,0), 32),.011),binding);
}

// A continuous hood cross-section. The inner edge rolls out, drapes across
// the shoulders, and gathers low at the back with a small centre seam.
const hood = [
  // radius, front, side, back, occlusion
  [.31, 1.391, 1.20, 1.06, .54], [.377, 1.351, 1.034, .923, .57],
  [.417, 1.335, .963, .816, .68], [.432, 1.334, .944, .778, .69],
  [.451, 1.308, .899, .749, .63], [.473, 1.295, .856, .695, .7],
  [.498, 1.278, .838, .666, .79], [.526, 1.266, .825, .642, .9],
  [.553, 1.259, .824, .637, .99], [.581, 1.262, .833, .649, 1],
  [.605, 1.274, .852, .674, 1], [.63, 1.292, .876, .723, 1],
  [.655, 1.322, .912, .789, 1], [.677, 1.358, .949, .855, 1],
  [.687, 1.394, .974, .928, .99], [.691, 1.425, .993, .999, .96],
  [.688, 1.452, 1.011, 1.041, .92], [.681, 1.483, 1.036, 1.068, .83],
  [.672, 1.505, 1.057, 1.086, .76], [.676, 1.528, 1.064, 1.113, .85],
  [.694, 1.554, 1.078, 1.164, .93], [.703, 1.575, 1.109, 1.232, .96],
  [.711, 1.596, 1.127, 1.342, .98], [.704, 1.612, 1.151, 1.455, .95],
  [.689, 1.621, 1.165, 1.534, .9], [.653, 1.612, 1.19, 1.586, .84],
  [.612, 1.597, 1.232, 1.613, .77], [.551, 1.56, 1.274, 1.595, .69],
  [.482, 1.496, 1.292, 1.527, .62], [.37, 1.414, 1.273, 1.425, .6],
  [.31, 1.391, 1.2, 1.06, .54],
];

function hoodPoint(a, j) {
  const [r,front,side,back,shade] = hood[j];
  const x = sin(a), z = cos(a);
  const ahead = Math.max(0,z), behind = Math.max(0,-z);
  const notch = pow(ahead, 13) * (.126 - .36 * Math.sqrt(x*x+.002));
  const fold = (.014*cos(a*7+.17*j) + .013*sin(4*a-j*.084))*pow(abs(x),2)
    + .017*sin(5*a+.13*j)*behind
    - .008*bell((x+.028)/.071)*behind;
  const h = side+(front-side)*pow(ahead,1.52)+(back-side)*pow(behind, 2.3);
  const drop = .332*pow(behind,4)*ease((j-13)/13);
  return [
    x*(r+fold)*(1-.28*drop),
    -h - notch - drop + fold + .025*x,
    -.027 + z*(r*(1.035-.131*ahead) + fold) + .013*ahead*pow(x,2),
    shade + Math.min(0,fold*2),
  ];
}

function neckline(rig) {
  const add = (name, geo, mat) => attach(rig, 'chest', name, geo, mat);
  const neck = [
    [.302,.302,.302,-.055,.58], [.486,.341,.328,-.054,.57],
    [.642,.329,.313,-.046,.65], [.743,.317,.308,-.04,.75],
    [.848,.313,.303,-.036,.85], [.92,.316,.308,-.038,.89],
    [1.01,.344,.316,-.033,.87], [1.123,.385,.356,-.018,.84],
    [1.219,.416,.367,-.018,.76],
  ];
  attach(rig,'neck','Neck',grid(48,neck.length-1,(u,v,i,j)=>{
    const [h,rx,rz,z,shade] = neck[j];
    const a = u*TAU;
    const tendon = bell((abs(sin(a))-.76+.46*v)/.14)*.012;
    return [
      (rx+tendon)*sin(a), -h,
      z+(rz+tendon)*cos(a), shade,
    ];
  }), skin, (x,y) => y < -.95
    ? blend('neck','chest',ease((-y-.95)/.18))
    : blend('head','neck',ease((-y-.42)/.285)));

  // A glimpse of the plum undershirt inside the cream collar.
  const collar = [
    [.294, 1.04], [.338,.974], [.363,.962], [.379,.978], [.42,1.04],
    [.486,1.095], [.523,1.166], [.516,1.278], [.471,1.372],
  ];
  add('Undershirt', grid(64,collar.length-1,(u,v,i,j)=>{
    const [r,h] = collar[j];
    const a = u*TAU, z = cos(a);
    return [r*sin(a), -h-.173*pow(Math.max(0,z),4), r*z-.021, j===3?1.12:.84];
  }),lining);
  add('Folded hood', grid(112,hood.length-1,(u,v,i,j)=>hoodPoint(TAU*u,j)),fleece);
  add('Hood piping',tube(samples(u=>hoodPoint(TAU*u, 10),100).slice(0,-1),.006,112,6,true),piping);
  add('Hood centre seam',tube(samples(v=>hoodPoint(Math.PI, Math.round(5+21*v)),21),.008,32,6),binding);

  for (const s of [-1,1]) {
    const a = s*.269;
    const [x,y,z] = hoodPoint(a,14);
    const axis = V(.25*s,.25,1).normalize();
    const eye = new TorusGeometry(.033,.008,8,24);
    eye.rotateX(-.25).rotateY(.25*s).translate(x,y,z+.004);
    add('Eyelet',eye,hardware);
    const end = -2.389+.077*s;
    const anchor = V(x,y,z);
    const tipX = x*1.11 + .022;
    const path = [
      anchor.clone().addScaledVector(axis,-.027).toArray(),
      anchor.clone().addScaledVector(axis,.037).toArray(),
      [x+.014*s, y-.056, z+.051],
      [x+.025*s, y-.165, z+.055],
      [x+.047*s, y-.321,z+.018],
      [tipX+.009*s,end+.187,.58],
      [tipX,end+.032,.59],
      [tipX,end-.012,.592],
    ];
    add('Drawstring',tube(path,.022,38,12),cord);
    const aglet = [
      [.002,.021], [0,.025], [.005,.026], [.015,.026], [.017,.023],
      [.02,.023], [.023,.025], [.085,.025], [.089,.022], [.089,.002],
    ];
    add('Brass aglet',grid(20,aglet.length-1,(u,v,i,j)=>{
      const [h,r]=aglet[j], a=TAU*u;
      return [tipX+sin(a)*r,end-h,.591+cos(a)*r+h*.073];
    }),hardware);
  }
}

// Radius and centreline at each distance below the top of the head.
// Folds near the elbow, top arm and cuff wrap obliquely around the sleeve.
const sleeve = [
  [1.159,.012,.01,.81,.006], [1.18,.142,.148,.845,.006],
  [1.221,.203,.22,.869,.008], [1.29,.251,.296,.894,.01],
  [1.44,.316,.353,.935,.016], [1.65,.32,.355,.981,.011],
  [1.875,.309,.316,1.035,.006], [2.099,.289,.298,1.08,-.006],
  [2.308,.282,.283,1.11,-.018], [2.485,.29,.292,1.14,-.025],
  [2.7,.284,.292,1.162,.009], [2.925,.261,.273,1.181,.071],
  [3.135,.244,.251,1.197,.107], [3.227,.257,.249,1.206,.119],
  [3.291,.237,.235,1.213,.133], [3.351,.157,.159,1.219,.152],
];
function arm(rig,s,side) {
  const shoulder = 'shoulder'+side, upper = 'upperArm'+side, elbow = 'forearm'+side;
  function blendArm(x,y,z) {
    if (y > -1.92) {
      const w = ease((s*x-.69)*1.68+(-y-1.37)*1.99);
      return blend(shoulder,upper,w);
    }
    return blend(upper,elbow,ease((-y-2.185+.13*z)/.597));
  }
  function armPoint(a,t) {
    const [rx,rz,x,z] = profile(sleeve,t);
    const ca = cos(a), sa = sin(a);
    const phase = t+.024*s*sin(3*a)+.009*cos(6*a+9*t);
    const crumple = phase-2.42+.094*s*sa;
    const scrunch = phase-3.111-.069*s*sa;
    const fold = .014*cos(a*5+1.4*t) * ease((t-1.34)/.56)
      + .012*sin(a*3-t*3)*bell((t-1.99)/.53)
      + .027*bell((crumple+.041*ca)/.081)-.021*bell((crumple-.082*ca-.093)/.059)
      + .025*bell((crumple-.12*ca-.17)/.097)
      + .018*bell((crumple+.161)/.065) - .019*bell((crumple+.1)/.044)
      + .021*bell((scrunch+.083)/.093) - .016*bell(scrunch/.052)
      + .014*bell((scrunch-.119)/.081);
    const shade = 1 - .193*pow(Math.max(0,-sa*s),3)
      - .18*bell((t-3.334)/.022) - Math.max(0,-fold)*3;
    return [s*x+(rx+fold)*sa, -t+.033*ca*ease((t-2.55)/.52),
      z+(rz+fold)*ca, shade];
  }
  attach(rig,upper,'Sleeve '+side,
    grid(44,66,(u,v)=>armPoint(u*TAU,1.159+(3.351-1.159)*v)),fleece,blendArm);
  const ribs = [
    [3.274,.164,.7],[3.321,.192,.79],[3.334,.194,.92],[3.355,.192,1],
    [3.485,.178,1],[3.502,.173,.98],[3.509,.158,.93],
    [3.509,.136,.8],[3.483,.105,.56],[3.469,.047,.48],
  ];
  attach(rig,elbow,'Rib knit • cuff '+side,grid(116,ribs.length-1,(u,v,i,j)=>{
    const [h,r,lit] = ribs[j], a = TAU*u;
    const rib = i%2===0 ? .0028 : 0;
    return [
      s*(1.23+(h-3.47)*.086)+sin(a)*(r+rib),
      -h+.031*cos(a),
      .17+(h-3.47)*.196+cos(a)*(r+rib),
      lit*(i%2===0?1:.896),
    ];
  }),binding);
}

function hand(rig, s, side) {
  const wrist = 'hand'+side;
  // Neutral grip. The thumb axis runs towards the front of the body with
  // the palm slightly turned backwards, keeping the fingertips relaxed.
  function point(depth, out, thumb) {
    return V(s*(1.23+out*.969-thumb*.247),
      -3.47-depth,.17+thumb*.969+out*.247+depth*.077);
  }
  function joint(name,parent,p) {
    const key = name+side;
    const bone = new Bone();
    bone.name = key;
    bone.position.copy(rig[parent].worldToLocal(p.clone()));
    rig[parent].add(bone);
    rig[key] = bone;
    return key;
  }
  const palm = [
    [-.11,.099,.114,.006,0], [0,.094,.123,.004,0],
    [.076,.086,.124,.002,.006], [.134,.091,.151,0,.009],
    [.199,.104,.18,-.013,.014], [.248,.097,.198,-.014,.01],
    [.309,.096,.204,-.006,0], [.351,.088,.206,.002,-.004],
    [.39,.076,.194,.005,0], [.418,.053,.159,.009,.017], [.445,.006,.103,.006,.014],
  ];
  const wristSkin = (x,y) => blend('forearm'+side,wrist,ease((-y-3.365)/.209));
  attach(rig,wrist,'Palm '+side,grid(32,23,(u,v)=>{
    const a = u*TAU;
    const d = -.11+.555*v;
    const [depth,width,o,w] = profile(palm,d);
    const knuckle = .006*ease((d-.168)/.16)*cos(cos(a)*12.5-3);
    const ca = cos(a);
    const scale = Math.sign(ca)*pow(abs(ca),.88);
    const thickness = s*Math.sign(sin(a))*pow(abs(sin(a)),.90)*(depth+knuckle);
    const p = point(d+.037*scale*ease((d-.25)/.19),thickness+o,width*scale+w);
    return [...p.toArray(),.97+.029*sin(a)*s];
  }),skin,wristSkin);

  function finger(name,points,radius) {
    const thumb = name === 'thumb';
    const joints = points.map(values => point(...values));
    const base = joint(name+1,wrist,joints[0]);
    const mid = joint(name+2,base,joints[1]);
    const tip = joint(name+3,mid,joints[2]);
    const sections = [
      [-.3,.49],[-.05,1],[.45,.942],[.82,.898],[.99,.932],[1.23,.88],
      [1.77,.823],[2.02,.845],[2.16,.796],[2.48,.813],[2.63,.756],
      [2.81,.61],[2.936,.391],[3,.013],
    ];
    const c = new CatmullRomCurve3(joints,false,'catmullrom',.51);
    function frame(t) {
      const dir = c.getTangent(t);
      const normal = thumb ? V(s*.34,0,.94) : V(s*.969,0,.247);
      const along = dir.clone().cross(normal).multiplyScalar(s).normalize();
      const outside = along.clone().cross(dir).multiplyScalar(s).normalize();
      return {along,outside};
    }
    function weight(x,y,z) {
      const p = V(x,y,z);
      const distance = k => {
        const tangent = c.getTangent(k/3);
        return p.clone().sub(joints[k]).dot(tangent);
      };
      if(distance(0)<.043) return blend(wrist,base,ease((distance(0)+.047)/.09));
      if(distance(1)<.046) return blend(base,mid,ease((distance(1)+.046)/.092));
      return blend(mid,tip,ease((distance(2)+.046)/.092));
    }
    function fingerPoint(a,k,offset=0) {
      const t = Math.max(0,k/3);
      const {along,outside} = frame(t);
      const p = c.getPoint(t);
      if(k<0) p.addScaledVector(c.getTangent(0), k*joints[1].distanceTo(joints[0]));
      const [r] = profile(sections,k);
      const size = offset + radius*r*(thumb?1+.345*bell((k-.36)/.56):1);
      p.addScaledVector(along,size*cos(a)*.98).addScaledVector(outside,s*size*sin(a));
      return [...p.toArray(),.98 + s*.02*sin(a)];
    }
    const digit = grid(22,29,(u,v)=>fingerPoint(TAU*u, 3.3*v-.3));
    attach(rig,base,name+' '+side,digit,skin,weight);
    // Conform each nail to its distal phalanx, including the curved tip.
    const nailGeo = grid(10,12,(u,v)=>{
      const arch = sin(Math.PI*v);
      const a = s*Math.PI*.5+(u-.5)*1.72*(.618+.382*pow(arch,.46));
      const k = 2.06+.697*v;
      const edge = sin(Math.PI*u)*arch;
      return fingerPoint(a,k,.0008+.0018*edge);
    },true);
    attach(rig,tip,'Nail '+name+' '+side,nailGeo,nail);
  }

  finger('thumb',[
    [.167,-.018,.103],[.279,-.065,.193],[.394,-.094,.237],[.506,-.147,.241],
  ],.067);
  const names = ['index','middle','ring','pinky'];
  const lengths = [.371,.399,.37,.296];
  const starts = [.412,.406,.391,.352];
  const radii = [.055,.055,.052,.046];
  names.forEach((name,i)=>{
    const t = starts[i], length = lengths[i];
    const z = [.143,.041,-.061,-.153][i];
    const splay = [.023,.005,-.012,-.029][i];
    const curl = [.126,.157,.18,.175][i];
    finger(name,[
      [t,0,z],[t+length*.448,-.012,z+splay*.52],
      [t+length*.746,-curl*.472,z+splay*.801],
      [t+length*(.943-i*.051),-curl,z+splay],
    ],radii[i]);
  });
}

export function addUpper(rig) {
  torso(rig);
  neckline(rig);
  for(const s of [-1,1]) {
    const side = s===1?'L':'R';
    arm(rig,s,side);
    hand(rig,s,side);
  }
}
