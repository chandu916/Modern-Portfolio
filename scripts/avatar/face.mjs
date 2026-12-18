import {PI, TAU, smooth, sat, lerp, gauss, tint, color, patch} from './sculpt.mjs';

// Horizontal sections: height, half width, front and back. Jaw, cheekbones and
// the occipital curve have separate profiles, with a cutaway under the nape.
const profile=[
 [-.803,.001,.314,.312],[-.791,.096,.411,.187],[-.744,.204,.487,.061],
 [-.677,.306,.52,-.096],[-.59,.394,.535,-.235],[-.49,.441,.55,-.323],
 [-.36,.477,.547,-.426],[-.24,.49,.526,-.526],[-.15,.487,.512,-.586],
 [-.06,.481,.512,-.627],[.024,.486,.533,-.655],[.131,.505,.55,-.666],
 [.252,.51,.539,-.649],[.364,.492,.506,-.607],[.51,.423,.409,-.518],
 [.637,.277,.265,-.38],[.7,.13,.091,-.19],[.716,.001,-.044,-.046]
];
export function section(y) {
  y=Math.max(profile[0][0],Math.min(y,profile.at(-1)[0]));
  let i=1;
  while(profile[i][0]<y)i++;
  const a=profile[i-1],b=profile[i],p=profile[i-2]||a,n=profile[i+1]||b;
  const d=b[0]-a[0], v=(y-a[0])/d;
  const value=k=>lerp(a[k],b[k],v*v*(3-2*v))
    +d*v*(1-v)*((1-v)*(b[k]-p[k])/(b[0]-p[0])-v*(n[k]-a[k])/(n[0]-a[0]));
  return [value(1),value(2),value(3)];
}

export const eyeX=.217,eyeY=-.069,eyeZ=.345,eyeR=.164;
export const eyeWidth=.114;
export function lid(u,top) {
  const h=Math.sqrt(sat(1-u*u));
  // A slightly raised outer corner and an asymmetric upper arc.
  const inner=smooth(-.8,-1.05,u);
  return eyeY-.029+.009*u-.006*inner+(top?.085*(1+.085*u)*h**1.28:-.012*h);
}
export const globeZ=(x,y)=>eyeZ+Math.sqrt(Math.max(0,eyeR**2-(x-eyeX)**2-(y-eyeY)**2));
export const smile=x=>{
  const a=Math.min(1.16,Math.abs(x)/.277);
  return -.465+.065*a**1.76-.003*gauss(a/.12)+.013*x;
};
export function nostril(x){
  return -.316+.014*gauss((x-.097)/.036);
}
function features(x,y,z) {
  // The facial surface is continuous from the temples through the bridge.
  z+=.069*gauss((x-.309)/.142,(y+.223)/.12);
  z+=.031*gauss((x-.219)/.165,(y-.066)/.062);
  z-=.055*gauss((x-.214)/.16,(y+.057)/.107);
  z+=.021*gauss(x/.096,(y-.025)/.083);
  if(Math.abs(y-eyeY)<.20 && x<.416){
    const u=(x-eyeX)/eyeWidth;
    const edge=Math.max((Math.abs(u)-1)*.096,lid(u,false)-y,y-lid(u,true));
    // A tangent extension outside the aperture smooths the transition
    // from the globe to the cheek without exposing the side of the eye.
    const d=Math.hypot(x-eyeX,y-eyeY);
    const cut=.125, floor=Math.sqrt(eyeR**2-cut**2);
    const h=d<cut?globeZ(x,y):eyeZ+floor-(d-cut)*cut/floor;
    const ball=h+.018+.002*gauss(edge/.02);
    const radius=.047;
    const soft=Math.max(ball,z)+.25*radius*sat(1-Math.abs(z-ball)/radius)**2;
    z=lerp(z,soft,smooth(.197,.143,d));
    z=lerp(z,h+.011,smooth(.025,.003,edge)*smooth(.148,.117,d));
    z-=.036*smooth(.004,-.006,edge);
    // A soft orbital fold and the bunching of a raised lower lid.
    z-=.006*gauss((edge-.023)/.01)*smooth(-.11,-.04,y)*smooth(1.13,.85,Math.abs(u));
    z+=.004*gauss((y-lid(u,false)+.028)/.027)*smooth(1.22,.6,Math.abs(u));
    z-=.0015*gauss((y-lid(u,false)+.061)/.015)*smooth(1.3,.45,Math.abs(u));
  }
  // Bridge, dorsum, tip, alae and the indentation beneath the nose.
  z+=.09*gauss(x/(.073+.028*smooth(.01,-.265,y)),(y+.174)/.174);
  z+=.097*gauss(x/.096,(y+.271)/.086);
  z+=.063*gauss((x-.108)/.049,(y+.282)/.051);
  z+=.052*gauss(x/.062,(y+.308)/.049);
  z-=.01*gauss((x-.084)/.028,(y-nostril(x))/.012);
  z-=.009*gauss((x-.158)/.013,(y+.28)/.032);
  z-=.009*gauss(x/.022,(y+.362)/.034);
  // Soft mouth planes, pinched smile corners and the chin pad.
  z+=.019*gauss(x/.23,(y+.431)/.104);
  z+=.013*gauss(x/.18,(y+.646)/.094);
  z-=.032*gauss((x-.279)/.045,(y+.406)/.044);
  z-=.011*gauss((x-.338)/.019,(y+.421)/.074);
  z+=.018*gauss((x-.376)/.056,(y+.39)/.084);
  z-=.002*gauss((y-smile(x))/.009)*smooth(.307,.173,x);
  z+=.038*gauss((x-.34)/.071,(y+.322)/.095);
  return z;
}
export function surface(t,y,sec=section(y)) {
  const [w,f,b]=sec, c=Math.cos(t), s=Math.sin(t);
  const x=w*s;
  const z=(f+b)/2+(f-b)/2*c+Math.max(c,0)*s*s*.165*smooth(-.79,-.44,y)*smooth(.62,.15,y);
  return [x,y,c>0?lerp(z,features(Math.abs(x),y,z),smooth(.04,.52,c)):z];
}
export function faceZ(x,y) {
  const sec=section(y);
  return surface(Math.asin(Math.min(.99999,Math.abs(x)/sec[0])),y,sec)[2];
}

