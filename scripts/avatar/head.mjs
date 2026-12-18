import {Bone, Float32BufferAttribute, Group, BoxGeometry, CatmullRomCurve3} from 'three';
import { PI,TAU,V,sat,smooth,lerp,gauss,generator,mat,tint,color,patch,sweep,ellipsoid,add,thin } from './sculpt.mjs';
import { sculptFace, faceZ, eyeX, eyeY, eyeZ, eyeR, eyeWidth, lid, globeZ, smile, nostril } from './face.mjs';
import { styleHair } from './hair.mjs';

const skin=mat('Warm edges','#b55a38',.58);
const nostrils=tint('Nostrils');
const nearBlack=mat('Occlusion','#381612');
const glint=mat('Catchlight','#fffefa',.14,0,{emissive:0xfff5ec,emissiveIntensity:.53});
const gold=mat('Brushed gold','#eeb878',.24,.78);
const frame=mat('Dark titanium','#241d2b',.183,.615);
const iris=tint('Hazel irises',.27);
const sclera=tint('Sclera',.37);
const water=mat('Waterline','#924635',.43);
const lash=mat('Lashes','#211012',.52);
const lip=tint('Lips',.5);
const ear=tint('Ears',.62);

function eyes(head,rig,s){
  const bone=new Bone();
  bone.name=s===1?'eyeL':'eyeR';
  rig[bone.name]=bone;
  head.add(bone);
  bone.position.set(s*eyeX,eyeY,eyeZ);
  const globe=ellipsoid(bone,sclera,[0,0,0],[eyeR,eyeR,eyeR],54);
  const pos=globe.geometry.getAttribute('position');
  const whites=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)*s*eyeR,y=pos.getY(i)*eyeR+eyeY;
    const u=x/eyeWidth;
    const edge=Math.min(lid(u,true)-y,y-lid(u,false));
    const c=color('#e5d3c4').lerp(color('#b06a5e'),sat(.54*smooth(.55,1,Math.abs(u))+.36*smooth(.023,0,edge)));
    c.multiplyScalar(1-.55*smooth(.046,0,lid(u,true)-y));
    whites.push(c.r,c.g,c.b);
  }
  globe.geometry.setAttribute('color',new Float32BufferAttribute(whites,3));

  const ink=color('#080606'), base=color('#26120e'), amber=color('#6a301c');
  const cx=-s*.006, cy=-.003;
  const z=(x,y)=>Math.sqrt(eyeR**2-x*x-y*y)+.0008;
  patch(bone,iris,82,18,(u,v,i)=>{
    const t=TAU*u,x=cx+v*.056*Math.cos(t),y=cy+v*.056*Math.sin(t);
    const spokes=.79+.29*Math.sin(i*105.6+2*v)+.19*Math.sin(i*59.3-4*v);
    const c=base.clone().lerp(amber,(.32-.29*Math.sin(t))*spokes*gauss((v-.66)/.27));
    c.lerp(ink,Math.max(smooth(.813,.99,v),smooth(.562,.478,v)));
    c.multiplyScalar(1-.57*smooth(-.007,.02,y));
    return [x,y,z(x,y),c];
  },true,true);
  for(const [x,y,r] of [[-.016,.013,.0106],[.017,-.015,.0021]]){
    ellipsoid(bone,glint,[cx+x,cy+y,z(cx+x,cy+y)+.0003],[r,r,r*.37],16);
  }

  const random=generator(78+10*s);
  function rim(t,upper){
    const u=2*t-1,x=eyeX+eyeWidth*u,y=lid(u,upper)+(upper?.002:-.002);
    return V(s*x,y,Math.max(faceZ(x,y),globeZ(x,y)+.008)+.001);
  }
  // Warm tear duct, waterline and upper lid, lifted a little at the outside.
  for (const top of [true,false]){
    sweep(head,top?thin:water,t=>rim(t,top),
      t=>(top?.006+.003*t:.004)*(.05+Math.sin(t*PI)**.42),48,8);
    const count=top?28:17;
    for(let i=0;i<count;i++){
      const t=.19+.799*(i+random())/count;
      const p=rim(t,top);
      const length=(.008+.014*random())*smooth(.15,.69,t)*(top?1:.48);
      const fan=.12+1.16*t*t;
      sweep(head,lash,k=>V(
        p.x+s*k*length*fan,
        p.y+(top?1:-1)*length*k*(.25+k*.73),
        p.z+length*(.86*k+.46*Math.sin(k*PI))
      ),k=>.0001+(.001+.0009*t)*(1-k),5,4);
    }
  }
  const duct=rim(.013,false);
  ellipsoid(head,water,duct.toArray(),[.009,.005,.005],10);
}

