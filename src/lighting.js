import * as T from 'three'
import {finishes} from './surfaces.js'

export function lighting(renderer,scene,low,radial){
  const sun=new T.DirectionalLight(0xffe6c6,2.52)
  const rim=new T.DirectionalLight(0xffce81,3.8)
  const hemi=new T.HemisphereLight(0xdce9ff,0x829aff,1.52)
  const bounce=new T.DirectionalLight(0x75bfff,1.44)
  sun.target.position.set(0,0,-3.3)
  sun.position.set(-5.4,10,1.22)
  rim.position.set(3.2,3.8,-5.7)
  bounce.position.set(4,1.45,3)
  scene.add(sun,sun.target,rim,hemi,bounce)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(low?512:1024)
  Object.assign(sun.shadow.camera,{top:8,bottom:-8,left:-8,right:8,near:.6,far:26})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00043
  sun.shadow.normalBias=.018
  sun.shadow.radius=low?1.24:2.55
  const roadShadow=new T.Mesh(new T.PlaneGeometry(8.76,25).rotateX(-Math.PI/2),
    new T.ShadowMaterial({opacity:.38,color:0x142371,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.7}))
  roadShadow.position.set(0,.009,-6.5)
  roadShadow.receiveShadow=true
  scene.add(roadShadow)
  const lampZ={value:0},night={value:0}
  const installed=new WeakSet(), install=finishes()
  function prepare(root){
    root.traverse(obj=>{
      if(!obj.isMesh)return
      const m=obj.material
      if(!(m.isMeshPhongMaterial||m.isMeshLambertMaterial))return
      // Non-character pieces (e.g. the gift bow) keep the street finish.
      if(!obj.geometry.attributes.surface){
        obj.geometry.setAttribute('surface',new T.Uint8BufferAttribute(new Uint8Array(obj.geometry.attributes.position.count),1))
      }
      obj.castShadow=true
      obj.receiveShadow=true
      if(installed.has(m))return
      installed.add(m)
      const original=m.onBeforeCompile
      m.onBeforeCompile=function(shader,renderer){
        original.call(this,shader,renderer)
        install(shader)
        shader.uniforms.lampZ=lampZ
        shader.uniforms.night=night
        shader.vertexShader='varying vec3 streetCoord;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`
            #include <project_vertex>
            streetCoord=(modelMatrix*vec4(transformed,1.)).xyz;
          `)
        shader.fragmentShader='varying vec3 streetCoord; uniform float lampZ,night;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
            vec3 worldN=normalize(normal*mat3(viewMatrix));
            vec3 eye=normalize(cameraPosition-streetCoord);
            float fresnel=1.-clamp(dot(eye,worldN),0.,1.);
            float edge=fresnel*fresnel;
            vec3 direction=vec3(4.94,4.15,mod(lampZ-streetCoord.z+8.,16.)-8.);
            vec3 la=direction-vec3(streetCoord.xy,0.);
            vec3 lb=la-vec3(9.88,0.,0.);
            float lightA=max(dot(worldN,normalize(la)),0.)/(1.+dot(la,la)*.21);
            float lightB=max(dot(worldN,normalize(lb)),0.)/(1.+dot(lb,lb)*.21);
            vec3 amber=vec3(1.,.54,.18);
            vec3 local=amber*(lightA+lightB);
            vec3 edgeTone=mix(vec3(.096,.49,1.),vec3(1.,.58,.22),smoothstep(-.24,.36,worldN.x+.29*worldN.y));
            float vignette=1.-.52*smoothstep(8.,22.,-streetCoord.z);
            outgoingLight+=diffuseColor.rgb*local*(1.4+.42*night);
            if(finishID>0.){
              outgoingLight=finishSurface(outgoingLight,diffuseColor.rgb,worldN,eye,fresnel,edgeTone*vignette,local);
            }else{
              outgoingLight+=edge*(edgeTone*.34+local*1.29)*vignette;
              outgoingLight+=.125*vec3(.69,.85,1.)*pow(max(0.,dot(worldN,normalize(vec3(-.57,.66,.42)+eye))),38.);
            }
            // Subpixel glints must stay finite before the half-float
            // resolve. A single invalid texel would spread through bloom.
            if(any(isnan(outgoingLight))||any(isinf(outgoingLight)))outgoingLight=diffuseColor.rgb;
            outgoingLight=clamp(outgoingLight,vec3(0.),vec3(16.));
            outgoingLight*=.73+.27*smoothstep(0.,.42,streetCoord.y);
            #include <opaque_fragment>
          `)
      }
    })
  }
  const beamMap=radial([[0,'#fff'],[.16,'#fff6decd'],[.39,'#fffae767'],[.8,'#fffff014'],[1,'#ffffff00']])
  function beam(robot){
    const glow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
      map:beamMap,color:robot?0x65eaff:0xffb64c,transparent:true,opacity:.68,blending:T.AdditiveBlending,depthWrite:false}))
    glow.scale.set(robot?1.5:2.36,1,robot?1.68:4.7)
    scene.add(glow)
    return glow
  }
  function update(d,time,runner){
    lampZ.value=d+2.86
    night.value=T.MathUtils.smoothstep(d,50,495)
    const exposure=.5+.5*Math.cos(lampZ.value*Math.PI/8)
    sun.intensity=2.26+exposure*.38-.31*night.value
    rim.intensity=3.78+exposure*.67
    hemi.intensity=1.57-.29*night.value
    bounce.intensity=1.35+.14*night.value
  }
  return {prepare,update,beam}
}
