import { BufferGeometry, Float32BufferAttribute, DoubleSide } from 'three';
import sharp from 'sharp';
import { PI, TAU, V, smooth, sat, lerp, gauss, generator, tint, color, patch, add } from './sculpt.mjs';
import { surface, faceZ } from './face.mjs';

// Fine fibers in the dense undercoat. The height field wraps on both axes,
// so each region of the face can use the same tile with a different grain.
async function fiberMaps() {
  const side = 512;
  const rng = generator(8326);
  const layer = new Float32Array(side * side);
  const albedo = Buffer.alloc(side * side * 3);
  const normal = Buffer.alloc(side * side * 3);
  const idx = (x, y) => (x & (side-1)) + (y & (side-1))*side;
  for (let n = 0; n < 4600; n++) {
    const x0 = rng() * side, y0 = rng() * side;
    const span = 30 + 103 * rng(), skew = .25 * (rng() - .5);
    const tone = .14 + .86 * rng() ** 2;
    const freq = .035 + .039 * rng(), shift = TAU * rng();
    const width = .63 + rng() * 1.06;
    for (let j = 0; j < span; j++) {
      const y = Math.floor(y0 + j);
      const x = x0 + j * skew + 2.9 * Math.sin(j * freq + shift)
        + 3.7 * Math.sin((y * 9 + 3 * x0) * TAU / side);
      const a = Math.sin(PI * j / span);
      for (let i = Math.floor(x) - 2; i <= x + 2; i++) {
        const k = idx(i, y);
        layer[k] = lerp(layer[k], tone, a * gauss((i - x) / width));
      }
    }
  }
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const t = idx(x, y);
    const h = V(2 * (layer[idx(x-1,y)] - layer[idx(x+1,y)]),
      2 * (layer[idx(x,y-1)] - layer[idx(x,y+1)]), 1).normalize();
    const grain = 108 + Math.min(147, 203 * layer[t]);
    for (let i = 0; i < 3; i++) {
      albedo[3*t+i] = grain;
      normal[3*t+i] = Math.round(127.5 * (1 + h.getComponent(i)));
    }
  }
  const png = source => sharp(source, { raw: { width: side, height: side, channels: 3 } }).png().toBuffer();
  return { color: await png(albedo), normal: await png(normal), normalScale: .51 };
}

const felt = tint('Beard undercoat', .81);
felt.userData.maps = await fiberMaps();
const strands = tint('Facial hair', .70);
strands.side = DoubleSide;

// Evaluate the patch and lay out the grain in the same coordinates.
function coat(head, columns, rows, at, flip = false) {
  const tex = [];
  const mesh = patch(head, felt, columns, rows, (u,v) => {
    const [p, c, s, t] = at(u,v);
    tex.push(s,t);
    return [p.x, p.y, p.z, c];
  }, flip);
  mesh.geometry.setAttribute('uv', new Float32BufferAttribute(tex, 2));
}

// A single batch of tapered ribbons with a curved silhouette and soft
// normals. Follow the surface normal instead of facing the viewer.
function fibers(head) {
  const pos = [], rgb = [], indices = [], normals = [];
  function draw(sample, axis, radius, shade, steps = 6) {
    const points = Array.from({length: steps+1}, (_, i) => sample(i/steps));
    const start = pos.length/3;
    for(let i=0;i<=steps;i++){
      const t = i/steps;
      const tangent = points[Math.min(i+1,steps)].clone().sub(points[Math.max(i-1,0)]).normalize();
      const across = tangent.clone().cross(axis).normalize();
      const up = across.clone().cross(tangent).normalize();
      const width = radius * (.019 + .981 * Math.sin(PI*(.19 + .81*t)) ** .68);
      const c = shade.clone().multiplyScalar(.63 + .45*Math.sin(t*PI));
      for(const s of [-1,1]){
        pos.push(...points[i].clone().addScaledVector(across, width*s).toArray());
        normals.push(...up.clone().addScaledVector(across, .47*s).normalize().toArray());
        rgb.push(c.r,c.g,c.b);
      }
      const j = start + 2*i;
      if(i<steps) indices.push(j,j+1,j+2, j+2,j+1,j+3);
    }
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos,3));
    g.setAttribute('normal', new Float32BufferAttribute(normals,3));
    g.setAttribute('color', new Float32BufferAttribute(rgb,3));
    g.setIndex(indices);
    add(head,g,strands);
  }
  return {draw,finish};
}

