import * as THREE from 'three';
import {groomLock} from './groom.js';
import {BAT_BEAT} from './race.js';
import {roverFace} from './delivery-motion.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const navy = 0x182141, rubber = 0x242239, steel = 0x9aadd0, white = 0xf6fdff;
const lit = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x191b28, shininess: 21 });
const shell = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x565463, shininess: 43 });
const { sin, cos, PI, max, min, abs } = Math;
const { smoothstep, lerp } = THREE.MathUtils;
const bright = new THREE.MeshBasicMaterial({ vertexColors: true });
const templates = new Map();
const distant = new WeakMap();

// The two detail levels share vertices, skin weights and materials. The distant
// index skips intermediate rows, retaining seams, flange ends and bevel tangents.
function gridIndices(width,height,step=2,reverse=false){
  const indices=[];
  for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
    const a=y*(width+1)+x, b=a+min(step,height-y)*(width+1);
    const c=b+min(step,width-x), d=a+min(step,width-x);
    if(reverse)indices.push(a,d,b,b,d,c);
    else indices.push(a,b,d,b,c,d);
  }
  return indices;
}

// Project an indexed box grid onto its inner cuboid plus a spherical bevel.
// Separate UVs are retained per face, but normals agree across all twelve edges.
function roundedBox(w,h,d,r){
  const steps=r>=.086?3:r>=.04?2:1, n=2*steps+1;
  const g=new THREE.BoxGeometry(1,1,1,n,n,n);
  const {position,normal}=g.attributes;
  const point=new THREE.Vector3(),dir=new THREE.Vector3();
  const radius=min(r,w/2,h/2,d/2);
  const bevel=x=>Math.sign(x)*max(0,abs(x)-.5/n);
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    dir.set(bevel(point.x),bevel(point.y),bevel(point.z)).normalize();
    normal.setXYZ(i,dir.x,dir.y,dir.z);
    position.setXYZ(i,Math.sign(point.x)*(w/2-radius)+dir.x*radius,
      Math.sign(point.y)*(h/2-radius)+dir.y*radius,
      Math.sign(point.z)*(d/2-radius)+dir.z*radius);
  }
  if(steps>1){
    const far=[], stops=[0,steps,steps+1,n];
    for(let face=0;face<6;face++)for(let y=0;y<3;y++)for(let x=0;x<3;x++){
      const a=(face*(n+1)+stops[y])*(n+1)+stops[x];
      const b=a+(stops[y+1]-stops[y])*(n+1), w=stops[x+1]-stops[x];
      far.push(a,b,a+w,b,b+w,a+w);
    }
    g.farIndex=far;
  }
  return g;
}

function bakeDistanceLevel(geometry,list){
  if(!list.some(g=>g.farIndex))return;
  const index=[];
  let offset=0;
  for(const g of list){
    const src=g.farIndex||g.index.array;
    for(let i=0;i<src.length;i++)index.push(src[i]+offset);
    offset+=g.attributes.position.count;
  }
  const far=new THREE.BufferGeometry();
  for(const [key,attribute] of Object.entries(geometry.attributes))far.setAttribute(key,attribute);
  far.setIndex(index);
  distant.set(geometry,far);
}

// Author in local coordinates, then batch each moving part by material just once.
class Part extends THREE.Group {
  child(x, y, z) {
    const p = new Part();
    this.add(p);
    p.surface=this.surface;
    p.position.set(x, y, z);
    return p;
  }
  joint(name, x, y, z) {
    const p = this.child(x,y,z);
    p.name = name;
    return p;
  }
  shape(geometry, tint, x, y, z, material = lit) {
    const p = this.child(x, y, z);
    const params=geometry.parameters;
    if(geometry.type==='SphereGeometry' && params.widthSegments>=10)
      geometry.farIndex=gridIndices(params.widthSegments,params.heightSegments);
    else if(geometry.type==='TorusGeometry')
      geometry.farIndex=gridIndices(params.tubularSegments,params.radialSegments,2,true);
    else if(geometry.type==='PlaneGeometry'&&params.widthSegments>=20&&params.heightSegments>=4)
      geometry.farIndex=gridIndices(params.widthSegments,params.heightSegments);
    Object.assign(p, { geometry, tint, material });
    return p;
  }
  box(tint, x, y, z, w, h, d, r = 0, mat) {
    const g = r ? roundedBox(w,h,d,r) : new THREE.BoxGeometry(w,h,d);
    return this.shape(g, tint, x, y, z, mat);
  }
  ball(tint, x, y, z, w, h, d, mat, seg = 12) {
    if(max(w,h,d)>=.23&&h>.13)seg=max(seg,16);
    const g = new THREE.SphereGeometry(.5, seg, Math.ceil(seg * .65));
    return this.shape(g.scale(w, h, d), tint, x, y, z, mat);
  }
  rod(tint, a, b, radius, end = radius, mat, seg = 10) {
    const start = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(start);
    const mid = start.addScaledVector(dir, .5);
    if(max(radius,end)>=.092)seg=max(seg,22);
    const g = new THREE.CylinderGeometry(end, radius, dir.length(), seg);
    const p = this.shape(g, tint, mid.x, mid.y, mid.z, mat);
    p.quaternion.setFromUnitVectors(up, dir.normalize());
    return p;
  }
  label(tile, x, y, z, w, h) {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * .98 + .01, 1 - (tile + .99 - uv.getY(i) * .98) / 5);
    }
    return this.shape(g, 0xffffff, x, y, z, getPrint());
  }
  // Model in bind pose. Named joints articulate the vehicle and drive the face.
  // This keeps pedals, hands, head and suspension in just a few GPU draws.
  bake(rigged = false) {
    this.updateMatrixWorld(true);
    const batches = new Map(), out = new THREE.Group(), bones = [], ids = new Map();
    const prepare = (p, parent) => {
      let current = parent;
      if (p === this || p.name) {
        const joint = new THREE.Bone();
        joint.name = p.name || 'frame';
        joint.position.copy(p.position);
        joint.rotation.copy(p.rotation);
        joint.scale.copy(p.scale);
        (parent || out).add(joint);
        current = joint;
        ids.set(joint, bones.length);
        bones.push(joint);
      }
      p.rigidIndex = ids.get(current);
      for (const child of p.children) prepare(child, current);
    };
    if (rigged) prepare(this);
    this.traverse(p => {
      if (!p.geometry) return;
      const geom = p.geometry;
      if (!geom.index) {
        const seq = Array.from({length:geom.attributes.position.count}, (_,i) => i);
        geom.setIndex(seq);
      }
      geom.applyMatrix4(p.matrixWorld);
      const n=geom.attributes.position.count;
      const surface=p.surface ?? (p.tint===steel?8:p.tint===rubber?5:0);
      geom.setAttribute('surface',new THREE.BufferAttribute(new Float32Array(n).fill(surface),1));
      const color = new THREE.Color(p.tint);
      const {position, normal} = geom.attributes;
      const rgb = new Float32Array(position.count * 3);
      if (rigged) {
        const bone = new Uint16Array(position.count * 4);
        const weight = new Float32Array(position.count * 4);
        for (let i=0; i<bone.length; i+=4) {bone[i] = p.rigidIndex; weight[i]=1;}
        // Keep cuffs seated over the gloves when the torso sways away from the bars.
        if(p.grip)for(let i=0;i<n;i++){
          const w=smoothstep(geom.attributes.position.getZ(i),.236,.414);
          bone[4*i+1]=p.grip.rigidIndex;
          weight[4*i+1]=w;
          weight[4*i]=1-w;
        }
        // Custom weights for facial muscles, hair and sprung suspension.
        if(p.blends)for(let i=0;i<n;i++){
          const base=4*i;
          p.blends[i].forEach(([joint,w],j)=>{
            bone[base+1+j]=joint.rigidIndex;
            weight[base+1+j]=w;
            weight[base]-=w;
          });
        }
        // The second matrix (zero weight) gives the cornea shader the offset
        // of the gaze without translating the eyelids along with the iris.
        if(p.gaze)for(let i=1;i<bone.length;i+=4)bone[i]=p.gaze.rigidIndex;
        geom.setAttribute('skinIndex',new THREE.BufferAttribute(bone,4));
        geom.setAttribute('skinWeight',new THREE.BufferAttribute(weight,4));
      }
      const litSurface = p.material === lit || p.material === shell;
      for (let i=0;i<position.count;i++) {
        if(p.paint) color.fromArray(p.paint,i*3);
        const y = position.getY(i);
        // Blue bounce in the undercuts, deeper contact under lids and the saddle.
        const k = litSurface ? ((surface===1?.96:.83)+(surface===1?.045:.16)*normal.getY(i)) *
          (.61+.39*smoothstep(y,0,.33))*(p.ao?p.ao(y, position.getX(i), position.getZ(i)):1) : 1;
        rgb[3*i]=color.r*k; rgb[3*i+1]=color.g*(.05+.95*k); rgb[3*i+2]=color.b*(.18+.82*k);
      }
      geom.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      if (!batches.has(p.material)) batches.set(p.material, []);
      batches.get(p.material).push(geom);
    });
    out.updateMatrixWorld(true);
    const skeleton = rigged && new THREE.Skeleton(bones);
    for (const [material,list] of batches) {
      const geometry=mergeGeometries(list);
      bakeDistanceLevel(geometry,list);
      const mesh=rigged ? new THREE.SkinnedMesh(geometry,material) : new THREE.Mesh(geometry,material);
      if (rigged) {
        mesh.bind(skeleton);
        geometry.computeBoundingSphere();
        mesh.boundingSphere = geometry.boundingSphere.clone();
        mesh.boundingSphere.radius += .4;
      }
      out.add(mesh);
    }
    out.userData.rigged = rigged;
    return out;
  }
}

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Equal rows for parcel marks, barcodes, striped reflectors and priority seals.
let print;
function getPrint() {
  if (print) return print;
  const map = paint(512, 800, ctx => {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 152px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Zozo', 256, 135);
    ctx.fillText('WW', 256, 295);
    ctx.fillRect(12, 326, 486, 148);
    ctx.fillStyle = '#1f2450';
    for (let i = 0; i < 32; i++) ctx.fillRect(32 + i * 10, 348, 3 + i * 7 % 6, 100);
    ctx.fillRect(370, 348, 100, 100);
    ctx.fillStyle = '#fff';
    ctx.fillRect(393, 371, 54, 54);
    ctx.fillRect(0, 482, 512, 156);
    ctx.fillStyle = '#ef1536';
    for (let x = -106; x < 512; x += 125) {
      ctx.beginPath();
      ctx.moveTo(x, 638);
      ctx.lineTo(x + 67, 638);
      ctx.lineTo(x + 161, 482);
      ctx.lineTo(x + 94, 482);
      ctx.fill();
    }
    ctx.fillStyle='#ffba1f';
    ctx.fillRect(6,645,500,151);
    ctx.fillStyle='#312256';
    for(let i=0;i<3;i++){
      const left=58+i*132;
      ctx.beginPath();
      ctx.moveTo(left,669);
      ctx.lineTo(left+54,669);
      ctx.lineTo(left+99,721);
      ctx.lineTo(left+54,773);
      ctx.lineTo(left,773);
      ctx.lineTo(left+45,721);
      ctx.fill();
    }
  });
  return print = new THREE.MeshBasicMaterial({ map, alphaTest: .35 });
}

export {Part,lit,shell,bright,paint};

function cartonPivot(pile,centres,x,bottom,z,w,h,d,angle,tilt=0) {
  // Every label, seam and snow cap stays attached to its own box.
  const mid=bottom+h*.5;
  const name=centres?'carton'+centres.length:'';
  const pivot=pile.joint(name,x,mid,z);
  pivot.rotation.set(0,angle,tilt);
  if(centres)centres.push({name,x,y:mid,z,angle,tilt,w,h,d});
  return pivot.child(0,-h*.5,0);
}

