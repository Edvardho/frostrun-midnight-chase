import * as T from 'three'
import { GOAL } from './race.js'

const {PI} = Math
import {createDistrict} from './district.js'
import {snowRoad} from './snow.js'
import {mall} from './mall.js'
import {sewer} from './sewer.js'
import {fair} from './fair.js'
import {secretLift} from './spectacle.js'
import {gilded} from './causeway.js'
import {town} from './town.js'
import {frostCity} from './frost-city.js'
import {gates} from './gates.js'
import {ROADS} from './chapters.js'
import {center,level,span} from './split.js'
const gold = 0xffb226
const dusk = {value:0}, travel={value:0}
const motionClock={value:0},midnightAge={value:-1}
const material = new T.MeshBasicMaterial({vertexColors:true})
material.defaultAttributeValues={kinetic:[0,0,0,0]}
material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{dusk,travel,motionClock,midnightAge})
  shader.vertexShader=`
    uniform float travel,motionClock,midnightAge;
    attribute vec4 kinetic;
    attribute float selfLit;
    varying vec3 localPos, localN, toCamera;
    varying float bulb;
    varying float worldDepth;
    varying vec2 district;
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    // The local pivot travels with the recycled block. Only marked parts
    // move, with no additional draw calls or per-frame geometry uploads.
    vec3 partN=normal;
    if(kinetic.z>0. && kinetic.z<5.){
      float phase=motionClock*2.35+kinetic.w;
      if(kinetic.z==2.){
        transformed.y+=.072*sin(phase)+.087*(position.z-kinetic.y)*cos(phase);
        transformed.z+=.105*sin(phase*.67);
      }else if(kinetic.z==3.){
        transformed.y+=.12*sin(2.07*phase);
      }else{
        float a=kinetic.z==1.?motionClock*.86:.53*sin(phase*.47);
        mat2 spin=mat2(cos(a),-sin(a),sin(a),cos(a));
        transformed.xz=kinetic.xy+spin*(position.xz-kinetic.xy);
        partN.xz=spin*partN.xz;
        if(kinetic.z==1. && position.y>.81 && position.y<3.36)
          transformed.y+=.117*sin(phase);
      }
    }
  `).replace('#include <project_vertex>',`
    #include <project_vertex>
    localPos=transformed;
    // Block instances can stretch on the first tile after a junction.
    // Keep both vectors in the same frame through bends and camera turns.
    localN=(normalMatrix*partN)*mat3(viewMatrix);
    toCamera=-mvPosition.xyz*mat3(viewMatrix);
    bulb=selfLit;
    if(kinetic.z==5.)bulb*=.038+.962*smoothstep(kinetic.w-.08,kinetic.w+.085,midnightAge);
    worldDepth=-mvPosition.z;
    // Keep each shop's coloured lights anchored to the course as blocks recycle.
    float route=travel-modelMatrix[3].z-position.z;
    district.x=smoothstep(89.,145.,route)*(1.-smoothstep(222.,284.,route));
    district.y=smoothstep(256.,318.,route)*(1.-smoothstep(433.,528.,route));
    district.x+=smoothstep(534.,609.,route)*(1.-smoothstep(740.,835.,route))
      +smoothstep(1435.,1518.,route)*(1.-smoothstep(1820.,1900.,route));
    district.y+=smoothstep(800.,862.,route)*(1.-smoothstep(1090.,1180.,route))
      +.67*smoothstep(1820.,1895.,route)*(1.-smoothstep(1980.,2045.,route));
  `)
  shader.fragmentShader=`
    uniform float dusk;
    varying vec3 localPos, localN, toCamera;
    varying float bulb;
    varying float worldDepth;
    varying vec2 district;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    // Snow, cedar, the shop windows and the ironwork share one batch.
    // All lights are evaluated in the local coordinates of this street block.
    vec3 n=normalize(localN);
    vec3 p=localPos;
    p.x=abs(p.x);
    vec3 albedo=outgoingLight;
    vec3 toLamp=vec3(4.94*sign(localPos.x),4.15,2.86)-localPos;
    toLamp.z=mod(toLamp.z+8.,16.)-8.;
    float lampSoft=max(.0,dot(n,normalize(toLamp))*.62+.4);
    float lampLight=(lampSoft+.11)/(1.+dot(toLamp,toLamp)*.49);
    float up=clamp(.6+n.y*.5,.1,1.);
    float face=.25+.75*max(dot(normalize(vec3(-.84,.85,-.43)),n),0.);
    vec3 bounce=vec3(.11,.23,.58)*(.4+up*.64);
    vec3 light=mix(vec3(.26,.39,.66),vec3(.038,.084,.257),dusk)*(.45+.64*up);
    light+=bounce*face;
    float windowGlow=1./(1.+(p.x-7.5)*(p.x-7.5)*.64+(p.y-1.6)*(p.y-1.6)*.7744);
    float inner=max(0.,dot(n,vec3(sign(localPos.x)*.71,.71,.0)));
    vec3 warm=vec3(1.,.452,.14);
    vec3 shops=mix(warm,vec3(1.,.192,.386),district.x);
    shops=mix(shops,vec3(.11,.716,1.),district.y);
    light+=warm*lampLight*3.25+shops*windowGlow*(.33+inner*1.63);
    vec3 snowLight=albedo*light;
    float cool=max(dot(n,normalize(vec3(.5,.4,.3))),.0);
    snowLight+=vec3(.012,.026,.057)*(cool*cool);
    snowLight+=vec3(.18,.05,.009)*lampLight;
    float hot=max(albedo.r,max(albedo.b,albedo.g));
    vec3 emit=albedo*(1.14+hot*.67);
    emit.gb*=vec2(.88,.77);
    if(bulb>.98 && p.x>7.){
      // Warm lights give way to rose and ice-blue shop fronts, then amber.
      float stain=p.y<3.12 ? .97 : .42;
      float intensity=emit.r;
      emit=mix(emit,emit*vec3(1.,.52,.83)+intensity*vec3(.03,.0,.22),stain*district.x);
      emit=mix(emit,emit.bgr*vec3(.7,1.,1.)+intensity*vec3(.0,.32,.0),stain*district.y);
    }
    float line=smoothstep(8.,29.,worldDepth);
    outgoingLight=mix(snowLight,emit,max(0.,bulb));
    // Tiny icy inclusions on nearby white surfaces. World-anchored and
    // faded before the individual grains shrink below a pixel.
    if(bulb==0. && albedo.r>.51 && albedo.b>.69 && worldDepth<14.){
      vec2 uv=vec2(p.x+.36*p.y,p.z+.83*p.y)*13.;
      vec3 cell=fract(floor(uv).xyx*vec3(.1031,.1030,.0973));
      cell+=dot(cell,cell.yxz+33.33);
      float noise=fract((cell.x+cell.y)*cell.z);
      float spot=length(fract(uv)-.5);
      float sparkle=(1.-smoothstep(.0,.211,spot))*smoothstep(.88,.99,noise);
      outgoingLight+=vec3(.62,.79,1.)*sparkle*(1.-smoothstep(5.,14.,worldDepth));
    }
    if(bulb< -2.5){
      // Stagger the enamelled facing blocks around the curved cutting.
      // Filtering the recessed joints keeps the mortar stable at a distance.
      float v=(.215-p.y)*1.98;
      float u=(.67*p.x-p.z)*.62+mod(floor(v),2.)*.5;
      vec2 uv=fract(vec2(u,v));
      vec2 d=min(uv,1.-uv)*vec2(1.48,.505);
      float seam=min(d.x,d.y),aa=max(.002,fwidth(p.y)*.52);
      float tile=fract(sin(dot(floor(vec2(u,v)),vec2(37.37,71.91)))*189.83);
      float edge=1.-smoothstep(.007,.032+aa,seam);
      float spec=1.-smoothstep(.0,.046+aa,v-floor(v));
      vec3 slate=albedo*(.6+.24*tile+.16*n.y);
      slate+=vec3(.008,.045,.053)*max(.0,n.z);
      slate*=.62+.38*smoothstep(.0,.36,v);
      slate*=1.-edge*.59;
      slate+=vec3(.043,.085,.134)*spec;
      outgoingLight=slate;
    }else if(bulb<0.){
      // Painted pipes and brass. Reflect broad cold sky, warm shop lights
      // and the thin aqua strip below the rail, anchored in world space.
      vec3 eye=normalize(toCamera);
      vec3 r=reflect(-eye,n);
      float brass=step(1.5,-bulb);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
      float sky=smoothstep(-.56,.82,r.y);
      float strip=1.-smoothstep(.018,.119,abs(r.y-.34));
      float lamps=pow(max(0.,dot(r,vec3(-.69,.55,.47))),18.);
      float edge=1.-smoothstep(.012,.065,abs(r.y+.51));
      vec3 sheen=mix(vec3(.74,.87,1.),vec3(1.,.72,.29),brass);
      vec3 paint=albedo*(vec3(.32,.33,.51)+vec3(.96,.81,.62)*(.22+.78*up)+warm*lampLight);
      paint+=albedo*(sky-.45)*.38;
      paint*=.86+.25*n.y;
      paint+=sheen*(strip*.33+lamps*1.35+rim*.4+sky*.051);
      paint+=vec3(.033,.31,.33)*(.52*edge+.08)*(1.-brass);
      outgoingLight=paint*mix(.68,1.,smoothstep(.28,.92,p.y));
    }else if(bulb>.0 && bulb<.98){
      vec3 eye=normalize(toCamera);
      vec3 r=reflect(-eye,n);
      float glitter=max(0.,dot(r,normalize(vec3(-.65,.63,.46))));
      float stripe=1.-smoothstep(.0,.13,abs(r.y-.11));
      outgoingLight*=.69+.51*max(0.,r.y);
      outgoingLight+=vec3(.98,.89,.73)*(pow(glitter,14.)*1.9+.29*stripe);
      outgoingLight+=vec3(.39,.57,1.)*pow(1.-clamp(dot(n,eye),.0,1.),3.)*.52;
    }
    outgoingLight=mix(outgoingLight,outgoingLight*vec3(.58,.65,.8)+vec3(.049,.086,.165)*(1.-dusk*.59),line*.74);
    #include <opaque_fragment>
  `)
}

