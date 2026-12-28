// Input replay for a clean run on course 000042 in a test preview.
export function driveCourse(){
  document.querySelector('#action').click()
  const r=probe.race
  const press=code=>document.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}))
  let i=0,jumped=false
  window.goTo=target=>{
    for(let j=0;j<32000&&probe.mode==='run'&&r.d<target;j++){
      const row=r.path[i]
      if(row){
        const lane=row.fork?row.fork-2:row.lane,gap=row.at-r.d
        if(gap<=10&&lane!==r.lane)press((lane>r.lane)!==(!r.calm&&r.d>899&&r.d<1067)?'ArrowRight':'ArrowLeft')
        if(!jumped&&row.jump&&gap/r.speed<=.44){press('ArrowUp');jumped=true}
        if(gap<=0){i++;jumped=false}
      }
      if(target-r.d>5)r.tick(.01)
      else probe.frame(probe.last+1000/30)
    }
    const {triangles,calls}=probe.info.render
    const gl=document.querySelector('#view').getContext('webgl2')
    return {at:target,d:r.d,lives:r.lives,score:r.score,mode:probe.mode,triangles,calls,meshes:probe.info.memory.geometries,gl:gl.getError()}
  }
}
