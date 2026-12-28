import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {PI,sin,cos}=Math
const {smoothstep,clamp}=T.MathUtils
const red=0xe41736, wine=0x8e1335, gold=0xffac20, lemon=0xffe274
const petrol=0x125066, ink=0x12213c, chrome=0xb7dcff, snow=0xfff9df

// Draw the expression directly on curved glass. Distances are in local
// model units, with the transition at each edge scaled to the screen pixel.
function display(){
  const uniforms={eyes:{value:new T.Vector4()},mood:{value:new T.Vector4()}}
  const panel=new T.Mesh(new T.SphereGeometry(1,38,24).scale(1.05,.648,.55),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:`
        varying vec2 coord;
        varying vec3 norm,eye;
        void main(){
          coord=position.xy;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          norm=normalMatrix*normal;
          eye=-mv.xyz;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying vec3 norm,eye;
        uniform vec4 eyes,mood;
        float paint(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
        float stroke(vec2 p,vec2 a,vec2 b){
          vec2 ab=b-a;
          return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
        }
        void main(){
          float aa=clamp(.65*length(fwidth(coord)),.002,.073);
          float shock=mood.x,attack=mood.y,down=mood.z,angry=mood.w;
          vec3 n=normalize(norm),v=normalize(eye);
          float rim=1.-clamp(dot(n,v),0.,1.);
          vec3 refl=reflect(-v,n);
          vec3 col=mix(vec3(.002,.003,.018),vec3(.014,.032,.099),smoothstep(.0,.54,coord.y));
          col+=vec3(.14,.41,.69)*rim*rim;
          float streak=abs(refl.y-.57+.25*refl.x);
          col+=vec3(.073,.159,.26)*(1.-smoothstep(.0,.087,streak));
          col+=vec3(.43,.58,.67)*pow(max(0.,dot(refl,normalize(vec3(-.72,.79,.12)))),75.);

          float focus=eyes.w;
          vec2 p=coord-vec2(eyes.x*.038,.061-.03*focus);
          float side=sign(p.x);
          p.x=abs(p.x)-.387;
          float crook=.38+.1*angry+.11*attack+.17*focus;
          float aperture=1.-eyes.y*.91;
          float line=crook*p.x+.074+shock*.31;
          float iris=max(length(vec2(p.x,p.y*1.22/aperture))-.238,p.y-line);
          float brow=stroke(p,vec2(-.245,.074-crook*.245),vec2(.274,.074+crook*.274));
          float crossMark=min(stroke(p,vec2(-.15,-.14),vec2(.15,.16)),
                              stroke(p,vec2(.15,-.14),vec2(-.15,.16)))-.061;
          vec3 lamp=mix(vec3(2.6,.64,.018),vec3(3.1,.12,.014),.54*angry+.46*attack);
          vec3 light=mix(lamp,vec3(.22,2.4,3.8),shock);
          vec2 pupil=(p-vec2(side*eyes.x*.075-.061*(1.-shock),-(.046+.041*focus)*aperture))*vec2(1.,1./aperture);
          float dark=paint(length(pupil)-(.102-shock*.047-.037*focus),aa);
          float glint=paint(length(pupil-vec2(-.043*side,.043))-.035,aa);
          vec3 irisCol=mix(light,vec3(3.,2.05,.56),.62)*(1.-dark)+glint*vec3(2.4);
          col=mix(col,irisCol,paint(iris,aa)*(1.-down));
          col+=.24*light*exp(-19.*abs(iris))*(1.-down);
          col+=vec3(2.8,.11,.014)*paint(brow-.053,aa)*(1.-shock)*(1.-down);
          col+=vec3(.36,2.1,3.7)*paint(crossMark,aa)*down;

          // A crooked toothy grin opens into a small ring on impact.
          float x=coord.x;
          float width=.373+.046*eyes.z+.06*focus;
          float y=coord.y+.287-.54*x*x-.115*x+.025*eyes.z;
          float edge=clamp(1.-x*x/(width*width),0.,1.);
          float smile=max(abs(x)-width,max(y-.025,-y-.023-(.082+.063*eyes.z)*edge));
          float gap=abs(fract(x*8.4)-.5);
          float teeth=1.-.67*smoothstep(.376,.5,gap)*(1.-smoothstep(.016,.047,aa));
          float gasp=abs(length((coord+vec2(.0,.30))*vec2(1.,.86))-.104)-.033;
          float dazed=abs(coord.y+.287-.04*sin(32.*x))-.033;
          float mouth=mix(paint(smile,aa)*teeth,paint(gasp,aa),shock);
          mouth=mix(mouth,paint(max(dazed,abs(x)-.29),aa),down);
          col+=mix(vec3(1.63,.69,.1),vec3(.21,1.56,2.72),max(shock,down))*mouth;
          col+=vec3(.38,.049,.001)*exp(-23.*abs(smile))*(1.-shock)*(1.-down);
          gl_FragColor=vec4(col,1.);
        }`
    }))
  panel.name='Хватун • визор'
  panel.position.z=.427
  return panel
}