function parcels(zozo, centres) {
  const pile = new Part();
  const colors = zozo ? [0x045cff, 0x008aff, 0x163de5] : [0xba15d3, 0xff1a93, 0x9010bd];
  const tape = zozo ? 0x39c7ff : 0xff70bc;
  function parcel(x, bottom, z, w, h, d, angle, shade, snow = false) {
    const b=cartonPivot(pile,centres,x,bottom,z,w,h,d,angle);
    const c = colors[shade];
    const carton=b.box(c,0,h*.49,0,w,h*.98,d,.055);
    carton.ao=(y,x)=> {
      const t=(y-bottom)/h;
      const seam=Math.abs(x-.036);
      return (.68+.38*smoothstep(t,0,.33)-.43*smoothstep(t,.69,.97))*
        (.67+.33*smoothstep(seam,0,.132));
    };
    b.box(zozo?0x0f2176:0x711882,0,.028,0,w+.006,.04,d+.009,.016);
    b.box(zozo ? 0x112583 : 0x6a108a, 0, h - .11, 0, w + .01, .045, d + .01, .015);
    b.box(c,0,h-.047,0,w+.035,.105,d+.035,.032);
    b.box(zozo?0x67c7ff:0xff7ac9,0,h-.021,0,w-.017,.018,d+.039,.009);
    const side = shade === 1 ? -1 : 1;
    b.box(tape, side * w * .32, h + .006, 0, w * .12, .016, d + .035);
    b.box(tape, side * w * .32, h - .086, d / 2 + .02, w * .12, .185, .015);
    b.box(tape, side * w * .32, .052, d / 2 + .004, w * .12, .08, .01);
    b.box(white,side*w*.32,h-.149,d/2+.028,w*.092,.011,.003);
    for(const dir of [-1,1]){
      const x=dir*(w*.5-.041);
      b.box(tape,x,h*.47,d*.5+.002,.033,h*.802,.011);
      b.box(tape,x,h-.056,d*.5+.018,.035,.086,.009);
      b.box(tape,x,h+.008,0,.03,.01,d*.993);
      b.label(2,dir*(w/2+.023),h-.136,dir*.249,d*.234,.091).rotation.y=dir*PI/2;
    }
    if(shade===1)b.label(4,side*w*.137,h-.104,d/2+.026,.174,.059).rotation.z=.081*side;
    b.label(zozo ? 0 : 1, 0, h * .43, d / 2 + .012, w * (zozo ? .78 : .72), Math.min(.50 * h, .37 * w));
    b.label(2,-side*w*(snow?.17:.254),h-.116,d/2+.024,w*.224,.086).rotation.z=-.1;
    for (const s of [-1, 1]) {
      b.label(zozo ? 0 : 1, s * (w / 2 + .012), h * .43, 0, d * .72, h * .39).rotation.y = s * Math.PI / 2;
    }
    b.label(2, -w * .13, h + .011, -.08, w * .34, d * .18).rotation.x = -Math.PI / 2;
    const seam = zozo?0x2045da:0x9a1976;
    b.box(seam,0,h+.009,0,w*.986,.012,.014);
    for(let i=0;i<2;i++){
      const tx=-side*(.29+i*.067)*w;
      b.box(white, tx,.131,d/2+.011,.014,.078,.008);
      for(const dir of [-1,1]) {
        b.box(white,tx+.012*dir,.151,d/2+.011,.014,.04,.008).rotation.z=dir*.69;
      }
    }
    b.box(white,-side*.325*w,.084,d/2+.011,w*.126,.013,.008);
    if(bottom===0 || !snow){
      for(const dir of [-1,1]){
        const v=dir*w*.443;
        b.box(tape,v,.064,d/2+.011,.047,.085,.014,.006);
      }
    }
    if (snow) {
      b.box(0x9fc3f1,0,h+.017,0,w*1.058,.09,d*1.079,.045);
      b.box(0xd0e5ff,0,h+.053,0,w*1.07,.132,d*1.09,.066);
      for(let j=0;j<7;j++){
        const a=j*2.435;
        b.ball(0xe4f0ff,.29*w*sin(a),h+.102,.29*d*cos(a),.44*w,.076+.05*sin(j*7),.4*d,lit,8);
      }
      drift(b,-.32*w,h+.011,d*.493,.319,.147,.179);
      drift(b,.285*w,h+.003,d*.493,.287,.117,.161);
      // Vary the icicles on the stepped lids, clear of the parcel markings.
      for(const [tx,len] of [[-.406,.182],[-.359,.117],[.21,.084],[.346,.142]]){
        const x=tx*w,z=d*.5+.05;
        b.rod(0x9fe0ff,[x,h,z],[x+.009,h-len,z],.031,.003,shell,7);
        b.rod(white,[x-.008,h-.027,z+.02],[x+.003,h-len*.85,z+.005],.009,.002,lit,5);
      }
    } else {
      drift(b,side*w*.316,h+.013,d*.435,.227,.084,.173);
    }
  }
  const flip = zozo ? 1 : -1;
  parcel(-.48 * flip, 0, .05, 1.11, .77, 1.37, .045 * flip, 0);
  parcel(.565 * flip, 0, .03, .92, .77, 1.25, -.115 * flip, 1);
  parcel(-.62 * flip, .77, 0, .79, .69, 1.21, -.13 * flip, 2, true);
  parcel(.39 * flip, .77, -.03, 1.18, .77, 1.24, .08 * flip, 0);
  parcel(.17 * flip, 1.54, .02, 1.12, .73, .94, -.17 * flip, 1, true);
  if(centres)return pile.bake(true);
  for (const side of [-1,1]) {
    for(let i=0;i<4;i++){
      const x=side*(.72+.091*i);
      pile.ball(i%2?white:0xc2dcff,x,.012,.692-.067*i,.232,.13+.09*sin(i*2.48),.184,lit,8);
    }
  }
  return pile.bake();
}

// A crooked pile of ordinary mail, with different wraps and handling
// marks. It uses the same pivots as the two branded parcel stacks.
function mailHeap(centres) {
  const pile=new Part();
  function box(x,bottom,z,w,h,d,angle,tilt,variant,snow){
    const b=cartonPivot(pile,centres,x,bottom,z,w,h,d,angle,tilt);
    const card=[0xd99047,0xffbc62,0xe29b56,0xbf753e][variant];
    const strip=[0xffe6a3,0xbc231e,0x297297,0xf5c17a][variant];
    const edge=0x8e4828,ink=0x562b24;
    const front=.5*d;
    const sign=variant%2?1:-1;
    b.surface=4;
    b.box(card,0,h*.5,0,w,h,d,.043);
    b.box(edge,0,h-.065,0,w+.006,.021,d+.014,.008);
    b.box(card,0,h-.026,0,w+.019,.061,d+.025,.018);
    b.box(edge,0,h+.006,0,w*.978,.01,.022);
    const tx=-sign*.222*w;
    b.box(strip,tx,h*.5,0,w*.151,h+.025,d+.032,.011);
    b.box(strip,0,h*.73,0,w+.026,.059,d+.037,.014);
    b.box(0xffebad,tx-.038*w,h*.5,front+.017,.013,h*.92,.005);
    b.label(2,sign*w*.176,h*.406,front+.012,w*.432,h*.303).rotation.z=sign*.064;
    for(const s of [-1,1]){
      b.label(2,s*(w*.5+.011),h*.37,-.052,d*.477,h*.274).rotation.y=s*PI*.5;
      b.box(edge,s*(w*.5-.035),h*.125,front+.004,.014,h*.179,.009);
    }
    if(variant%2===0){
      for(const dx of [-.043,.043]){
        const px=dx-w*.371;
        b.box(ink,px,.179,front+.007,.023,.131,.009);
        for(const s of [-1,1]){
          b.box(ink,px+.016*s,.224,front+.008,.022,.063,.01).rotation.z=s*.663;
        }
      }
      b.box(ink,-w*.371,.094,front+.008,.16,.019,.01);
    }else{
      b.label(3,-.23*w,h*.733,front+.022,w*.37,.094).rotation.z=.072;
    }
    if(snow){
      b.surface=0;
      b.box(0xcfe8ff,0,h+.044,0,w+.069,.11,d+.058,.054);
      drift(b,-.21*w,h+.073,.459*d,w*.563,.213,.187);
      drift(b,.289*w,h+.056,.494*d,w*.337,.144,.171);
      for(const [a,len] of [[-.267,.19],[-.2,.11],[.256,.14]]){
        b.rod(0xb9edff,[a*w,h+.021,front+.053],[a*w,h-len,front+.054],.041,.004);
      }
    }
  }
  box(-.48,0,.03,1.14,.82,1.31,-.091,0,2);
  box(.61,0,-.029,.938,.63,1.298,.066,0,0);
  box(-.673,.824,-.069,.814,.538,1.143,.178,.028,1);
  box(.497,.642,.016,1.142,.741,1.09,-.145,-.057,3);
  box(-.385,1.391,.084,1.302,.479,.948,.085,-.037,0);
  box(.69,1.424,-.032,.644,.716,.965,-.282,.137,2,true);
  box(-.179,1.947,-.037,.9,.643,.835,.282,.18,1,true);
  return pile.bake(!!centres);
}

export function makeFlyingParcels(kind){
  const boxes=[];
  const model=kind==='heap'?mailHeap(boxes):parcels(kind==='zozo',boxes);
  for(const box of boxes)box.joint=model.getObjectByName(box.name);
  // The bind-pose sphere only covers the original stack.
  model.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
  return {model,boxes};
}

function barrier() {
  const b = new Part();
  const red = 0xeb1638;
  for (const s of [-1, 1]) {
    const x = .88 * s;
    b.box(navy, x, .081, 0, .34, .16, .69, .04);
    b.box(0xff9b15, x, .162, 0, .24, .052, .39, .02);
    drift(b,x+s*.045,.146,.227,.187,.134,.204);
    b.rod(steel,[x-.134,.942,-.027],[x+.134,.942,-.027],.037);
    b.rod(navy,[x,.94,-.13],[x,.94,.037],.137,.135,lit,20);
    for (const k of [-1,0,1]) b.box(steel,x+k*.091,.096,.346,.041,.018,.012,.006);
    b.rod(steel,[x,.265,-.066],[x,.242,-.188],.025);
    b.box(red, x, .509, 0, .155, .72, .18, .025);
    b.box(white, x, .32, 0, .165, .143, .19);
    b.box(navy, x, .874, 0, .27, .08, .2, .03);
    b.ball(navy,x,.954,-.027,.262,.256,.17);
    b.ball(0xff6a00, x, .94, 0, .223, .24, .18, bright);
    b.ball(0xffec6c, x, .97, .045, .134, .155, .14, bright);
    b.ball(white, x - .03, 1.0, .096, .055, .061, .044, bright, 8);
  }
  b.box(navy,0,.629,.053,2.25,.515,.126,.055);
  b.box(red, 0, .63, .075, 2.26, .47, .12, .047);
  b.box(0xff9a78,0,.837,.135,2.144,.018,.013,.006);
  b.label(3, 0, .632, .141, 2.207, .38);
  b.box(white, 0, .857, .065, 1.46, .066, .163, .032);
  // A double chevron reads as a jump cue, even without the tutorial.
  b.rod(navy,[0,.634,.143],[0,.634,.193],.294,.282,lit,28);
  b.rod(0x6694dc,[0,.634,.194],[0,.634,.212],.264,.26,shell,28);
  b.rod(0x163679,[0,.634,.213],[0,.634,.221],.244,.241,lit,28);
  for(const s of [-1,1])for(const offset of [-.059,.063]){
    b.box(0xffbf22,s*.071,.629+offset,.236,.214,.076,.026).rotation.z=-s*.69;
    b.box(0xfffba6,s*.071,.643+offset,.251,.205,.048,.009,0,bright).rotation.z=-s*.69;
  }
  drift(b,-.55,.884,.091,.389,.136,.172);
  drift(b,.491,.881,.085,.418,.105,.167);
  for (const x of [-1.02,1.02]) {
    b.ball(navy,x,.632,.144,.069,.069,.027,lit,8);
    b.ball(steel,x,.64,.157,.052,.052,.021,shell,8);
  }
  for(const s of [-1,1])b.rod(0x9edbff,[s*.524,.871,.154],[s*.52,.768,.154],.023,.003,shell,7);
  const root=b.bake();
  for(const s of [-1,1]){
    const flash=headlight(.88*s,.969,.148,0xff6715);
    flash.name=s<0?'amberLeft':'amberRight';
    root.add(flash);
  }
  return root;
}