const ebony = color('#150e10'), umber = color('#462a21'), light = color('#875644');
const growth = color('#bb6944'), soot = color('#140e12');
const forward = V(0,0,1);

function jaw(head, draw, random) {
  // The goatee peaks immediately under the lower lip, thinning on both
  // sides before meeting the denser growth along each cheek.
  const border = t => {
    const a = Math.abs(t);
    const cheek = -.555 + .012*gauss(t/.188) + .106*smooth(.264,.75,a) + .028*gauss((a-.694)/.102)
      + .041*smooth(.912,1.233,a) + .366*smooth(1.015,1.331,a);
    const neck = -.522 - .181*smooth(1.26,1.99,a) - .064*smooth(1.8,PI,a);
    return lerp(cheek,neck,smooth(1.331,1.55,a)) + .0011*Math.sin(11*t) + .0008*Math.sin(32*t+.8);
  };
  const point = (t,v) => {
    const a = Math.abs(t), y = lerp(-.803,border(t),v);
    // A narrow sideburn runs just forward of the ear, broadening
    // softly towards the lower cheek.
    const angle = t - Math.sign(t)*.13*smooth(1.11,1.51,a)*smooth(-.501,-.205,y);
    const [x,,z] = surface(angle,y);
    const curl = t + .029*Math.sin(8*v+6*t);
    const relief = .004*Math.cos(42*curl) + .002*Math.sin(118*curl + 7*v);
    const chin = smooth(-.62,-.80,y);
    const d = .0011 + smooth(1.018,.638,v)*(.023 + .009*gauss((a-.65)/.6) + relief)
      * (1-.91*smooth(1.08,1.28,a)*smooth(.52,.79,v));
    const r = d*smooth(-.803,-.743,y);
    return V(x+r*Math.sin(t), y-.044*chin-.019*chin*smooth(-.732,-.803,y), z+r*Math.cos(t));
  };
  coat(head,246,43,(u,v)=>{
    const t = (2*u-1)*PI, a = Math.abs(t);
    const p = point(t,v);
    const wave = t + .023*Math.sin(10*v+4*t);
    const mottling = .44 + .36*gauss((a-.41)/.34) + .25*Math.cos(25*wave+v) + .19*Math.sin(59*wave);
    const c = umber.clone().lerp(ebony,.50-.21*Math.sin(22*wave));
    const sparse = .78*gauss((a-.449)/.241,(v-.726)/.231) + .57*gauss((a-.281)/.213,(v-.442)/.13);
    const edge = smooth(.657,.994,v+.047*Math.sin(76*t));
    const join = gauss((a-.695)/.092);
    const center = gauss(a/.256);
    c.lerp(growth,sat((sparse*mottling+edge*(.46+.51*mottling))*(1-.862*join-.56*center)));
    c.multiplyScalar(1+.35*sparse+.98*smooth(.805,1,v)*(1-.88*join-.59*center));
    const arc = lerp(t,Math.sin(t)*.83,.68*smooth(1.52,.52,a));
    return [p, c, arc*2.25 + .029*Math.sin(v*7+5*t), -p.y*4.56];
  });
  for(const s of [-1,1]) for(let i=0;i<1315;i++) {
    const a = .001 + 1.32*random();
    const v = i<850 ? .063+.91*random() : .79 + .295*random()*(1-.16*smooth(1,1.29,a));
    const span = Math.min(v-.012, (.028+.056*random())/(.803+border(a)));
    const tilt = (.082*random()-.042);
    const phase = TAU*random(), curve = .027*random(), height = .005 + .011*random();
    const n = V(s*Math.sin(a),-.53*smooth(.62,0,v),Math.cos(a)).normalize();
    const tone = ebony.clone().lerp(umber,.86*random()**1.8).lerp(light,.61*random()**7);
    draw(t=>{
      const theta = s*(a + (t*tilt + curve*Math.sin(phase+5*t) - .032*Math.sin(3*a)*t) * (1-.86*smooth(1.14,1.32,a)));
      const p = point(theta,v-span*t);
      return p.addScaledVector(n, Math.sin(PI*t)*height*(1-.79*smooth(.94,1.05,v)) + .0004 - .001*smooth(.87,1.06,v)*(1-t));
    },n,(.00049 + random()*.00116)*(1-.385*smooth(.84,1.02,v)), tone, 6);
  }
}

