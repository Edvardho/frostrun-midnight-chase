import {reachForBalance,stumbleStep} from './reactions.js';
import {winterHair} from './groom.js';
import {winterShoe} from './shoes.js';
import {makeBat} from './bat.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { sin, cos, PI, atan2, acos, hypot } = Math;
const TAU = 2 * PI;
const mix = THREE.MathUtils.lerp;
const { smoothstep, clamp, euclideanModulo } = THREE.MathUtils;
const sides = [-1, 1];
const snow = 0xfffcf3, frost = 0xc8e3fc, gold = 0xffbd0b, amber = 0xe87502;
const ink = 0x241938, skin = 0xffb080, blush = 0xf57761;
const ruby = 0xf21d37, scarlet = 0xff3332, wine = 0xae0630;
const teal = 0x00c5c6, lagoon = 0x00959e, deep = 0x005475, navy = 0x213766;
const cloth = new THREE.MeshPhongMaterial({
  vertexColors: true, shininess: 18, specular: 0x1b1930,
});
const enamel = new THREE.MeshPhongMaterial({
  vertexColors: true, shininess: 40, specular: 0x473746,
});
const wool = new THREE.MeshPhongMaterial({
  vertexColors: true, shininess: 6, specular: 0x0f0b0c,
});

function joint(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

// Combine all of a joint's rigid details, including the embroidery, into one draw.
export class Shapes {
  constructor(surface=0) { this.surface=surface; }
  materials = [];
  uv = [];
  pos = [];
  norm = [];
  rgb = [];
  ids = [];
  add(g, color, x, y, z, ax = 0, ay = 0, az = 0) {
    const base = this.pos.length / 3;
    const c = new THREE.Color(color);
    if (ax || ay || az) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ax, ay, az, 'YXZ')));
    const {position, normal, uv, color:tint} = g.attributes;
    for (let i = 0; i < position.count; i++) {
      const k = .835 + .165 * normal.getY(i);
      this.pos.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
      this.norm.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.materials.push(this.surface);
      this.uv.push(uv?.getX(i) || 0,uv?.getY(i) || 0);
      if(tint)this.rgb.push(tint.getX(i)*k,tint.getY(i)*k,tint.getZ(i)*k);
      else this.rgb.push(c.r * k, c.g * k, c.b * k);
    }
    if (g.index) for (const id of g.index.array) this.ids.push(base + id);
    else for (let i = 0; i < position.count; i++) this.ids.push(base + i);
    g.dispose();
  }
  ball(c, x,y,z, rx,ry = rx,rz = rx, ax = 0,ay = 0,az = 0, n = 12) {
    const g = new THREE.SphereGeometry(1, n, Math.max(5, Math.round(n * .7)));
    this.add(g.scale(rx,ry,rz), c, x,y,z, ax,ay,az);
  }
  block(c, x,y,z, w,h,d, r = 0, ax = 0,ay = 0,az = 0) {
    this.add(r ? new RoundedBoxGeometry(w,h,d,1,r) : new THREE.BoxGeometry(w,h,d), c, x,y,z, ax,ay,az);
  }
  lathe(c, x,y,z, profile, depth = 1, n = 20, ax = 0, az = 0) {
    const g = new THREE.LatheGeometry(profile.map(([r,h]) => new THREE.Vector2(r,h)), n);
    this.add(g.scale(1,1,depth), c, x,y,z, ax,0,az);
  }
  star(c, x,y,z, r, d, points = 5, twist = 0) {
    const s = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const a = i * PI / points, radius = i % 2 ? r * .515 : r;
      s[i ? 'lineTo' : 'moveTo'](-sin(a) * radius, cos(a) * radius);
    }
    s.closePath();
    this.add(new THREE.ExtrudeGeometry(s, {
      depth: d, bevelSegments: 1, bevelSize: r * .048, bevelThickness: d * .3,
    }), c, x,y,z, 0,0,twist);
  }
  // Work the crown in ribs. Narrower grooves at the top sell the curvature.
  ribbed(c,profile,ribs,groove) {
    const g = new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),ribs*4);
    const {position:p,normal:n}=g.attributes;
    const start=this.rgb.length;
    for(let i=0;i<p.count;i++){
      const j=Math.floor(i/profile.length), phase=j*PI/2;
      const angle=TAU*j/(ribs*4);
      const depth=groove*(1-cos(phase))*.5;
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const k=1-depth/.33;
      p.setXYZ(i,x*k,y+.002*sin(angle*5),z*k);
      const slope=Math.min(1,hypot(x,z)*4)*.36*sin(phase);
      const nx=n.getX(i)+slope*cos(angle),nz=n.getZ(i)-slope*sin(angle);
      const f=1/hypot(nx,n.getY(i),nz);
      n.setXYZ(i,nx*f,n.getY(i)*f,nz*f);
    }
    this.add(g,c,0,0,0);
    for(let i=0;i<p.count;i++){
      const j=Math.floor(i/profile.length), y=p.getY(i);
      const weight=(.9+.10*cos(j*PI/2))*(1-.38*Math.exp(-(((y-.236)/.058)**2)));
      for(let k=0;k<3;k++)this.rgb[start+3*i+k]*=weight;
    }
  }
  attach(parent, material = cloth) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('surface',new THREE.Float32BufferAttribute(this.materials,1));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.ids);
    const mesh = new THREE.Mesh(g, material);
    parent.add(mesh);
    return mesh;
  }
}

// Knitted jacquard on a curved surface. Each filled cell is a patch of yarn.
function knit(s, y, r, h, count, color) {
  const motif = [
    '00001000000000',
    '01011101000000',
    '00101010000100',
    '01011101001110',
    '11111111111011',
    '01011101001110',
    '00101010000100',
    '01011101000000',
    '00001000000000',
  ];
  const delta = TAU / (count * motif[0].length);
  for (let row = 0; row < motif.length; row++) {
    for (let col = 0; col < motif[0].length; col++) {
      if (motif[row][col] === '0') continue;
      const a = (col - 4.5) * delta, b = a + delta;
      const top = y + (.5 - row / motif.length) * h, bottom = top - h / motif.length;
      for (let i = 0; i < count; i++) {
        const d = i * TAU / count;
        const id = s.pos.length / 3;
        for (const t of [a+d, b+d]) {
          for (const v of [top, bottom]) {
            s.pos.push(sin(t)*r, v, cos(t)*r);
            s.norm.push(sin(t), 0, cos(t));
            s.materials.push(3);
            s.uv.push(t,v);
            s.rgb.push(color.r, color.g, color.b);
          }
        }
        s.ids.push(id,id+1,id+2, id+2,id+1,id+3);
      }
    }
  }
}

// The features follow the same curved surface as the cheeks. Patches are
// tessellated once, with soft colour transitions baked into the vertex colours.
const tint=c=>new THREE.Color(c);
const falloff=(x,y)=>Math.exp(-x*x-y*y);
function patch(s,n,m,point,reverse=false) {
  const pos=[],rgb=[],uv=[],ids=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
    const u=i/n,v=j/m, [x,y,z,c]=point(u,v);
    pos.push(x,y,z);
    rgb.push(c.r,c.g,c.b);
    uv.push(u,v);
    if(i===n||j===m)continue;
    const a=j*(n+1)+i,b=a+1,d=b+n,e=d+1;
    if(reverse)ids.push(a,b,d,b,e,d);
    else ids.push(a,d,b,b,d,e);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(ids);
  g.computeVertexNormals();
  s.add(g,0xffffff,0,0,0);
}

// Taper the jaw early, and keep some volume behind the chin. A single
// continuous surface runs through the sockets, cheekbones and nose.
function profile(y) {
  return Math.sqrt(Math.max(0,1-(y/.329)**2));
}
function widthAt(y){
  return .332*profile(y)**1.03*(1-.078*(Math.min(0,y)/.329)**2)
    +.012*falloff(0,(y+.091)/.078);
}
function faceZ(x,y,front=Math.sqrt(Math.max(0,1-(x/widthAt(y))**2))) {
  const w=Math.abs(x);
  const radius=(x/.059)**2+((y+.065)/.038)**2;
  const nose=.045*Math.exp(-.58*radius-.71*radius**2)
    +.015*falloff(x/.038,(y+.032)/.077)
    +.014*falloff((w-.049)/.022,(y+.071)/.023)
    -.003*falloff((w-.036)/.011,(y+.086)/.005);
  const cheeks=.037*falloff((w-.197)/.102,(y+.095)/.08);
  const sockets=.012*falloff((w-.121)/.079,(y-.011)/.059);
  const muzzle=.025*falloff(x/.129,(y+.158)/.09)
    +.044*falloff(x/.149,(y+.253)/.077)
    -.009*falloff((w-.135)/.026,(y+.125)/.022);
  return -.011-.304*profile(y)**.845*front-Math.max(0,front)*(nose+cheeks-sockets+muzzle);
}

const lipWidth=.125;
function lips(t){
  const high=-.144+.019*t*t+.004*t**8-.004*t;
  const low=high-.096*(1-Math.abs(t)**2.32)**.86;
  return [high,low];
}