const bloom = new Map();
let halo;
function headlight(x, y, z, tint=0xffdb68) {
  if (!halo) {
    halo = paint(128, 128, ctx => {
      const g = ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0, '#fff');
      g.addColorStop(.14, '#ffffffe5');
      g.addColorStop(.32, '#ffffff87');
      g.addColorStop(.64, '#ffffff30');
      g.addColorStop(1, '#ffffff00');
      ctx.fillStyle = g;
      ctx.fillRect(0,0,128,128);
    });
  }
  if (!bloom.has(tint))bloom.set(tint,new THREE.SpriteMaterial({
    map:halo,color:tint,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  const lamp = new THREE.Sprite(bloom.get(tint));
  lamp.position.set(x,y,z);
  lamp.scale.set(.986,.986,1);
  return lamp;
}

// Snow caught on raised edges. Rounded drifts get an icy shadow at the lip.
function drift(b,x,y,z,w,h,d){
  b.ball(0x9ebee9,x,y-.12*h,z,w*1.03,h*.72,d,lit,10).surface=0;
  b.ball(0xe4f0ff,x,y+.07*h,z,w,h,d,lit,10).surface=0;
  b.ball(white,x-w*.19,y+h*.23,z+d*.05,w*.63,h*.89,d*.86,lit,9).surface=0;
  b.ball(white,x+w*.35,y+h*.04,z+d*.21,w*.48,h*.81,d*.72,lit,8).surface=0;
}

// A single loft runs from the convex glass through the rolled white bezel
// to the rear hatch. Keeping the adjoining rings welded prevents cracks
// when the suspension rocks or the distance index changes.
function roverShell(b){
  const rows=[];
  const glass=0x060e21;
  for(let i=0;i<=10;i++)rows.push([.0545*i,.031*i,roverFace.y,roverFace.z,glass,1]);
  rows.push(
    [.552,.317,.85,.888,0x151b2c,1],
    [.559,.324,.85,.883,0x33405b,1],
    [.563,.328,.85,.887,0xaab4c7,1],
    [.574,.339,.85,.887,white,1],
    [.592,.365,.84,.874,white,1],
    [.615,.402,.826,.84,white,.94],
    [.643,.439,.814,.791,white,.79],
    [.665,.463,.815,.715,white,.57],
    [.674,.473,.816,.634,white,.35],
    [.679,.477,.818,.523,white,.13],
    // Keep both hatch seams on odd rows so the distant index skips them.
    [.68,.478,.818,.46,white,.04],
    [.681,.478,.818,.431,white,0],
    [.681,.478,.818,.42,0x869bc0,0],
    [.681,.478,.818,.409,white,0],
    [.684,.48,.818,.026,white,0],
    [.68,.475,.818,-.37,white,0],
    [.68,.475,.818,-.381,0x869bc0,0],
    [.68,.475,.818,-.392,white,0],
    [.671,.468,.818,-.55,white,0],
    [.66,.458,.818,-.638,white,0],
    [.637,.434,.818,-.704,white,0],
    [.588,.383,.818,-.764,white,0],
    [.515,.324,.818,-.799,white,0],
    [.371,.225,.818,-.817,white,0],
    [0,0,.818,-.831,white,0]
  );
  function point(angle,i){
    const [rx,ry,cy,z,,bend]=rows[i],c=cos(angle),s=sin(angle);
    const x=rx*c*(1+.355*s*s),y=cy+ry*s*(1+.33*c*c);
    return [x,y,z+bend*(roverFace.depth(x,y)-roverFace.z)];
  }
  const sky=new THREE.Color(0x384766), trim=new THREE.Color(0x29354a);
  const hull=sheet(b,white,64,rows.length-1,(u,v,tint)=>{
    const i=Math.round(v*(rows.length-1));
    const pos=point(u*TAU,i),[x,y]=pos;
    tint.set(rows[i][4]);
    if(i<=10)tint.lerp(sky,smoothstep(y-.19*x*x,.962,1.176));
    else if(i>=19)tint.lerp(trim,smoothstep(.525-y,0,.054));
    return pos;
  },shell,true);
  hull.ao=y=>.52+.48*smoothstep(y,.304,.705);
  // Two soft reflections of the shop windows, bent along the upper glass.
  for(const s of [-1,1]){
    sheet(b,s<0?0x476594:0x9d6754,22,4,(u,v,tint)=>{
      const t=s*cos(TAU*u),q=sin(TAU*u);
      const x=s*(.38+.107*t*v),y=1.087-.038*t*v-.048*t*t*v*v+.013*q*v;
      tint.multiplyScalar(1-.8*v*v);
      return [x,y,roverFace.depth(x,y)+.003];
    },shell,true);
  }

  // Recessed amber running lights follow the lower lip even from the side.
  for(const s of [-1,1]){
    const amber=new THREE.Color(0xff9a0a);
    sheet(b,0xffffdb,24,6,(u,v,tint)=>{
      const x=cos(u*TAU),y=sin(u*TAU);
      const angle=-PI/2+s*.49+.16*v*x*(1+.43*y*y);
      const outer=point(angle,17),inner=point(angle,15);
      const t=.52-.37*v*y*(1+.39*x*x);
      tint.lerp(amber,smoothstep(v,.54,.88));
      return [lerp(inner[0],outer[0],t),lerp(inner[1],outer[1],t),
        lerp(inner[2],outer[2],t)+.017-.005*v*v];
    },bright,true);
    b.ball(0xffb03f,s*.676,.831,-.472,.024,.076,.139,bright,12);
  }
  // Patch of fresh snow with a rippled edge, draped over the arched roof.
  const blue=new THREE.Color(0x91afd8);
  sheet(b,white,48,8,(u,v,tint)=>{
    const a=TAU*u,c=cos(a),s=sin(a);
    const ripple=.032*sin(15*a)+.027*sin(9*a);
    const r=v*(1+ripple);
    const x=.592*r*c*(1+.33*s*s),z=.652*r*s*(1+.32*c*c);
    const crown=1.30-.104*(x/.56)**4-.04*(z/.61)**4;
    tint.lerp(blue,smoothstep(v,.82,.97));
    return [x,crown+.063-.145*v**10+.013*sin(23*x+11*z)+.011*cos(24*z),-z];
  },lit,true);
}

function robot() {
  const frame = new Part(), b = frame.joint('cab',0,0,0);
  const eyes = b.joint('eyes',0,roverFace.y,roverFace.z);
  const smile=b.joint('smile',0,.675,.914), gasp=b.joint('gasp',0,.671,.914);
  gasp.shape(new THREE.TorusGeometry(.049,.015,8,24),0x6ffaff,0,0,0,bright);
  const axle = [-.54,0,.54].map((z,i)=>frame.joint('axle'+i,0,.249,z));
  roverShell(b);
  b.box(navy,0,.341,0,1.061,.339,1.45,.167);
  const sensor=b.joint('sensor',0,.292,.696);
  sensor.ball(0x273652,0,0,0,.244,.208,.212,shell);
  sensor.ball(0x417cb6,0,0,.098,.098,.082,.029,shell);
  sensor.ball(0xc3eeff,-.012,.011,.113,.025,.025,.012,bright,8);

  for(const s of [-1,1]){
    // Concave lower lids and a continuous smile read at racing distance.
    const edge=new THREE.Color(0x008de2),cyan=new THREE.Color(0x00e2ff);
    sheet(eyes,0xa7ffff,32,8,(u,v,tint)=>{
      const c=cos(u*TAU),q=sin(u*TAU);
      const x=s*roverFace.x+.094*v*c*(1+.32*q*q);
      const y=.126*v*q*(1+.37*c*c)+.047*v*v*max(0,-q)**6;
      tint.lerp(cyan,smoothstep(v,.49,.79)).lerp(edge,smoothstep(v,.79,1));
      return [x,y,roverFace.depth(x,roverFace.y+y)-roverFace.z+.015];
    },bright,true);
    eyes.ball(white,s*roverFace.x-.026,.055,.006,.034,.038,.009,bright,10);
    smile.ball(0x59fbff,.098*s,.041,-.005,.028,.028,.028,bright,8);
    for(const hub of axle){
      // The lower bearing follows the wheel centre without its spin.
      // Skinning both ends keeps the strut connected even during a bat hit.
      const {z,y}=hub.position;
      const strut=b.rod(steel,[.655*s,y,z],[.505*s,.493,z],.057,.072);
      const pos=strut.geometry.attributes.position;
      strut.blends=Array.from({length:pos.count},(_,i)=>pos.getY(i)<0?[[frame,1]]:[]);
      b.rod(navy,[.549*s,.423,z],[.508*s,.49,z],.079);
    }
    for (const part of axle) {
      // Soft shoulders, an inset silver wheel and snow trapped in the tread.
      const profile=[[0,-.109],[.187,-.109],[.218,-.105],[.236,-.086],[.24,0],
        [.236,.086],[.218,.105],[.187,.109],[0,.109]];
      const tyre=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),32);
      tyre.farIndex=gridIndices(profile.length-1,32);
      part.shape(tyre,rubber,.658*s,0,0).rotation.z=PI/2;
      part.rod(0x415576,[.765*s,0,0],[.781*s,0,0],.162);
      part.shape(new THREE.TorusGeometry(.137,.023,8,28),white,.781*s,0,0,shell).rotation.y=PI/2;
      part.rod(steel,[.781*s,0,0],[.793*s,0,0],.073);
      part.rod(navy,[.792*s,0,0],[.804*s,0,0],.041);
      for(let j=0;j<14;j++){
        const a=j*TAU/14;
        part.box(0x342f47,.672*s,.24*sin(a),.24*cos(a),.176,.039,.013).rotation.x=-a;
        if(j%3===0){
          const spread=.066+.037*sin(j*4+s+part.position.z);
          const fleck=part.ball(0xe4efff,.748*s,.223*sin(a),.223*cos(a),.057,spread,.044,lit,6);
          const tip=part.ball(white,.733*s,.24*sin(a+.121),.24*cos(a+.121),.074,.042,.022,lit,6);
          fleck.rotation.x=tip.rotation.x=-a;
          fleck.geometry.farIndex=tip.geometry.farIndex=[];
        }
      }
    }
  }
  sheet(smile,0x59fbff,18,1,(u,v)=>{
    const t=2*u-1;
    return [.098*t,.041*t*t+.014*(1-2*v),-.005*t*t];
  },bright);
  const flag=b.joint('flag',-.386,1.255,-.459);
  flag.rod(navy,[0,-.058,0],[0,.61,0],.022,.013);
  for(const side of [-1,1]){
    sheet(flag,0xfe1b42,12,4,(u,v,tint)=>{
      const t=side*(2*v-1);
      tint.multiplyScalar(.84+.16*cos(8*u-1.6*t));
      return [-.386*u,.471+.141*t*(1-.935*u)+.022*sin(4*u),
        .035*sin(6*u-1.5*t*u)+.006*side];
    },lit);
  }
  flag.ball(0xffcf38,0,.615,0,.056,.056,.056);
  const root = frame.bake(true);
  root.getObjectByName('gasp').position.z=.845;
  const cab=root.getObjectByName('cab'), eyesPart=root.getObjectByName('eyes');
  const lamp=headlight(0,.691,.959,0x0c8bda);
  lamp.name='lamp';
  lamp.scale.set(.294,.165,1);
  cab.add(lamp);
  for(const s of [-1,1]) {
    const eye=headlight(roverFace.x*s,0,.035,0x12bcff);
    eye.scale.set(.337,.389,1);
    eyesPart.add(eye);
  }
  root.rotation.y = -.17;
  return root;
}