const box = new T.BoxGeometry()
// Extra cross-sections let bridges, walls and kerbs follow the helix.
const ribbons=typeof __CHASE__!=='undefined'&&__CHASE__?[]:null
const oval = new T.SphereGeometry(1,9,6)
const small = new T.SphereGeometry(1,6,4)
const pole = new T.CylinderGeometry(1,1,1,7)
const thin = new T.CylinderGeometry(1,1,1,4,1,true)
const taper = new T.CylinderGeometry(.13,1,1,11)
const cap = new T.CylinderGeometry(.37,1,1,11)
const spire = new T.ConeGeometry(1,1,8)
const unit = new T.Vector3(), normal = new T.Vector3(), euler = new T.Euler()
const c = new T.Color()

const basis = new T.Quaternion()
const axis = new T.Vector3(0,1,0)

function tex(w,h,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace
  return t
}

export function radial(stops){
  return tex(128,128,g=>{
    const f=g.createRadialGradient(64,64,0,64,64,64)
    stops.forEach(([at,value])=>f.addColorStop(at,value))
    g.fillStyle=f;g.fillRect(0,0,128,128)
  })
}

// Bake all opaque architecture in a block into a single, pre-lit mesh.
// Vertex colour gradients add skylight and warmth from the shop windows.
class Block {
  xyz=[]; rgb=[]; normals=[]; idx=[]; bulbs=[]; selfLit=[]; patches=[]
  constructor(far=false){this.far=far}
  part(geo,col,x,y,z,w,h,d,angle=0,full=false){
    if(ribbons&&geo===box&&d>2){
      const steps=Math.ceil(d)
      geo=ribbons[steps]??=new T.BoxGeometry(1,1,1,1,1,steps)
    }
    const base=this.xyz.length/3, {position:p,normal:n}=geo.attributes
    const q=typeof angle==='number'?basis.setFromEuler(euler.set(0,0,angle)):angle
    c.set(col)
    // Inverse transpose of the local scale, before the rigid rotation.
    // Flattened snow, oval trim and the long tapered supports need this.
    const shaped=w!==h||h!==d
    const ix=w?1/w:0,iy=h?1/h:0,iz=d?1/d:0
    for(let i=0;i<p.count;i++){
      unit.fromBufferAttribute(p,i).set(unit.x*w,unit.y*h,unit.z*d)
      if(angle)unit.applyQuaternion(q)
      this.xyz.push(x+unit.x,y+unit.y,z+unit.z)
      normal.fromBufferAttribute(n,i)
      if(shaped)normal.set(normal.x*ix,normal.y*iy,normal.z*iz).normalize()
      if(angle)normal.applyQuaternion(q)
      this.normals.push(normal.x,normal.y,normal.z)
      const lit=full===true ? 1 : .811+.139*normal.y+.115*normal.z-.083*normal.x+Math.max(-.18,Math.min(.18,unit.y*iy*.177))
      this.selfLit.push(Number(full))
      this.rgb.push(c.r*lit,c.g*lit,c.b*(.35+lit*.65))
    }
    for(const id of geo.index.array)this.idx.push(base+id)
  }
  cube(...a){this.part(box,...a)}
  ball(col,x,y,z,r,h=r,d=r,lit=false){this.part(r<.28?small:oval,col,x,y,z,r,h,d,0,lit)}
  tube(col,x,y,z,r,h){this.part(pole,col,x,y,z,r,h,r)}
  rod(col,a,b,r){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a))
    const len=v.length()
    this.part(r<.07?thin:pole,col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,basis.setFromUnitVectors(axis,v.normalize()))
  }
  bulb(x,y,z,col,size,onset=-10){this.bulbs.push({x,y,z,col,size,onset})}
  spot(x,z,w,d,y=.319){this.patches.push({x,y,z,w,d})}
  moving(kind,x,z,phase,draw){
    const first=this.xyz.length/3
    draw()
    if(this.far)return
    const code={carousel:1,duck:2,spray:3,pendant:4,ignite:5}[kind]
    this.motion??=[]
    this.motion.push({first,last:this.xyz.length/3,values:[x,z,code,phase]})
  }
  finish(){
    const geo=new T.BufferGeometry()
    if(this.motion){
      const attr=new Float32Array(this.xyz.length/3*4)
      for(const {first,last,values} of this.motion){
        for(let i=first;i<last;i++)attr.set(values,4*i)
      }
      geo.setAttribute('kinetic',new T.BufferAttribute(attr,4))
    }
    geo.setIndex(this.idx)
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    geo.setAttribute('selfLit',new T.Float32BufferAttribute(this.selfLit,1))
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    const group = new T.Group()
    group.add(new T.Mesh(geo,material))
    if(this.bulbs.length)group.add(garland(this.bulbs))
    if(this.patches.length){
      const patches=new T.InstancedMesh(contact,contactMat,this.patches.length)
      this.patches.forEach(({x,y,z,w,d},i)=>{
        patches.setMatrixAt(i,new T.Matrix4().makeScale(w,1,d).setPosition(x,y,z))
      })
      group.add(patches)
    }
    return group
  }
}