// Batched rigid joints. All painted surfaces, including the independent
// claws and the contents of the sack, share one draw and one shadow pass.
function chassis(root){
  const bones=[],pos=[],normals=[],uv=[],faces=[],rgb=[],surface=[],ids=[],weights=[]
  function joint(parent,x,y,z){
    const b=new T.Bone()
    b.position.set(x,y,z)
    parent.add(b)
    b.userData.index=bones.length
    bones.push(b)
    return b
  }
  const up=new T.Vector3(0,1,0),point=new T.Vector3(),normal=new T.Vector3()
  function part(parent,g,tint,x,y,z,finish=12){
    parent.updateWorldMatrix(true,false)
    const matrix=parent.matrixWorld
    const basis=new T.Matrix3().getNormalMatrix(matrix)
    const color=new T.Color(tint)
    const attr=g.attributes,offset=pos.length/3
    for(let i=0;i<attr.position.count;i++){
      point.fromBufferAttribute(attr.position,i)
      point.set(point.x+x,point.y+y,point.z+z).applyMatrix4(matrix)
      normal.fromBufferAttribute(attr.normal,i).applyNormalMatrix(basis)
      pos.push(point.x,point.y,point.z)
      normals.push(normal.x,normal.y,normal.z)
      uv.push(attr.uv.getX(i),attr.uv.getY(i))
      const k=.86+.14*normal.y
      rgb.push(color.r*k,color.g*k,color.b*k)
      surface.push(finish)
      ids.push(parent.userData.index,0,0,0)
      weights.push(1,0,0,0)
    }
    const idx=g.index
    for(let i=0;i<(idx?idx.count:attr.position.count);i++)faces.push(offset+(idx?idx.getX(i):i))
  }
  function orb(p,t,x,y,z,w,h,d,n=16,f){
    part(p,new T.SphereGeometry(1,n,Math.ceil(n*.64)).scale(w,h,d),t,x,y,z,f)
  }
  function box(p,t,x,y,z,w,h,d,r,rot=0,f){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    part(p,g.rotateZ(rot),t,x,y,z,f)
  }
  function shaft(p,t,a,b,r,end=r,n=16,f=8){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a))
    const g=new T.CylinderGeometry(end,r,axis.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
    part(p,g,t,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,f)
  }
  function bake(){
    root.updateMatrixWorld(true)
    const g=new T.BufferGeometry()
    for(const [name,data,size] of [['position',pos,3],['normal',normals,3],['color',rgb,3],
      ['uv',uv,2],['surface',surface,1],['skinWeight',weights,4]]){
      g.setAttribute(name,new T.Float32BufferAttribute(data,size))
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
    g.setIndex(faces)
    const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x51526b,shininess:39})
    const mesh=new T.SkinnedMesh(g,m)
    mesh.bind(new T.Skeleton(bones))
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),3.4)
    root.add(mesh)
    return m
  }
  return {joint,orb,box,shaft,part,bake}
}