function wheel(b,rimColor) {
  b.shape(new THREE.TorusGeometry(.302,.082,16,48), rubber, 0, 0, 0).rotation.y = Math.PI / 2;
  b.rod(navy, [-.09, 0, 0], [.09, 0, 0], .098);
  b.rod(rimColor, [-.126, 0, 0], [.126, 0, 0], .056);
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    b.rod(steel, [0, 0, 0], [0, .24 * Math.sin(a), .24 * Math.cos(a)], .012, .012, lit, 5);
  }
  for (const s of [-1, 1]) {
    b.shape(new THREE.TorusGeometry(.23,.019,8,40), rimColor, s * .042, 0, 0).rotation.y = Math.PI / 2;
  }
  for(let i=0;i<20;i++) {
    const a=TAU*i/20;
    b.box(i%2?0x36344e:0x403f54,0,.378*sin(a),.378*cos(a),.101,.043,.012).rotation.x=-a;
  }
  for(const s of [-1,1]){
    b.shape(new THREE.TorusGeometry(.292,.007,6,40),steel,s*.079,0,0).rotation.y=PI/2;
    b.box(0xffbf21,.016*s,s*.157,0,.048,.095,.044,.01);
  }
}

function bike(b,c,trim) {
  // Fork, front wheel and grips follow the steering axis as one assembly.
  const steering=b.joint('steering',0,1.27,.52);
  const fork = steering.child(0,-1.27,-.52);
  const back=b.joint('backWheel',0,.384,-.7);
  const front=steering.joint('frontWheel',0,-.886,.216);
  wheel(front,c);
  wheel(back,c);
  for (const s of [-1, 1]) {
    const x = .115 * s;
    b.rod(navy, [x, .38, -.7], [x, .35, .044], .045);
    b.rod(c, [x, .38, -.7], [x, .92, -.22], .043);
    fork.rod(c, [x, .384, .736], [x, .85, .587], .044);
    fork.rod(steel, [x, .825, .591], [x, 1.005, .53], .036);
    fork.rod(steel, [x, .384, .736], [.158 * s, .384, .736], .065);
    fork.rod(navy, [0, 1.27, .49], [s * .56, 1.27, .52], .03);
    fork.rod(rubber, [.38 * s, 1.27, .52], [.595 * s, 1.27, .52], .047);
    fork.rod(trim, [.586 * s, 1.27, .52], [.615 * s, 1.27, .52], .045);
  }
  b.rod(c, [0, .378, -.024], [0, 1.022, .508], .108);
  b.rod(c, [0, .369, -.018], [0, 1.004, -.276], .071);
  b.box(navy, 0, .52, -.071, .214, .462, .196, .03).rotation.x = -.35;
  b.box(rubber, 0, .982, -.237, .418, .128, .529, .05);
  b.rod(navy,[0,1.0,.53],[0,1.298,.49],.05);
  b.rod(steel,[-.108,.43,.031],[.108,.43,.031],.133);
  b.rod(navy,[-.12,.43,.031],[.12,.43,.031],.108);
  for(const s of [-1,1]){
    b.box(steel,.055*s,.969,-.24,.028,.098,.254,.014);
    fork.rod(trim,[s*.18,1.259,.515],[s*.27,1.259,.515],.041);
    fork.rod(navy,[s*.453,1.273,.565],[s*.389,1.229,.635],.017);
    fork.rod(navy,[s*.389,1.229,.635],[s*.278,1.225,.625],.017);
    fork.rod(navy,[s*.31,1.264,.541],[s*.326,1.131,.616],.009,.009,lit,6);
    fork.rod(navy,[s*.326,1.131,.616],[s*.196,.991,.677],.009,.009,lit,6);
    fork.rod(steel,[s*.196,.991,.677],[s*.135,.929,.585],.009,.009,lit,6);
    fork.rod(c,[s*.439,1.301,.517],[s*.492,1.319,.514],.047);
    fork.ball(navy,s*.492,1.296,.517,.227,.204,.207).surface=5;
    fork.ball(rubber,s*.427,1.329,.574,.104,.127,.116,lit,8);
    fork.ball(0x50516a,s*.495,1.356,.552,.158,.037,.074,lit,8);
    for(let i=0;i<3;i++){
      fork.ball(0x343557,s*(.459+.04*i),1.307,.609,.043,.095,.037,lit,8).surface=5;
    }
    // Rear-view mirrors, bar ends, and protective sleeves on the fork.
    fork.rod(navy,[s*.569,1.272,.536],[s*.719,1.447,.568],.018,.012,lit,7);
    fork.ball(navy,.753*s,1.472,.54,.19,.146,.062,lit,14).rotation.z=s*.28;
    const cover=fork.ball(c,.753*s,1.476,.57,.17,.126,.069,shell,12);
    cover.rotation.z=s*.28;
    cover.surface=12;
    fork.box(white,.754*s,1.463,.606,.096,.018,.012).rotation.z=s*.28;
    fork.rod(navy,[s*.115,.719,.633],[s*.115,.831,.597],.054,.051);
    fork.rod(steel,[s*.115,.783,.612],[s*.115,.807,.604],.054);
    fork.ball(navy,.231*s,1.078,.721,.119,.111,.147,lit,10);
    fork.ball(0xff8419,.245*s,1.083,.772,.095,.081,.072,bright,10);
    fork.ball(0xffef99,.246*s,1.09,.801,.058,.042,.024,bright,8);
  }
  fork.box(navy,0,1.27,.5,.231,.165,.168,.034).rotation.x=.25;
  fork.box(steel,0,1.367,.476,.201,.026,.148,.012).rotation.x=.25;
  // Rounded front fender follows the tyre, including the reflective edge.
  sheet(fork,c,10,14,(u,v,tint)=>{
    const a=1.09*v-.46, x=(u-.5)*.216, r=.466-.036*(2*u-1)**4;
    tint.multiplyScalar(.63+.39*sin(PI*u));
    return [x,.384+r*cos(a),.736+r*sin(a)];
  },shell).surface=12;
  fork.box(c,0,.733,.989,.202,.064,.046,.023,shell).rotation.x=.63;
  fork.box(white,0,.749,1.015,.142,.023,.014).rotation.x=.63;
  drift(fork,-.028,.841,.789,.148,.073,.195);
  fork.box(navy, 0, 1.061, .663, .46, .341, .306, .1);
  fork.box(c, 0, 1.085, .775, .476, .319, .172, .079);
  fork.rod(navy, [0, 1.081, .833], [0, 1.081, .941], .162, .153, lit, 18);
  fork.rod(0xffb12c, [0, 1.081, .941], [0, 1.081, .964], .143, .143, bright, 18);
  fork.ball(0xffffd6, 0, 1.081, .962, .251, .251, .067, bright, 16);
  fork.box(steel,0,1.229,.834,.137,.018,.056);
  fork.ball(white,-.045,1.133,.991,.114,.089,.021,bright,8);
  return steering;
}

// Profile strips in local coordinates. Bake pigment per vertex before skinning,
// so freckles, beard shadow and iris gradients stay fixed to the moving face.
function sheet(parent,tint,columns,rows,sample,material=lit,radial=false) {
  const g=new THREE.PlaneGeometry(1,1,columns,rows);
  const pos=g.attributes.position;
  const paint=new Float32Array(pos.count*3), color=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const u=(i%(columns+1))/columns,v=Math.floor(i/(columns+1))/rows;
    color.set(tint);
    const [x,y,z]=sample(u,v,color);
    pos.setXYZ(i,x,y,z);
    color.toArray(paint,i*3);
  }
  g.computeVertexNormals();
  // Join the normals across the seam of a domed lens, including the pole.
  if(radial){
    const n=g.attributes.normal, vector=new THREE.Vector3();
    for(let i=1;i<=rows;i++){
      const a=i*(columns+1),b=a+columns;
      vector.fromBufferAttribute(n,a).add(new THREE.Vector3().fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,vector.x,vector.y,vector.z);
      n.setXYZ(b,vector.x,vector.y,vector.z);
    }
    vector.set(0,0,0);
    for(let i=0;i<columns;i++) vector.add(new THREE.Vector3().fromBufferAttribute(n,i+columns+1));
    vector.normalize();
    for(let i=0;i<=columns;i++) n.setXYZ(i,vector.x,vector.y,vector.z);
  }
  const part=parent.shape(g,tint,0,0,0,material);
  part.paint=paint;
  return part;
}

// Taper the cross-section independently of curvature to get soft pointed tips.
function lock(parent,tint,points,width,depth,segments=12) {
  if(parent.surface===2&&width>=.018){
    const x=points[0][0];
    const g=groomLock(points,width,depth,{tint,normal:[x*3,0,1],seed:x*31,detail:0});
    const item=parent.shape(g,tint,0,0,0);
    item.surface=13;
    if(parent.wind){
      // A soft constraint under the helmet leaves only the tips free.
      const uv=g.attributes.uv;
      item.blends=Array.from({length:uv.count},(_,i)=>[[parent.wind,uv.getY(i)**2]]);
    }
    item.paint=g.attributes.color.array;
    g.deleteAttribute('color');
    return;
  }
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const g=new THREE.TubeGeometry(path,segments,1,8,false);
  const {position,normal,uv}=g.attributes;
  for(let i=0;i<position.count;i++){
    const t=uv.getX(i),center=path.getPointAt(t),r=Math.pow(max(.001,sin(PI*t)),.5)*(.67+.66*t);
    const dx=normal.getX(i),dy=normal.getY(i),dz=normal.getZ(i);
    position.setXYZ(i,center.x+dx*width*r,center.y+dy*width*r,center.z+dz*depth*r);
    uv.setXY(i,uv.getY(i),t);
  }
  g.computeVertexNormals();
  parent.shape(g,tint,0,0,0).surface=2;
}

