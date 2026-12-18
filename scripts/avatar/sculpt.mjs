import {
  BufferGeometry, Float32BufferAttribute, Vector3, Color, Mesh, MeshStandardMaterial,
  CatmullRomCurve3, SphereGeometry, DoubleSide
} from 'three';

export const PI = Math.PI, TAU = 2*PI, V = (x,y,z)=> new Vector3(x,y,z);
export const sat = x=>Math.max(0,Math.min(1,x));
export const lerp = (a,b,k)=>a+(b-a)*k;
export function smooth(a,b,x) {
  const t = sat((x-a)/(b-a));
  return t*t*(3-2*t);
}
export const gauss=(x,y=0)=>Math.exp(-x*x-y*y);
export const mat=(name,color,roughness=.65,metalness=0,options={})=>
  new MeshStandardMaterial({name,color,roughness,metalness,...options});
export const tint=(name,roughness=.65)=>mat(name,0xffffff,roughness,0,{vertexColors:true});
export const color=c=>new Color(c);
export function generator(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function add(group,geometry,material) {
  const mesh=new Mesh(geometry,material);
  group.add(mesh);
  return mesh;
}
export function ellipsoid(group,material,at,radii,segments=24) {
  const geo=new SphereGeometry(1,segments,Math.ceil(segments*.68));
  const node=add(group,geo,material);
  node.position.set(...at);
  node.scale.set(...radii);
  return node;
}
// Surface with smooth normal seams and optional per-vertex pigmentation.
export function patch(group,material,cols,rows,sample,flip=false,wrap=false) {
  const pos=[], colors=[], index=[];
  const stride=wrap?cols:cols+1;
  for (let j=0;j<=rows;j++) {
    for(let i=0;i<stride;i++){
      const [x,y,z,c]=sample(i/cols,j/rows,i,j);
      pos.push(x,y,z);
      if (c) colors.push(c.r,c.g,c.b);
      if (i<cols && j<rows) {
        const a=j*stride+i, b=j*stride+((i+1)%stride), d=a+stride, e=b+stride;
        if (flip) index.push(a,d,b,b,d,e);
        else index.push(a,b,d,b,e,d);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  if (colors.length) g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(index);
  g.computeVertexNormals();
  return add(group,g,material);
}
// Parallel-transport frames keep a tapered lock or strand continuous on tight turns.
export function sweep(group,material,path,radius,steps=18,sides=8,shade,flat=1,grooves=0) {
  const curve=typeof path==='function'?null:new CatmullRomCurve3(path.map(a=>V(...a)));
  const at=curve?u=>curve.getPoint(u):path;
  const p=Array.from({length:steps+1},(_,i)=>at(i/steps));
  const basis=[];
  for (let i=0;i<=steps;i++) {
    const t=p[Math.min(i+1,steps)].clone().sub(p[Math.max(0,i-1)]).normalize();
    const up=i?basis[i-1][0]:Math.abs(t.z)<.92?V(0,0,1):V(1,0,0);
    const b=t.clone().cross(up).normalize(), a=b.clone().cross(t).normalize();
    basis.push([a,b]);
  }
  return patch(group,material,sides,steps,(u,v,_,j)=>{
    const [a,b]=basis[j], w=TAU*u;
    const r=typeof radius==='number'?radius:radius(v);
    const ridge=grooves?w*grooves-5*v:0;
    const rr=r*(1+(grooves?.08*Math.sin(ridge):0));
    const q=p[j].clone().addScaledVector(a,flat*rr*Math.cos(w)).addScaledVector(b,rr*Math.sin(w));
    return [q.x,q.y,q.z,shade?.(v,w,ridge)];
  },false,true);
}
export const thin=mat('Lash line','#291312',.61,0,{side:DoubleSide});