function engine(){
  // Rounded exhaust with a pale centre and an additive feathered edge.
  const mesh=new T.Mesh(new T.SphereGeometry(1,14,10),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{power:{value:0}},
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        vec3 p=position;
        p.xz*=.8+.35*p.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 local;
      uniform float power;
      void main(){
        float flare=max(0.,local.z);
        vec3 jet=mix(vec3(.021,.67,2.56),vec3(2.54,.22,.02),power);
        jet=mix(jet,vec3(2.6,3.,3.2),smoothstep(.78,.97,flare));
        gl_FragColor=vec4(jet,flare*flare*smoothstep(-1.,.33,local.y));
      }`
  }))
  return mesh
}

export function makeVillain(){
  const root=new T.Group()
  root.name='Хватун'
  const {joint,orb,box,shaft,part,bake}=chassis(root)
  const body=joint(root,0,0,0)
  const panel=display()
  body.add(panel)
  // Ceramic armour, bezel and rubber seal around the black display.
  orb(body,wine,0,0,-.12,1.24,.864,.82,32)
  orb(body,red,0,0,.026,1.244,.862,.766,36)
  orb(body,petrol,0,0,.215,1.152,.746,.625,34)
  orb(body,gold,0,0,.284,1.113,.701,.61,34,8)
  orb(body,ink,0,0,.346,1.086,.673,.586,34)
  box(body,ink,0,-.745,.165,.93,.295,.547,.117)
  for(let i=-2;i<=2;i++)box(body,gold,i*.135,-.795,.434,.071,.104,.045,.02)
  const loot=joint(body,0,.48,-.41)
  orb(loot,wine,0,-.119,-.24,1.33,.68,.682,26,4)
  // Three parcels with raised lids, crossing ribbons and arched bows.
  const parcels=[]
  for(const s of [-1,1,0]){
    const gift=joint(loot,s*.9,s?.27:.45,s?-.114:0)
    gift.rotation.set(.03,-s*.29,-s*.31)
    parcels.push({gift,s})
    const wrap=s<0?0x00b8bc:s>0?0x7d35ed:0xff9f14
    const ribbon=s<0?lemon:s>0?snow:red
    const w=s?.59:.77,h=s?.645:.547
    box(gift,wrap,0,0,0,w,h,w*.78,.038)
    box(gift,wrap,0,h*.4,0,w+.047,h*.235,w*.78+.057,.029)
    box(gift,ribbon,0,0,0,w*.21,h+.03,w*.78+.07,.014)
    box(gift,ribbon,0,.5*h,0,w+.054,.041,w*.148,.012)
    for(const q of [-1,1]){
      const bow=new T.TorusGeometry(.093,.028,6,16).scale(1.25,.625,1).rotateZ(q*.465)
      part(gift,bow,ribbon,q*.109,h*.5+.083,0)
    }
    orb(gift,ribbon,0,h*.5+.062,.018,.062,.052,.065,10)
  }
  const arms=[],tips=[]
  for(const s of [-1,1]){
    const x=s*.743
    // Twin flared turbine housings with warm metallic lips.
    const cap=(t,y,r,b,rb)=>shaft(body,t,[x,y,-.149],[x,b,-.149],r,rb,22)
    cap(ink,-.416,.31,-.814,.25)
    cap(petrol,-.63,.297,-.819,.309)
    cap(gold,-.794,.32,-.87,.32)
    cap(ink,-.871,.266,-.912,.272)
    cap(chrome,-.915,.225,-.93,.222)
    const flame=engine()
    flame.position.set(x,-.997,-.149)
    body.add(flame)
    // Articulated hydraulic arms ending in two steel pincers each.
    const arm=joint(body,s*1.047,.042,.016)
    orb(arm,ink,s*.091,0,0,.286,.275,.298)
    shaft(arm,chrome,[s*.083,0,0],[s*.46,-.156,.22],.131,.134)
    shaft(arm,gold,[s*.18,-.034,.05],[s*.256,-.064,.097],.171,.172)
    orb(arm,petrol,s*.395,-.138,.19,.218,.221,.209)
    const wrist=joint(arm,s*.477,-.182,.323)
    // Follow the wrist, not the hull, when the pincers grab the road.
    const tip=new T.Object3D()
    tip.position.set(s*.086,-.767,.51)
    wrist.add(tip)
    tips.push(tip)
    shaft(wrist,ink,[0,0,-.12],[s*.09,-.176,.246],.181,.225)
    shaft(wrist,gold,[s*.04,-.076,.09],[s*.065,-.127,.159],.244,.247)
    orb(wrist,red,s*.086,-.191,.278,.344,.302,.31,22)
    shaft(wrist,ink,[s*.086,-.17,.529],[s*.086,-.17,.589],.159,.163,20)
    shaft(wrist,gold,[s*.086,-.17,.588],[s*.086,-.17,.616],.131,.128,20)
    shaft(wrist,petrol,[s*.086,-.17,.615],[s*.086,-.17,.636],.082,.071,8)
    const claws=[]
    for(const q of [-1,1]){
      const finger=joint(wrist,s*.086+q*.17,-.364,.315)
      claws.push({finger,q})
      orb(finger,ink,0,0,0,.12,.128,.145,12)
      shaft(finger,gold,[0,0,.082],[0,0,.148],.066,.066,10)
      box(finger,chrome,q*.082,-.151,.06,.182,.399,.23,.06,q*.473,8)
      box(finger,petrol,q*.08,-.151,.154,.197,.104,.073,.018,q*.473)
      shaft(finger,chrome,[q*.151,-.269,.066],[q*.049,-.475,.147],.122,.086)
      shaft(finger,lemon,[q*.05,-.474,.147],[-q*.115,-.492,.176],.089,.008)
    }
    arms.push({s,arm,wrist,claws,flame})
  }
  const shell=bake()
  const {eyes,mood}=panel.material.uniforms
  function pose(time,{round=0,hit=0,charge=0,defeat=0,look=0,reduce=false,panic=false,cast}={}){
    const idle=reduce?0:1, shock=clamp(hit,0,1),down=smoothstep(defeat,.05,.6)
    const attack=charge*(1-shock)*(1-down)
    const twitch=idle*shock*sin(35*time)
    const blink=smoothstep(cos(time*2.452),.989,1)*(1-shock)
    const target=clamp(look,-1,1)
    eyes.value.set(target,blink,.54+.35*sin(time*4.74)+.11*sin(time*8),0)
    mood.value.set(shock,attack,down,round===2?1:0)
    body.rotation.y=target*.107+.034*twitch
    body.rotation.x=-.14*shock+.093*attack+.19*down
    body.rotation.z=.046*twitch
    loot.rotation.z=-.106*twitch+.038*idle*sin(time*3)
    if(cast){
      const {strength,wind,slam,haul,bank,turn}=cast
      eyes.value.x=target*(1-strength)+.72*bank
      eyes.value.y=blink*(1-strength)+.37*wind
      eyes.value.z=eyes.value.z*(1-strength)+.13*wind+1.4*slam+1.15*haul
      eyes.value.w=strength
      body.rotation.y+=.21*bank
      body.rotation.x+=.22*slam-.23*wind-.22*haul
      body.rotation.z+=.46*bank
      loot.rotation.z-=.21*turn
    }
    shell.emissive.setRGB(.35*shock,.56*shock,.72*shock)
    for(const {gift,s} of parcels){
      gift.position.y=(s?.27:.45)+idle*(.028*sin(3.7*time+s*1.6)+shock*.15)
      if(cast)gift.position.y+=(.11+.045*s)*cast.slam
      gift.rotation.z=-s*.31+idle*.056*sin(time*3.1+s)
    }
    for(const {s,arm,wrist,claws,flame} of arms){
      const wave=idle*sin(3.6*time+s)
      arm.rotation.z=s*(.086*wave+.34*shock+attack*.29-down*.58)
      arm.rotation.x=.066*wave+.415*attack+.17*shock
      wrist.rotation.z=s*(.12+.099*wave-.31*attack-.24*down)
      wrist.rotation.x=0
      if(panic){
        arm.rotation.z=-s*.78
        wrist.rotation.y=-s*.67
        wrist.rotation.x=-.24+idle*.64*sin(21*time+s)
      }else wrist.rotation.y=-s*.089
      if(cast){
        const {wind,slam,lift,turn,grip}=cast
        arm.rotation.z+=s*(1.02*lift+.57*slam)+.43*turn
        arm.rotation.x-=.62*wind+.51*grip
        wrist.rotation.z+=s*(.24*wind+.55*grip)-.24*turn
        wrist.rotation.x=-.39*grip
      }
      for(const {finger,q} of claws){
        finger.rotation.z=q*(.104+.119*wave+.28*attack+.16*shock-.19*down)
        if(cast)finger.rotation.z+=q*(.24*cast.wind-.46*cast.grip)
      }
      const length=(.375+.042*idle*sin(29*time+s)+attack*.219)*(1-.67*down)
      flame.scale.set(.323,length,.322)
      flame.position.y=-.902-length*.408
      flame.material.uniforms.power.value=attack
    }
  }
  pose(0)
  return {root,pose,body,tips}
}
