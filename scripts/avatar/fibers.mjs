import sharp from "sharp";
import { CatmullRomCurve3, Float32BufferAttribute } from "three";
import { PI,TAU,V,color,tint,lerp,sat,generator,patch,sweep } from "./sculpt.mjs";

// A strand follows each change in curvature, including the innermost
// turn. The three maps share the same periodic fibre cross section.
async function strandMaps() {
  const width=512,height=256;
  const encode=data=>sharp(data,{raw:{width,height,channels:3}}).png().toBuffer();
  const rand=generator(959);
  const normals=Buffer.alloc(width*height*3);
  const pigment=Buffer.alloc(normals.length);
  const gloss=Buffer.alloc(normals.length);
  const field=new Float32Array(width*height);
  const noise=Float32Array.from({length:width},()=>rand()-.5);
  const sample=u=>{
    const k=Math.floor(u);
    return lerp(noise[k&511],noise[(k+1)&511],u-k);
  };
  for(let j=0;j<height;j++){
    const t=TAU*j/height;
    for(let i=0;i<width;i++){
      const w=TAU*i/width;
      const u=i+3.8*Math.cos(t+7*w)+1.51*Math.sin(2*t+11*w)+.76*Math.cos(t-25*w);
      const coarse=.39*sample(u/8)+.28*sample(u/16+25);
      const fine=.48*sample(u)+.32*sample(u/2+45)+.23*sample(u/4+7);
      const x=j*width+i;
      const h=coarse+fine+.095*sample(u-4*Math.sin(t*3+w*9));
      field[x]=h;
      const value=255*sat(.55+h*.805);
      pigment[3*x]=value;
      pigment[3*x+1]=value*.984;
      pigment[3*x+2]=value*.967;
      gloss[3*x+1]=255*sat(.782-.385*h+.084*sample(u+9));
      gloss[3*x+2]=255;
    }
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const at=(x,y)=>field[(y & 255)*width+(x & 511)];
    const dx=3.0*(at(i-1,j)-at(i+1,j));
    const dy=1.2*(at(i,j-1)-at(i,j+1));
    const inv=127/Math.hypot(1,dx,dy);
    const k=(j*width+i)*3;
    normals[k]=128+dx*inv;
    normals[k+1]=128+dy*inv;
    normals[k+2]=128+inv;
  }
  return {
    color:await encode(pigment),normal:await encode(normals),
    roughness:await encode(gloss),normalScale:.68,
  };
}

const yarn=tint("Chestnut ringlets",.718);
yarn.userData.maps=await strandMaps();
const fine=tint("Fine hair",.53);
const dark=color("#2a1314"),light=color("#6c372e");

export function dresser(head,random){
  const stray=generator(243);

  function lock(path,width,tone,steps=22,sides=12,flyaways=1){
    const cr=typeof path==="function"?null:new CatmullRomCurve3(path.map(p=>V(...p)));
    const point=cr?u=>cr.getPointAt(u):path;
    const pts=Array.from({length:steps+1},(_,i)=>point(i/steps));
    const axis=[];
    const hue=dark.clone().lerp(light,tone);
    const twist=(random()-.5)*1.33;
    const phase=random();
    for(let i=0;i<=steps;i++){
      const forward=pts[Math.min(steps,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
      const prev=i?axis.at(-1)[0]:Math.abs(forward.z)<.93?V(0,0,1):V(1,0,0);
      const b=forward.clone().cross(prev).normalize();
      axis.push([b.clone().cross(forward).normalize(),b]);
    }
    const shape=(t,w,j,offset=0)=>{
      const [a,b]=axis[j];
      const r=width*(.002+Math.sin(PI*(.061+.938*t))**.72)*(1-.943*t**4.27);
      const k=w+twist*t+.24*Math.sin(3*t);
      const radius=offset+r*(1+.044*Math.cos(3*w+1.8*t)+.026*Math.cos(5*w-.96*t));
      return pts[j].clone().addScaledVector(a,.84*radius*Math.cos(k)).addScaledVector(b,radius*Math.sin(k));
    };
    const uv=[];
    const mesh=patch(head,yarn,sides,steps,(u,t,i,j)=>{
      uv.push(u+phase+.065*Math.sin(t*4.18),t);
      const w=TAU*u;
      const c=hue.clone().multiplyScalar((.94+.29*Math.cos(3*w+2*t)+.14*Math.sin(5*w))*(.45+.55*Math.sin(PI*t)));
      return [...shape(t,w,j).toArray(),c];
    });
    const g=mesh.geometry,n=g.attributes.normal;
    // Average the normals across the duplicate UV seam.
    for(let i=0;i<=steps;i++){
      const a=i*(sides+1),b=a+sides;
      const avg=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize();
      for (const j of [a,b]) n.setXYZ(j,avg.x,avg.y,avg.z);
    }
    g.setAttribute("uv",new Float32BufferAttribute(uv,2));
    // Split off softer irregular filaments around the perimeter of each lock.
    const fuzz=cr ? 9 : 2;
    for(let i=0;i<fuzz;i++){
      const side=TAU*stray(), wave=stray()*TAU;
      const pigment=hue.clone().multiplyScalar(.22+.63*stray());
      const thickness=.00067+.0011*stray(), lift=.009+.042*stray()**2;
      const count=Math.floor(steps*.71);
      const from=Math.floor((steps-count)*stray());
      patch(head,fine,1,count,(u,t,_,j)=>{
        const param=(from+j)/steps;
        const bend=side+.18*Math.sin(t*5+wave);
        const rad=lift*Math.sin(PI*t)**.77*(1+.4*Math.sin(7*t+wave));
        const q=shape(param,bend,from+j,rad);
        const delta=thickness*(u-.5)*(.06+Math.sin(t*PI));
        const [a,b]=axis[from+j];
        q.addScaledVector(a,-Math.sin(bend)*delta).addScaledVector(b,Math.cos(bend)*delta);
        return [q.x,q.y,q.z,pigment];
      });
    }
    for(let k=0;k<flyaways;k++){
      const a=TAU*random(), lift=width*(.06+.776*random()**2);
      const grain=(.12+random()*.47);
      const thickness=.00049+.00096*random();
      const drape=random()*2.83;
      if(cr && k>=3) continue;
      sweep(head,fine,t=>{
        const h=lift*Math.sin(PI*t)**.95*(.72+.36*Math.cos(t*7+a));
        return shape(t,a+.235*Math.sin(t*5+drape),Math.round(t*steps),h);
      },t=>.00015+thickness*Math.sin(PI*t)**.68,steps,3,()=>hue.clone().multiplyScalar(grain));
    }
  }
  return lock;
}