const skin=color('#d6835b'), blush=color('#e98058'), warmth=color('#ffbb80'), shadow=color('#742e23');
function pigment(x,y,z){
  x=Math.abs(x);
  const c=skin.clone();
  c.lerp(warmth,.315*gauss(x/.48,(y-.12)/.54));
  if(z>0){
    c.lerp(blush,.51*gauss((x-.335)/.145,(y+.214)/.124)+.38*gauss(x/.124,(y+.307)/.079));
    c.lerp(shadow,.72*gauss((x-.215)/.156,(y+.031)/.079)+.35*gauss((x-.211)/.14,(y+.117)/.027));
    const u=(x-eyeX)/eyeWidth;
    c.lerp(shadow,.52*gauss((y-lid(u,true)-.025)/.008)*smooth(1.15,.79,Math.abs(u)));
    c.lerp(shadow,.54*gauss((x-.118)/.074,(y+.321)/.023)+.36*gauss(x/.178,(y+.363)/.055));
    c.lerp(shadow,.84*gauss((x-.267)/.065,(y+.404)/.054)+.33*gauss(x/.18,(y+.526)/.04));
    c.lerp(shadow,.5*gauss(x/.47,(y-.399)/.092));
    c.lerp(shadow,.155*gauss((y-lid(u,false)+.06)/.012)*smooth(1.12,.5,Math.abs(u)));
    c.lerp(shadow,.32*gauss((x-.341)/.023,(y+.422)/.067));
    c.lerp(blush,.33*gauss((x-.36)/.1,(y+.311)/.105));
    c.lerp(warmth,.17*gauss((x-.262)/.104,(y+.192)/.028));
    c.lerp(warmth,.12*gauss((x-.012)/.056,(y+.25)/.037));
    const crease=.212+.066*smooth(.03,.38,x)-.009*Math.cos(x*19);
    c.lerp(shadow,.139*gauss((y-crease)/.006)*smooth(.4,.239,x));
  }
  return c.multiplyScalar(.66+.34*smooth(-.45,.39,z));
}
export function sculptFace(head){
  let sec;
  patch(head,tint('Complexion',.49),288,192,(u,v,i)=>{
    const k=2*u-1, t=PI*(.462*k+.538*k**5);
    const y=lerp(-.803,.716,v)+.071*Math.sin(TAU*v);
    if(i===0)sec=section(y);
    const p=surface(t,y,sec);
    // A small, deterministic variation in skin tone softens the broad
    // highlights without moving any part of the face.
    const freckles = (Math.sin(i*541.431 + v*19541.7)*4524.37) % 1;
    return [...p,pigment(...p).multiplyScalar(1+.026*freckles)];
  },false,true);
}
