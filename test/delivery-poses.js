// Run in a blank browser page so the real rig, canvas textures and instanced
// geometry can be checked without exposing renderer internals to the game.
import * as T from 'three'
import {makeObstacle,animateObstacle} from '../src/obstacles.js'
import {BAT_BEAT} from '../src/race.js'
import {moveDelivery,robotDisplay} from '../src/delivery-motion.js'
import {deliveryCargo} from '../src/delivery-cargo.js'

export function verify(){
  for(const kind of ['blue','yellow','robot']){
    const model=makeObstacle(kind)
    const display=kind==='robot'?robotDisplay(model):null
    const yaw=model.rotation.y, rig=model.userData.rig
    function normal(){
      model.position.set(0,0,-8)
      model.rotation.set(0,yaw,0,'XYZ')
      model.scale.setScalar(1)
      animateObstacle(model,1,2)
      display?.(null)
      const values=[]
      model.traverse(o=>{
        o.updateMatrix()
        values.push(o.visible,...o.matrix.elements)
      })
      return JSON.stringify(values)
    }
    const original=normal()
    for(const reduce of [false,true]){
      const group=new T.Group()
      const cargo=deliveryCargo(group,{prepare(){}},reduce,()=>null)
      for(const bat of [true,false])for(const dir of [-1,1]){
        const deliveryHit={bat,dir,time:2,travel:-1,z:bat?-3:-.9}
        const obstacle={lane:-dir,kind,deliveryHit}
        const check=(ok,msg)=>{if(!ok)throw Error([kind,bat,dir,reduce,msg].join(' '))}
        for(const age of [0,.16,.34,.65,.87,1.25]){
          const pose={age,bat,dir,reduce}
          cargo.begin()
          if(!display)cargo.show(model,obstacle,pose,yaw,1)
          cargo.end()
          const travel=moveDelivery(model,obstacle,pose,yaw,1)
          animateObstacle(model,2+age,travel,BAT_BEAT+age,pose)
          display?.(pose)
          let count=0
          for(const mesh of group.children)if(mesh.visible&&!mesh.material.transparent){
            count+=mesh.count
            check(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite),'invalid parcel')
          }
          if(!age||display)check(!count,'unexpected parcel')
          if(age===.34){
            if(display)check(!rig.eyes.visible&&rig.gasp.position.z>rig.smile.position.z,'robot face')
            else{
              check(count===(reduce?2:bat?6:4),'count '+count)
              check(rig.lid.rotation.x < -1,'closed backpack')
            }
          }
        }
        cargo.begin()
        cargo.end()
        check(group.children.every(mesh=>!mesh.visible),'stale cargo')
        check(normal()===original,'pose not reset')
      }
    }
  }
  return true
}
