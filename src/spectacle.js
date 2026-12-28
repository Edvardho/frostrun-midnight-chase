import * as T from 'three'
import {Shapes} from './actors.js'

const {PI,sin,cos,abs,min,max}=Math
const {smoothstep,lerp}=T.MathUtils
const tau=2*PI,sides=[-1,1]
const navy=0x15244d,ink=0x241139,gold=0xffaf14,lemon=0xffdd37,red=0xf62049
const snow=0xfffcf4,teal=0x029f97,blue=0x227bd4,mint=0x51fff2
const porcelain=new T.MeshPhongMaterial({vertexColors:true,shininess:47,specular:0x564350})
const shine=new T.MeshBasicMaterial({vertexColors:true})
const floor=new T.PlaneGeometry(1,1).rotateX(-PI/2)
const fade=(p,inAt=.12,outAt=.86)=>smoothstep(p,0,inAt)*(1-smoothstep(p,outAt,1))
const tube=(b,c,x,y,z,r,h,rx=0,rz=0)=>b.add(new T.CylinderGeometry(r,r,h,20),c,x,y,z,rx,0,rz)
const ring=(b,c,x,y,z,r,w,rx=0,ry=0)=>b.add(new T.TorusGeometry(r,w,7,24),c,x,y,z,rx,ry)
function joint(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function haze(parent,texture,col,x,y,z,r){
  const obj=new T.Sprite(new T.SpriteMaterial({map:texture,color:col,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  obj.position.set(x,y,z)
  obj.scale.setScalar(r)
  parent.add(obj)
  return obj
}
function contact(root,texture,w,d){
  const shade=new T.Mesh(floor,new T.MeshBasicMaterial({color:0x12267b,map:texture,transparent:true,opacity:.65,depthWrite:false}))
  shade.scale.set(w,1,d)
  root.add(shade)
  return shade
}

function present(b,c,x,y,z,r,lid=true){
  b.block(c,x,y,z,r,.87*r,r,.07*r)
  b.block(gold,x,y,z,.16*r,.91*r,1.016*r)
  b.block(gold,x,y,z,1.016*r,.91*r,.16*r)
  if(lid)bow(b,c,x,y+.424*r,z,r)
}
function bow(b,c,x,y,z,r){
  b.block(c,x,y,z,1.073*r,.181*r,1.073*r,.04*r)
  b.block(lemon,x,y,z,.17*r,.19*r,1.087*r)
  b.block(lemon,x,y,z,1.087*r,.19*r,.17*r)
  for(const s of sides)b.ball(gold,x+s*.16*r,y+.196*r,z,.21*r,.105*r,.116*r,0,0,s*.381)
  b.ball(lemon,x,y+.177*r,z,.102*r)
}

// Two winged boxes flank the blizzard. Parcels only reach foot height
// along the kerbs, clear of the playable lanes and their warning marks.
function rain(root,{texture}){
  const fountains=sides.map((s,i)=>{
    const col=i?red:teal,body=joint(root)
    const b=new Shapes(),lid=new Shapes(),wing=new Shapes()
    present(b,col,0,0,0,1.1,false)
    b.star(lemon,0,0,.574,.3,.06)
    b.block(ink,0,.504,0,1.06,.08,1.061,.034)
    b.attach(body,porcelain)
    bow(lid,col,0,0,0,1.1)
    const cap=lid.attach(body,porcelain)
    for(let j=0;j<3;j++)wing.ball(snow,s*(.42-j*.089),.29-j*.209,0,.53-j*.089,.141,.177,0,0,s*(.55-.17*j),16)
    const feathers=wing.attach(body,porcelain)
    const light=haze(body,texture,gold,0,.57,.23,2.4)
    return {s,body,cap,feathers,light}
  })
  const stream=Array.from({length:16},(_,i)=>{
    const b=new Shapes()
    present(b,[red,0x9643e6,teal,blue][(i+(i>>2))%4],0,0,0,.552)
    return b.attach(root,porcelain)
  })
  return (r,p,t,amount,calm)=>{
    const f=calm?.24:1
    for(const {s,body,cap,feathers,light} of fountains){
      body.position.set(s*2.997,4.03+.179*sin(t*3+s)*f,-10.77-3*(1-amount))
      body.rotation.set(.18,-s*.27,.112*s+.067*cos(t*3+s)*f)
      body.scale.setScalar(amount)
      cap.position.set(0,.462+amount*.805,-.531*amount)
      cap.rotation.x=-amount*1.286
      feathers.position.set(.428*s,.051,0)
      feathers.rotation.z=s*.308*sin(t*9)*f
      light.material.opacity=.55+.19*cos(t*9)*f
    }
    for(let i=0;i<stream.length;i++){
      const box=stream[i],s=i%2?1:-1
      const u=(i/16+p*(calm?2.45:5))%1
      const flight=min(1,u/.797)
      const bounce=sin(PI*max(0,u-.797)/.203)
      const x=3.012+1.052*flight-.683*sin(PI*flight)*f
      box.position.set(s*x,4.62+3.9*flight-8.19*flight*flight+.477*bounce,-10.64+u*12.69)
      box.rotation.set(3.14*flight*f,i+u*4.2*f,s*flight*2.84*f)
      box.scale.setScalar((.91+.178*sin(i*31))*amount*fade(u,.09,.91))
    }
  }
}

export function secretLift(r){
  const e=r?.secrets?.event
  if(e?.id!=='aurora'||e.end<=e.start)return 0
  return fade((r.d-e.start)/(e.end-e.start),.269,.722)*(r.calm?.32:1)
}

// The city sinks beneath the track in street.js. A curtain of light floats
// past the rooftops in world space, leaving the foreground clear.
function aurora(root,{texture}){
  const curtains=new T.Mesh(new T.PlaneGeometry(112,29,92,8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{clock:{value:0},glow:{value:0}},
    vertexShader:`
      uniform float clock;
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=position;
        p.y+=1.9*sin(.22*p.x+.6*clock)+1.2*sin(.51*p.x-.72*clock);
        p.z+=8.*sin(.138*p.x-.3*clock);
        p.x+=.105*p.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float clock,glow;
      void main(){
        float x=v.x+.006*clock;
        float ray=.63+.14*sin(x*652.)+.189*cos(x*331.)+.07*sin(970.*x);
        float lane=.29+.06*sin(22.*x+.61*clock);
        float y=v.y-lane;
        float light=exp(-6.*abs(y))*smoothstep(-.072,.002,y);
        vec3 c=mix(vec3(.016,1.19,.47),vec3(.39,.057,1.38),smoothstep(.04,.31,y));
        c+=vec3(.21,.89,1.19)*exp(-45.*abs(y));
        gl_FragColor=vec4(c,glow*light*ray);
      }`
  }))
  curtains.position.set(0,12.76,-38)
  root.add(curtains)
  const moon=new T.Mesh(new T.SphereGeometry(1.86,32,18),new T.MeshBasicMaterial({color:0xfff6d7,fog:false}))
  const light=haze(root,texture,0xffca98,0,0,0,14)
  root.add(moon)
  // The skyline image ends at street level. Haze below the roofline
  // conceals its lower edge as the player rises past the eaves.
  const mist=new T.Mesh(new T.PlaneGeometry(264,110),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){
        v=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 v;uniform float opacity;
      void main(){
        float horizon=1.-smoothstep(27.,35.,v.y);
        float side=smoothstep(8.,16.,abs(v.x));
        float sunset=exp(-.04*pow(abs(v.y-36.),2.));
        vec3 haze=mix(vec3(.059,.121,.442),vec3(.047,.031,.351),side);
        float weight=max(side,horizon)*(1.-smoothstep(41.,54.,v.y));
        gl_FragColor=vec4(haze+vec3(.185,.049,.12)*sunset,weight*opacity);
      }`
  }))
  mist.position.set(0,-29,-61)
  mist.renderOrder=-2
  root.add(mist)

  const rails=new Shapes(),ridge=new Shapes(),neon=new Shapes()
  for(const s of sides){
    for(let j=0;j<4;j++){
      const x=s*(9.76+(j%2)*2.12),z=5-6*j
      const h=.34+1.92*sin(j*91+s)
      const roof=j%2?0x2d3873:0x684693
      ridge.block(roof,x,h-5,z,4.7,10,5.74)
      ridge.block(0x282356,x,h-.213,z,4.972,.338,5.966)
      ridge.block(0xbde7ff,x,h,z,5.131,.219,5.978,.074)
      for(let k=0;k<4;k++)for(let l=-1;l<=1;l++){
        if(sin(k*26+l*79+j)<-.26)continue
        const hue=(k+l+j)%2?0xffbe53:0x74d1ff
        neon.block(hue,x-2.36*s,h-.94-k*1.263,z+l*1.58,.05,.694,.73)
        neon.block(hue,x+l*1.142,h-.94-k*1.263,z+2.886,.711,.694,.05)
        ridge.block(navy,x-2.412*s,h-.94-k*1.263,z+l*1.58,.073,.694,.071)
        ridge.block(navy,x+l*1.142,h-.94-k*1.263,z+2.947,.066,.694,.052)
      }
      ridge.lathe(roof,x,h,z,[[1.54,0],[1.54,.593],[.051,2.079]],1,12)
      ridge.lathe(0xbdddfa,x,h,z,[[1.659,.557],[1.59,.738],[.027,2.179]],1,12)
      neon.ball(gold,x,h+2.225,z,.153)
      if(j%2){
        ridge.block(0x5c476e,x-1.153*s,h+.72,z+1.876,.782,1.486,.72)
        ridge.block(snow,x-1.153*s,h+1.423,z+1.876,.97,.189,.974,.074)
      }
      for(let l=-3;l<=3;l++){
        const zz=z+.795*l
        neon.ball(l%2?gold:mint,x-2.571*s,h-.272,zz,.101)
      }
    }
    for(let k=0;k<3;k++)rails.block([mint,0x927eff,0xff87c5][k],s*(4.459+.073*k),-.22*k-.046,-29,.143,.135,74)
  }
  const towers=joint(root),edge=rails.attach(root,shine)
  const block=joint(towers)
  ridge.attach(block,porcelain)
  neon.attach(block,shine)
  for(let i=1;i<=3;i++){
    const copy=block.clone()
    copy.position.z=-24*i
    towers.add(copy)
  }
  const sky=new Shapes()
  for(let i=0;i<111;i++){
    const y=4.2+10*abs(sin(i*47)),x=26*cos(i*27)
    sky.add(new T.OctahedronGeometry(.081+.073*sin(i*21)),i%2?mint:snow,x,y,-35+8*sin(i*5))
  }
  const dust=sky.attach(root,shine)
  return (r,p,t,amount,calm)=>{
    const lift=secretLift(r)
    curtains.material.uniforms.clock.value=t*(calm?.16:1)
    curtains.material.uniforms.glow.value=amount*1.24
    mist.material.uniforms.opacity.value=amount
    towers.position.set(0,-11+11*lift,r.d%24)
    edge.position.y=-1.24*(1-lift)
    dust.position.y=22*(1-amount)+.62*sin(t)*amount
    moon.position.set(-5.4,8.272+15*(1-amount),-29)
    light.position.copy(moon.position)
  }
}

function train(root,{texture}){
  const convoy=joint(root),rails=new Shapes()
  for(const z of [-.54,.54])rails.block(mint,0,0,z,23,.075,.09)
  for(let i=-16;i<=16;i++)rails.block(gold,i*.673,-.109,0,.134,.097,1.63)
  const bridge=rails.attach(root,shine)
  const engine=new Shapes()
  engine.block(red,-1.37,1.393,0,1.39,1.63,1.184,.084)
  engine.block(navy,-1.37,2.251,0,1.623,.218,1.49,.081)
  engine.block(snow,-1.37,2.384,0,1.688,.113,1.51,.051)
  tube(engine,teal,.462,1.135,0,.649,2.461,0,PI/2)
  for(const x of [-.429,.68,1.665])tube(engine,gold,x,1.135,0,.674,.094,0,PI/2)
  engine.lathe(navy,1.096,1.669,0,[[.237,0],[.212,.302],[.37,.57],[.37,.666],[.22,.667]],1)
  tube(engine,gold,1.096,2.309,0,.394,.092)
  engine.ball(lemon,1.804,1.162,0,.215,.332,.337)
  engine.ball(gold,-.067,1.821,0,.249)
  engine.block(red,1.961,.486,0,.272,.712,1.355,.051,0,0,.457)
  engine.block(gold,-1.375,1.631,.598,.963,.752,.065,.037)
  engine.block(navy,-1.375,1.631,.64,.078,.782,.074)
  engine.star(lemon,.178,1.201,.632,.342,.072)
  engine.attach(convoy,porcelain)
  haze(convoy,texture,0xff9a32,1.934,1.166,.216,2.61)
  haze(convoy,texture,gold,-1.367,1.633,.84,1.77)
  const wheels=[]
  for(let j=0;j<4;j++){
    const b=new Shapes(),x=j?-1.039-j*3.082:0,w=j?2.871:4.267
    b.block(navy,x,.57,0,w,.273,1.381,.054)
    b.block(gold,x,.69,0,w,.086,1.424)
    if(j){
      b.block(j===2?teal:red,x,.97,0,w,.572,1.27,.116)
      b.block(gold,x,1.258,0,w,.094,1.342)
      for(let k=-1;k<=1;k++){
        present(b,[teal,0x985aff,red][(k+j+1)%3],x+.818*k,1.574,0,.705+.064*cos(j+k))
        b.star(lemon,x+.82*k,.996,.639,.178,.026)
      }
    }
    b.attach(convoy,porcelain)
    for(const k of j?sides:[-1,0,1]){
      const wh=new Shapes()
      tube(wh,navy,0,0,0,.416,.184,PI/2)
      ring(wh,gold,0,0,.105,.342,.04)
      for(let i=0;i<4;i++)wh.block(red,0,0,.106,.064,.676,.038,0,0,0,i*PI/4)
      wh.ball(gold,0,0,.157,.111)
      const wheel=wh.attach(convoy,porcelain)
      wheel.position.set(x+k*(j?.897:1.415),.48,.65)
      wheels.push(wheel)
    }
  }
  const steam=Array.from({length:8},()=>{
    const b=new Shapes()
    for(let i=0;i<3;i++)b.ball(snow,sin(i*7)*.15,.152*cos(i*7),0,.237)
    return b.attach(convoy,porcelain)
  })
  return (r,p,t,amount,calm)=>{
    const x=-8.54+p*27.92
    const y=5.471+(1-amount)*2.12
    bridge.position.set(0,y,-14.76)
    bridge.scale.x=amount
    convoy.position.set(x,y+.028*sin(42*t)*(calm?0:1),-14.76)
    convoy.scale.setScalar(amount)
    for(const w of wheels)w.rotation.z=-x/.424
    for(let i=0;i<steam.length;i++){
      const u=(t*(calm?.45:1.1)+i/steam.length)%1
      steam[i].position.set(1.134-2.37*u,2.38+1.249*u,.122*sin(7*u))
      steam[i].scale.setScalar((.626+2.068*u)*fade(u,.19,.63))
    }
  }
}

function tree(root,{texture,width}){
  const tree=joint(root),crown=joint(tree),legs=[],arms=[],eyes=[]
  const b=new Shapes()
  tube(b,0x854433,0,.667,0,.214,.484)
  for(let j=0;j<3;j++){
    const y=.706+j*.744,r=.885-.147*j
    b.lathe(j===1?0x00a56a:0x008164,0,y,0,[[.001,0],[r,-.04],[r*.9,.14],[.046,1.187]],1,24)
    b.lathe(snow,0,y,0,[[r*.829,.194],[r*.767,.287],[.016,1.212]],1,24)
    for(let i=0;i<11;i++){
      const a=i*tau/11
      b.ball([gold,red,blue][(i+j)%3],r*.95*sin(a),y+.066,r*.95*cos(a),.101)
    }
  }
  b.star(gold,0,3.418,0,.363,.122)
  b.star(lemon,0,3.438,.129,.232,.053)
  b.ball(red,0,1.833,.579,.132)
  b.ball(ink,0,1.656,.669,.138,.071,.061)
  b.attach(crown,porcelain)
  haze(crown,texture,gold,0,3.46,.221,1.781)
  for(const s of sides){
    const sock=new Shapes(),arm=new Shapes(),eye=new Shapes()
    tube(sock,red,0,-.183,0,.125,.411)
    sock.ball(red,0,-.421,.11,.203,.146,.303)
    sock.block(navy,0,-.533,.09,.364,.103,.525,.047)
    tube(sock,snow,0,-.272,0,.174,.102)
    legs.push(sock.attach(tree,porcelain))
    arm.block(0x794133,.275*s,0,0,.624,.09,.12)
    arm.ball(red,.633*s,0,0,.209,.191,.164)
    arm.ball(red,.619*s,.164,0,.105)
    arm.ball(snow,s*.462,0,0,.087,.175,.149)
    arms.push(arm.attach(crown,porcelain))
    eye.ball(ink,0,0,0,.095,.15,.087)
    eye.ball(snow,.022,.063,.071,.033)
    const pupil=eye.attach(crown,porcelain)
    pupil.position.set(s*.197,1.991,.473)
    eyes.push(pupil)
  }
  const shade=contact(root,texture,2.63,1.88)
  return (r,p,t,amount,calm)=>{
    const leap=calm?0:smoothstep(p,.379,.633),arc=sin(PI*leap)
    const stride=t*(calm?5:12),shift=2*leap-1
    tree.position.set(shift*3.82,3.923*arc+.087*abs(sin(stride)),-8.6+4.77*sin(p*PI)-5.13*arc-4*width())
    tree.scale.setScalar(amount*(.92+.113*arc))
    shade.position.set(tree.position.x,.032,tree.position.z)
    shade.material.opacity=.62*amount*(1-arc)
    crown.rotation.set(.053*sin(stride*2),-.43*shift,.063*cos(stride)-.239*arc)
    for(let i=0;i<2;i++){
      const s=sides[i]
      legs[i].position.set(s*.243,.59,0)
      legs[i].rotation.x=s*.947*cos(stride)
      arms[i].position.set(.474*s,1.704,0)
      arms[i].rotation.z=.562*sin(stride)+s*(.184+.74*arc)
      eyes[i].scale.y=1-.92*max(0,cos(t*3))**64
    }
  }
}

function cart(root,{runner,texture}){
  const rig=joint(root),wheels=[],basket=new Shapes(),chrome=0x94c9ed,pink=0xf32975
  basket.block(navy,0,.353,0,1.176,.118,1.434,.046)
  basket.block(chrome,0,.428,0,1.214,.087,1.47,.038)
  for(const s of sides){
    for(let i=-4;i<=4;i++)basket.block(chrome,s*.589,.719,i*.158,.042,.532,.04)
    for(const y of [.498,.777,.967])basket.block(y>.9?pink:chrome,s*.59,y,0,.064,.065,1.425,.02)
    for(let i=-3;i<=3;i++)basket.block(chrome,i*.161,.721,.693*s,.044,.52,.039)
    for(const y of [.487,.764,.967])basket.block(y>.9?pink:chrome,0,y,.702*s,1.182,.07,.07,.02)
    basket.block(chrome,s*.571,1.03,.754,.071,.438,.073,.023,.47)
    for(const k of sides){
      const tyre=new Shapes()
      tube(tyre,ink,0,0,0,.173,.155,0,PI/2)
      tube(tyre,lemon,0,0,0,.108,.171,0,PI/2)
      tyre.ball(pink,s*.091,.058,0,.036)
      const w=tyre.attach(rig,porcelain)
      w.position.set(s*.48,.18,k*.531)
      wheels.push(w)
    }
  }
  tube(basket,pink,0,1.227,.848,.074,1.25,0,PI/2)
  basket.block(0x6050cd,0,.73,.736,.488,.382,.063,.029)
  basket.star(lemon,0,.745,.779,.179,.037)
  basket.attach(rig,porcelain)
  const base=contact(root,texture,2.822,2.946)
  return (r,p,t,amount,calm)=>{
    const hit=r.collision
    const age=hit?t-hit.time:9
    const weight=amount*(hit&&age>=0?(hit.fatal?0:smoothstep(age,hit.duration,hit.duration+.19)):1)
    const {x,y,z}=runner.root.position
    rig.position.set(x,y+.014*weight*(1+sin(25*t))*(calm?0:1),z)
    rig.rotation.set(.039*min(1,r.y),runner.root.rotation.y,-.087*r.lean)
    rig.scale.setScalar(weight)
    base.position.set(x,.04,z)
    base.material.opacity=weight*.57
    for(const w of wheels)w.rotation.x=-r.d/.173
    // The rig is posed anew by the runner each frame. Bend both knees and
    // plant the boots inside the wire basket without changing race state.
    if(!weight)return
    runner.root.position.y+=.439*weight
    const hips=runner.chest.parent
    hips.position.y=lerp(hips.position.y,.651+.018*sin(9*t),weight)
    for(const foot of runner.feet){
      const shin=foot.parent,thigh=shin.parent
      thigh.rotation.x=lerp(thigh.rotation.x,.54,weight)
      shin.rotation.x=lerp(shin.rotation.x,-1.02,weight)
      foot.rotation.x=lerp(foot.rotation.x,.48,weight)
    }
  }
}

function duck(root,{texture,width}){
  const family=[]
  for(let i=0;i<4;i++){
    const bird=joint(root),body=new Shapes(),beak=new Shapes(),wings=[]
    body.ball(lemon,0,.635,0,.836,.61,.898,0,0,0,24)
    body.ball(gold,0,.754,-.702,.381,.269,.538,.711)
    body.ball(lemon,0,1.46,.236,.689,.71,.646,0,0,0,24)
    body.ball(0xfd7221,0,1.343,.894,.446,.14,.437)
    beak.ball(0xfc5420,0,0,.171,.379,.117,.353)
    tube(body,red,0,1.011,.036,.677,.158)
    if(i===0){
      body.ball(red,0,2.002,.214,.64,.501,.587,0,0,0,20)
      body.ball(snow,0,1.976,.219,.681,.166,.64,0,0,0,20)
      body.ball(snow,.207,2.469,.205,.197)
    }
    for(const s of sides){
      body.ball(ink,s*.298,1.542,.818,.089,.133,.079)
      body.ball(snow,s*.291,1.59,.879,.034)
      body.ball(0xff7846,s*.434,1.375,.696,.118,.074,.086)
      const b=new Shapes()
      b.ball(gold,.17*s,0,-.196,.244,.326,.537,-.19)
      wings.push(b.attach(bird,porcelain))
    }
    body.attach(bird,porcelain)
    family.push({bird,wings,lower:beak.attach(bird,porcelain)})
  }
  const waves=sides.map(s=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(1,1,7,60).rotateX(-PI/2),
      new T.MeshPhongMaterial({color:0x1fd6fe,specular:0x91f5ff,shininess:54,transparent:true,opacity:.88,depthWrite:false,side:T.DoubleSide}))
    const foam=new Shapes()
    for(let i=0;i<52;i++){
      const radius=.055+.111*(.5+.5*cos(i*282))
      foam.ball(i%3?snow:mint,.09*cos(i*6),.017*sin(i*31),.621*i-30,radius,radius*.691,radius*1.6)
    }
    root.add(mesh)
    const beads=foam.attach(root,shine)
    return {s,mesh,beads,seed:beads.geometry.attributes.position.array.slice()}
  })
  const bubbles=sides.map(()=>haze(root,texture,mint,0,0,0,1.87))
  return (r,p,t,amount,calm)=>{
    const clock=t*(calm?.316:1)
    const crest=z=>.617+.274*sin(z*.916-4.7*clock)+.084*sin(z*2.7-5*clock)
    for(const {s,mesh,beads,seed} of waves){
      const g=mesh.geometry,pos=g.attributes.position
      for(let j=0;j<pos.count;j++){
        const z=4-34*Math.floor(j/8)/60,v=j%8/7
        const curl=sin(v*PI)
        pos.setXYZ(j,s*(4.857-1.845*v-.107*curl),.022+amount*crest(z)*curl,z)
      }
      pos.needsUpdate=true
      g.computeVertexNormals()
      mesh.material.opacity=amount*.83
      const foam=beads.geometry.attributes.position
      for(let j=0;j<foam.count;j++){
        const z=seed[j*3+2],x=3.796+seed[j*3]
        foam.setXYZ(j,s*x,amount*(crest(z)+.039)+seed[j*3+1]-(1-amount),z)
      }
      foam.needsUpdate=true
    }
    for(let i=0;i<family.length;i++){
      const {bird,wings,lower}=family[i],s=i?-1:1
      const z=-14.62+10.84*sin(p*PI)-(i?i*2-3:0)-width()*4.15
      const size=i?.522:1.123
      bird.position.set(s*3.823,amount*(crest(z)-.185*size)+.053*sin(5.4*clock+i),z)
      bird.rotation.set(.08*cos(clock*5+i),-s*.519+.21*sin(clock*2+i),.08*sin(clock*3+i))
      bird.scale.setScalar(size*amount)
      lower.position.set(0,1.232,.721)
      lower.rotation.x=.187+.458*max(0,sin(clock*6+i))
      for(let w=0;w<2;w++){
        wings[w].position.set(sides[w]*.639,.776,0)
        wings[w].rotation.z=sides[w]*(.419+.556*sin(clock*8+i))
      }
      if(i<2){
        bubbles[i].position.set(s*3.777,.263,z+.54)
        bubbles[i].material.opacity=amount*.623
      }
    }
  }
}

function mirror(root,{runner,texture,width,camera}){
  // Borrow the posed joints and original geometry. There is no second skeleton
  // simulation, texture atlas or copy of the runner's detailed hair groom.
  const twin=joint(root),pairs=[]
  const ice=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:1},clock:{value:0}},
    vertexShader:`
      varying vec3 v,n;
      attribute vec3 color;
      varying float shade;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        v=mv.xyz;
        n=normalMatrix*normal;
        shade=dot(color,vec3(.39,.46,.15));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 v,n;
      varying float shade;
      uniform float opacity,clock;
      void main(){
        float rim=1.-abs(dot(normalize(v),normalize(n)));
        float glint=pow(.5+.5*cos(v.y*9.+v.x*3.-clock*4.),12.);
        vec3 col=mix(vec3(.02,.139,.546),vec3(.069,.875,1.),shade);
        col+=vec3(.46,1.3,1.8)*rim*rim+.25*glint;
        gl_FragColor=vec4(col,opacity*(.37+.489*rim));
      }`
  })
  function copy(parent,source){
    if(source.name==='Chestnut curls'||source.isPoints)return
    if(source.isMesh&&!source.geometry.attributes.color)return
    const target=source.isMesh?new T.Mesh(source.geometry,ice):new T.Group()
    parent.add(target)
    pairs.push([source,target])
    for(const child of source.children)copy(target,child)
  }
  for(const child of runner.root.children)copy(twin,child)
  const glow=haze(root,texture,mint,0,1.2,0,3.55)
  const shards=Array.from({length:12},(_,i)=>{
    const b=new Shapes()
    b.add(new T.OctahedronGeometry(.106),i%2?mint:snow,0,0,0)
    return b.attach(root,shine)
  })
  return (r,p,t,amount,calm)=>{
    // The projected silhouette of a runner on the left lane can hide a
    // slightly more distant twin. Dissolve at the lane divider and reform
    // on the other kerb rather than sweeping the ghost across live hazards.
    const side=r.x< -1.325?1:-1
    amount*=smoothstep(abs(r.x+1.325),.046,.972)
    const narrow=width(),x=side*(3.864-.146*narrow)
    const span=abs(x-r.x*(.29+.37*narrow))+.58+.65*narrow
    const halfWidth=(camera?.aspect??1.6)*Math.tan((54+12*narrow)*PI/360)
    const retreat=span/max(.21,halfWidth)-(6.27+.98*narrow)
    const z=-max(1.7+1.87*abs(cos(p*PI)),retreat)
    for(const [from,to] of pairs){
      to.visible=from.visible
      to.position.copy(from.position)
      to.quaternion.copy(from.quaternion)
      to.scale.copy(from.scale)
    }
    twin.position.set(x,runner.root.position.y,z)
    twin.rotation.copy(runner.root.rotation)
    twin.rotation.y*=-1
    twin.scale.set(-1,1,1)
    ice.uniforms.opacity.value=amount
    ice.uniforms.clock.value=t*(calm?.176:1)
    glow.position.set(x,twin.position.y+1.273,z-.664)
    glow.material.opacity=.427*amount
    for(let i=0;i<shards.length;i++){
      const u=(i/12+t*(calm?.235:.84))%1
      const a=i*13+3.1*u,rad=.743-.16*u+(1-amount)*.9
      shards[i].position.set(x+sin(a)*rad,twin.position.y+.1+2.274*u,z+cos(a)*rad)
      shards[i].scale.setScalar(.767*amount*sin(PI*u))
      shards[i].rotation.y=9*u
    }
  }
}

const acts={rain,aurora,train,tree,cart,duck,mirror}
export function spectacle({scene,runner,light,radial,reduce,camera}){
  const pool=new Map()
  const texture=radial([[0,'#fff'],[.21,'#ffffffa1'],[.62,'#ffffff25'],[1,'#ffffff00']])
  const width=()=>1-smoothstep(camera?.aspect??1.6,.48,.923)
  let showing
  return (r,now)=>{
    const event=r.secrets?.event
    if(showing)showing.visible=false
    if(!event||r.d<event.start-43||r.d>=event.end||event.end<=event.start)return
    const {id,start,end}=event
    if(!Object.hasOwn(acts,id))return
    if(!pool.has(id)){
      const root=joint(scene)
      root.name='Secret '+id
      root.visible=false
      const advance=acts[id](root,{texture,runner,width,camera})
      if(id!=='mirror')light.prepare(root)
      pool.set(id,{root,advance})
    }
    if(r.d<=start)return
    const {root,advance}=pool.get(id)
    showing=root
    root.visible=true
    const p=(r.d-start)/(end-start)
    advance(r,p,now,fade(p),reduce||r.calm)
  }
}