function portrait(face,blue) {
  const skin=blue?0xffba8b:0xffb284, hair=blue?0x732f1e:0x392020;
  const honey=blue?0xa64a24:0x672b1c;
  const rx=blue?.324:.341,ry=blue?.326:.352;
  const blush=new THREE.Color(0xff544b), beard=new THREE.Color(0x513039);
  const tip=new THREE.Color(0xff7350), nostril=new THREE.Color(0x702028);
  const spot=(x,y)=>Math.exp(-x*x-y*y);
  const chin=y=>Math.sqrt(max(0,1-(y/ry)**2));
  const widthAt=y=>rx*chin(y)**(blue?.905:.78)+.008*spot((y+.081)/.058,0);
  const noseTip=(x,y)=>{
    const h=(x/(blue?.047:.054))**2+((y+.049)/.038)**2;
    return Math.exp(-.59*h-.53*h*h);
  };
  const nostrilAt=(x,y)=>spot((abs(x)-(blue?.023:.025))/.008,(y+.067-.09*abs(x))/.0045);
  // Build cheeks, eye sockets, philtrum, nose wings and tip in one continuous
  // surface. Concentrate the front grid around the bridge and the two nostrils.
  const relief=(x,y)=>{
    const w=abs(x);
    return .025*spot((w-.186)/.081,(y+.073)/.055)
      +.019*spot(x/.112,(y+.137)/.071)-.007*spot((w-.107)/.018,(y+.122)/.033)
      +.021*spot(x/.091,(y+.239)/.055)
      -.019*spot((w-.118)/.091,(y-.026)/.079)
      +.011*spot((w-.117)/.113,(y-.101)/.028)
      +.016*spot(x/.029,(y+.016)/.07)
      +.057*noseTip(x,y)**.83
      +.017*spot((w-.039)/.021,(y+.052)/.018)-.002*nostrilAt(x,y);
  };
  const depth=(x,y,f=Math.sqrt(max(0,1-(x/widthAt(y))**2)))=>
    .061+.293*chin(y)**.89*f+relief(x,y)*smoothstep(f,0,.62);
  const lipY=blue?-.141:-.15, width=blue?.116:.102;
  const jaw=face.joint('jaw',0,0,0), lip=face.joint('lip',0,0,0);
  const cheeks=[-1,1].map(side=>face.joint('cheek'+side,0,0,0));
  const smileCurve=t=>lipY+.006*t*t+.004*t;
  // Give the cheek and mouth bands the same motion and anchor their
  // corners. The jaw influences the chin and tongue but not the upper teeth.
  function skinAt(x,y,f,lipFraction){
    const t=x/width,dy=y-smileCurve(t),near=f*smoothstep(-y,.025,.102);
    const corner=near*spot((abs(x)-width)/.104,(y+.121)/.091)*smoothstep(abs(x),0,width);
    const pull=lipFraction===undefined?min(.89,corner):1-max(0,1-t*t)**(blue?.89:.52);
    const lower=lipFraction===undefined?
      smoothstep(-dy,-.05,.05)*near*(1-smoothstep(abs(x),.135,.29))*(1-.59*smoothstep(-y,.172,.34)):lipFraction;
    const upper=lipFraction===undefined?
      (1-smoothstep(-dy,-.05,.05))*near*spot(x/.124,dy/.081):1-lipFraction;
    return [[cheeks[x<0?0:1],pull],[jaw,(1-pull)*lower],[lip,(1-pull)*upper]];
  }
  face.surface=1;
  const mesh=sheet(face,skin,128,88,(u,v,c)=>{
    const q=(u-.5)*TAU, angle=q-.795*sin(q);
    const k=PI*(1-2*v), y=ry*(k-.665*sin(k)-.18*(1+cos(k)))/PI;
    const x=widthAt(y)*sin(angle),z=depth(x,y,cos(angle));
    const w=abs(x),f=smoothstep(cos(angle),.03,.39);
    c.lerp(blush,.68*spot((w-.198)/.092,(y+.084)/.058)*f);
    c.lerp(tip,f*(.22*spot(x/.06,(y+.046)/.061)+.77*noseTip(x,y)**.58));
    c.lerp(nostril,f*min(.89,nostrilAt(x,y)*1.17));
    const stubble=-y-.184+.112*smoothstep(w,.092,.313)-.009*cos(32*x);
    if(!blue)c.lerp(beard,.95*smoothstep(stubble,-.06,.044));
    const sockets=spot((w-.121)/.106,(y-.034)/.086);
    const lipShadow=spot(x/.102,(y+.169)/.039);
    c.multiplyScalar((1-.57*smoothstep(y,.071,.213))*(1-.39*sockets*f)*(1-.32*lipShadow*f)
      *(1-.29*smoothstep(-y,.242,.33))*(1-.18*spot(x/.047,(y+.079)/.018)*f));
    return [x,y,z];
  });
  mesh.surface=blue?1:14;
  mesh.blends=[];
  const {position,uv}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i),f=smoothstep(position.getZ(i),.08,.245);
    mesh.blends.push(skinAt(x,y,f));
    uv.setXY(i,x,y);
  }
  const eyes=face.joint('eyes',0,.014,0);
  const gaze=eyes.joint('gaze',0,0,0);
  const lash=face.joint('lash',0,.014,0);
  const locks=face.child(0,0,0);
  locks.wind=face.joint('forelock',0,0,0);
  locks.surface=2;
  locks.ball(hair,0,.058,-.04,.726,.687,.621,lit,20);
  eyes.surface=gaze.surface=6;
  const lid=0x451421;
  for(const s of [-1,1]){
    const ear=new THREE.SphereGeometry(1,20,16);
    const earPos=ear.attributes.position,skinTone=new THREE.Color();
    const lobe=face.shape(ear,skin,s*.326,-.031,.072);
    lobe.paint=new Float32Array(earPos.count*3);
    for(let i=0;i<earPos.count;i++){
      const x=earPos.getX(i),y=earPos.getY(i),z=earPos.getZ(i);
      const dip=spot((x*s-.21)/.52,(y-.09)/.51)*smoothstep(z,0,.62);
      earPos.setXYZ(i,.071*x+.014*s*y,.096*y,.064*z-.031*dip);
      skinTone.set(0xff936a).lerp(nostril,min(.84,dip*1.19));
      skinTone.toArray(lobe.paint,3*i);
    }
    ear.computeVertexNormals();
    if(blue){
      for(const [x,y,r] of [[.161,-.074,.003],[.179,-.09,.004],[.212,-.069,.004],[.227,-.086,.003],[.193,-.065,.002]]){
        const freckle=face.ball(0xbc5130,s*x,y,depth(x,y)+.0001,r*2,r*1.6,.002,lit,8);
        freckle.blends=Array(freckle.geometry.attributes.position.count).fill(skinAt(s*x,y,1));
      }
    }
    const a=blue?.093:.086, b=blue?.072:.078;
    const eyeX=s*.117,ix=-s*.014,iy=blue?.013:.007;
    const curve=t=>.007*s*t+(blue?.005:-.002)*(1-t*t);
    const arc=(t,high)=>curve(t)+Math.sqrt(max(0,1-t*t))*b*(high?1:-.76);
    const eyeZ=(x,y)=>depth(x+eyeX,y+.014)+.007+.04*max(0,1-(x/a)**2-(y/b)**2);
    const rim=new THREE.Color(0xbf8074);
    // Almond-shaped eye aperture. Its lower edge lifts during the grin.
    const cornea=sheet(eyes,0xfffcf6,34,13,(u,v,c)=>{
      const t=-cos(PI*u),x=t*a,hi=arc(t,true),y=hi+(arc(t,false)-hi)*v;
      c.lerp(rim,min(.81,.55*(1-v)**6+.17*v**8+.34*t**6));
      return [eyeX+x,y,eyeZ(x,y)];
    });
    const attr=cornea.geometry.attributes;
    cornea.surface=blue?10:9;
    cornea.gaze=gaze;
    for(let i=0;i<attr.position.count;i++){
      attr.uv.setXY(i,attr.position.getX(i)-eyeX-ix,attr.position.getY(i)-iy);
    }
    for(const high of [true,false]){
      sheet(eyes,high?lid:0xbd554b,30,4,(u,v,c)=>{
        const t=-cos(u*PI),x=a*t,y=arc(t,high);
        const thickness=(high?.017:.008)*sin(PI*u)**.58;
        const h=y+(.54-v)*thickness;
        c.multiplyScalar(.69+.31*sin(v*PI));
        return [eyeX+x,h,eyeZ(x,y)+.001+.004*sin(v*PI)];
      }).surface=0;
    }
    lock(lash,lid,Array.from({length:7},(_,i)=>{
      const x=a*(i/3-1),y=curve(x/a)-.008*(1-(x/a)**2);
      return [eyeX+x,y,depth(eyeX+x,y+.014)+.009];
    }),.009,.008);
    const brows=face.joint('brow'+s,s*.124,.122,0);
    const browPoints=(blue?
      [[.225,.083],[.173,.132],[.109,.112],[.046,.102],[.026,.117]]:
      [[.221,.084],[.171,.116],[.116,.132],[.075,.131],[.041,.117]]);
    lock(brows,hair,browPoints.map(([x,y])=>[(x-.124)*s,y-.122,depth(x,y)+.016]),.021,.02);
    // Hair leads from the parting under the helmet down to the sideburn.
    const curl=(color,points,w,d)=>lock(locks,color,points.map(([x,y,z])=>[x*s,y,z]),w,d);
    curl(hair,[[.274,.202,.04],[.313,.154,.103],[.305,.047,.171],[.274,-.066,.207]],.055,.046);
    curl(honey,[[.32,.154,.124],[.325,.078,.147],[.329,.018,.149]],.022,.021);
    curl(hair,[[.29,.155,-.184],[.324,.08,-.115],[.352,.04,-.026],[.334,-.081,-.037]],.057,.04);
    curl(hair,[[.296,.108,-.175],[.324,.027,-.17],[.324,-.062,-.095],[.304,-.14,-.029]],.047,.042);
    curl(hair,[[.156,.22,.266],[.226,.155,.245],[.282,.12,.216],[.341,.034,.174]],.049,.045);
    curl(honey,[[.192,.18,.247],[.234,.137,.261],[.287,.09,.21],[.314,.064,.209]],.019,.021);
    curl(hair,[[.103,.195,.235],[.178,.159,.274],[.239,.112,.235],[.277,.112,.219]],.029,.026);
  }
  if(blue){
    lock(locks,hair,[[.156,.194,.241],[.111,.173,.29],[.068,.15,.322],[.014,.143,.338],[-.044,.167,.336]],.026,.024);
    lock(locks,honey,[[.128,.192,.25],[.102,.171,.293],[.059,.158,.345],[.034,.145,.355]],.018,.017);
  }
  // Stretch the inner cavity while keeping the lip edges rounded.
  function band(tint,start,end,offset,fn,lip=false,profile){
    const blends=[];
    const b=sheet(face,tint,42,6,(u,v,c)=>{
      const t=-cos(PI*u),k=sin(PI*u);
      let f=start+(end-start)*v;
      if(profile)f+=profile(t,v);
      const x=t*width,y=smileCurve(t)+k*(.011-.022*f);
      blends.push(skinAt(x,y,1,Math.min(1,Math.max(0,f))));
      fn?.(t,v,c);
      const z=depth(x,y)+offset+(lip?.006*sin(v*PI)*k:0);
      return [x,y,z];
    },lip?lit:bright);
    b.surface=lip?1:0;
    b.blends=blends;
  }
  band(0xbc4841,-.38,.13,.004,(t,v,c)=>c.multiplyScalar(1-.42*v-.37*t*t),true);
  band(0x9d283c,.92,1.58,.005,(t,v,c)=>{
    c.lerp(new THREE.Color(0xff8664),smoothstep(v,0,.61));
    c.lerp(new THREE.Color(0xffdbb0),.55*spot((t-.05)/.33,(v-.55)/.18));
  },true);
  band(0x190916,0,1,.006,(t,v,c)=>c.lerp(new THREE.Color(0x921e37),.68*smoothstep(v,.25,1)));
  band(0xfff9f0,.005,blue?.33:.20,.008,(t,v,c)=>{
    const tooth=cos(17*t)**16;
    c.multiplyScalar(.985-.71*t*t-.32*(1-v)**3-.20*tooth);
  },false,(t,v)=>-(.155*t*t+.019*cos(17*t)**8)*v);
  band(0xf95c6b,.68,.99,.008,(t,v,c)=>{
    c.lerp(new THREE.Color(0xffbeb1),.5*spot((t-.18)/.21,(v-.48)/.25));
    c.multiplyScalar(1-.53*t*t-.36*v);
  },false,(t,v)=>(.17*t*t+.033*spot(t/.09,0))*(1-v));
  face.surface=0;
}