const contact=new T.PlaneGeometry().rotateX(-PI/2)
let contactMat

// Soft circles with bright cores remain luminous even in the blue haze.
const bulbMat=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{pixel:{value:700},clock:{value:0},midnightAge},
  vertexShader:`
    attribute float diam,onset;
    uniform float midnightAge;
    attribute vec3 tint;
    varying vec3 v;
    uniform float pixel;
    uniform float clock;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(pixel*diam/max(0.5,-mv.z),2.,196.);
      v=tint*(1.22+.16*sin(clock*2.7+position.z+position.x*11.))*(1.-smoothstep(20.,76.,-mv.z));
      if(onset>0.){
        float age=midnightAge-onset;
        v*=smoothstep(-.075,.095,age)*(.44+.37*(1.-smoothstep(.07,.38,age)));
      }
    }`,
  fragmentShader:`
    varying vec3 v;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(v*(.53*pow(max(1.-r,0.),3.0)+1.8*exp(-r*r*116.)),1.);
    }`
})
function garland(list){
  const g=new T.BufferGeometry()
  const pos=[],rgb=[],size=[],onset=[]
  for(const p of list){
    pos.push(p.x,p.y,p.z);size.push(p.size);onset.push(p.onset)
    c.set(p.col);rgb.push(c.r,c.g,c.b)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('diam',new T.Float32BufferAttribute(size,1))
  g.setAttribute('onset',new T.Float32BufferAttribute(onset,1))
  g.setAttribute('tint',new T.Float32BufferAttribute(rgb,3))
  return new T.Points(g,bulbMat)
}

const {pine,block,lamp}=createDistrict({Block,box,oval,pole,taper,cap,spire,basis,unit,axis})

function plaza(){
  const b=new Block()
  pine(b,.7,-10,2.95,true)
  for(const s of [-1,1]){
    pine(b,s*3.6,-5,1.36,true)
    // Two rows of parcels with a smaller one balanced on the largest lid.
    const gifts=[[1.97,-2.61,.765,0],[2.872,-2.697,.842,0],[3.745,-2.858,.701,0],
                 [2.361,-3.728,1.127,0],[3.553,-3.909,1.033,0],[2.361,-3.728,.618,1.127]]
    gifts.forEach(([offset,z,size,floor],i)=>{
      const x=s*offset,y=floor+size*.5
      const color=[0xe91648,0x03988e,0x542fc1,0xda29a0][(i+(s>0?1:0))%4]
      if(!floor)b.spot(x,z,1.62*size,1.54*size,.04)
      b.cube(color,x,y,z,size*.934,size,size*.934)
      b.cube(color,x,y+.407*size,z,size,.186*size,size)
      b.cube(gold,x,y,z,size+.018,size+.02,size*.16,0,.35)
      b.cube(gold,x,y,z,size*.16,size+.02,size+.018,0,.35)
      if(i===3)return
      for(const k of [-1,1]){
        b.part(small,gold,x+k*.136*size,y+.575*size,z,.177*size,.089*size,.134*size,k*.386,.39)
      }
      b.part(small,0xff8823,x,y+.574*size,z+.037*size,.092*size,.081*size,.116*size,0,.38)
    })
  }
  return b.finish()
}

// Decode during the title screen, before creating the first WebGL frame.
const city=new T.TextureLoader().load('assets/skyline.webp')
city.colorSpace=T.SRGBColorSpace
function skyline(fogColor,goal){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{plazaView:{value:false},city:{value:city},fogColor:{value:fogColor},dusk,travel,goal:{value:goal}},
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        ray=vec3((position.x+projectionMatrix[2].x)/projectionMatrix[0].x,(position.y+projectionMatrix[2].y)/projectionMatrix[1].y,-1.)*mat3(viewMatrix);
      }`,
    fragmentShader:`
      uniform sampler2D city;
      uniform bool plazaView;
      uniform vec3 fogColor;
      uniform float dusk,travel,goal;
      varying vec3 ray;
      void main(){
        if(plazaView){
          vec2 pos=ray.xy/(-ray.z);
          float horizon=smoothstep(-.25,.25,pos.y);
          vec3 sky=mix(vec3(.044,.067,.314),vec3(.006,.009,.089),horizon);
          float k=pos.y-.026-.055*sin(9.*pos.x)-.121*sin(4.*pos.x);
          sky+=vec3(.092,.34,.47)*(.78+.18*sin(143.*pos.x))*smoothstep(-.044,.02,k)*exp(-9.*abs(k));
          vec2 pt=pos*51.,cell=floor(pt);
          float star=fract(sin(dot(cell,vec2(88.31,23.5)))*1152.59);
          sky+=vec3(.75,.87,1.)*step(.91,star)*(1.-smoothstep(.014,.092,length(fract(pt)-.5)));
          gl_FragColor=vec4(sky,1.);
          return;
        }
        // A wide turn can see past the edges of the city panorama.
        // Ease the perimeter into the night sky instead of stretching it.
        float square=smoothstep(goal-64.,goal,travel);
        vec2 angle=ray.xy/max(.32,-ray.z);
        vec2 uv=angle*mix(1.39,.83,square);
        // Keep the zenith inside the panorama as the camera tilts up.
        uv.y=mix(uv.y,atan(angle.y)*.79,square);
        uv+=vec2(.50-cameraPosition.x*.011,.131+cameraPosition.y*.006);
        uv.x=mix(uv.x,.5+.313*atan(3.12*angle.x),square);
        float horizon=smoothstep(.15,.83,uv.y);
        vec3 edgeSky=mix(vec3(.71,.32,.49),vec3(.09,.18,.51),horizon);
        float surround=smoothstep(.35,.52,abs(uv.x-.5))*(1.-square);
        vec3 panorama=texture2D(city,uv).rgb;
        vec3 col=mix(panorama,edgeSky,surround);
        float window=smoothstep(.22,.86,col.r);
        col*=mix(mix(vec3(.91,.97,1.),vec3(.25,.32,.71),dusk),vec3(1.3,1.03,1.),window);
        col+=square*vec3(.024,.218,.14)*panorama;
        if(travel>748. && uv.y>.17){
          // Curtains of light are tied to the route, not to real time.
          float phase=travel*.009;
          float y=uv.y-.42-.068*sin(uv.x*9.+phase)-.06*cos(uv.x*4.-phase);
          float sea=smoothstep(748.,879.,travel)*(1.-smoothstep(1120.,1220.,travel));
          float rose=smoothstep(1430.,1540.,travel)*(1.-smoothstep(1790.,1980.,travel));
          float veil=exp(-abs(y)*8.5)*smoothstep(-.068,.015,y);
          float glow=veil*(.77+.13*cos(uv.x*65.+phase)+.1*sin(uv.x*92.-phase));
          col+=(sea*vec3(.04,.77,.49)+rose*vec3(.52,.11,.73))*glow*(1.-window);
        }
        float mist=1.-smoothstep(.008,.44,uv.y);
        gl_FragColor=vec4(mix(col,fogColor,.055+.945*mist*mist),1.);
      }`
  }))
  mesh.frustumCulled=false
  mesh.renderOrder=-100
  return mesh
}

// Reuse geometry across every visit. Adjacent tiles cycle through three
// designs. Spread the first bake over the approach to the first gate.
function branches(scene,floor){
  const kit={Block,box,oval,small,pole,cap,spire,pine,lamp}
  const entrances=gates(scene,kit,floor)
  // End the last row of townhouses six metres before the cut. The
  // overhead cable is omitted here so it cannot hide the fork on approach.
  const approach=block(2,false,false)
  scene.add(approach)
  const districts={mall,fair,sewer,gilded}
  const amberMist=new T.Color(0xe97884)
  const colours={mall:new T.Color(0xbf83d3),fair:new T.Color(0x8653b1),sewer:new T.Color(0x127481)}
  const cache=new Map()
  function scenery(road,variant,far,copy){
    const key=road+variant+far
    const id=key+copy
    if(!cache.has(id)){
      const sibling=cache.get(key+(1-copy))
      const obj=sibling?sibling.clone():districts[road](kit,variant,far)
      obj.name=road+'-'+variant
      obj.visible=false
      scene.add(obj)
      cache.set(id,obj)
    }
    return cache.get(id)
  }
  let warmed=0
  const back=new T.Mesh(new T.PlaneGeometry(64,54),new T.MeshBasicMaterial({fog:false}))
  back.position.z=-62
  back.material.color=scene.fog.color
  scene.add(back)
  function start(fork,r){
    approach.visible=false
    for(const obj of cache.values())obj.visible=false
    if(fork&&fork.delta< -14&&warmed<18&&fork.delta>=-75+warmed*3){
      const road=['fair','mall','sewer'][Math.floor(warmed/6)]
      scenery(road,warmed%3,warmed%6<3,0)
      warmed++
    }
    entrances(fork,fork?.district?fork.path?.side:r.lane)
    const gold=r.secrets?.gold
    floor.material.uniforms.goldPath.value.set(gold?.start||0,gold?.end||0)
    back.visible=!!fork?.indoor&&r.d<fork.gate.to-60
    const u=floor.material.uniforms.districtFloor.value
    if(!fork?.district){u.set(0,0,0);return}
    const {district:road,gate,delta}=fork
    const fade=T.MathUtils.smoothstep(delta,9,24)*(1-T.MathUtils.smoothstep(r.d,gate.to-19,gate.to+3))
    scene.fog.color.lerp(colours[road],(road==='fair'?.5:.84)*fade)
    if(gold){
      const blend=T.MathUtils.smoothstep(r.d,gold.start,gold.start+7)*(1-T.MathUtils.smoothstep(r.d,gold.end-8,gold.end))
      scene.fog.color.lerp(amberMist,blend)
    }
    u.set(road==='mall'?1:road==='fair'?2:3,gate.at,gate.to)
  }
  function place(fork,r,z,far){
    if(!fork)return false
    const {gate,district:road,i}=fork
    const tile=Math.round((r.d-z)/16)
    const at=tile*16
    if(at+24<=gate.at||at>=gate.to)return false
    if(at+8<=gate.at){
      const size=gate.at-6-(at-8)
      approach.position.set(-(fork.path?.x||0),-(fork.path?.y||0),z+8-size*.5)
      approach.scale.z=size/16
      approach.visible=true
      return true
    }
    const seam=gate.at+span
    if(at<=seam)return true
    const variant=(tile+i+r.seed)%3
    // Align the first facade with the end of the bend, independent of
    // the 16 m city grid. Only its longitudinal dimension changes.
    const front=at<=seam+16?seam:at-8
    const length=at+8-front
    const gold=r.secrets?.gold
    const path=fork.path
    for(let n=0;n<3;n++){
      const branch=ROADS[n],other=branch!==road
      if(other&&(!path||fork.delta>23||z< -57))continue
      const bridge=gold&&at>=gold.start&&at<gold.end
      const obj=scenery(bridge?'gilded':branch,variant,far||other,Math.floor(tile/3)%2)
      const x=path?center(n-1,span)-path.x:0
      const y=path?level(n-1,span)-path.y:0
      obj.visible=true
      obj.position.set(x,y,r.d-front-length*.5)
      obj.scale.z=length/16
    }
    return true
  }
  return {start,place}
}

export function buildStreet(scene,goal=GOAL){
  // Defer all canvas access until the guarded scene startup.
  contactMat=new T.MeshBasicMaterial({transparent:true,opacity:.76,depthWrite:false,
    map:radial([[0,'#2c3879ff'],[.46,'#3f64a38f'],[.78,'#5a71cf29'],[1,'#7983d900']])})
  scene.fog=new T.Fog(0x9dbafe,8.5,65)
  const city=skyline(scene.fog.color,goal)
  const floor=snowRoad(dusk,travel,scene.fog.color,midnightAge)
  const village=ribbons?town({Block,pine}):null
  const finish=village?.root||plaza()
  const tower=village?frostCity(Block):null
  if(tower)finish.add(tower.root)
  scene.add(city,floor,finish)
  const houses=[]
  const dayFog=new T.Color(0x769dfa),nightFog=new T.Color(0x424aae)
  const iceFog=new T.Color(0x318eaf),violetFog=new T.Color(0x7f42b5),goldFog=new T.Color(0xeb888b)
  for(let i=0;i<7;i++){
    const house=block(i),distant=block(i,true)
    houses.push({house,distant})
    scene.add(house,distant)
  }
  const ways=ribbons?branches(scene,floor):null
  return (d,clock,h,fov,r,fork,age=-1)=>{
    midnightAge.value=age
    dusk.value=.50+.5*T.MathUtils.smoothstep(d,50,495)
    travel.value=d
    motionClock.value=r?.calm?0:clock
    scene.fog.color.copy(dayFog).lerp(nightFog,dusk.value)
    if(d>735){
      const blend=(a,b)=>T.MathUtils.smoothstep(d,a,b)
      scene.fog.color.lerp(iceFog,blend(735,864)*(1-blend(1090,1220)))
        .lerp(violetFog,blend(1440,1540)*(1-blend(1790,1900)))
        .lerp(goldFog,.47*blend(1940,2065))
    }
    if(r?.showroom)scene.fog.color.setHex(0x474ba8)
    scene.fog.near=r?.showroom?23:8.5
    city.material.uniforms.plazaView.value=r?.showroom?.tab===0
    floor.visible=!r?.showroom
    const lift=ribbons?secretLift(r):0
    ways?.start(fork,r)
    for(let i=0;i<houses.length;i++){
      const z=d-16*i
      const zz=z-Math.floor((z+92)/112)*112
      const {house,distant}=houses[i]
      house.visible=zz>=-35&&zz<15
      distant.visible=zz< -35&&zz> -78
      if((house.visible||distant.visible)&&ways?.place(fork,r,zz,distant.visible)){
        house.visible=distant.visible=false
      }
      // The final plaza spans the last pair of blocks. The spruces and
      // village behind it replace the otherwise repeating city facade.
      if(village&&(r.showroom||d-zz>goal-16))house.visible=distant.visible=false
      house.position.x=distant.position.x=-(fork?.path?.x||0)
      house.position.y=distant.position.y=-14*lift-(fork?.path?.y||0)
      house.position.z=distant.position.z=zz
    }
    finish.position.z=d-goal
    finish.visible=d>goal-75
    if(village&&finish.visible){
      village.update(r.townLevel,clock,r.calm,r.showroom?.mask??r.toyMask,!!r.showroom)
      tower.root.visible=!r.showroom
      if(tower.root.visible){
        tower.update(age,r.calm)
        scene.fog.near+=8*T.MathUtils.smoothstep(d,goal-26,goal)
      }
    }
    bulbMat.uniforms.pixel.value=h*.5/Math.tan(fov*PI/360)
    bulbMat.uniforms.clock.value=clock
  }
}