function mouth(head){
  const dark=color('#4b1815'),rose=color('#ed897a'),top=color('#b95142');
  // Two complementary rolls meet at a fine seam. The lower lip sits
  // forward in the middle and recedes at the dimple on each cheek.
  patch(head,lip,108,34,(u,v)=>{
    const t=u*2-1,x=t*.282,k=Math.max(.00012,1-t*t),a=Math.abs(t);
    const p=v*2-1,h=Math.abs(p);
    const height=p<0?.0725*k**.79:(.034+.009*gauss((a-.239)/.19))*k**.61;
    const line=smile(x);
    const y=line+p*height;
    const dimple=gauss((a-.78)/.198);
    const d=gauss((y-line)/(.0046*k+.0074*dimple+.0001));
    const fold=Math.sin(h*PI)**.93;
    const furrows=.0009*(Math.sin(t*57+1.3*p)+.36*Math.sin(t*121-p*3))*fold;
    const bulge=(.012*(1-h)+fold*(p<0?.013:.009)+furrows)*k**.59;
    const z=faceZ(x,y)+.0008+bulge;
    const c=(p<0?rose:top).clone().lerp(dark,sat(.63*d+.76*a**5));
    c.lerp(color('#d67854'),smooth(.41,1,h)*.96);
    if(p<0)c.lerp(color('#ffb595'),.27*gauss(a/.55,(h-.335)/.212));
    return [x,y,z,c];
  });
  // Dark crescent at each corner, almost closed towards the centre.
  patch(head,nearBlack,96,5,(u,v)=>{
    const t=u*2-1,x=t*.282,k=Math.max(.00012,1-t*t);
    const d=.000018+.00155*k+.0103*gauss((Math.abs(t)-.818)/.169)*smooth(1,.925,Math.abs(t));
    const y=smile(x)+(v*2-1)*d;
    return [x,y,faceZ(x,y)+.001+(.014+.018*gauss((Math.abs(t)-.823)/.17))*k**.53];
  });
  for(const s of [-1,1]){
    patch(head,nostrils,28,7,(u,v)=>{
      const x=.091+.033*v*Math.cos(TAU*u);
      const y=nostril(x)-.006+.009*v*Math.sin(TAU*u);
      return [x*s,y,faceZ(x,y)+.0016,color('#300d08').lerp(color('#a3492e'),v**3)];
    },s>0,true);
  }
}

function ears(head,s){
  const at=(theta,r)=>{
    const a=Math.sin(theta),b=Math.cos(theta);
    const x=.507+r*b*(.10+.015*a)+r*.02*a;
    const y=-.247+.187*r*a;
    const z=.041-(x-.52)*.68-.163*(y+.23);
    return [s*x,y,z];
  };
  // Recessed concha, rolled helix, antihelix and lobe.
  patch(head,ear,44,32,(u,v)=>{
    const t=TAU*u,r=Math.sin(PI*v);
    const [x,y,z]=at(t,r);
    const depth=v<.5?.031+.076*gauss((r-.795)/.19)+.022*gauss((r-.423)/.123):-.073;
    const c=color('#d78258').lerp(color('#912d1f'),.86*gauss(r/.54));
    return [x,y,z+Math.cos(v*PI)**1*depth*(v<.5?1.64:-1),c];
  },s>0,true);
  ellipsoid(head,skin,[s*.47,-.284,.121],[.037,.043,.025]);

}

function glasses(head) {
  const lens=mat('Optical glass','#c6e4ff',.111,.57,{transparent:true,opacity:.139,depthWrite:false});
  const outline=[[.055,-.064],[.075,.001],[.155,.042],[.282,.052],[.407,.027],[.459,-.018],[.453,-.132],[.405,-.224],[.317,-.267],[.199,-.26],[.106,-.203],[.064,-.12],[.055,-.064]];
  const depth=x=>.615-.43*x*x;
  for(const s of [-1,1]){
    const path=outline.map(([x,y])=>[s*x,y,depth(x)]);
    sweep(head,frame,path,.0085,84,10);
    const verts=path.map(a=>V(...a));
    const curve=new CatmullRomCurve3(verts);
    patch(head,lens,84,12,(u,v)=>{
      const p=curve.getPoint(u);
      const x=lerp(s*.26,p.x,v);
      const y=lerp(-.094,p.y,v);
      const bulge=.038*(1-v*v);
      return [x,y,depth(x)+bulge];
    },s<0,true);
    const hinge=add(head,new BoxGeometry(.035,.033,.037,2,2,2),gold);
    hinge.position.set(.47*s,-.037,.524);
    sweep(head,frame,[[s*.473,-.037,.527],[s*.505,-.032,.45],[s*.516,-.026,.317],[s*.516,-.048,.077],[s*.503,-.082,-.015],[s*.46,-.17,-.054]],t=>.013+.004*smooth(.67,.8,t),30,8);
    sweep(head,gold,[[s*.497,-.019,.47],[s*.516,-.013,.341],[s*.52,-.023,.214]],.003,12,6);
    sweep(head,gold,[[s*.057,-.094,.61],[s*.078,-.111,.601],[s*.086,-.133,.582]],.004,10,6);
    const pad=ellipsoid(head,gold,[s*.084,-.146,.58],[.011,.031,.017],16);
    pad.rotation.z=s*.36;
  }
  sweep(head,gold,[[-.058,-.064,.613],[0,-.043,.631],[.058,-.064,.613]],.007,22,8);
  sweep(head,gold,[[-.116,.028,.61],[0,.026,.633],[.116,.028,.61]],.0053,22,8);
}


export function addHead(rig) {
  const head=new Group();
  head.position.set(0,.42,.08);
  rig.head.add(head);
  sculptFace(head);
  for(const s of [-1,1]){
    eyes(head,rig,s);
    ears(head,s);
  }
  mouth(head);
  glasses(head);
  styleHair(head);
}