// The moustache follows the lip at first, curling downward to join the beard.
// Its individual hairs fan out from the center, then fold over the lip.
function moustache(head, draw, random, s) {
  const arc = u => {
    const a = sat((u-.68)/.32);
    const x = .372*u - .102*a*a*a;
    const y = -.378 + .046*u - .009*gauss(u/.063) - .007*Math.sin(PI*u) - .207*a*a;
    const bend = 1.92*a**.79;
    const half = .039 - .009*gauss(u/.044) - .038*a**1.7;
    return [x,y,half,Math.sin(bend),Math.cos(bend)];
  };
  const point = (u,v) => {
    const [x,y,r,dx,dy] = arc(u);
    const w = x+r*v*dx, h = y+r*v*dy;
    const z = faceZ(w,h) + .002 + .033*Math.sqrt(sat(1-v*v))*smooth(-.055,.06,u)*smooth(1.018,.786,u);
    return V(s*w,h,z);
  };
  coat(head,72,14,(u,t)=>{
    const v=2*t-1, p=point(u,v);
    const k=.37+.14*v+.14*Math.cos(u*37+v);
    const c=umber.clone().lerp(ebony,k).lerp(growth,.15*Math.abs(v)**6);
    return [p, c, (1.75*u+.24*v)*.54, -v*.22];
  },s<0);
  for(let i=0;i<479;i++){
    const start=.954*random();
    const v=.181+.961*random(), h=.002+.01*random();
    const fall=.77+random()*(.48+v);
    const advance=(.054+.119*random())*smooth(1,.69,start);
    const phase=TAU*random();
    const c=ebony.clone().lerp(umber,random()**1.7).lerp(light,.52*random()**9);
    draw(t=>{
      const u=start+advance*t+.007*Math.sin(t*PI+phase);
      const w=v-fall*t+.13*Math.sin(PI*t)+.052*Math.sin(phase+5*t);
      const p=point(u,w);
      p.z+=.002+h*Math.sin(PI*t);
      return p;
    },forward,.00059+random()*.0016,c,7);
  }
}

function eyebrow(head, draw, random, s) {
  const point = (u,v) => {
    const x = .042 + u*.35;
    const height = .099 + .012*Math.sin(2.43*u) + .019*gauss((u-.64)/.244) -.079*u**7 + s*(.006+.007*u);
    const half = .0008+.032*(.31+.69*smooth(.038,.221,u))*(1-sat(u)**3.68);
    const y = height + v*half;
    const relief = .016*smooth(0,.24,u)*smooth(1,.63,u)*Math.sqrt(sat(1-v*v));
    return V(s*x,y,faceZ(x,y)+.002+relief);
  };
  coat(head,50,12,(u,t)=>{
    const v=2*t-1, p=point(u,v);
    const c=soot.clone().lerp(umber,.24+.09*Math.sin(23*t));
    c.lerp(growth,.20*Math.abs(v)**5+.43*smooth(.22,.04,u));
    return [p,c, .126*v-.054*Math.sin(5*u), u*1.17];
  },s<0);
  for(let i=0;i<390;i++){
    const root=i<96;
    const start=root?-.046+.292*((i+random())/96):.19+.680*random();
    const span=root?.026+.11*random():Math.min(.118+.178*random(),1-start);
    const y=root?-.895+.845*random():-1.09+1.89*random();
    const rise=root?.541+.775*random():-.499+.979*random();
    const bend=.082+.543*random(),h=.002+.009*random();
    const tone=soot.clone().lerp(umber,.6*random()**3).lerp(light,.44*random()**16);
    draw(t=>{
      const u=start+span*t*(root?t**.79:1);
      const v=y+rise*t+bend*Math.sin(PI*t);
      const p=point(u,v);
      p.z+=.002+h*Math.sin(PI*t);
      if(root) {
        p.y+=(.038+span*.121)*(t-.448)+.012*t*Math.cos(i*31.83);
        p.x-=s*(.015*span/.131)*Math.sin(t*PI*.93);
        p.z=faceZ(p.x,p.y)+.001+Math.sin(PI*t)*.016;
      }
      return p;
    },forward,.00048+.00127*random(),tone,7);
  }
}

export function groom(head) {
  const random = generator(5347);
  const {draw,finish}=fibers(head);
  jaw(head,draw,random);
  for(const s of [-1,1]){
    eyebrow(head,draw,random,s);
    moustache(head,draw,random,s);
  }
  finish();
}
