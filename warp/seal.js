import * as T from 'three'

const {PI,sin,cos}=Math
const gold=0xffad27,ink=0x143870

// Bake the enamel, gilt bevels, raised hour marks and hands into one mesh.
// The watch keeps its warm highlights even in the blue shadow of the city.
function pocketWatch(){
  const xyz=[],rgb=[],indices=[]
  const n=new T.Vector3(),p=new T.Vector3(),c=new T.Color()
  function part(geometry,colour,metal=false){
    const base=xyz.length/3
    const {position,normal}=geometry.attributes
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      n.fromBufferAttribute(normal,i)
      xyz.push(p.x,p.y,p.z)
      c.set(colour)
      if(metal){
        const key=Math.max(0,-.42*n.x+.73*n.y+.54*n.z)
        const sheen=Math.max(0,-.33*n.x+.41*n.y+.85*n.z)**15
        const glint=Math.max(0,1-Math.abs(p.x+.6*p.y+.16)*5)**2
        const k=.48+key*.99
        const shine=sheen+.76*glint
        rgb.push(c.r*k+shine,c.g*k+.72*shine,c.b*k+.31*shine)
      }else if(colour===0xbbefff){
        const ice=Math.hypot(p.x,p.y)
        rgb.push(.71-.68*ice+.17*p.y,1.08-.57*ice+.25*p.y,1.3-.43*ice)
      }else rgb.push(c.r,c.g,c.b)
    }
    if(geometry.index)for(const id of geometry.index.array)indices.push(base+id)
    else for(let i=0;i<position.count;i++)indices.push(base+i)
  }
  function rim(r,w,z,colour){
    part(new T.TorusGeometry(r,w,12,72).translate(0,0,z),colour,true)
  }
  function coin(r,w,z,colour){
    part(new T.CylinderGeometry(r,r,w,72).rotateX(PI/2).translate(0,0,z),colour,true)
  }
  // Chain bow, knurled winding stem and rounded case.
  part(new T.TorusGeometry(.122,.036,10,40).translate(0,.945,0),gold,true)
  for(const [y,w,h] of [[.77,.062,.14],[.842,.111,.075],[.886,.086,.022]]){
    part(new T.CylinderGeometry(w,w,h,20).translate(0,y,0),gold,true)
  }
  coin(.76,.19,0,0xc0580a)
  rim(.726,.068,.058,gold)
  rim(.732,.028,.116,0xffdb53)
  rim(.685,.024,.104,0xb05c13)
  part(new T.CircleGeometry(.69,72).translate(0,0,.101),0xbbefff)
  rim(.646,.009,.106,0xfff0a3)

  // A pale six-point crystal is engraved under the midnight hands.
  function stroke(a,r,l,w,z,colour){
    part(new T.BoxGeometry(w,l,.012).translate(0,r,z).rotateZ(a),colour)
  }
  for(let i=0;i<6;i++){
    const a=PI*i/3
    stroke(a,.23,.414,.021,.111,0xe5ffff)
    for(const s of [-1,1]){
      part(new T.BoxGeometry(.02,.14,.012).rotateZ(s*.83)
        .translate(-s*.05,.315,.112).rotateZ(a),0xe5ffff)
    }
  }
  for(let i=0;i<60;i++){
    const major=i%5===0,quarter=i%15===0
    stroke(PI*i/30,quarter?.553:major?.58:.608,
      quarter?.146:major?.097:.043,quarter?.068:major?.046:.014,.126,major?ink:0x328abd)
  }
  // The short sword and the narrow red needle overlap at twelve.
  const sword=new T.Shape()
  sword.moveTo(-.04,-.156)
  for(const [x,y] of [[-.088,.245],[0,.409],[.088,.245],[.04,-.156],[0,-.20]])sword.lineTo(x,y)
  sword.closePath()
  part(new T.ExtrudeGeometry(sword,{depth:.014,bevelEnabled:false}).translate(0,0,.145),ink)
  stroke(0,.187,.61,.039,.174,0xf53541)
  coin(.096,.03,.184,0xffbc28)
  part(new T.SphereGeometry(.049,14,10).translate(0,0,.206),0xd11e43,true)
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,fog:false}))
}

export function makeSeal(scene,radial){
  const root=new T.Group()
  scene.add(root)
  const face=pocketWatch()
  const halo=new T.Sprite(new T.SpriteMaterial({
    map:radial([[0,'#76edff00'],[.56,'#5fe9ff66'],[.68,'#edffff'],[.74,'#70ffffcd'],[1,'#29bbff00']]),
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false
  }))
  const gems=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({fog:false}),8)
  gems.frustumCulled=false
  gems.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const diamond=new T.Object3D()
  for(let i=0;i<gems.count;i++){
    gems.setColorAt(i,new T.Color(i%2?0x4effff:0xffdd66).multiplyScalar(2.15))
  }
  root.add(face,halo,gems)
  function update(time,reduce,charge=0){
    const t=reduce?0:time, power=T.MathUtils.clamp(charge,0,1)
    const wave=reduce?0:sin(t*4.8)
    face.position.y=reduce?0:.057*sin(t*3)
    face.rotation.set(-.16,.19*sin(t*2.8),.048*sin(t*2.4))
    halo.position.set(0,face.position.y,-.038)
    halo.scale.setScalar(2.22+.066*wave)
    halo.material.opacity=.62+.10*wave+.28*power
    for(let i=0;i<gems.count;i++){
      const a=i*PI/4+PI/8+t*.67
      const r=.939+.046*sin(i+3.1*t)
      const k=(.072+.035*cos(i*3+t*4.1))*(1+.29*power)
      diamond.position.set(r*cos(a),r*sin(a)+face.position.y,.164*sin(a*2))
      diamond.rotation.set(.16*sin(t+i),t*3+i,.2*cos(a))
      diamond.scale.set(k*.54,k,k*.54)
      diamond.updateMatrix()
      gems.setMatrixAt(i,diamond.matrix)
    }
    gems.instanceMatrix.needsUpdate=true
  }
  update(0,false)
  return {root,update}
}