function complexion(s){
  const pink=tint(0xff5053), nose=tint(0xff7053), shade=tint(0xaa3934), shine=tint(0xffdbc3), nostril=tint(0xa0372c);
  patch(s,176,112,(u,v)=>{
    const r=TAU*(u-.5), k=PI*(2*v-1);
    const a=r-.68*sin(r), h=(k-.58*sin(k+.55)-.58*sin(.55))/PI;
    // Keep fine rings around the chin as well as across the smile.
    const tip=Math.max(0,(Math.abs(h)-.72)/.28);
    const y=.329*(h+Math.sign(h)*.28*tip*tip*(1-tip));
    const x=widthAt(y)*sin(a);
    let z=faceZ(x,y,cos(a));
    const w=Math.abs(x),f=smoothstep(cos(a),0,.62), c=tint(0xffc79d);
    c.lerp(pink,.68*falloff((w-.20)/.09,(y+.101)/.063)*f);
    c.lerp(nose,.96*falloff(x/.069,(y+.068)/.044)*f);
    c.multiplyScalar(1+.35*falloff(x/.063,(y+.085)/.021)*f);
    c.lerp(shine,.55*falloff((x-.015)/.012,(y+.053)/.006)*f);
    c.lerp(nostril,.91*falloff((w-.036)/.01,(y+.088-.16*(w-.031))/.0047)*f);
    c.lerp(shade,.14*falloff((w-.041)/.025,(y+.096)/.012)*f);
    c.lerp(shade,.64*falloff((w-.125)/.018,(y+.118+.03*x)/.017)*f);
    c.lerp(shade,.67*falloff((w-.126)/.107,(y-.039)/.075)*f);
    c.lerp(shade,.37*falloff((w-.232)/.077,(y-.107)/.078)*f);
    // Recess the mouth lining behind both lips and give the lower lip
    // a contact shadow where it rolls over the chin.
    if(w<lipWidth && f){
      const t=x/lipWidth,[hi,lo]=lips(t);
      const q=clamp((y-lo)/Math.max(.0001,hi-lo),0,1);
      z+=.043*sin(PI*q)*(1-t*t);
      c.lerp(shade,.52*falloff(t/.58,(y-lo+.012)/.013));
    }
    c.multiplyScalar(1-.42*smoothstep(y,.062,.157)-.23*smoothstep(-y,.245,.324));
    return [x,y,z,c];
  });
  for(const side of sides){
    patch(s,46,26,(u,v)=>{
      const a=TAU*u,t=v*PI,r=sin(t),q=cos(t);
      const h=r*sin(a), x=r*cos(a), hollow=falloff((x-.14)/.48,(h-.09)/.61)*Math.max(0,q);
      const c=tint(0xff9f74).lerp(tint(0xcb392d),Math.min(1,hollow*1.52));
      const lobe=falloff((x+.07)/.32,(h+.32)/.29)*Math.max(0,q);
      return [side*(.326+.076*x+.013*h),-.071+.098*h,-.048-.056*q+.045*hollow-.021*lobe,c];
    },side>0);
    for(let i=0;i<19;i++){
      const x=side*(.057+.181*((i*.618+.2)%1)), y=-.085+.012*sin(i*8.3+side)+.013*cos(i*3.4+side);
      const r=.0016+.0017*sin(i*3.6)**2;
      patch(s,7,1,(u,v)=>{
        const dx=x+r*cos(u*TAU)*v,dy=y+r*sin(u*TAU)*v;
        return [dx,dy,faceZ(dx,dy)-.0007,tint(i%3?0xcd5f49:0xea8566)];
      },true);
    }
  }
}

function smile(s) {
  // A concave oral cavity, a row of rounded enamel edges and an arched
  // tongue. The lining stays recessed in profile throughout the jaw swing.
  patch(s,48,14,(u,v)=>{
    const t=-cos(PI*u),x=lipWidth*t,[high,low]=lips(t),y=mix(low,high,v);
    const z=faceZ(x,y)-.002+.019*(1-t*t)*sin(PI*v);
    return [x,y,z,tint(0x230719).lerp(tint(0x95162b),.92*(1-v)**3)];
  });
  for(const top of [true,false]){
    patch(s,48,9,(u,v)=>{
      const t=-cos(PI*u),x=lipWidth*t,fade=1-t*t;
      const y=lips(t)[top?0:1]+(v-.25)*(top?.009:-.019)*fade;
      const c=tint(top?0x983733:0xde3c4d).lerp(tint(0xffac76),v**2);
      if(!top)c.lerp(tint(0xffefcf),.97*falloff((t+.11)/.34,(v-.52)/.23));
      return [x,y,faceZ(x,y)-.0022-(top?.004:.008)*sin(PI*v)*fade,c];
    },!top);
  }
  s.surface=6;
  for(let i=0;i<6;i++) {
    patch(s,10,7,(u,v)=>{
      const t=.852*(2*(i+u)/6-1), x=lipWidth*t;
      const y=lips(t)[0]-.024*(1-t*t)*(1-v)*(.86+.14*sin(PI*u)**.52);
      const z=faceZ(x,y)-.002+.004*(1-v)-.002*sin(PI*u);
      const edge=1.12-.56*v**3-.52*t*t-.14*(2*u-1)**8;
      return [x,y,z,tint(0xfff9f0).multiplyScalar(edge)];
    });
  }
  patch(s,32,8,(u,v)=>{
    const t=(2*u-1)*.66,x=lipWidth*t,[hi,lo]=lips(t);
    const height=.052*(1-(t/.66)**2)**1.39-.003*falloff(t/.14,0);
    const y=lo+.002+height*v;
    const tip=tint(0xff615b).lerp(tint(0xb10f33),v**2);
    tip.lerp(tint(0xffbf94),.34*falloff((t-.18)/.19,(v-.42)/.24));
    tip.multiplyScalar((1.04-.93*t*t)*(1-.16*falloff(t/.06,(v-.89)/.46)));
    return [x,y,faceZ(x,y)-.002+.014*sin(PI*(y-lo)/(hi-lo))-.003*sin(PI*v),tip];
  });
}

function expression(head){
  const s=new Shapes(1);
  complexion(s);
  smile(s);
  const mesh=s.attach(head),g=mesh.geometry,p=g.attributes.position;
  // Three additive expression sculpts on the same topology. Every part
  // including the freckles moves with the skin. Bake normal deltas too.
  g.morphTargetsRelative=true;
  const delta=[0,1,2].map(()=>new Float32Array(p.array.length));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), w=Math.abs(x), k=3*i;
    const front=smoothstep(-z,.035,.224);
    if(!front)continue;
    const side=Math.sign(x), lower=smoothstep(-y,.143,.242);
    const hinge=lower*front*(1-.68*smoothstep(w,.082,.231));
    delta[0][k]=-x*.04*hinge;
    delta[0][k+1]=-.025*hinge;
    delta[0][k+2]=.011*hinge;
    const corner=falloff((w-lipWidth)/.057,(y+.124)/.061)*front;
    const cheek=falloff((w-.193)/.084,(y+.095)/.043)*front;
    delta[1][k]=side*(.009*corner+.005*cheek);
    delta[1][k+1]=.012*corner+.006*cheek;
    delta[1][k+2]=.004*corner-.011*cheek;
    if(x<0){
      delta[2][k]=-.009*corner;
      delta[2][k+1]=.012*corner+.011*cheek;
      delta[2][k+2]=-.008*cheek;
    }
  }
  g.morphAttributes.position=delta.map(a=>new THREE.BufferAttribute(a,3));
  const test=new THREE.BufferGeometry();
  test.setIndex(g.index);
  test.setAttribute('position',p.clone());
  const attr=test.attributes.position;
  g.morphAttributes.normal=delta.map(a=>{
    for(let k=0;k<a.length;k++)attr.array[k]=p.array[k]+a[k];
    test.computeVertexNormals();
    const normals=test.attributes.normal.clone();
    for(let k=0;k<a.length;k++)normals.array[k]-=g.attributes.normal.array[k];
    return normals;
  });
  test.dispose();
  mesh.updateMorphTargets();
  return (jaw,grin,wink)=>{
    mesh.morphTargetInfluences[0]=jaw;
    mesh.morphTargetInfluences[1]=grin;
    mesh.morphTargetInfluences[2]=wink;
  };
}


// The radius of the visible iris stays constant. Upper and lower lids
// travel different arcs over the eye before meeting at the wink crease.
function makeEye(head,side) {
  const s=new Shapes(11), dir=side<0;
  const centre=.126, radius=.084, cy=.005;
  const bulge=(x,y)=>faceZ(x,y)-.004-.02*Math.max(0,1-((x-side*centre)/radius)**2-((y-cy)/.076)**2);
  function lid(t) {
    const q=Math.sqrt(Math.max(0,1-t*t));
    return [cy+.009*t-.049*q**.68,cy+.016*t+.064*q];
  }
  patch(s,42,12,(u,v)=>{
    const t=-cos(PI*u),x=side*(centre+t*radius),[low,high]=lid(t),y=mix(low,high,v);
    return [x,y,bulge(x,y),tint(0xfffcf4).lerp(tint(0xb67869),.71*v**5+.25*t**6)];
  },dir);
  const lashStart=s.pos.length/3;
  s.surface=2;
  for(const top of [true,false]){
    patch(s,42,4,(u,v)=>{
      const t=-cos(PI*u),x=side*(centre+t*radius),q=Math.sqrt(Math.max(0,1-t*t));
      const y=lid(t)[top?1:0]+(v-.32)*(top?.016:-.004)*q;
      return [x,y,bulge(x,y)-.002-.003*sin(v*PI), tint(top?0x321427:0xbc5e4d)];
    },top?dir:!dir);
  }
  const lashEnd=lashStart+(s.pos.length/3-lashStart)/2;
  const eye=s.attach(head), {position:p,uv}=eye.geometry.attributes, open=p.array.slice();
  const b=new Shapes(2), brow=joint(head,side*centre,.09,0);
  patch(b,30,7,(u,v)=>{
    const x=.044+.182*u,y=.065+.05*smoothstep(u,0,.73)-.046*u**6+.009*falloff(u/.08,0);
    const width=.023*Math.pow(sin(u*PI),.30)*(1.23-.84*u);
    const h=y+width*(2*v-1);
    return [side*(x-centre),h-.09,faceZ(x,h)-.008-.011*sin(PI*v),tint(0x331618)];
  },dir);
  for(let i=0;i<b.uv.length;i+=2)[b.uv[i],b.uv[i+1]]=[b.uv[i+1]*.135,b.uv[i]];
  b.attach(brow);
  const closed=open.slice(), squint=open.slice();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=(x-side*centre)/radius;
    const arc=cy-.012+.025*(1-t*t)+side*.004*t;
    const lash=i>=lashStart&&i<lashEnd;
    const h=lash?arc+y-lid(t)[1]:arc+.014*(y-cy);
    closed[3*i+1]=h;
    closed[3*i+2]=faceZ(x,h)-(lash?.008:.001)+.22*(z-bulge(x,y));
    const lifted=y+.012*(1-t*t)*(1-smoothstep(y,-.04,.063));
    squint[3*i+1]=lifted;
    squint[3*i+2]=z+bulge(x,lifted)-bulge(x,y)-.004*(1-t*t);
  }
  let prev=-1,lastLook=0,lastY=0,lastLift=0;
  return (amount,lift,look,lookY,smile)=>{
    brow.position.y=.09+.013*lift-.019*amount;
    brow.rotation.z=side*(-.122*lift+.076*amount);
    if(amount===prev&&look===lastLook&&smile===lastLift&&lookY===lastY)return;
    if(amount!==prev||smile!==lastLift){
      const recess=.01*amount**6;
      for(let i=0;i<p.count;i++){
        const k=3*i;
        p.setY(i,mix(mix(open[k+1],squint[k+1],smile),closed[k+1],amount));
        p.setZ(i,mix(mix(open[k+2],squint[k+2],smile),closed[k+2],amount)+(i>=lashStart&&i<lashEnd?0:recess));
      }
      p.needsUpdate=true;
    }
    for(let i=0;i<lashStart;i++){
      uv.setXY(i,(p.getX(i)-.109*side-look)/.049,(p.getY(i)-.009-lookY)/.051);
    }
    uv.needsUpdate=true;
    prev=amount;
    lastLift=smile;
    lastLook=look;
    lastY=lookY;
  };
}


