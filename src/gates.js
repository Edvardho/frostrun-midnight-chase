import * as T from 'three'
import {LANE} from './race.js'
import {center,level,roadX,roadWidth,span} from './split.js'
import {shops} from './fork-shops.js'
import {canal} from './fork-canal.js'

const {PI,sin,cos}=Math
const white=0xf5fbff,blue=0x94c4ee,red=0xe22148,gold=0xffaf14,iron=0x202657
const colours=[0xff2694,0xfd3d30,0x04d7dc]
const both=[-1,1]
const ways=[-1,0,1]
const shoulder=s=>4.41-(4.41-LANE*1.5)*Math.max(0,1+s/2)

// One cross section every 25 cm. All four pavements are built from the
// very same samples as the three roads, including the cut into the canal.
function strip(from,to,point,across=1){
  const pos=[],uv=[],ix=[],stride=across+1
  const rows=(Math.min(span,to)-from)*4+Math.max(0,to-span)
  for(let i=0;i<=rows;i++){
    const s=from+Math.min(i,(span-from)*4)*.25+Math.max(0,i-(span-from)*4)
    for(let j=0;j<=across;j++){
      const [x,y,u=0,v=0]=point(s,j/across)
      pos.push(x,y,-s)
      uv.push(u,v)
      if(i&&j){
        const p=i*stride+j
        ix.push(p-stride-1,p-stride,p-1,p-1,p-stride,p)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return geo
}

function asphalt(main,side){
  const geo=strip(0,100,(s,u)=>{
    const w=roadWidth(s),x=w*(2*u-1)
    return [center(side,s)+x,level(side,s),x,w]
  },12)
  const source=main.material
  const material=new T.ShaderMaterial({
    uniforms:{...source.uniforms,forkRoad:{value:new T.Vector3(side+2,0,0)},
      districtFloor:{value:new T.Vector3(side+2,0,0)}},
    vertexShader:source.vertexShader,fragmentShader:source.fragmentShader
  })
  material.userData.split=true
  const mesh=new T.Mesh(geo,material)
  mesh.name='Fork road '+side
  mesh.frustumCulled=false
  return mesh
}

// Small snow-capped signs on the two traffic islands. The arrows stand
// above the star trails when the player is still a block away.
function directionSign(b,side){
  const z=-5.4,x=side*roadX(-z)/2,y=2.14
  b.part(markerPost,iron,x,1.05,z,.084,1.83,.084)
  for(let i=0;i<5;i++)b.part(markerPost,i%2?white:red,x,.6+.213*i,z,.095,.213,.095)
  const panel=new T.Shape()
  panel.moveTo(-.64,-.53)
  panel.lineTo(.64,-.53).quadraticCurveTo(.83,-.53,.83,-.34)
  panel.lineTo(.83,.34).quadraticCurveTo(.83,.53,.64,.53)
  panel.lineTo(-.64,.53).quadraticCurveTo(-.83,.53,-.83,.34)
  panel.lineTo(-.83,-.34).quadraticCurveTo(-.83,-.53,-.64,-.53)
  const face=new T.ShapeGeometry(panel,4)
  b.part(face,iron,x,y,z+.087,1.07,1.1,1)
  b.part(face,white,x,y,z+.10,1,1,1,0,.62)
  b.part(face,side<0?0xc31264:0x00759e,x,y,z+.111,.93,.89,1,0,true)
  const arrow=new T.Shape([[.61,0],[.12,.36],[.12,.14],[-.54,.14],[-.54,-.14],[.12,-.14],[.12,-.36]].map(([u,v])=>new T.Vector2(side*u,v)))
  b.part(new T.ShapeGeometry(arrow),white,x,y,z+.123,1,1,1,0,true)
  b.part(drift,white,x,y+.532,z+.08,.89,.123,.18)
  b.part(trimCap,white,x-.41*side,y+.6,z+.08,.33,.13,.159)
}

const drift=new T.SphereGeometry(1,20,10,0,PI*2,0,PI*.56)
const trimCap=new T.SphereGeometry(1,12,8)
const markerPost=new T.CylinderGeometry(1,1,1,16)
function pavements({Block,pine,lamp,spire}){
  const b=new Block()
  const bank=(x,y,z,w,h,d)=>b.part(drift,white,x,y,z,w,h,d)
  const band=(color,from,point,lit=false)=>b.part(strip(from,span,point),color,0,0,0,1,1,1,0,lit)
  for(const side of both){
    // Close the block behind both shopfronts. The snowy rooftops and
    // windows also screen the outside of the tunnel on a sharp turn.
    for(let i=0;i<5;i++){
      const s=[4.6,8.5,12.5,17,21][i]
      const x=side*[18.42,24.93,29.52,31.12,31][i]
      const h=[9.27,12.65,10.36,8.7,13.3][i]
      const paint=[0x6a477d,0x2975a3,0xba4f44,0x8c4f96,0x3780ad][i]
      b.cube(paint,x,h*.5,-s,6.52,h,5.6)
      b.cube(white,x,h+.078,-s,6.85,.29,5.84)
      b.cube(iron,x,h-.39,-s,6.72,.46,5.73)
      b.cube(white,x,3.98,-s,6.76,.141,5.79)
      for(let j=0;j<3;j++){
        for(let k=0;k<3;k++){
          const tint=(i+j+k)%4?0xffab5a:0x1d377a
          b.cube(tint,x+(j-1)*1.94,1.96+2.73*k,-s+2.815,1.076,1.62,.056,0,.62)
          b.cube(tint,x-side*3.283,1.96+2.73*k,-s+(1-j)*1.68,.084,1.61,.91,0,.64)
          b.cube(white,x-side*3.32,1.08+2.73*k,-s+(1-j)*1.68,.257,.16,1.18)
          const u=x+(j-1)*1.94,y=1.96+2.73*k
          b.cube(iron,u,y,-s+2.859,.058,1.636,.061)
          b.cube(iron,u,y+.318,-s+2.859,1.123,.074,.064)
          b.cube(white,u,y-.871,-s+2.881,1.269,.142,.326)
        }
      }
    }
    // Wedge between the straight and turning lanes.
    band(white,0,(s,u)=>{
      const w=roadWidth(s),t=side===1?u:1-u
      return [side*(w+(roadX(s)-2*w)*t),.29]
    })
    // Full snowy pavement along the outside edge, also underneath shops.
    band(white,-14,(s,u)=>{
      const t=side===1?u:1-u
      const x=s<0?shoulder(s):roadX(s)+roadWidth(s)
      return [side*(x+(35-x)*t),.29]
    })
    for(const lane of [side,0]){
      const edges=lane?both:[side]
      for(const edge of edges){
        const outer=edge===side&&lane
        const start=outer?-14:0
        const x=s=>s<0?side*shoulder(s):center(lane,s)+edge*roadWidth(s)
        // The curb face points in toward traffic. Deep retaining wall on the right.
        const wall=(color,height,lit=false)=>band(color,start,(s,u)=>{
          const [a,z]=height(level(lane,s))
          return [x(s),edge===1?a+(z-a)*u:z+(a-z)*u]
        },lit)
        wall(lane===1?0x275285:blue,y=>[y-.04,.225],lane===1?-3:0)
        // A rolled snow lip, with a continuous light channel set beneath.
        const rim=(y0,y1,in0,in1,tint,lit=0)=>band(tint,start,(s,t)=>{
          const u=edge===1?t:1-t
          return [x(s)-edge*(in0+(in1-in0)*u),y0+(y1-y0)*u]
        },lit)
        rim(.207,.23,0,.03,blue)
        rim(.23,.265,.03,.021,white)
        rim(.265,.29,.021,0,white)
        if(lane===1){
          rim(.132,.178,.009,.009,iron)
          rim(.145,.159,.012,.012,0x53c6ff,true)
          for(const [h,thick,tint,glow] of [[.078,.155,iron,false],[.139,.054,0x63ffe9,true]]){
            band(tint,0,(s,t)=>[x(s)-edge*(glow?.028:.014),level(lane,s)+h+thick*(edge===1?t:1-t)],glow)
          }
          // Mark the drop with pairs of recessed lights, clear of the lanes.
          for(const s of [9.5,12,15,18.75]){
            const a=-Math.atan((x(s+.01)-x(s-.01))*50)
            const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a)
            const h=level(lane,s)*.39
            const inset=(d,color,w,height,length,lit=0)=>b.cube(color,x(s)-edge*d*cos(a),h,-s+edge*d*sin(a),w,height,length,q,lit)
            inset(.017,iron,.15,.41,.74)
            inset(.091,0xd18c45,.036,.311,.619,.3)
            inset(.112,iron,.028,.245,.551)
            inset(.131,0x77edfc,.025,.117,.444,true)
            b.bulb(x(s)-edge*.181*cos(a),h,-s+edge*.181*sin(a),0x51e9ff,.96)
          }
        }
        for(let i=1;i<20;i+=2){
          const yy=level(lane,i)
          b.ball(colours[lane+1],x(i)-edge*.009,yy+.132,-i,.057,.068,.099,true)
        }
      }
    }
    lamp(b,8.94*side,4.52)
    pine(b,side*7.16,3.19,.664,true)
    for(let j=0;j<6;j++){
      bank(side*4.85,.286,5.67-j*1.05,.507,.249+.091*cos(j*4),.84)
    }
    for(let j=0;j<3;j++){
      const x=side*(6.22+.774*j),z=3.68+.46*sin(j*2.7),d=[.731,.86,.54][j]
      b.cube(j===1?red:0x18b9ce,x,.294+d/2,z,d,d,d)
      b.cube(gold,x,.294+d/2,z,d*.21,d+.04,d+.043)
      b.cube(gold,x,.294+d/2,z,d+.041,d*.2,d+.045)
      for(const k of both)b.ball(gold,x+k*.166,.35+d,z,.21,.103,.119)
    }
    // A snow cap, split bollard and marker lighting at each island nose.
    const tip=side*roadX(3.75)/2
    bank(tip,.283,-3.75,.562,.31,.681)
    b.part(markerPost,iron,tip,.94,-3.75,.103,1.44,.103)
    for(let j=0;j<4;j++)b.part(markerPost,j%2?white:red,tip,.663+.23*j,-3.75,.121,.23,.121)
    b.part(trimCap,gold,tip,1.63,-3.75,.178,.174,.179,0,true)
    b.bulb(tip,1.69,-3.55,gold,1.56)
    for(let i=0;i<8;i++){
      const s=4.3+i*1.94
      const x=side*(roadWidth(s)+.74)
      bank(x,.285,-s,.768,.423+.079*cos(i*4),1.37)
      if(i>0){
        const slope=(roadX(s+.1)-roadWidth(s+.1)-roadX(s-.1)+roadWidth(s-.1))*5
        const a=-side*Math.atan(slope)
        const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a)
        const dx=.86/Math.cos(a)
        b.part(drift,0xd2e5fc,side*(roadX(s)-roadWidth(s)-dx),.283,-s,.706,.32+.1*sin(i*3.4),1.62,q)
      }
    }
    directionSign(b,side)
    pine(b,side*4.68,-7.42,.854,true)
    lamp(b,side*5.39,-11.63)
    pine(b,side*9.95,-18.48,1.24,true)
    // The market begins out in the open between the two islands.
    const x=side*6.92,z=-15.43
    b.tube(0xb61d42,x,1.139,z,1.92,1.71)
    b.tube(0x92223a,x,2.079,z,2.023,.18)
    for(let i=0;i<16;i++){
      const a=i*PI/8,xx=x+sin(a)*1.84,zz=z+cos(a)*1.84
      b.tube(i%2?white:red,xx,1.174,zz,.353,1.79)
      b.ball(gold,xx,2.157,zz,.069,.089,.073,true)
      if(!(i%2))b.bulb(xx,2.16,zz,gold,1.01)
    }
    b.part(spire,red,x,3.126,z,2.48,2.15,2.48)
    b.part(spire,white,x,3.494,z,1.727,1.51,1.727)
    b.tube(gold,x,4.545,z,.042,1.17)
    b.cube(red,x+.427,4.91,z,.84,.456,.066)
    b.ball(gold,x,5.19,z,.106)
    // A glazed kiosk between the gables of the market and its neighbour.
    const booth=8.967*side
    b.cube(0x922747,booth,3.81,-19.58,1.69,7.62,.853)
    for(let i=0;i<3;i++){
      const y=1.44+i*2.23
      b.cube(0xffbb60,booth,y,-19.115,1.27,1.43,.094,0,.76)
      b.cube(iron,booth,y,-19.023,.081,1.43,.094)
      b.cube(white,booth,y-.788,-19.055,1.54,.166,.294)
    }
    b.cube(white,booth,7.65,-19.58,1.89,.298,.994)
  }
  return b.finish()
}

function arrows(Block){
  const b=new Block()
  const size=.89
  for(const side of ways){
    const x=side*LANE
    const a=side*.51
    const width=.422
    const glyph=new T.Shape()
    const outline=[[0,-1.34],[.977,-.101],[width,-.101],[width,1.17],[-width,1.17],[-width,-.101],[-.977,-.101]]
    for(const [j,[u,v]] of outline.entries()){
      const xx=u*cos(a)-v*sin(a),zz=u*sin(a)+v*cos(a)
      if(!j)glyph.moveTo(xx,-zz)
      else glyph.lineTo(xx,-zz)
    }
    const geo=new T.ShapeGeometry(glyph).rotateX(-PI/2)
    b.part(geo,white,x,.036,1.851,size,1,size,0,true)
  }
  return b.finish()
}

export function gates(scene,kit,floor){
  const root=new T.Group()
  const roads=ways.map(side=>asphalt(floor,side))
  const landscape=pavements(kit),stores=shops(kit),utilities=canal(kit)
  root.add(landscape,stores,utilities,arrows(kit.Block),...roads)
  root.visible=false
  scene.add(root)
  return (fork,lane)=>{
    const path=fork?.path
    const u=floor.material.uniforms.forkRoad.value
    // Beyond the haze both the main road and the three strips are fogged.
    root.visible=!!path&&path.delta>=-59
    if(!root.visible){
      u.set(-1,0,0)
      floor.position.set(0,0,-42)
      return
    }
    // After committing to a turn the opposite pavement is behind the
    // buildings. Leave both sides in frame for the whole approach.
    stores.visible=path.side!==1||path.delta<6
    utilities.visible=path.side!==-1||path.delta<6
    root.position.set(-path.x,-path.y,path.delta)
    floor.position.set(-path.x,-path.y,-42)
    floor.visible=path.delta<12
    u.set(0,fork.gate.at,0)
    for(const [i,road] of roads.entries()){
      road.material.uniforms.forkRoad.value.set(i+1,fork.gate.at,Number(i===lane+1))
    }
  }
}
