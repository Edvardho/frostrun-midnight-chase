import * as T from 'three'

// Tileable snow grain with separate channels for clumps, specular breakup
// and ice crystals. Mipmapping avoids scintillation in the distance.
function frost(){
  const n=512,values=new Uint8Array(n*n*4)
  const field=new Float32Array(n*n)
  let seed=2487
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let f=4,amp=55;f<=512;f*=2,amp*=.74){
    const knots=Float32Array.from({length:f*f},()=>rand()*2-1)
    for(let y=0;y<n;y++){
      const row=y*f/n, j=row|0, j2=(j+1)%f
      const v=(row-j)**2*(3-2*(row-j))
      for(let x=0;x<n;x++){
        const col=x*f/n,i=col|0,i2=(i+1)%f
        const u=(col-i)**2*(3-2*(col-i))
        field[y*n+x]+=amp*((knots[j*f+i]*(1-u)+knots[j*f+i2]*u)*(1-v)
                         +(knots[j2*f+i]*(1-u)+knots[j2*f+i2]*u)*v)
      }
    }
  }
  for(let i=0;i<field.length;i++){
    values[i*4]=Math.min(255,Math.max(0,128+field[i]))
    values[i*4+1]=rand()*255
    values[i*4+2]=rand()>.976?255:0
    values[i*4+3]=255
  }
  const map=new T.DataTexture(values,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function snowRoad(dusk,travel,fog,midnightAge={value:-1}){
  const material=new T.ShaderMaterial({
    uniforms:{forkRoad:{value:new T.Vector3(-1,0,0)},grain:{value:frost()},districtFloor:{value:new T.Vector3()},goldPath:{value:new T.Vector2()},dusk,travel,midnightAge,mist:{value:fog}},
    vertexShader:`
      varying vec3 p;
      varying vec2 strip;
      uniform vec3 forkRoad;
      void main(){
        strip=forkRoad.x>0.?uv:vec2(position.x,4.41);
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec2 strip;
      uniform vec3 forkRoad;
      uniform sampler2D grain;
      uniform float dusk,travel,midnightAge;
      uniform vec3 mist,districtFloor;
      uniform vec2 goldPath;
      float sq(float x){return x*x;}
      void main(){
        float s=travel-p.z-forkRoad.y;
        float centerOffset=(forkRoad.x-2.)*2.65*(1.-smoothstep(0.,3.2,s));
        vec2 st=vec2(strip.x+(forkRoad.x>0.?centerOffset:0.),p.z-travel);
        if(forkRoad.x==0.&&s>0.)discard;
        vec3 a=texture2D(grain,st*vec2(.175,.112)).rgb;
        vec3 b=texture2D(grain,st*vec2(.69,.46)).rgb;
        float frost=a.r*.55+b.r*.28+a.g*.10+b.g*.07;
        float x=abs(st.x);
        float laneX=abs(mod(st.x+1.325,2.65)-1.325);
        float treads=abs(laneX-.758+.046*(a.r-.5));
        float rut=1.-smoothstep(.046,.17,treads);
        float tread=smoothstep(.03,.055,abs(mod(st.y+laneX*.18,.148)-.074));
        float ridge=smoothstep(.108,.158,treads)*(1.-smoothstep(.16,.263,treads));
        vec3 light=mix(vec3(.232,.40,.794),vec3(.076,.163,.455),dusk);
        float lumps=1.+(frost-.5)*.49;
        lumps+=.068*ridge-rut*(.097+.041*tread);
        lumps+=.2*smoothstep(.88,1.33,laneX);
        lumps+=.33*smoothstep(3.43,4.2,x+frost*.34);
        lumps*=1.-.54*smoothstep(3.92,4.38,x);
        vec3 col=light*lumps;
        float dz=mod(st.y-2.86+8.,16.)-8.;
        float lamp=1./(1.+.47*sq(x-4.94)+.36*sq(dz));
        col+=lamp*vec3(.85,.388,.092)*(.55+frost*.97);
        // Glancing warm light from lanterns and storefronts on compacted snow.
        vec2 mirror=st+(p.xz-cameraPosition.xz)*(4.15/cameraPosition.y);
        float lx=abs(mirror.x)-4.94+.49*(a.r-.5);
        float lz=mod(mirror.y-2.86+8.,16.)-8.;
        float reflection=1./(1.+sq(lx)*1.46+sq(lz)*.11);
        float glow=1./(1.+sq(x-4.8)*.89);
        col+=vec3(1.,.452,.17)*(reflection*.48+glow*.21)*(.27+b.r*.96)*(.42+a.g*1.27);
        col+=vec3(.7,.82,.96)*a.b*max(0.,b.g-.4)*.68;
        // Keep the material seams and the reflected lights fixed in the world.
        float edgeAA=clamp(fwidth(st.y)*.4,.007,.16);
        float location=districtFloor.x;
        float coverage=smoothstep(districtFloor.y-.65,districtFloor.y+.65,-st.y)
          *(1.-smoothstep(districtFloor.z-.9,districtFloor.z+.9,-st.y));
        if(forkRoad.x>0.)coverage=smoothstep(3.,16.,s);
        if(location>.5 && coverage>0.){
          vec3 floorCol;
          float strip=1.-smoothstep(.028,.052,abs(x-3.72));
          if(location<1.5){
            vec2 tile=vec2(st.x/1.325,st.y/1.45);
            vec2 edge=abs(fract(tile)-.5);
            float joint=smoothstep(.486-edgeAA,.486+edgeAA,max(edge.x,edge.y));
            float tint=mod(floor(tile.x)+floor(tile.y),2.);
            floorCol=mix(vec3(.245,.124,.295),vec3(.317,.18,.365),tint);
            floorCol*=.96+.12*a.r;
            floorCol+=vec3(.87,.462,.184)*(.31*joint+strip+.8*lamp);
            floorCol+=vec3(.15,.83,1.)*reflection*.63;
            floorCol+=vec3(1.,.26,.42)*glow*(.42+.37*cos(st.y*1.57));
          }else if(location<2.5){
            floorCol=col*vec3(1.16,.83,.97)+vec3(.102,.017,.024);
            floorCol+=vec3(1.,.49,.067)*(strip*.86+glow*.42*sq(cos(st.y*1.57)));
          }else{
            float panel=abs(mod(st.y,2.)-1.);
            float grate=(1.-smoothstep(.23,.27,panel))*(1.-smoothstep(.82,.88,laneX));
            float slit=smoothstep(.037,.069,abs(mod(st.x,.17)-.085));
            float black=smoothstep(.97-edgeAA,.97+edgeAA,panel);
            floorCol=vec3(.029,.119,.155)*(.73+.52*frost)*(1.-.52*black-.78*grate*slit);
            floorCol+=vec3(.013,.52,.56)*(glow*(.31+.4*sq(cos(st.y*.79)))+.6*lamp);
            floorCol+=vec3(.068,.75,.7)*reflection*(.39+.65*a.r);
            floorCol+=vec3(1.,.51,.026)*step(3.43,x)*step(x,3.83)*step(.5,fract(st.y+x*.72));
          }
          col=mix(col,floorCol,coverage);
        }
        if(goldPath.y>0.){
          float path=smoothstep(goldPath.x-1.,goldPath.x+1.,-st.y)*(1.-smoothstep(goldPath.y-1.,goldPath.y+1.,-st.y));
          float edge=abs(mod(st.y-.28*laneX,1.96)-.98);
          float seam=smoothstep(.907,.961,edge);
          float diamond=abs(mod(st.y,1.96)-.98)+1.44*abs(x-3.57);
          vec3 amber=vec3(1.,.51,.043);
          vec3 deck=mix(vec3(.32,.058,.17),vec3(.76,.241,.052),.13+.43*a.r+.33*glow);
          deck+=amber*(.35*seam+reflection+.54*glow+lamp+.19*ridge-.10*rut);
          deck+=vec3(1.56,1.,.24)*(1.-smoothstep(.043,.079,abs(x-3.87))+.97*(1.-smoothstep(.25,.36,diamond)));
          col=mix(col,deck,path);
        }
        // The dashes are stencilled into the snow and lightly worn away.
        float aa=min(fwidth(st.x),.088)+.008;
        float width=abs(x-1.325)+.044*(b.r-.5);
        float line=1.-smoothstep(.072-aa,.072+aa,width);
        line*=1.-smoothstep(.75,.83,abs(mod(st.y+1.6,3.2)-1.6));
        if(forkRoad.x>0.){
          // The centre mark of each departing lane becomes a three-lane
          // road as the snowbanks recede. Keep a distinct painted shoulder.
          line*=smoothstep(7.,13.,s);
          float fade=1.-smoothstep(11.,19.,s);
          float margin=strip.y-abs(strip.x);
          vec3 trim=forkRoad.x<1.5?vec3(1.,.026,.317):forkRoad.x<2.5?vec3(1.,.15,.027):vec3(.025,.93,1.);
          float edge=abs(margin-.182);
          col=mix(col,trim,(1.-smoothstep(.056,.102,edge))*fade*.91);
          col+=trim*(.194+.21*forkRoad.z)*fade*exp(-2.24*edge);
          float guide=s+abs(strip.x)*.71;
          float bar=abs(mod(guide+.875,2.55)-1.275);
          float mark=(1.-smoothstep(.218,.265,bar))*(1.-smoothstep(.721,.814,abs(strip.x)))*smoothstep(.2,.8,s)*(1.-smoothstep(8.,9.,s));
          col=mix(col,mix(trim,vec3(1.38,1.18,.44),forkRoad.z*.88),mark);
        }
        col=mix(col,vec3(.85,.96,1.1),line*(.36+.56*frost));
        if(midnightAge>1.3){
          // Reflections of the two festoons arrive from the back of the square.
          float phase=midnightAge-2.95-.099*p.z+.043*(x-3.);
          float wake=smoothstep(-.26,.12,phase);
          float warmth=.52+.48*exp(-3.*abs(phase));
          float lights=1./(1.+1.34*sq(x-2.95)+.095*sq(p.z+1.86));
          col+=wake*warmth*lights*(.24+.85*frost)*vec3(.82,.36,.065);
          col+=vec3(.01,.19,.3)*wake*(1.-smoothstep(0.,2.8,x))*.42;
        }
        col=mix(col,mist,smoothstep(8.,65.,cameraPosition.z-p.z));
        gl_FragColor=vec4(col,1.);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(8.82,112),material)
  mesh.rotation.x=-Math.PI/2
  mesh.position.z=-42
  return mesh
}

// Shoe contacts are sampled in world space after posing, not on a timer.
export function footsteps(scene,runner,fx,radial){
  const tex=document.createElement('canvas')
  tex.width=64;tex.height=128
  const g=tex.getContext('2d')
  g.fillStyle='#7798ee';g.shadowBlur=6;g.shadowColor='#355eac'
  g.beginPath();g.ellipse(32,44,26,37,0,0,Math.PI*2);g.fill()
  // Rounded heel, also on WebGL 2 browsers predating Canvas.roundRect.
  g.beginPath()
  g.moveTo(24,83)
  g.arcTo(53,83,53,119,13)
  g.arcTo(53,119,11,119,13)
  g.arcTo(11,119,11,83,13)
  g.arcTo(11,83,53,83,13)
  g.closePath()
  g.fill()
  g.fillStyle='#e7f3ff88'
  for(let j=25;j<115;j+=12)g.fillRect(15,j,34,4)
  const map=new T.CanvasTexture(tex)
  map.colorSpace=T.SRGBColorSpace
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const prints=new T.InstancedMesh(plane,new T.MeshBasicMaterial({map,transparent:true,opacity:.38,depthWrite:false,premultipliedAlpha:true,blending:T.MultiplyBlending}),14)
  const spots=new T.InstancedMesh(plane,new T.MeshBasicMaterial({map:radial([[0,'#13134fff'],[.55,'#1c255689'],[1,'#19378100']]),transparent:true,opacity:.88,depthWrite:false}),2)
  // Connect successive boot positions on ice. Segments move with the road,
  // so the slide stays behind when the player steers out of the skid.
  const cuts=new T.InstancedMesh(plane,new T.MeshBasicMaterial({
    map:radial([[0,'#ffffff'],[.47,'#d7fbffeb'],[1,'#73deff00']]),
    transparent:true,depthWrite:false,opacity:.83
  }),80)
  prints.frustumCulled=spots.frustumCulled=cuts.frustumCulled=false
  scene.add(prints,spots,cuts)
  const obj=new T.Object3D(),p=new T.Vector3(),heel=new T.Vector3()
  const tracks=[],scrapes=[],previous=[null,null]
  const grounded=[false,false]
  function reset(){
    tracks.length=scrapes.length=0
    previous.fill(null)
    grounded.fill(false)
  }
  function tick(r,x,ds,run,skidding){
    for(const segment of scrapes)segment.z+=ds
    while(scrapes.length&&scrapes[0].z>4.7)scrapes.shift()
    for(const mark of tracks)mark.z+=ds
    while(tracks.length && (tracks[0].z>5 || tracks.length>10))tracks.shift()
    let shadows=0
    for(let i=0;i<2;i++){
      const foot=runner.feet[i]
      foot.localToWorld(p.set(0,-.165,-.19))
      foot.localToWorld(heel.set(0,-.165,.089))
      const weight=runner.contacts[i]
      const y=Math.min(p.y,heel.y)
      const yaw=Math.atan2(heel.x-p.x,heel.z-p.z)
      const center=p.lerp(heel,.53)
      if(y<.36){
        obj.position.set(center.x,.037,center.z)
        obj.rotation.set(0,yaw,0)
        const s=1-T.MathUtils.smoothstep(y,0,.36)
        obj.scale.set(.55*s,1,.78*s)
        obj.updateMatrix()
        spots.setMatrixAt(shadows++,obj.matrix)
      }
      if(ds>0){
        if(skidding&&y<.12&&r.y<.03){
          const last=previous[i]
          if(last){
            const dx=center.x-last.x,dz=last.z+r.d-last.d-center.z
            if(r.d-last.d>=.14){
              scrapes.push({x:(center.x+last.x)*.5,z:center.z+dz*.5,
                yaw:Math.atan2(-dx,dz),length:Math.hypot(dx,dz)})
              previous[i]=null
              if(r.d-last.d>.38||scrapes.length%3===0)fx.burst(heel.x,.085,heel.z,'snow',2)
            }
          }
          if(!previous[i])previous[i]={x:center.x,z:center.z,d:r.d}
        }else previous[i]=null
      }
      if(run&&weight>.32 && !grounded[i] && r.y<.03){
        grounded[i]=true
        tracks.push({x:center.x,z:center.z,yaw})
        fx.burst(heel.x,.059,heel.z,'snow',8)
      }
      if(weight<.13||r.y>.08)grounded[i]=false
    }
    cuts.visible=scrapes.length>0
    if(cuts.visible){
      cuts.count=Math.min(scrapes.length,cuts.instanceMatrix.count)
      for(let i=0;i<cuts.count;i++){
        const s=scrapes[i]
        obj.position.set(s.x,.092,s.z)
        obj.rotation.set(0,s.yaw,0)
        obj.scale.set(.088,1,s.length*1.72)
        obj.updateMatrix()
        cuts.setMatrixAt(i,obj.matrix)
      }
      cuts.instanceMatrix.needsUpdate=true
    }
    spots.count=shadows
    spots.instanceMatrix.needsUpdate=true
    prints.material.color.setHex([0xffffff,0x53ffc1,0x8be4ff,0xffbd70,0x9ea5ff,0xffda28][r.look||0])
    prints.material.opacity=r.look?.66:.38
    prints.count=tracks.length
    for(let i=0;i<tracks.length;i++){
      const mark=tracks[i]
      obj.position.set(mark.x,.014,mark.z)
      obj.rotation.set(0,mark.yaw,0)
      obj.scale.set(.325,1,.55)
      obj.updateMatrix()
      prints.setMatrixAt(i,obj.matrix)
    }
    prints.instanceMatrix.needsUpdate=true
  }
  return {reset,tick}
}