function runnerHead(head) {
  head.scale.set(1.11,1.05,1.1);
  const hairPose=winterHair(head,cloth);
  const eyes=sides.map(d=>makeEye(head,d)), mouth=expression(head);
  const hat=new Shapes(3);
  const crown=new THREE.CatmullRomCurve3([[.374,.204],[.354,.287],[.316,.337],[.25,.397],
    [.169,.432],[.086,.452],[0,.46]].map(([r,y])=>new THREE.Vector3(r,y,0)));
  hat.ribbed(0xeb1432,crown.getPoints(20).map(p=>[p.x,p.y]),36,.005);
  hat.lathe(wine,0,0,0,[[.32,.081],[.374,.083],[.394,.108],[.384,.14]],1,40);
  hat.ribbed(scarlet,[[.342,.091],[.38,.096],[.399,.109],[.404,.125],
    [.404,.215],[.395,.235],[.379,.247],[.345,.251]],52,.008);
  for(const y of [.137,.218,.229]){
    hat.lathe(0xffead9,0,0,0,[[.395,y-.006],[.405,y-.002],[.405,y+.002],[.395,y+.006]],1,52);
  }
  knit(hat,.178,.406,.076,12,new THREE.Color(snow));
  const cap=hat.attach(head,wool);
  cap.rotation.x=.20;
  cap.userData.cap=true;

  // Deterministic tufts on a spherical Fibonacci lattice, sharing a soft core.
  const pom=joint(head,0,.4,.018);
  const p=new Shapes(7), axis=new THREE.Vector3(0,1,0), normal=new THREE.Vector3();
  const quat=new THREE.Quaternion();
  p.ball(0xfff3e8,0,.115,0,.124,.12,.124,0,0,0,16);
  for(let i=0;i<395;i++){
    const v=1-2*(i+.5)/395, u=Math.sqrt(1-v*v), a=2.39996323*i+.059*sin(i*25.6);
    normal.set(sin(a)*u,v,cos(a)*u);
    const fur=new THREE.ConeGeometry(.014,.028+.024*sin(a*7)**2,4,1,true);
    fur.applyQuaternion(quat.setFromUnitVectors(axis,normal));
    const n=fur.attributes.normal;
    for(let j=0;j<n.count;j++){
      const x=normal.x+.34*n.getX(j),y=normal.y+.34*n.getY(j),z=normal.z+.34*n.getZ(j);
      const k=1/hypot(x,y,z);
      n.setXYZ(j,x*k,y*k,z*k);
    }
    p.add(fur,i%3?0xfffcf4:0xe6ecff,normal.x*.118,.115+normal.y*.114,normal.z*.118);
  }
  p.attach(pom,wool);
  return {pom, eyes, mouth, hairPose};
}