function messenger(frame, blue, c, trim, dark, steering) {
  const shoulders=frame.joint('shoulders',0,1.08,-.16);
  const b=shoulders.child(0,-1.08,.16);
  b.surface=4;
  // Four padded walls leave the compartment hollow. The parcel origin
  // follows the opening, independently of the lid on its rear hinge.
  shoulders.joint('cargo',0,.966,-.576);
  const lid=shoulders.joint('lid',0,.958,-.973);
  const cap=lid.child(0,-2.038,1.133);
  cap.surface=4;
  const lining=0x141935;
  b.box(dark,0,1.29,-.747,1.256,.458,.74,.075);
  b.box(lining,0,1.511,-.736,1.14,.074,.711,.024);
  for(const s of [-1,1]){
    b.box(dark,.575*s,1.55,-.747,.106,.977,.74,.047);
    b.box(c,0,1.57,-.736+.34*s,1.198,.953,.094,.045);
    b.box(navy,.528*s,1.77,-.736,.039,.505,.61,.017);
    b.box(lining,0,1.77,-.736+.288*s,1.06,.508,.033,.016);
    b.rod(steel,[.34*s,2.038,-1.133],[.52*s,2.038,-1.133],.028);
  }
  cap.box(c, 0, 2.094, -.736, 1.301, .143, .835, .054);
  cap.box(trim, 0, 2.039, -.736, 1.318, .044, .848, .021);
  cap.box(navy,0,2.012,-.736,1.035,.035,.555,.017);
  cap.box(dark,0,1.991,-.736,.941,.019,.459,.009);
  b.box(white, 0, 1.432, -.736, 1.218, .076, .792);
  drift(cap,-.476,2.158,-.566,.324,.095,.428);
  drift(cap,.472,2.171,-.779,.262,.074,.494);
  cap.box(dark,0,2.177,-.78,.53,.071,.087,.033).surface=5;
  b.box(dark,0,1.097,-.727,1.284,.151,.826,.047).surface=5;
  for (const s of [-1, 1]) {
    b.box(dark, s * .49, 1.686, -.344, .066, .78, .033);
    b.box(navy,s*.49,1.958,-.315,.104,.158,.039,.016).surface=5;
    b.box(steel,s*.49,1.972,-.29,.078,.099,.022,.01).surface=8;
    b.box(navy,s*.49,1.987,-.278,.053,.025,.009);
    b.box(trim,s*.49,1.957,-.276,.053,.019,.012);
    b.box(white,s*.49,1.832,-.315,.067,.039,.023);
    b.box(steel,s*.571,2.09,-.313,.075,.031,.023);
    const pull=lid.joint('pull'+s,s*.571,.053,.822);
    pull.rod(steel,[0,0,0],[0,-.114,.016],.012).surface=8;
    pull.ball(trim,0,-.123,.016,.045,.077,.03,lit,8).surface=5;
    b.box(trim,s*.601,1.682,-.755,.044,.572,.564,.022);
    b.box(c,s*.624,1.677,-.755,.019,.473,.477,.009);
    for(const dir of [-1,1]){
      b.box(white,s*.637,1.677+dir*.16,-.755,.01,.042,.442,.005);
      b.box(dark,s*.625,1.638,-.74+.339*dir,.025,.83,.041).surface=5;
    }
    b.box(steel,s*.573,1.824,-.349,.055,.095,.032,.016);
  }
  // Body leans forward. The cuffs overlap the grips through the suspension bob.
  b.ball(navy, 0, 1.102, -.159, .68, .449, .51);
  for(let j=0;j<3;j++){
    const y=1.243+j*.183;
    const ring=b.ball(c,0,y,-.091+.05*j,.814+.027*j,.418,.654,lit,24);
    ring.rotation.x=.175;
    ring.ao=h=>.54+.52*smoothstep(h,y-.18,y+.061);
  }
  b.ball(trim, 0, 1.771, -.085, .836, .374, .753).rotation.x = .34;
  b.ball(dark, 0, 1.78, .047, .626, .241, .675);
  // Follow the three quilted sections of the parka with a continuous zip.
  const chest=y=>{
    let z=0;
    for(let i=0;i<3;i++){
      const dy=y-(1.243+i*.183);
      if(abs(dy)<.213)z=max(z,-.091+.05*i-.237*dy+.321*Math.sqrt(1-(dy/.213)**2));
    }
    return z+.006;
  };
  sheet(b,dark,6,32,(u,v,tint)=>{
    const y=1.68-.493*v;
    tint.multiplyScalar(.4+.56*sin(u*PI));
    return [(u-.5)*.047,y,chest(y)+.008*sin(u*PI)];
  }).surface=5;
  for(let i=0;i<16;i++){
    const y=1.19+i*.028;
    b.box(steel,i%2?-.004:.004,y,chest(y)+.008,.018,.011,.014).surface=8;
  }
  b.box(steel,0,1.646,.345,.051,.056,.025,.012).surface=8;
  b.box(trim,0,1.614,.371,.038,.078,.022,.009).rotation.z=-.13;
  b.box(white,0,1.637,.384,.016,.012,.004);
  const reflector=b.child(-.127,1.536,.323);
  reflector.rotation.y=-.31;
  reflector.box(dark,0,0,0,.128,.045,.016,.008);
  reflector.box(white,0,0,.01,.109,.024,.009,.004);
  for (const s of [-1, 1]) {
    const thigh=frame.joint('thigh'+s,s*.266,1.076,-.151);
    const shin=thigh.joint('shin'+s,0,-.415,0);
    const boot=shin.joint('boot'+s,0,-.433,0);
    const crank=frame.joint('crank'+s,0,.43,.031);
    thigh.rod(navy,[0,0,0],[0,-.415,0],.139,.122);
    thigh.ball(navy,0,-.414,0,.251,.277,.261);
    shin.rod(navy,[0,0,0],[0,-.39,0],.123,.092);
    shin.ball(0x303964,0,-.037,.096,.189,.191,.081,lit,10).surface=5;
    shin.box(steel,0,-.057,.135,.124,.021,.01);
    shin.rod(0x394467,[0,-.267,0],[0,-.299,0],.108,.104);
    shin.rod(0x3f4a7b,[0,-.343,0],[0,-.375,0],.101);
    shin.rod(white,[0,-.376,0],[0,-.403,0],.095);
    boot.surface=5;
    boot.box(0x292840,0,-.03,.053,.231,.157,.379,.073);
    boot.box(white,0,-.09,.053,.239,.062,.395,.029);
    boot.box(c,0,-.04,.224,.151,.055,.049,.017);
    boot.ball(0x687a96,0,.011,.087,.194,.072,.118,lit,8);
    boot.box(rubber,0,-.138,.061,.215,.043,.15,.014);
    for(let i=0;i<3;i++)boot.box(white,0,.045-.005*i,.083+.034*i,.133,.014,.016).rotation.y=(i%2?1:-1)*.142;
    crank.rod(steel,[.144*s,0,0],[.144*s,.162,0],.036,.022);
    crank.rod(navy,[.144*s,.162,0],[.267*s,.162,0],.021);

    b.ball(c, .357 * s, 1.592, .048, .326, .336, .36);
    b.rod(c, [.361 * s, 1.594, .05], [.56 * s, 1.391, .193], .167, .126);
    const sleeve=b.child(0,0,0);
    sleeve.ball(c, .56 * s, 1.39, .192, .249, .267, .259);
    sleeve.rod(c, [.561 * s, 1.399, .194], [.494 * s, 1.318, .451], .124, .102);
    sleeve.ball(c,s*.539,1.368,.28,.252,.248,.19,lit,15);
    sleeve.rod(trim,[s*.519,1.348,.356],[s*.498,1.322,.432],.121,.115,lit,16);
    sleeve.rod(white,[s*.519,1.348,.356],[s*.513,1.341,.378],.123,.122,lit,16);
    sleeve.rod(white,[s*.498,1.322,.431],[s*.493,1.32,.447],.114);
    for(const piece of sleeve.children)piece.grip=steering;
    b.rod(trim,[s*.466,1.486,.126],[s*.492,1.459,.144],.151,.146,lit,16);
    b.rod(white,[s*.492,1.459,.144],[s*.503,1.448,.152],.146,.145,lit,16);
    b.box(0x29233b,.23*s,1.545,.309,.092,.147,.037,.018).surface=5;
    b.box(steel,.23*s,1.542,.325,.075,.031,.023,.009).surface=8;
    b.box(trim,.23*s,1.576,.33,.06,.014,.011);
    b.box(steel,.23*s,1.502,.33,.053,.016,.007);
    b.rod(white,[s*.216,1.436,.236],[s*.214,1.41,.226],.048).surface=0;
    b.rod(0x22284a,[.252*s,1.756,.171],[.23*s,1.578,.277],.055,.046).surface=5;
    b.rod(0x22284a,[.23*s,1.58,.276],[.201*s,1.273,.186],.046,.041).surface=5;
    b.rod(white,[.237*s,1.656,.239],[.234*s,1.626,.256],.049).surface=0;
  }
  const face=shoulders.joint('head',0,1.01,.34);
  face.rotation.x = -.195;
  face.scale.setScalar(1.11);
  portrait(face,blue);
  // A rounded EPS lining and a curved peak leave clearance above the brows.
  for(const [color,r,y] of [[dark,.414,.207],[c,.425,.232]]) {
    const cap=new THREE.SphereGeometry(r,64,20,0,TAU,0,PI*.51);
    cap.scale(1,.74,.95);
    face.shape(cap,color,0,y,-.021,shell).surface=12;
    const rim=new THREE.CylinderGeometry(r,r-.009,.025,64);
    face.shape(rim.scale(1,1,.95),color,0,y-.016,-.021);
    const peak=new THREE.Shape();
    peak.absellipse(0,0,r*.862,.223,0,TAU);
    const brim=new THREE.ExtrudeGeometry(peak,{depth:.014,bevelSegments:3,bevelSize:.014,bevelThickness:.011,curveSegments:36});
    const p=brim.attributes.position;
    for(let i=0;i<p.count;i++){
      p.setY(i,p.getY(i)-.47*p.getX(i)**2);
      p.setZ(i,p.getZ(i)+.29*p.getX(i)**2);
    }
    brim.computeVertexNormals();
    // ExtrudeGeometry duplicates the edge vertices. Share their normals
    // around the rolled peak so the clear coat catches one continuous glint.
    const groups=new Map();
    const normals=brim.attributes.normal;
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join(',');
      if(!groups.has(key))groups.set(key,{ids:[],sum:new THREE.Vector3()});
      const {ids,sum}=groups.get(key);
      ids.push(i);
      sum.add(new THREE.Vector3().fromBufferAttribute(normals,i));
    }
    for(const {ids,sum} of groups.values()){
      sum.normalize();
      for(const i of ids)normals.setXYZ(i,sum.x,sum.y,sum.z);
    }
    const peakPart=face.shape(brim,color,0,y+.016,.246,shell);
    peakPart.rotation.x=PI/2-.078;
    peakPart.surface=12;
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const z=-.123+i*.103;
      face.ball(dark,.246*s,.232+.315*Math.sqrt(.666-((z+.021)/.404)**2),z,.043,.018,.089,lit,10).rotation.set(-z*1.72,0,-s*.48);
    }
    face.ball(dark,.378*s,.228,.088,.081,.123,.123);
    face.ball(steel,.404*s,.239,.092,.057,.063,.063,lit,12).surface=8;
  }

  if (blue) {
    for (const x of [-.128, .128]) {
      face.ball(dark,x,.365,.325,.335,.216,.122,lit,24);
      face.ball(navy,x,.365,.344,.306,.19,.125,lit,24);
      const violet=new THREE.Color(0x802478);
      sheet(face,0xff9a0a,28,8,(u,v,c)=>{
        const dx=v*cos(TAU*u),dy=v*sin(TAU*u);
        c.lerp(violet,.83*smoothstep(dy,-.29,.43));
        c.multiplyScalar(.47+.57*(1-v**4));
        return [x+dx*.138,.365+dy*.081,.415-.035*v*v];
      },shell,true).surface=6;
      face.ball(white,x-.048,.394,.409,.026,.067,.014,bright,12).rotation.z=-.49;
      face.ball(white,x-.012,.401,.411,.013,.043,.012,bright,10).rotation.z=-.49;
    }
  } else {
    for (const x of [-.085, .085]) {
      sheet(face,navy,4,36,(u,v)=>{
        const dx=x+(u-.5)*.056, a=(1-v)*PI, r=Math.sqrt(1-(dx/.425)**2);
        return [dx,.232+.319*r*sin(a),-.021+.41*r*cos(a)];
      });
    }
    face.box(navy, 0, .325, .374, .229, .102, .067, .026);
    face.box(white, 0, .325, .409, .181, .049, .019, .009, bright);
  }
}