// Soft-sided leather panels. Lay continuous rings around a rounded outline
// at increasing depths. A little more fullness at the base gives the pack
// weight, and the overhanging flap curls down at both ends.
function padded(s,color,x,y,z,w,h,d,power=3.5,taper=.065,curl=0,count=32){
  const vertices=[],ids=[]
  const rings=[[0,-1],[.72,-.92],[.91,-.76],[.985,-.38],[1,0],
    [.986,.38],[.943,.66],[.879,.828],[.792,.924],[.63,.98],[.34,.997],[0,1]]
  let prev=0
  for(const [r,depth] of rings){
    const base=vertices.length/3
    for(let i=0;i<(r?count:1);i++){
      const a=i*TAU/count,ca=cos(a),sa=sin(a)
      const m=r/(Math.abs(ca)**power+Math.abs(sa)**power)**(1/power)
      const u=m*ca,v=m*sa
      vertices.push(w*.5*u*(1-taper*v),h*.5*v-curl*u*u,d*.5*depth)
    }
    if(base)for(let i=0;i<count;i++){
      const j=(i+1)%count
      if(!prev)ids.push(0,base+j,base+i)
      else if(!r)ids.push(prev+i,prev+j,base)
      else ids.push(prev+i,prev+j,base+i,base+i,prev+j,base+j)
    }
    prev=base
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setIndex(ids)
  geo.computeVertexNormals()
  s.add(geo,color,x,y,z)
}

function jacket(chest) {
  const body = new Shapes(4);
  let s = body;
  s.ball(navy, 0,.018,0, .246,.122,.177);
  s.lathe(deep,0,0,0,[[.201,-.033],[.259,-.029],[.275,-.011],[.275,.047],[.246,.061]],.76);
  for (let i=0; i<3; i++) {
    const r = i===1 ? .285 : .30;
    s.lathe(i===0 ? 0x00adb8 : teal,0,.019+i*.135,0,
      [[r-.047,-.021],[r-.012,-.009],[r,.025],[r,.097],[r-.008,.119],[r-.035,.151]],.73);
  }
  s.lathe(teal,0,0,0,[[.257,.36],[.31,.399],[.308,.452],[.275,.495],[.192,.535],[0,.543]],.72);
  s.surface=5;
  s.block(deep,0,.244,-.209, .044,.493,.026,.008);
  s.block(gold,0,.38,-.228, .026,.069,.021,.01);
  for (const side of sides) {
    s.ball(0x63241c,side*.216,.267,0,.047,.259,.191,0,0,-side*.12);
    s.ball(0xb95210,side*.22,.267,0,.04,.268,.195,0,0,-side*.12);
    s.block(amber,side*.213,.295,-.19, .092,.063,.029,.009,0,-side*.42,side*.06);
  }
  s.surface=8;
  for(let i=0;i<17;i++){
    s.block(frost,.006*(i%2?1:-1),.072+i*.019,-.223,.012,.008,.01);
  }
  // The straps stay on the jacket as the bag lifts off the back.
  const bag=joint(chest);
  s = new Shapes(5);
  padded(s,0x67202a,0,.228,.218,.476,.464,.224,2.84);
  padded(s,0xb54415,0,.226,.255,.47,.45,.239,2.92);
  padded(s,0xea7119,0,.222,.284,.447,.42,.225,2.94);
  padded(s,0xac3210,0,.328,.313,.464,.222,.192,3.35,.035,.024);
  padded(s,0xf37a24,0,.349,.317,.454,.213,.205,3.5,.04,.022);
  padded(s,0xb44416,0,.163,.389,.326,.196,.075,3.36,.018,.009);
  padded(s,0xff8821,0,.169,.405,.317,.182,.061,3.42,.01,.009);
  s.block(0x913717,0,.215,.434, .25,.018,.012,.004);
  s.block(0xffc054,0,.219,.44, .25,.008,.009);
  s.block(gold,.087,.197,.444, .024,.037,.014,.006,0,0,-.153);
  // A candy cane tucked into the side pocket. Keep the two enamel colours
  // on one continuous curved tube with a single set of normals.
  const hook=new THREE.CatmullRomCurve3([
    [.226,.24,.31],[.252,.376,.341],[.275,.405,.345],
    [.311,.393,.35],[.313,.357,.351],
  ].map(p=>new THREE.Vector3(...p)));
  const tube=new THREE.TubeGeometry(hook,24,.02,10,false);
  const {position,normal,uv}=tube.attributes;
  const v=new THREE.Vector3(),centre=new THREE.Vector3(),stripes=[];
  for(let i=0;i<position.count;i++){
    const row=Math.round(uv.getX(i)*24);
    if(i%11===0)hook.getPointAt(row/24,centre);
    v.fromBufferAttribute(normal,i).applyAxisAngle(tube.tangents[row],row*.45);
    normal.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(.02).add(centre);
    position.setXYZ(i,v.x,v.y,v.z);
  }
  const cane=tube.toNonIndexed(), stripe=new THREE.Color(scarlet), ivory=new THREE.Color(snow);
  for(let i=0;i<cane.attributes.position.count;i++){
    const paint=i%60<30?stripe:ivory;
    stripes.push(paint.r,paint.g,paint.b);
  }
  tube.dispose();
  cane.setAttribute('color',new THREE.Float32BufferAttribute(stripes,3));
  s.add(cane,snow,0,0,0);
  s.ball(snow,.313,.357,.351,.02,.018,.02,0,0,0,8);
  // A tiny sealed letter to Father Frost on the flap.
  s.block(0x9a3e17,-.033,.159,.435,.13,.078,.008,0,0,0,-.08);
  s.block(snow,-.033,.163,.44,.121,.072,.008,0,0,0,-.08);
  for(const side of sides){
    s.block(0xc37435,-.033+.029*side,.177-.002*side,.446,.068,.007,.004,0,0,0,.54*side-.08);
  }
  s.ball(ruby,-.033,.16,.449,.018,.018,.009,0,0,0,8);
  for (const side of sides) {
    padded(s,0x8e3314,side*.222,.17,.268,.097,.192,.163,2.7,.03,0,20);
    padded(s,0xe56b21,side*.228,.183,.28,.093,.181,.159,2.64,.077,0,20);
    s.lathe(0xffaf3e,side*.228,.225,.28,[[.039,0],[.045,.004],[.045,.014],[.039,.018]],1.73,20);
    padded(s,0x713024,side*.136,.325,.41,.047,.174,.022,5,0,0,20);
    s.block(gold,side*.138,.309,.431, .062,.049,.015,.006);
    s.block(0x89341f,side*.138,.307,.439, .035,.023,.012,.003);
    s.ball(0xffb345,side*.138,.368,.426,.009,.009,.011,0,0,0,8);
    s.ball(0xf9cf86,side*.138,.259,.425,.009,.009,.011,0,0,0,8);
    for(let i=0;i<5;i++){
      s.block(0xffbc5b,side*(.107-.024*i),.111,.435,.015,.006,.003);
      s.block(0xffce73,side*(.12-.026*i),.416-.014*((5-i)/5)**2,.407-.005*((5-i)/5)**2,.017,.007,.004);
    }
  }
  s.ball(0x9a3e17,0,.307,.425,.109,.109,.022,0,0,0,24);
  s.ball(0xff9427,0,.31,.432,.104,.104,.022,0,0,0,24);
  s.ball(0x75261e,0,.31,.438,.098,.098,.022,0,0,0,24);
  s.surface=8;
  s.star(amber,0,.3,.457,.089,.011);
  s.star(0xffde29,0,.312,.466,.087,.012);
  s.star(0xfff8a0,0,.317,.482,.058,.004);
  s.attach(bag,enamel);
  s = body;
  // Continue the neck into both the collar and the head, also when the
  // runner looks up or twists away at the end of the greeting.
  s.surface=1;
  s.lathe(0xdd8965,0,.616,-.022,[[.169,-.11],[.148,.008],[.144,.071],[.171,.142]],.92,24);
  s.surface=3;
  s.ball(amber,0,.518,0, .339,.097,.285,0,0,0,25);
  s.ball(gold,0,.544,0, .356,.095,.289,0,0,-.10,25);
  s.ball(0xffd21a,0,.591,0, .326,.08,.273,0,0,.11,25);
  s.ball(gold,-.274,.522,.163, .099,.095,.089);
  for(let j=0;j<4;j++){
    const r=.357-.005*Math.abs(j-2);
    s.lathe(j===2?0xffdb2d:0xf9aa05,0,.509+j*.022,0,
      [[r-.007,-.009],[r,.002],[r-.006,.008]],.818,36,0,-.1);
  }
  s.attach(chest);
  return bag;
}

function leg(hips, side) {
  const upper = joint(hips, side*.123,0,0);
  const lower = joint(upper,0,-.28);
  const foot = joint(lower,0,-.28);
  const a = new Shapes(), b = new Shapes(), c = new Shapes(5);
  a.ball(navy,0,-.12,0, .115,.238,.116,0,0,0,22);
  a.ball(0x344c82,side*.077,-.13,.003, .037,.139,.065);
  a.attach(upper);
  b.ball(navy,0,-.127,0,.101,.224,.103,0,0,0,22);
  b.lathe(0x375d94,0,0,0,[[.092,-.234],[.105,-.229],[.107,-.164],[.091,-.154]],1,24);
  b.attach(lower);
  winterShoe(c,side,{snow,ruby,scarlet,wine});
  c.attach(foot);
  return {upper,lower,foot};
}

function arm(chest, side) {
  const upper = joint(chest,side*.304,.423);
  const lower = joint(upper,0,-.264);
  const a = new Shapes(4), b = new Shapes(4);
  a.ball(teal,0,-.105,0, .123,.214,.122,0,0,0,22);
  a.lathe(lagoon,0,0,0, [[.073,-.26],[.112,-.215],[.111,-.168],[.09,-.15]],1,24);
  a.ball(teal,0,-.243,0,.109,.111,.11,0,0,0,22);
  a.lathe(0x06aaaa,0,0,0,[[.104,-.172],[.125,-.141],[.128,-.117],[.113,-.089]],1,24);
  a.lathe(0x00c3c4,0,0,0,[[.112,-.104],[.134,-.076],[.134,-.043],[.121,-.018]],1,24);
  a.lathe(deep,0,0,0,[[.132,-.08],[.138,-.077],[.138,-.034],[.129,-.029]],1,24);
  a.lathe(snow,0,0,0,[[.139,-.066],[.139,-.044]],1,24);
  a.ball(lagoon,0,-.054,.133,.056,.056,.014,0,0,0,10);
  a.star(snow,0,-.054,.148,.041,.004);
  a.attach(upper);
  b.ball(teal,0,-.099,0,.111,.171,.112,0,0,0,22);
  b.lathe(deep,0,0,0,[[.081,-.254],[.097,-.245],[.097,-.186],[.088,-.17]],1,24);
  b.lathe(snow,0,0,0,[[.098,-.224],[.098,-.203]],1,24);
  b.surface=3;
  b.ball(amber,0,-.266,0,.095,.049,.089,0,0,0,20);
  b.lathe(gold,0,-.337,0,[[0,-.124],[.025,-.122],[.051,-.114],
    [.074,-.1],[.092,-.079],[.103,-.05],[.107,-.017],[.105,.015],
    [.096,.047],[.088,.062],[.075,.085],[0,.09]],.97,28);
  b.ball(0xffd925,-side*.055,-.316,-.072,.053,.078,.057,-.26,0,0,20);
  b.lathe(gold,0,0,0,[[.064,-.302],[.106,-.283],[.107,-.252],[.092,-.243]],1,24);
  b.lathe(0xffcd39,0,0,0,[[.094,-.283],[.107,-.278],[.108,-.271],[.099,-.264]],1,24);
  b.attach(lower);
  return {upper,lower};
}

// A curved knitted ribbon. Each successive section trails the turn and the
// wave of the previous section. Loose tassels stream from the last row.
function makeScarf(chest) {
  const shape = [];
  for(const side of [1,-1]){
    for(let i=0;i<15;i++){
      const v=i/14;
      shape.push([side*(.83+.14*cos(i*PI)-.38*(2*v-1)**8),side*(v-.5)]);
    }
  }
  const rows=32,n=shape.length, fringe=8, last=(rows+1)*n;
  const g=new THREE.BufferGeometry(), ids=[], rgb=[];
  const pos=new THREE.BufferAttribute(new Float32Array((last+fringe*12)*3),3).setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<=rows;i++){
    const c=new THREE.Color(i===24||i===25||i===28?0xffef99:i===31?0xef8d02:gold);
    for(let j=0;j<n;j++){
      const k=i*n+j, next=i*n+(j+1)%n, weight=j%15%2?.83:1;
      rgb.push(c.r*weight,c.g*weight,c.b*weight);
      if(i<rows)ids.push(k,next,k+n,next,next+n,k+n);
    }
  }
  for(let i=1;i<n-1;i++)ids.push(n*rows,n*rows+i,n*rows+i+1);
  for(let i=0;i<fringe;i++){
    for(let j=0;j<12;j++){
      const k=last+i*12+j, next=k+1-(j%4===3?4:0);
      rgb.push(1,.51+i%3*.065,.012);
      if(j<8)ids.push(k,next,k+4,next,next+4,k+4);
    }
  }
  g.setIndex(ids);
  g.setAttribute('position',pos);
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setAttribute('surface',new THREE.Float32BufferAttribute(new Float32Array(pos.count).fill(3),1));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.count*2),2));
  const mesh=new THREE.Mesh(g,wool);
  mesh.frustumCulled=false;
  chest.add(mesh);
  return (time,run,lean,jump,vertical,step,land,wrap=0) => {
    for(let i=0;i<=rows+2;i++){
      const u=i/rows, wave=sin(9*u-10.7*time), back=step*2-4.1*u;
      const x=mix(-.267-.49*u-.064*sin(u*2.35)-lean*u*u*.26+.057*u*cos(time*6-u*6),-.267-.21*u,wrap);
      const y=mix(.538-mix(.55,.146,run)*u+u*(.089*wave+.094*jump-.156*vertical+.125*land+.041*run*sin(back)),.538-.37*u+.043*wave*u,wrap);
      const z=.17+mix(.36+.51*run,.24,wrap)*u+.069*sin(u*PI);
      const roll=.53*wave-.15+.27*sin(u*3.1+step)*run;
      const ca=cos(roll),sa=sin(roll), width=.156+.045*u;
      if(i<=rows)for(let j=0;j<n;j++){
        const a=shape[j][0]*.026, b=shape[j][1]*width, t=a*ca-b*sa;
        pos.setXYZ(i*n+j,x+t*.81,y+a*sa+b*ca,z+t*.59);
      }
      if(i>=rows){
        const q=i-rows;
        for(let l=0;l<fringe;l++){
          const offset=(l+.5)/fringe-.5, f=l*2.8+time*11;
          for(let j=0;j<4;j++){
            const a=(j===0||j===3?.008:-.008)+q*.009*sin(f);
            const b=offset*width*(1+.11*q)+(j<2?-.009:.009)+q*.007*cos(f*.85);
            const t=a*ca-b*sa;
            pos.setXYZ(last+l*12+4*q+j,x+t*.81,y+a*sa+b*ca,z+t*.59+q*(.019+.013*sin(l*3.9)));
          }
        }
      }
    }
    pos.needsUpdate=true;
    g.computeVertexNormals();
  };
}

// Heel strike → plant → toe roll → back kick → folded recovery → reach.
// Sample at a consistent phase rather than blending poses at the display rate.
const footKeys = [
  [-.248,.178,.068], [.028,.17,0], [.322,.262,-.376],
  [.448,.394,-.869], [.463,.486,-1.23], [.414,.566,-1.51],
  [.304,.611,-1.6], [.19,.602,-1.39], [.078,.531,-1.25],
  [-.029,.471,-1.01], [-.126,.428,-.71], [-.216,.4,-.438],
  [-.303,.372,-.211], [-.369,.344,-.015], [-.415,.321,.093],
  [-.423,.292,.138], [-.416,.258,.174], [-.386,.215,.157],
];
function shoeAt(u, component) {
  const n=footKeys.length, i=Math.floor(u*n)%n, t=u*n-Math.floor(u*n);
  const a=footKeys[(i+n-1)%n][component], b=footKeys[i][component];
  const c=footKeys[(i+1)%n][component], d=footKeys[(i+2)%n][component];
  return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}

// Short, asymmetric accents sampled in simulation time so a pause or a
// redraw of the same frame leaves every gesture in exactly the same pose.
function accent(t,from,peak,to){
  return smoothstep(t,from,peak)*(1-smoothstep(t,peak,to));
}
function impactPose(kind,t,dir,fatal){
  const drift=kind==='drift', ice=kind==='ice';
  const end=drift?.92:ice?.84:.72;
  if(t<0||(!fatal&&t>=end))return;
  t=Math.min(t,end);
  const settle=smoothstep(t,end-(drift?.18:ice?.224:.149),end);
  const weight=smoothstep(t,0,drift?.114:.105)*(fatal?1:1-settle);
  const down=fatal?settle:0;
  const p={drift,ice,dir,weight,down,t};
  if(drift){
    // Shield the face, pull the mittens in and flick the snow off twice.
    p.push=1-smoothstep(t,.162,.277);
    p.right=accent(t,.235,.365,.496);
    p.left=accent(t,.516,.64,.785);
    p.shake=sin((t-.222)*23.8)*smoothstep(t,.17,.329)*(1-smoothstep(t,.61,.834));
    p.bend=-.18-.49*p.push-.235*(p.right+p.left);
    p.twist=.19*dir*p.push+.39*(p.left-p.right);
    p.bank=.268*(p.right-p.left);
    p.squint=Math.max(.96*p.push,.68*p.right,.81*p.left);
    p.gasp=.14;
  }else if(ice){
    // The first heel slides away, then the opposite boot catches the body.
    p.skid=accent(t,.015,.214,.545);
    p.catch=accent(t,.26,.484,.74);
    p.sway=sin((t-.061)*15.9);
    p.bend=.014+.585*p.skid-.371*p.catch;
    p.twist=dir*(.316*p.skid-.357*p.catch);
    p.bank=dir*(.356*p.sway-.127*p.skid);
    p.squint=.74*accent(t,.31,.405,.53);
    p.gasp=.93*p.skid+.42*p.catch;
  }else{
    p.push=accent(t,0,.104,.278);
    p.spin=accent(t,.031,.268,.53);
    p.land=accent(t,.444,.548,.702);
    p.bend=-.132+.425*p.push-.456*p.land;
    p.twist=dir*(.46*p.push-.29*p.spin+.24*p.land);
    p.bank=dir*(.46*p.push-.29*p.spin+.24*p.land);
    p.squint=Math.max(.94*p.push,.89*p.land);
    p.gasp=.94*p.spin;
  }
  return p;
}

function balanceArm(a,side,p){
  const {weight,down,t,dir}=p;
  const lead=side*dir;
  let x,y,z,flex,wrist;
  if(p.kind){
    [x,y,z,flex,wrist]=reachForBalance(p,side);
  }else if(p.drift){
    const shield=p.push;
    const flick=side===1?p.right+.72*p.left:p.left+.72*p.right;
    // Brush across the parka before the elbows open and the wrists snap.
    x=mix(1.37-.91*flick,1.647,shield);
    y=mix(-.041-.26*flick,-.06,shield);
    z=mix(.215+1.02*flick,.29,shield);
    flex=mix(.385+.307*flick,.77,shield);
    wrist=mix(-1.36+1.31*flick,-.45,shield);
  }else if(p.ice){
    const circle=(t-.034)*15.9;
    x=.39+lead*.92*cos(circle);
    y=-.177;
    z=1.44+lead*.731*sin(circle)+.15*p.skid;
    flex=.631+.41*lead*sin(circle-.38);
    wrist=.239*lead*sin(circle-.58);
  }else{
    x=.24+lead*(.48*p.push-1.09*p.spin)+.493*p.land;
    y=-.264;
    z=1.03+lead*.53*p.push+(.65-.16*lead)*p.spin-.43*p.land;
    flex=.49+.617*p.push+.2*p.land;
    wrist=.087-.23*p.land;
  }
  a.upper.rotation.set(mix(a.upper.rotation.x,mix(x,.69,down),weight),
    mix(a.upper.rotation.y,side*mix(y,-.11,down),weight),
    mix(a.upper.rotation.z,side*mix(z,.36,down),weight));
  a.lower.rotation.x=mix(a.lower.rotation.x,mix(flex,.48,down),weight);
  a.lower.rotation.z=mix(a.lower.rotation.z,side*mix(wrist,-.303,down),weight);
}