function courier(blue) {
  const color = blue ? 0x00b8ff : 0xffc20a, trim = blue ? 0xff6911 : 0x232343;
  const dark = blue ? 0x0348a6 : navy;
  const frame=new Part();
  const steering=bike(frame,color,trim);
  messenger(frame,blue,color,trim,dark,steering);
  const root=frame.bake(true);
  root.rotation.y=blue?-.237:.237;
  const lamp=headlight(0,-.188,.493);
  lamp.name='lamp';
  const flash=headlight(0,-.188,.498,0xffe6c6);
  flash.name='lens'; flash.scale.set(1.54,.089,1);
  root.getObjectByName('steering').add(lamp,flash);
  return root;
}

const frostClock={value:0};
function ice() {
  const rim = [[45,66],[126,22],[265,11],[335,59],[367,140],[347,203],[380,301],[346,412],[353,467],[275,554],[157,568],[48,524],[18,443],[34,337],[6,273],[34,191],[22,104]];
  const map=paint(384,576,ctx=>{
    function trace(points) {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
    }
    function crack(points, w) {
      trace(points);
      ctx.strokeStyle = '#0371c277';
      ctx.lineWidth = w + 3;
      ctx.stroke();
      ctx.strokeStyle = '#efffff';
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.lineJoin = 'round';
    trace(rim);
    ctx.closePath();
    const g = ctx.createLinearGradient(36, 0, 300, 526);
    g.addColorStop(0, '#1cb3ff');
    g.addColorStop(.24, '#85f8ff');
    g.addColorStop(.54, '#13befb');
    g.addColorStop(.82, '#51ebff');
    g.addColorStop(1, '#347ef9');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#4ebcf2';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.clip();
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#ccffff';
    ctx.stroke();
    // Fine air bubbles frozen under the surface.
    for(let i=0;i<217;i++){
      const x=192+177*sin(719*i+61.41),y=289+275*cos(91*i);
      let r=1.1+.77*sin(7.23*i)+(i%21===0?2.36:0);
      ctx.beginPath();
      ctx.arc(x,y,r,0,TAU);
      ctx.fillStyle=i%2?'#ffffffa8':'#0769bf44';
      ctx.fill();
    }
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i + 1) % rim.length];
      trace([a, b, [(a[0] + b[0] + 192) / 3, (a[1] + b[1] + 288) / 3]]);
      ctx.fillStyle = i % 2 ? '#f5ffff48' : '#216cff27';
      ctx.fill();
    }
    for (const [y, w] of [[180, 4], [234, 15], [410, 11], [537, 27], [600, 4]]) {
      trace([[0, y],[385, y - 245],[385, y - 245 + w],[0, y + w]]);
      ctx.fillStyle = '#ffffff3b';
      ctx.fill();
    }
    crack([[372,155],[266,279],[251,250],[172,336],[151,312],[64,439],[34,425]], 6);
    crack([[251,250],[179,196],[184,165],[120,106],[129,21]], 4);
    crack([[172,336],[203,415],[182,453],[225,555]], 5);
    crack([[120,106],[89,125],[21,109]], 3);
    crack([[203,415],[266,389],[286,414],[366,392]], 3);
    crack([[266,279],[291,311],[339,302]], 2);
    crack([[151,312],[101,274],[41,279]], 2);
  });

  // A low polygon fan with a bevel and a second ring beneath the surface.
  // Sky/window reflections follow the eye instead of scrolling with the road.
  const xyz=[],uv=[],rgb=[],ids=[];
  function vertex(x,y,z,u,v,tint){
    xyz.push(x,y,z);uv.push(u,v);
    rgb.push(...new THREE.Color(tint).toArray());
  }
  vertex(0,.082,0,.5,.5,white);
  const n=rim.length;
  for(let ring=0;ring<4;ring++){
    for(let j=0;j<n;j++){
      const [x,z]=rim[j];
      const dx=x/384-.5,dz=z/576-.5;
      const scale=[.928,.988,1,.969][ring];
      const y=[.079,.062,.032,.008][ring]+.004*cos(j*6.92);
      const tint=[0xffffff,0xefffff,j%2?0x258ee9:0x155fd6,0x074381][ring];
      vertex(dx*2.35*scale,y,dz*3.64*scale,.5+dx*min(scale,.967),.5-dz*min(scale,.967),tint);
      const k=1+ring*n+j,l=1+ring*n+(j+1)%n;
      if(ring===0)ids.push(0,l,k);
      else ids.push(k-n,l,k,l,k-n,l-n);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const mat=new THREE.MeshBasicMaterial({map,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.frostClock=frostClock;
    shader.vertexShader='varying vec3 iceIncidence;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n iceIncidence = cameraPosition - (modelMatrix*vec4(transformed,1.)).xyz;'
    );
    shader.fragmentShader='varying vec3 iceIncidence;uniform float frostClock;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 eye=normalize(iceIncidence);
      vec2 reflected=eye.xz/(eye.y+.13);
      float facet=floor(vMapUv.y*5.+vMapUv.x*1.35);
      float band=fract(reflected.y*.36+reflected.x*.23+vMapUv.x*.56+vMapUv.y*.71+.02*facet);
      float sheen=smoothstep(.57,.69,band)*(1.-smoothstep(.72,.80,band));
      float ribbon=1.-smoothstep(.0,.018,abs(band-.53));
      float sky=pow(1.-eye.y,3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.78,1.),.14*sky);
      diffuseColor.rgb+=vec3(.6,.81,1.)*(sheen*.54+ribbon*.59);
      float window=pow(max(0.,cos(reflected.x*3.8-vMapUv.x*6.)),12.);
      diffuseColor.rgb+=vec3(1.,.51,.19)*.36*window*sheen;
      float stars=0.;
      for(int k=0;k<4;k++){
        float f=float(k);
        vec2 pos=vMapUv-(vec2(.5)+vec2(.28*sin(3.21+f*7.9),.29*cos(f*1.8)));
        vec2 p=abs(pos)*vec2(.86,1.);
        float pulse=.39+.61*pow(.5+.5*cos(frostClock*4.2+f*7.64),3.);
        float crossGlow=1.-smoothstep(.004,.012,min(p.x,p.y)/pulse+.216*max(p.x,p.y));
        stars+=pulse*(crossGlow*1.57+.7*max(0.,1.-length(p)*11.));
      }
      diffuseColor.rgb+=vec3(1.48,1.1,1.)*stars;`
    );
  };
  const root=new THREE.Group();
  root.add(new THREE.Mesh(geo,mat));
  const crust=new Part();
  for(let i=0;i<rim.length;i++){
    const [x,z]=rim[i];
    if(i%4===0)continue;
    const edgeX=(x/384-.5)*2.29,edgeZ=(z/576-.5)*3.54;
    const r=.084+.04*sin(i*7.21);
    crust.ball(i%3?0xb7e9ff:0x7accff,edgeX,.026,edgeZ,r,.034+r*.26,r*1.38,shell,6);
    if(i%2)crust.ball(white,edgeX+.058,.035,edgeZ+.054,.062,.076,.073,lit,6);
  }
  root.add(crust.bake());
  return root;
}

const builders = {
  blue: () => courier(true),
  yellow: () => courier(false),
  robot,
  zozo: () => parcels(true),
  ww: () => parcels(false),
  heap: () => mailHeap(),
  barrier,
  ice
};

export function makeObstacle(kind,extraBuilder) {
  if (!templates.has(kind)) {
    const model = builders[kind]?builders[kind]():extraBuilder(kind);
    model.userData.kind = kind;
    templates.set(kind, model);
  }
  const source=templates.get(kind);
  const model=source.userData.rigged ? cloneRig(source) : source.clone();
  const parts={}, levels=[];
  model.traverse(o=>{
    if(o.name)parts[o.name]=o;
    const far=distant.get(o.geometry);
    if(far)levels.push({mesh:o,near:o.geometry,far});
  });
  // Keep runtime references out of the serialised template data.
  Object.defineProperties(model.userData,{
    rig:{value:parts},
    levels:{value:levels},
    lamp:{value:parts.lamp}
  });
  return model;
}

function blink(phase) {
  const pulse=abs(phase%3.05-1.6);
  return .095+.905*smoothstep(pulse,.006,.097);
}

// Two-link inverse kinematics keeps the sole on its pedal all the way around.
function turnPedal(parts,s,angle) {
  const a=.415, b=.433;
  const tilt=.081*sin(angle);
  const drop=1.076-(.43+.162*cos(angle)+.138*cos(tilt)+.061*sin(tilt));
  const reach=.151+.031+.162*sin(angle)-.061*cos(tilt)+.138*sin(tilt);
  const d=Math.hypot(reach,drop);
  const upper=Math.atan2(reach,drop)+Math.acos(min(1,(a*a+d*d-b*b)/(2*a*d)));
  const lower=Math.atan2(reach-a*sin(upper),drop-a*cos(upper));
  parts['thigh'+s].position.y=1.076;
  parts['thigh'+s].rotation.set(-upper,0,0);
  parts['shin'+s].rotation.set(upper-lower,0,0);
  parts['boot'+s].rotation.set(lower+tilt,0,0);
  parts['crank'+s].rotation.x=angle;
}

// Applied after the cycling pose. Nothing accumulates from the previous
// frame: the same hit can be sampled at any age or on a reused skeleton.
function courierHit(p,blue,{age:t,bat,dir=1,reduce=false}) {
  if(!(t>0&&t<.86))return;
  const pulse=(from,peak,to)=>smoothstep(t,from,peak)*(1-smoothstep(t,peak,to));
  const fade=1-smoothstep(t,.58,.86);
  const hit=smoothstep(t,0,.074)*fade;
  const glance=blue&&!bat?pulse(.076,.29,.642):0;
  const nod=pulse(.042,.18,.412);
  const rebound=pulse(.23,.403,.686);
  const flinch=reduce?0:pulse(0,.035,.085);
  const alarm=reduce?.53*hit:smoothstep(t,.038,.113)*fade;
  const blinkOpen=1-.93*flinch;
  const eyes=(1.03+.18*alarm)*blinkOpen;
  const face=reduce?.55*hit:smoothstep(t,0,.029)*fade;
  p.eyes.scale.y=lerp(p.eyes.scale.y,eyes,face);
  p.eyes.position.z=lerp(p.eyes.position.z,-.106*(1-smoothstep(blinkOpen,.12,.206)),face);
  p.lash.position.z=lerp(p.lash.position.z,-.088*smoothstep(blinkOpen,.16,.28),face);
  p.gaze.position.x=lerp(p.gaze.position.x,dir*(.023*glance-.007*sin(t*19)),alarm);
  p.gaze.position.y=lerp(p.gaze.position.y,.015*glance-.006*rebound,alarm);
  const gasp=bat?.09:blue?.067:.076;
  p.jaw.position.y=lerp(p.jaw.position.y,-gasp+.009*cos(t*18),alarm);
  p.jaw.position.z=lerp(p.jaw.position.z,.002,alarm);
  p.lip.position.y=lerp(p.lip.position.y,.016,alarm);
  for(const s of [-1,1]){
    const brow=p['brow'+s], cheek=p['cheek'+s];
    brow.position.y=lerp(brow.position.y,.149-.026*flinch+.005*s*dir*glance,face);
    brow.position.z=lerp(brow.position.z,-.006,face);
    brow.rotation.z=lerp(brow.rotation.z,-s*(.19+.078*glance),face);
    cheek.position.set(lerp(cheek.position.x,-s*.024,alarm),
      lerp(cheek.position.y,-.034,alarm),lerp(cheek.position.z,0,alarm));
  }
  // Snap the lip clear of the cargo by 80 ms, then let the hinge rebound.
  const close=1-smoothstep(t,.52,.849);
  if(reduce){
    p.lid.rotation.x=-1.24*smoothstep(t,0,.115)*close;
    return;
  }
  const lift=1-(1-smoothstep(t,.003,.107))**2;
  p.lid.rotation.x=-lift*close*(1.843+.281*pulse(.05,.123,.23)-.144*pulse(.137,.23,.326)+.089*pulse(.255,.331,.421));
  const wobble=sin(t*19.4)*pulse(0,.135,.78)*dir;
  const kick=pulse(.014,.177,.687);
  const twist=pulse(.003,.128,.362);
  // Rider and steering counterbalance one another. The outer vehicle
  // transform (wheelie / front brake / yaw spin) belongs to the view.
  let rise;
  if(blue&&!bat){
    rise=.027*hit;
    p.steering.rotation.y+=.502*wobble;
    p.shoulders.rotation.z+=.26*wobble;
    p.shoulders.rotation.y-=.118*wobble;
    p.shoulders.rotation.x+=.126*twist-.067*rebound;
    p.head.rotation.z-=.358*wobble;
    p.head.rotation.y+=dir*.887*glance+.107*wobble;
    p.head.rotation.x-=.314*glance-.149*rebound;
  }else if(blue){
    rise=.054*hit;
    p.steering.rotation.y-=dir*.27*twist;
    p.shoulders.rotation.y+=dir*(.267*rebound-.236*twist);
    p.shoulders.rotation.z-=dir*.186*kick;
    p.shoulders.rotation.x-=.154*kick;
    p.head.rotation.y+=dir*(.48*rebound-.631*nod);
    p.head.rotation.z+=dir*.269*nod;
    p.head.rotation.x-=.151*nod-.233*rebound;
  }else if(!bat){
    rise=.068*nod;
    p.steering.rotation.y+=dir*.093*twist;
    p.shoulders.rotation.x+=.386*twist-.109*rebound;
    p.shoulders.rotation.z-=dir*.104*nod;
    p.head.rotation.x+=.322*nod-.186*rebound;
    p.head.rotation.z+=dir*.15*nod;
  }else{
    rise=.04*kick;
    p.steering.rotation.y+=.184*wobble;
    p.shoulders.rotation.x-=.152*twist-.256*rebound;
    p.shoulders.rotation.z+=.158*wobble;
    p.head.rotation.x+=.328*nod-.17*rebound;
    p.head.rotation.z-=.216*wobble;
  }
  p.shoulders.position.y+=rise;
  p.forelock.rotation.z+=.196*wobble;
  p.forelock.position.y+=.018*nod;
  for(const s of [-1,1]){
    const tab=p['pull'+s], thigh=p['thigh'+s], shin=p['shin'+s], boot=p['boot'+s];
    tab.rotation.x+=.973*nod-.429*rebound;
    tab.rotation.z+=.603*wobble;
    thigh.position.y+=rise;
    // Break contact with the pedals, with a different recovery for each
    // rider. The heel follows the knee with a slight lag on the kicks.
    const wave=s*dir*sin(22*t);
    const reach=blue&&!bat?hit*(.43+.28*s*wobble):hit;
    let hip,bend,splay,ankle;
    if(blue&&bat){
      hip=-1.173+.214*wave; bend=1.742+.214*wave; splay=.928+.118*wave; ankle=-.42;
    }else if(blue){
      hip=-.828-.261*s*wobble; bend=1.506; splay=.683; ankle=-.33;
    }else if(!bat){
      hip=-.428+.167*wave; bend=2.176-.24*wave; splay=.54+.114*s*dir; ankle=-.54;
    }else{
      hip=-1.445+.392*wave; bend=1.012+.73*s*dir*sin(22*t-.476);
      splay=.573+.172*wave; ankle=.224-.199*wave;
    }
    thigh.rotation.set(lerp(thigh.rotation.x,hip,reach),0,s*splay*reach);
    shin.rotation.x=lerp(shin.rotation.x,bend,reach);
    boot.rotation.set(lerp(boot.rotation.x,ankle,reach),0,-s*.39*reach);
  }
}

export function animateObstacle(root,time,travel=time*5.6,deflectAge=10,reaction=null) {
  // Startle on contact, then settle back into the regular pose before pooling.
  const {kind,rig:p,levels}=root.userData;
  const elapsed=reaction&&(kind==='blue'||kind==='yellow')?10:deflectAge-BAT_BEAT;
  const recoil=smoothstep(elapsed,0,.08)*(1-smoothstep(elapsed,.161,.375));
  const flinch=smoothstep(elapsed,0,.021)*(1-smoothstep(elapsed,.029,.07));
  const far=root.position.z < -13;
  for(let i=0;i<levels.length;i++){
    const level=levels[i];
    level.mesh.geometry=far?level.far:level.near;
  }
  if (kind==='blue' || kind==='yellow') {
    const sign=kind==='blue'?-1:1;
    const phase=travel*1.07+sign*.815;
    const lean=sin(phase), bump=.007*sin(travel*4.5)+.011*sin(phase*2);
    const steering=.074*sin(phase-.65)+.028*sin(2.9*time);
    // The gaze finds the runner first, then brows and head catch up.
    // Sample by distance so a slow frame can't skip the reaction.
    const z=root.position.z,blue=sign<0;
    const pass=1-smoothstep(z,.5,3);
    const near=smoothstep(z,-11,-3)*pass;
    const look=smoothstep(z,-11.6,-7.3)*pass;
    const surprise=smoothstep(z,-9.6,-6.1)*(1-smoothstep(z,-4.5,-1.2));
    const grin=smoothstep(z,-7.6,-1.5)*pass*(1-recoil);
    const flare=smoothstep(z,-8.5,-3.6)*pass*(1-recoil);
    const shock=max(recoil,surprise);
    const open=max(recoil,blink(time+sign*.422))*(1-.946*flinch);
    const turn=Math.max(-1,Math.min(1,-root.position.x*.392));
    const breathe=sin(time*5.2+.63*sign);
    p.frame.rotation.z=lean*.026;
    p.frontWheel.rotation.x=p.backWheel.rotation.x=travel/.384;
    p.steering.rotation.y=steering+sign*.148*recoil;
    p.steering.position.y=1.27+bump*.34;
    p.frontWheel.position.y=-.886-bump*.34;
    p.shoulders.position.y=1.08+bump+.014*cos(phase*2-.45)+.013*shock+.024*recoil;
    p.shoulders.rotation.set(.022*cos(phase*2-.19)-.068*recoil,
      .054*sin(phase-.36)+sign*.067*recoil,-.046*lean+sign*.097*recoil);
    p.head.rotation.set(-.112+.039*sin(phase*2-.67)-.068*near-.101*shock+.024*grin,
      -.13*sign+.077*sin(time*3.1)+.14*near*turn,.06*sin(phase-.46)+sign*(.077*surprise-.105*recoil));
    p.head.position.z=.34-.056*near-.025*shock;
    p.forelock.position.set(.007*sin(phase-.91)-.005*turn*near,
      .008*sin(phase*2-1.42)+.005*shock,-.005+.004*cos(phase-.53));
    p.forelock.rotation.z=.023*cos(phase+sign*.57);
    p.gaze.position.x=.0026*sin(time*3)+turn*(.016*look-.004*grin)+sign*(.01*look-.009*near);
    p.gaze.position.y=-.007+.008*look-.009*grin+.002*breathe;
    const squint=blue?.88+.22*surprise-.04*grin:.81+.21*surprise+.24*flare;
    p.eyes.scale.y=open*max(squint,1.16*recoil);
    p.eyes.position.z=.005*(1-open)-.106*(1-smoothstep(open,.12,.206));
    p.lash.position.z=-.088*smoothstep(open,.16,.28);
    for(const s of [-1,1]){
      const tab=p['pull'+s];
      tab.rotation.set(-.057-.104*abs(sin(phase*2+s))-.364*recoil,0,s*.172+.21*sin(phase*1.83+s)-sign*.45*recoil);
      const eyebrow=p['brow'+s],cheek=p['cheek'+s];
      const lift=.020*shock+(blue?(.005+.009*s)*grin:.014*flare);
      eyebrow.position.y=.113+lift+.003*cos(phase*1.35+.43*s)-.009*(1-open);
      eyebrow.rotation.z=s*(.11-.35*look+.18*grin)+.06*sin(phase*.56)-s*.075*(1-open);
      eyebrow.position.z=.004-.28*lift;
      const gather=blue?grin:flare;
      cheek.position.set(s*((blue?.009:-.01)*gather-.025*recoil),
        (blue?.031*grin:-.036*flare)+.004*s*gather+.0018*breathe-.031*recoil,.004*gather);
    }
    const drop=max(.081*recoil,blue?.032*grin+.008*surprise:.073*flare+.009*surprise);
    p.jaw.position.set(.004*sign*grin,-drop-.003*breathe,.025*drop);
    p.lip.position.y=(blue?.011*grin:.019*flare)+.003*surprise+.018*recoil;
    p.lip.position.z=(blue?.004:.010)*near;
    p.lamp.scale.setScalar(.81+.078*cos(phase-.53));
    p.lens.scale.x=.94+.225*cos(phase*2);
    turnPedal(p,1,phase);
    turnPedal(p,-1,phase+PI);
    p.lid.rotation.x=0;
    if(reaction)courierHit(p,blue,reaction);
  } else if (kind==='robot') {
    const phase=travel/.245;
    p.axle0.rotation.x=p.axle1.rotation.x=p.axle2.rotation.x=phase;
    p.cab.rotation.set(.025*cos(phase*.33)-.129*recoil,.047*sin(time*3),.028*sin(phase*.19)-.104*recoil);
    p.cab.position.y=.018*sin(phase*.5)+.016*cos(time*6)+.086*recoil;
    p.eyes.scale.set(1+.172*recoil,max(blink(time),1.136*recoil)*(1-.91*flinch),1);
    p.smile.position.z=recoil>.39?.845:.914;
    p.gasp.position.z=recoil>.39?.914:.845;
    p.gasp.scale.y=1+.2*recoil;
    p.sensor.rotation.y=sin(time*4.86)*1.16*(1-recoil);
    p.eyes.position.x=.029*sin(time*2.15);
    p.flag.rotation.z=.054+.059*sin(time*11)+.092*recoil;
    p.flag.rotation.y=.59*sin(time*9)-.23;
  } else if(kind==='barrier'){
    const flash=.32+.68*(.5+.5*sin(time*9))**2;
    p.amberLeft.scale.setScalar(flash);
    p.amberRight.scale.setScalar(flash);
  } else if(kind==='ice'){
    frostClock.value=time;
  }
}