export function makeRunner() {
  const root=new THREE.Group();
  const hips=joint(root), chest=joint(hips);
  const head=joint(chest,0,.913,-.035);
  const {pom, eyes, mouth, hairPose}=runnerHead(head), scarf=makeScarf(chest);
  const bag=jacket(chest);
  const legs=sides.map(side=>leg(hips,side)), arms=sides.map(side=>arm(chest,side));
  const hand=joint(arms[1].lower,0,-.337), weapon=makeBat();
  weapon.position.y=-.173;
  hand.add(weapon);
  const batTip=joint(weapon,0,1.25);
  const throwOrigin=joint(arms[1].lower,0,-.52);
  const powder=new Shapes();
  powder.ball(0xf1fbff,0,0,0,.145,.143,.145,0,0,0,22);
  const snowball=powder.attach(throwOrigin);
  const axis=new THREE.Vector3(0,1,0), aim=new THREE.Vector3();
  const local=new THREE.Quaternion(), shoulder=new THREE.Quaternion(), target=new THREE.Euler();
  const feet=legs.map(leg=>leg.foot), contacts=[0,0];
  // Use the support surface of the actual rig during contact. A fixed
  // bounding sphere would make the boots float or push the hat into the road.
  let lowY=0;
  function support(part){
    if(!part.isMesh)return;
    const m=part.matrixWorld.elements, p=part.geometry.attributes.position.array;
    const x=m[1],y=m[5],z=m[9],h=m[13];
    if(h>1&&part.parent===head)return;
    for(let i=0;i<p.length;i+=3){
      const height=x*p[i]+y*p[i+1]+z*p[i+2]+h;
      if(height<lowY)lowY=height;
    }
  }
  const centre=new THREE.Vector3();
  let prevTime=-1, lagLean=0, lagRise=0;
  function pose({time=0, step=0, jump=0, lean=0, hurt=0, catchGift=0, mode='run',
    bat=false, batAge=10, batFade=1, swingAge=10, swingLow=false, throwAge=-1,
    rollAge=-1, rollKind='box', rollHeight=0, rollSide=1, rollFatal=false,
    contactPose=null, reaction=null, reactionAge=-1, reactionSide=1, reactionFatal=false,
    speed=9.55, vy=0, land=0, slip=0, turn=1, intro=0, stop=mode==='run'?0:1}) {
    const greeting=mode==='intro';
    const wink=greeting?smoothstep(intro,.19,.28)*(1-smoothstep(intro,.365,.442)):0;
    const wave=greeting?smoothstep(intro,0,.195)*(1-smoothstep(intro,.454,.707)):0;
    if(greeting)stop=1-smoothstep(intro,.61,1);
    const win=mode==='win';
    const run=1-stop, stride=smoothstep(speed,9.55,14.8);
    const air=smoothstep(jump,0,.48);
    const up=clamp(vy/8.9,-1,1)*air;
    const dive=smoothstep(-vy,-1,6)*air;
    const dt=time-prevTime;
    if(dt<0||dt>.28){lagLean=lean;lagRise=up}
    else{
      lagLean=mix(lagLean,lean,1-Math.exp(-dt*9.5));
      lagRise=mix(lagRise,up,1-Math.exp(-dt*11));
    }
    prevTime=time;
    const beat=2*step-.65;
    const swing=cos(step+.06), follow=sin(step+.28);
    const walk=run*(1-air)*(1-.83*slip);
    const cheer=win?(.5-.5*cos(time*9))*stop:0;
    const balance=sin(time*18)*slip;
    const rolling=rollAge>=0&&(rollFatal||rollAge<.9);
    const brace=rolling?smoothstep(rollAge,0,.098)*(rollFatal?1:1-smoothstep(rollAge,.699,.90)):0;
    const tuck=rolling?smoothstep(rollAge,.016,.155)*(1-smoothstep(rollAge,.455,.64)):0;
    const plant=rolling?smoothstep(rollAge,.49,.63)*(1-smoothstep(rollAge,.667,.821)):0;
    const spent=rolling&&rollFatal?smoothstep(rollAge,.65,.90):0;
    hips.rotation.set(0,0,0);
    pom.scale.setScalar(1-.29*tuck);
    if(rolling){bat=false;swingAge=-1;throwAge=-1}
    // Lead with the torso, then uncurl the elbow before the barrel crosses
    // the centreline at 145 ms. The opposite arm keeps the runner balanced.
    const active=swingAge>=0&&swingAge<.45;
    const coil=active?smoothstep(swingAge,0,.063):0;
    const sweep=active?smoothstep(swingAge,.045,.211):0;
    const recover=active?smoothstep(swingAge,.245,.45):0;
    const reach=coil*(1-recover)*run;
    const carry=(bat||active)?Math.max(coil,smoothstep(batAge,0,.16))*(1-recover)*run*batFade:0;
    const twist=mix(-.57,.96,sweep);
    const low=swingLow?reach*smoothstep(swingAge,.05,.14):0;
    // Load the right shoulder, rotate the body, then lead with the elbow.
    // The flight takes over at 220 ms while the arm is still extending.
    const throwing=throwAge>=0&&throwAge<.54&&mode==='run'&&!carry;
    const toss=throwing?smoothstep(throwAge,0,.115)*(1-smoothstep(throwAge,.30,.54)):0;
    const drive=toss?smoothstep(throwAge,.084,.239):0;
    const response=reaction&&!rolling&&!greeting&&!win&&!throwing&&!active
      ?contactPose||impactPose(reaction,reactionAge,reactionSide,reactionFatal):null;
    const pressure=response?response.weight*(1-air):0;
    snowball.visible=throwing&&throwAge<.22;
    if(snowball.visible)snowball.scale.setScalar(.24+.76*smoothstep(throwAge,0,.055));
    // The pelvis is lowest when the supporting foot is under the body.
    // The head and satchel follow a little later for step-by-step overlap.
    const recoil=cos(beat);
    let pelvis=mix(.713+.005*sin(4*time),.672-(.054+.01*stride)*recoil*walk,run)
      +.032*cheer-.107*land-.073*hurt-.039*lean*lean;
    if(pressure){
      const p=response;
      const crouch=p.kind?p.pelvis:p.drift?pelvis-.066*p.push-.04*(p.right+p.left):
        p.ice?.636-.135*p.skid-.078*p.catch:.646-.119*p.land;
      pelvis=mix(pelvis,mix(crouch,.412,p.down),pressure);
    }
    const wind=lean-lagLean;
    hips.position.set(.045*follow*walk-.063*wind+.053*balance,pelvis,0);
    chest.rotation.set(
      (-.21-.06*stride)*run-.052*cos(beat-.55)*walk+.14*jump+.1*up-.19*land+.31*hurt,
      -.236*swing*walk-.29*lean+.14*air+.23*balance,
      -.36*lean-.069*follow*walk+.053*cheer+.145*balance, 'ZXY');
    head.rotation.set(.16*run+.037*cos(beat-.86)*walk-.11*jump-.094*hurt+.07*land,
      .16*swing*walk-.205*lean+.125*stop*sin(2.4*time)-.11*jump+.23*stop*(1-turn),
      .19*lean+.042*follow*walk+.03*cos(time*3)-.075*balance);
    if(reach){
      chest.rotation.y=mix(chest.rotation.y,twist,reach);
      chest.rotation.x-=.15*low;
      chest.rotation.z+=reach*mix(-.12,.18,sweep);
      head.rotation.y=mix(head.rotation.y,-twist*.79,reach);
      head.rotation.z-=.12*reach;
    }
    if(toss){
      const yaw=mix(-.56,.64,drive);
      chest.rotation.y=mix(chest.rotation.y,yaw,toss);
      chest.rotation.x+=toss*mix(.18,-.116,drive);
      chest.rotation.z=mix(chest.rotation.z,mix(-.1,.132,drive)-.105*lean,toss);
      head.rotation.y=mix(head.rotation.y,-yaw*.89,toss);
      head.rotation.x=mix(head.rotation.x,.18-chest.rotation.x,toss);
      head.rotation.z-=toss*chest.rotation.z*.65;
    }
    if(greeting){
      chest.rotation.y+=stop*(.21-.11*wave);
      head.rotation.y+=stop*(-.27+.16*wave);
      // A tiny dip leads the wink. The chin lifts again as the laugh opens.
      const dip=smoothstep(intro,.118,.254)*(1-smoothstep(intro,.302,.438));
      const release=smoothstep(intro,.32,.49)*(1-smoothstep(intro,.52,.686));
      head.rotation.z+=.148*wave+.065*dip-.052*release;
      head.rotation.x+=.051*stop-.071*dip+.062*release;
      head.rotation.y+=.038*release-.026*dip;
    }
    head.position.y=.945+.015*walk*cos(beat+.39)-.022*land+.016*wave;
    pom.rotation.set(.29*sin(beat-.39)*walk+.049*sin(8*time)-.24*lagRise,-.41*twist*reach,
      .2*follow*walk+.63*wind+.26*lean);
    if(response){
      const p=response, w=p.weight, awake=1-p.down;
      hips.position.x+=pressure*awake*(p.kind?p.shift:p.drift?-.082*p.bank:p.ice?-.118*p.dir*p.sway:.127*p.bank);
      chest.rotation.set(mix(chest.rotation.x,mix(p.bend,-.671,p.down),w),
        mix(chest.rotation.y,p.twist*awake,w),mix(chest.rotation.z,p.bank*awake,w),'ZXY');
      const nod=p.kind?p.nod:p.drift?-.056*p.push+.145*(p.right+p.left):p.ice?-.099*p.skid:.165*p.spin;
      head.rotation.x=mix(head.rotation.x,mix(-.51*p.bend+nod,-.104,p.down),w);
      head.rotation.y=mix(head.rotation.y,(p.drift?.56*p.shake-.33*p.twist:-.83*p.twist)*awake,w);
      head.rotation.z=mix(head.rotation.z,(-.63*p.bank+(p.drift?.195*p.shake:0))*awake,w);
      head.position.y-=w*(.045*p.squint+.04*p.down);
      pom.rotation.z+=w*awake*(p.drift?.6*p.shake:-.84*p.bank);
    }
    const pivot=greeting?sin(PI*smoothstep(intro,.535,.958)):win?-sin(PI*turn):0;
    hairPose(time,step,walk,lean,wind,jump,up,land,wave,pivot,mode==='run');
    pom.position.z=.018+.024*walk*cos(beat)+.053*land;
    // The smile leads the cheek by a few frames. The jaw eases shut on
    // the wink, then drops into the open laugh as both lids release.
    const blinkPhase=euclideanModulo(time+.71+.12*sin(time*1.63),2.86);
    const blink=smoothstep(blinkPhase,1.31,1.375)*(1-smoothstep(blinkPhase,1.398,1.52));
    const squeeze=greeting?0:Math.max(blink,.81*hurt,.94*tuck,.72*plant,response?response.squint*response.weight:0);
    const beam=greeting?smoothstep(intro,.028,.208)*(1-smoothstep(intro,.57,.79)):0;
    const laugh=greeting?smoothstep(intro,.318,.506)*(1-smoothstep(intro,.55,.77)):0;
    const grin=greeting?.19+.58*beam+.22*laugh:win?.73+.25*cheer:.18*(1-spent)*(1-(response?.weight||0));
    const jaw=greeting?-.65+.81*beam-1.11*wink+.69*laugh:win?.12+.67*cheer:-.39+(response?response.gasp*response.weight:0);
    const turnY=root.rotation.y+head.rotation.y+chest.rotation.y;
    // Short, purposeful saccades precede the head motion. The gaze
    // returns to the player when the parcel settles into both hands.
    const glance=greeting?smoothstep(intro,.036,.086)*(1-smoothstep(intro,.423,.487)):0;
    const giftLook=win?smoothstep(turn,.45,.93)*(1-smoothstep(catchGift,.53,1)):0;
    const gaze=greeting||win?-.041*sin(turnY)+.007*glance+.018*giftLook-.003:0;
    const gazeY=greeting?.002-.005*glance+.003*laugh:win?.003-.006*catchGift+.009*giftLook:0;
    eyes[0](Math.max(squeeze,wink),cheer+.36*wave-.22*wink,gaze,gazeY,grin);
    eyes[1](squeeze,cheer+.78*wave+.39*wink,gaze,gazeY,grin+.15*wink);
    mouth(jaw,grin,wink);

    bag.position.set(.017*follow*walk-.021*lagLean,
      .049*walk*sin(beat+.92)+.058*land-.051*lagRise,
      .014+.021*walk*(1+sin(beat-.36))+.04*jump);
    bag.rotation.set(.048*cos(beat-.46)*walk+.061*land,.046*follow*walk,.09*wind+.041*walk*swing);
    if(response){
      const p=response, w=p.weight*(1-p.down);
      bag.rotation.z-=.36*w*p.bank;
      bag.rotation.y-=.4*w*p.twist;
      bag.position.y+=w*.055*p.squint;
    }
    scarf(time,run,lagLean+(response?.bank||0)*.57*pressure,jump,lagRise,step,land,brace);

    for(let i=0;i<2;i++){
      const side=sides[i], l=legs[i], a=arms[i];
      // Shorten ground contact as street speed rises. This keeps the planted
      // sole moving back at the track velocity while the leg recovers in air.
      const phase=step+(i===0?PI:0);
      const u=euclideanModulo(phase/TAU+.048*stride*sin(phase-.329),1);
      const front=side>0;
      const travel=run*(1-.89*slip);
      let z=mix(travel*shoeAt(u,0)+side*slip*.19,front?-.37+.073*jump:.36+.053*up,air);
      let pitch=mix(travel*shoeAt(u,2),front?-.18-.27*up:-1.39+.48*dive,air);
      let ankle=mix(mix(.174,shoeAt(u,1),travel),front?.428+.108*jump-.095*dive:.47+.123*jump,air);
      let roll=side*(.045+air*(front?.26:.15)+.43*slip)-lean*.108;
      if(pressure&&response.kind){
        const p=response, lead=side*p.dir>0;
        const [depth,tilt,up,spread]=stumbleStep(p,lead);
        z=mix(z,mix(depth,lead?-.139:.045,p.down),pressure);
        pitch=mix(pitch,tilt*(1-p.down),pressure);
        ankle=mix(ankle,mix(up,.179,p.down),pressure);
        roll=mix(roll,side*mix(spread,.137,p.down),pressure);
      }else if(pressure){
        // Blend the boot targets before solving the two-bone chain. A real
        // jump keeps its existing knee positions and takes priority here.
        const p=response, lead=side*p.dir>0;
        // The second skate cannot lift until the first heel is back down.
        const kick=p.ice?(lead?accent(p.t,.021,.198,.348):.68*accent(p.t,.353,.506,.709)):0;
        const turn=p.spin||0;
        const load=pressure*(p.drift?p.down:1);
        const depth=p.ice?(lead?-.508*p.skid+.17*p.catch:.163*p.skid-.404*p.catch):
          (lead?-.128-.208*turn:.109+.22*turn);
        z=mix(z,mix(depth,lead?-.139:.045,p.down),load);
        pitch=mix(pitch,.54*kick+(lead?.245:-.93)*turn,load);
        ankle=mix(ankle,.178+.31*kick+(lead?.24:.389)*turn,load);
        roll=mix(roll,side*(.171+.18*kick+.197*turn),load);
      }
      const heel=pitch>0?.118:.259;
      const floor=.174*cos(pitch)+heel*Math.abs(sin(pitch));
      const h=Math.max(floor,ankle)+.002*pressure;
      const dy=pelvis-h;
      const bend=acos(Math.min(.999,hypot(dy,z)/.56));
      const thigh=atan2(-z,dy)+bend;
      l.upper.rotation.set(thigh,-.066*side-.12*lean,roll,'YZX');
      l.lower.rotation.x=-2*bend;
      l.foot.rotation.set(pitch-thigh+2*bend,0,-roll*.82,'XZY');
      const excess=Math.max(0,hypot(dy,z)-.56);
      contacts[i]=(1-smoothstep(h-floor+excess,.003,.033))*(1-smoothstep(jump,0,.035));
      const pump=(-.34-side*swing*(1.09+.1*stride))*run;
      const airborneReach=front?-.97+.7*dive:.76-.52*dive;
      const lift=2.24+.36*turn+.24*cheer;
      const angle=mix(pump,airborneReach,air);
      const flare=.152+.168*run+.098*follow*side+.24*land+.61*hurt+.49*slip+.24*Math.max(0,side*lean);
      a.upper.rotation.set(
        mix(angle,-.23,win?stop:0),-.20*side*run,
        side*mix(flare,win?lift:.2,stop)+side*air*(.4+.49*dive)+balance*.48);
      a.lower.rotation.x=mix(.17,1.31-.33*side*swing,run)-air*(front?.97:.56);
      a.lower.rotation.z=-.143*side;
      if(response)balanceArm(a,side,response);
      if(!front && wave){
        a.upper.rotation.z=mix(a.upper.rotation.z,-1.685,wave);
        a.upper.rotation.x=mix(a.upper.rotation.x,.36,wave);
        a.lower.rotation.z=mix(a.lower.rotation.z,-1.31-.43*sin(intro*32),wave);
        a.lower.rotation.x=mix(a.lower.rotation.x,.28,wave);
      }
      if(catchGift){
        a.upper.rotation.x=mix(a.upper.rotation.x,.94,catchGift)
        a.upper.rotation.z=mix(a.upper.rotation.z,.17*side,catchGift)
        a.lower.rotation.x=mix(a.lower.rotation.x,.67,catchGift)
        a.lower.rotation.z=mix(a.lower.rotation.z,-.02*side,catchGift)
      }
    }
    if(toss){
      const {upper,lower}=arms[1], other=arms[0];
      const arc=smoothstep(throwAge,.099,.272);
      const snap=smoothstep(throwAge,.151,.253);
      const finish=smoothstep(throwAge,.222,.353);
      const elevation=.125+.58*smoothstep(throwAge,.106,.267)-1.777*finish;
      const azimuth=mix(-.27,1.53,arc)+.47*finish;
      // Specify the throw in the runner's frame. Undo the torso twist so
      // the ball clears the hat even during a lane change.
      target.set(0,azimuth,PI/2+elevation,'YZX');
      shoulder.setFromEuler(target).multiply(local.setFromAxisAngle(axis,-PI/2-.52*(1-snap)-.753*finish));
      shoulder.premultiply(local.copy(chest.quaternion).invert());
      // Route the backswing out and around the bag. Interpolating directly
      // from a trailing arm can flip the shortest arc midway through the lift.
      if(throwAge<.115){
        target.set(0,-.52,1.37);
        upper.quaternion.slerp(local.setFromEuler(target),smoothstep(throwAge,0,.068));
        upper.quaternion.slerp(shoulder,smoothstep(throwAge,.042,.115));
      }else upper.quaternion.slerp(shoulder,toss);
      const flex=1.1+.125*smoothstep(throwAge,.099,.156)-1.12*snap+.354*finish;
      lower.rotation.x=mix(lower.rotation.x,flex,toss);
      lower.rotation.z*=1-toss;
      other.upper.rotation.x=mix(other.upper.rotation.x,.85-2.21*drive,toss);
      other.upper.rotation.z=mix(other.upper.rotation.z,-.54-.25*drive,toss);
      other.lower.rotation.x=mix(other.lower.rotation.x,.73+.35*drive,toss);
    }
    hand.visible=carry>0&&(!active||swingAge<.37);
    if(rolling){
      const back=rollKind==='snow';
      const spin=smoothstep(rollAge,.045,.635);
      const arc=sin(PI*spin);
      const shoulderLead=rollSide*arc;
      const dip=plant*.31;
      const crouch=.52+.14*spent;
      chest.rotation.set(mix(chest.rotation.x,-crouch-.215*tuck-dip,brace),
        mix(chest.rotation.y,.24*shoulderLead,brace),mix(chest.rotation.z,-.12*shoulderLead,brace),'ZXY');
      head.rotation.set(mix(head.rotation.x,.27-1.05*tuck+.068*plant-.39*spent,brace),
        mix(head.rotation.y,-.2*shoulderLead,brace),mix(head.rotation.z,.17*shoulderLead,brace));
      head.position.y=mix(head.position.y,.94-.119*tuck-.049*plant,brace);
      pom.rotation.x+=tuck*.49;
      bag.position.multiplyScalar(1-brace);
      bag.rotation.set(mix(bag.rotation.x,.16*shoulderLead,brace),
        mix(bag.rotation.y,.07*arc,brace),mix(bag.rotation.z,.05*shoulderLead,brace));
      for(let i=0;i<2;i++){
        const leg=legs[i], arm=arms[i], side=sides[i], lead=side*rollSide;
        const thigh=.974+.67*tuck+.135*plant+lead*(.133-.041*tuck)+.41*spent;
        const knee=-1.864-.43*tuck-.23*plant-.49*spent;
        leg.upper.rotation.x=mix(leg.upper.rotation.x,thigh,brace);
        leg.upper.rotation.y=mix(leg.upper.rotation.y,-side*.12,brace);
        leg.upper.rotation.z=mix(leg.upper.rotation.z,side*(.21-.1*tuck),brace);
        leg.lower.rotation.x=mix(leg.lower.rotation.x,knee,brace);
        leg.foot.rotation.x=mix(leg.foot.rotation.x,-thigh-knee-.42*tuck,brace);
        leg.foot.rotation.z=mix(leg.foot.rotation.z,-side*(.21-.1*tuck),brace);
        const catchSide=lead>0?plant:0;
        arm.upper.rotation.set(mix(arm.upper.rotation.x,.59+.72*tuck+.21*catchSide,brace),
          mix(arm.upper.rotation.y,-side*.12,brace),mix(arm.upper.rotation.z,side*(.48-.24*tuck+.16*plant-.31*catchSide),brace));
        arm.lower.rotation.x=mix(arm.lower.rotation.x,.78+.56*tuck-.65*catchSide,brace);
        arm.lower.rotation.z=mix(arm.lower.rotation.z,-side*.45,brace);
        contacts[i]*=1-brace;
      }
      // Rotate about the folded body's mass centre rather than the ankles.
      // A hard impact from a boulder sends the runner over the other shoulder.
      hips.rotation.set((back?1:-1)*TAU*spin,.205*shoulderLead,(back?.33:.21)*shoulderLead,'ZYX');
      centre.set(0,.27,-.206).applyQuaternion(hips.quaternion);
      // The folded shoulders need more clearance than the rounded back.
      // Sample the same contact arc in reverse for a backward roll.
      const phase=back?.68-rollAge:rollAge;
      const crown=smoothstep(phase,.16,.271)*(1-smoothstep(phase,.271,.37));
      const rock=smoothstep(phase,.33,.41)*(1-smoothstep(phase,.452,.51));
      const height=mix(pelvis+.27,.711-.117*plant+.39*crown-.109*rock-.113*spent,brace);
      const fall=rollHeight+mix(pelvis,.672,brace)+.27-10.2*rollAge*rollAge;
      hips.position.set(hips.position.x*(1-brace)-centre.x,
        Math.max(height,fall)-centre.y,-.206-centre.z);
      lowY=.014;
      root.updateWorldMatrix(true,true);
      hips.traverseVisible(support);
      hips.position.y+=Math.max(0,.014-lowY);
    }
    if(carry>0){
      const {upper,lower}=arms[1];
      upper.rotation.x=mix(upper.rotation.x,-.14-.41*swing,carry);
      upper.rotation.z=mix(upper.rotation.z,.48+.065*follow+.15*Math.max(0,lean),carry);
      lower.rotation.x=mix(lower.rotation.x,1.24-.19*swing,carry);
      if(reach){
        const extend=smoothstep(swingAge,.063,.149);
        const fold=smoothstep(swingAge,.152,.25);
        target.set(mix(-.57,1.58,extend)-.47*fold-.21*low,
          mix(-.31,.27,extend)+.32*fold,mix(.96,.04,extend),'YXZ');
        upper.quaternion.slerp(local.setFromEuler(target),reach);
        lower.rotation.x=mix(lower.rotation.x,1.06-.85*extend+.69*fold,reach);
        const other=arms[0];
        other.upper.rotation.x=mix(other.upper.rotation.x,.75-1.9*sweep,reach);
        other.upper.rotation.z=mix(other.upper.rotation.z,-.51-.18*sweep,reach);
        other.lower.rotation.x=mix(other.lower.rotation.x,1.07-.37*sweep,reach);
      }
      // Resolve the bat direction in the runner's frame, keeping the
      // handle planted in the mitten even while the shoulder is turning.
      const arc=active?smoothstep(swingAge,.052,.23):0;
      const yaw=mix(2.08+.17*swing,2.38,coil)-4.21*arc;
      const pitch=mix(1.05-.12*swing,.42,coil)-.39*smoothstep(arc,.02,.57)
        -.28*low+.48*smoothstep(arc,.64,1);
      aim.set(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
      local.copy(chest.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert();
      hand.quaternion.setFromUnitVectors(axis,aim).premultiply(local);
      const pop=Math.max(coil,smoothstep(batAge,0,.15));
      hand.scale.setScalar((pop+.125*sin(pop*PI))*(active?1-smoothstep(swingAge,.26,.37):1)*batFade);
    }
  }
  pose({mode:'idle'});
  return {root,pose,feet,contacts,batTip,throwOrigin,head,chest,bag,pom};
}

function winterCoat(parent) {
  const s = new Shapes();
  const arms = [];
  for (const dir of sides) {
    s.block(ink,.281*dir,.103,.119,.351,.205,.52,.094);
    s.block(0x653550,.281*dir,.214,.057,.306,.32,.353,.114);
    s.block(0x311a36,.281*dir,.048,.125,.364,.088,.53,.041);
  }
  s.lathe(wine,0,0,0,[[0,.234],[.61,.234],[.65,.319],[.498,1.079],[.418,1.191],[0,1.21]],.78,28);
  s.lathe(ruby,0,0,0,[[.645,.302],[.679,.404],[.637,.63],[.573,.918],[.562,1.11],[.61,1.312],
    [.594,1.512],[.532,1.683],[.432,1.81],[0,1.83]],.80,32);
  s.lathe(snow,0,0,0,[[.577,.166],[.673,.164],[.708,.209],[.716,.301],[.696,.353],[.631,.374]],.83,32);
  for(const [h,r] of [[.389,.683],[.645,.64],[.677,.634]]) s.lathe(gold,0,h,0,[[r,0],[r,.019]],.808,32);
  // Snowflake trim follows the conical cut of the coat.
  const embroidery = new Shapes();
  knit(embroidery,.521,.69,.156,15,new THREE.Color(snow));
  const hem = embroidery.attach(parent);
  const pts=hem.geometry.attributes.position;
  for(let i=0; i<pts.count; i++) {
    const k=1-(pts.getY(i)-.39)*.27;
    pts.setXYZ(i,pts.getX(i)*k,pts.getY(i),pts.getZ(i)*.804*k);
  }
  s.block(snow,0,.722,.496,.143,.762,.084,.031,-.155);
  s.block(snow,0,1.375,.454,.143,.661,.084,.031);
  s.lathe(0x421933,0,0,0,[[.557,.954],[.594,.969],[.584,1.11],[.567,1.131]],.839,30);
  s.block(gold,0,1.048,.517,.258,.184,.073,.028);
  s.block(0x7d2617,0,1.048,.552,.184,.12,.038,.015);
  s.star(gold,0,1.046,.57,.058,.013);
  for (const side of sides) {
    const sleeve = joint(parent,side*.473,1.55,0);
    sleeve.rotation.z = side*.607;
    const a = new Shapes();
    a.ball(wine,0,-.213,0,.231,.467,.244);
    a.ball(ruby,0,-.188,.044,.219,.416,.228);
    a.attach(sleeve);
    const forearm = joint(parent,side*.76,1.123,.086);
    forearm.rotation.x = side===1 ? -1.533 : -2.057;
    forearm.rotation.z = side*.232;
    const b = new Shapes();
    b.ball(ruby,0,-.116,0,.216,.337,.212);
    b.lathe(gold,0,0,0,[[.209,-.256],[.216,-.207]],1,16);
    b.ball(snow,0,-.326,0,.24,.135,.229);
    b.ball(wine,0,-.501,0,.145,.173,.154);
    b.ball(scarlet,0,-.485,.023,.14,.162,.148);
    b.ball(scarlet,-.122*side,-.458,.072,.077,.102,.069);
    b.attach(forearm);
    arms.push({sleeve,forearm});
  }
  s.ball(frost,0,1.744,0,.647,.213,.488);
  for (let i=0;i<15;i++) {
    const t=i*TAU/15;
    s.ball(snow,.506*sin(t),1.775-.068*cos(t),.372*cos(t),.191,.185,.179);
  }
  s.attach(parent);
  return arms;
}

function santaHead(head) {
  const s = new Shapes(7), eye = new Shapes(6), lids=joint(head,0,.026,.419);
  s.ball(frost,0,-.055,-.052,.503,.451,.439,0,0,0,20);
  s.surface=1;
  s.ball(0xffad83,0,0,.071,.438,.382,.37,0,0,0,32);
  s.surface=7;
  s.ball(frost,0,-.311,.223,.431,.394,.337);
  s.ball(snow,0,-.369,.268,.391,.388,.297,0,0,0,20);
  for(const side of sides) {
    s.surface=1;
    s.ball(0xff755d,.267*side,-.056,.34,.124,.084,.064,0,.45*side);
    s.surface=7;
    s.ball(snow,.395*side,-.088,.146,.123,.27,.198,.22,.11,.21*side);
    s.ball(0xe4efff,.317*side,-.275,.374,.128,.255,.112,.284,.063,.425*side);
    s.ball(snow,.226*side,-.343,.436,.132,.243,.11,.244,.09,.38*side);
    s.ball(snow,.104*side,-.477,.462,.124,.215,.105,.148,.22,.063*side);
    eye.ball(snow,.148*side,0,0,.068,.075,.035,0,.32*side);
    eye.ball(ink,.146*side,-.003,.029,.04,.055,.022,0,.32*side);
    eye.ball(snow,.146*side-.009,.018,.048,.013,.017,.007);
    s.ball(snow,.165*side,.122,.39,.122,.043,.041,0,.34*side,-.125*side);
    s.ball(frost,.151*side,-.138,.524,.203,.083,.086,.01,.306*side,.027*side);
    s.ball(snow,.142*side,-.119,.533,.196,.073,.091,.01,.293*side,-.186*side);
  }
  s.ball(ink,0,-.215,.545,.125,.112,.052);
  s.ball(0xfa505c,0,-.28,.573,.068,.034,.023);
  s.ball(snow,0,-.201,.591,.086,.025,.014);
  s.surface=1;
  s.ball(0xff7451,0,-.042,.514,.116,.085,.097,0,0,0,20);
  s.ball(0xffbd9b,-.021,-.012,.602,.037,.018,.012);
  s.surface=3;
  s.lathe(ruby,0,0,0,[[.47,.229],[.454,.363],[.425,.459],[.36,.541],[.226,.596],[0,.616]],1,32);
  s.lathe(gold,0,0,0,[[.446,.396],[.444,.419]],1,32);
  s.lathe(snow,0,0,0,[[.38,.158],[.469,.153],[.516,.179],[.531,.264],[.509,.33],[.412,.371]],1,32);
  s.star(gold,0,.303,.524,.112,.026,8);
  s.ball(0x22dce6,0,.302,.556,.046,.048,.03);
  s.attach(head);
  eye.attach(lids,enamel);
  return lids;
}

function winterStaff(parent) {
  const s = new Shapes();
  s.lathe(0x0faacb,0,0,0,[[0,.014],[.043,.014],[.043,2.351],[0,2.35]],1,12);
  for(let i=0;i<10;i++) {
    s.lathe(frost,0,.138+i*.212,0,[[.043,-.023],[.047,-.02],[.047,.031],[.043,.034]],1,12);
  }
  for(const y of [.084,1.247,1.601,2.165,2.305]) s.ball(gold,0,y,0,.076,.094,.076);
  s.star(0x026dcd,0,2.536,0,.314,.048,8);
  s.star(0x42efff,0,2.536,.047,.276,.028,8);
  s.star(snow,0,2.536,.082,.186,.018,8);
  s.ball(gold,0,2.535,.125,.066,.066,.042);
  s.attach(parent,enamel);
}

function parcel(parent) {
  const s = new Shapes();
  s.block(0x009d9b,0,0,0,.706,.569,.646,.042);
  s.block(0x007582,0,.183,0,.716,.058,.658,.014);
  s.block(teal,0,.242,0,.752,.144,.693,.03);
  s.block(gold,0,.006,0,.139,.627,.705,.014);
  s.block(gold,0,.007,0,.769,.631,.14,.011);
  s.block(0xffd831,0,.006,.355,.107,.628,.009);
  for(const side of sides) {
    s.ball(0xff9712,side*.121,.384,0,.155,.066,.086,0,0,side*.354);
    s.ball(gold,side*.113,.411,0,.156,.064,.08,0,0,side*.494);
    s.ball(0xd96609,side*.127,.407,.058,.101,.027,.028,0,0,side*.484);
    s.star(0xffe17a,side*.212,-.068,.324,.08,.008,4,-side*.27);
  }
  s.ball(0xffde33,0,.381,.015,.083,.085,.091);
  s.attach(parent,enamel);
}

export function makeSanta() {
  const root = new THREE.Group();
  const head = joint(root,0,2.22,.04);
  const staff = joint(root,-.858,0,.568);
  const gift = joint(root,.803,1.537,.819);
  const [left,right]=winterCoat(root);
  const lids=santaHead(head);
  winterStaff(staff);
  parcel(gift);
  function pose(time = 0, handoff = 0) {
    const release=smoothstep(handoff,0,.29), wave=smoothstep(handoff,.28,.96);
    const lift=sin(PI*handoff);
    head.rotation.set(.041*sin(3.2*time)-.062-.125*lift+.082*wave,
      .104*sin(1.7*time)+.53*lift+.125*wave,-.048+.029*cos(2*time)+.06*wave);
    head.position.y=2.22+.013*sin(2.6*time)+.035*lift;
    lids.scale.y=1-.92*smoothstep(cos(time*2.7+.58*sin(time*1.2)+2.5),.993,1);
    staff.rotation.z=.049+.014*sin(2*time)+.027*lift;
    left.forearm.rotation.z=-.325-2.6*(staff.rotation.z-.049);
    // Pivot the upper arm from the shoulder and carry the elbow with it.
    const waving=wave*sin(time*5.7);
    const reach=.607+.63*wave+.105*waving;
    right.sleeve.rotation.z=reach;
    right.forearm.position.set(.473+.518*sin(reach),1.55-.518*cos(reach),.086);
    right.forearm.rotation.x=-1.636-.053*sin(3*time)-.73*release-.53*wave;
    right.forearm.rotation.z=.097+.25*release+.38*waving;
    gift.position.set(.803,1.537+.022*sin(3*time),.819);
    gift.rotation.set(.06,-.301,.04*cos(3*time));
  }
  pose();
  return {root,pose,gift};
}
