import * as T from 'three'

// One small tile stores four independent detail maps. Filtering the fibres
// with mipmaps is important when a face shrinks to a few pixels in the race.
function makeSwatch(){
  const size=256, bytes=new Uint8Array(size*size*4)
  const {sin,cos,abs,PI,floor,sqrt,min,max}=Math
  let seed=741
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const strands=Array.from({length:size},()=>noise())
  const byte=v=>Math.round(min(1,max(0,v))*255)
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/size,v=j/size, tau=2*PI
    const fuzz=noise()
    // Paired overlapping loops of yarn, including the twist of the ply.
    const x=(u*12+.032*sin(v*6*tau)+.04*fuzz)%1
    const a=abs(x-floor(x)-.5)
    const b=v*12-.62*a+.028*sin(u*tau*5)+.043*noise()
    const y=b-floor(b)
    const fibre=(a-.103-.267*y)*4.65
    const loop=sqrt(max(0,1-fibre*fibre))
    const twist=sin((fibre*1.29+y*2.9)*tau)
    const yarn=loop*(.61+.28*sin(PI*y)+.092*twist-.113*fibre)
    bytes[k++]=byte(.075+yarn*.9+fuzz*.3)
    // Tumbled leather, technical micro-weave, and longitudinal hair.
    bytes[k++]=byte(.5+fuzz*.67+.11*sin((u*22+v*13)*tau+.71*cos(v*57*tau))+.08*cos((u*62-v*41)*tau))
    bytes[k++]=byte(.5+.18*sin(63*u*tau)+.139*cos(79*v*tau)+.1*sin((u+v)*24*tau)+fuzz*.38)
    const q=i+1.66*sin(v*tau)+.57*cos(v*3*tau+u*5*tau)
    const r=floor(q+size)
    const str=T.MathUtils.lerp(strands[r%size],strands[(r+1)%size],q+size-r)
    bytes[k++]=byte(.5+.69*str+.133*cos((q/size*24)*tau)+.096*sin(47*q*tau/size)+.083*fuzz)
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// IDs are per vertex so a whole articulated character can share batches.
// Position and normal are sampled before skinning. The weave follows the
// fabric through every turn and tilt, even on the courier's moving skeleton.
const varying=`
  varying vec3 basePoint,baseN;
  varying vec2 threadUV;
  #ifdef CURLS
    varying vec3 vComb;
  #endif
  flat varying float finishID;
`
const functions=`
  uniform sampler2D swatch;
  vec4 clothAt(vec3 p){
    vec3 n=baseN*baseN;
    n=n*n*n;
    n/=max(dot(n,vec3(1.)),.0001);
    return texture2D(swatch,p.zy)*n.x+texture2D(swatch,p.xz)*n.y+texture2D(swatch,p.xy)*n.z;
  }
  float shine(vec3 n,vec3 h,float s){
    return pow(max(0.,dot(n,normalize(h))),s);
  }
  // A glassy cornea over a ring of radial fibres. Use the projected
  // pixel footprint so the pupil and glints remain legible on approach.
  vec3 irisAt(vec2 xy,vec3 sclera){
    // Tiny triangles at the far LOD can extrapolate iris coordinates
    // well outside the cornea at the centre of an MSAA pixel.
    xy=clamp(xy,vec2(-4.),vec2(4.));
    float r=length(xy),pixel=clamp(fwidth(r)*.59,.012,.39);
    float ray=atan(xy.y,xy.x+.00001);
    float fibres=sin(39.*ray+4.*r)*sin(11.*ray+2.*r)+.52*cos(71.*ray);
    float grain=1.+.202*fibres*(1.-smoothstep(.028,.114,pixel));
    vec3 dye=finishID==10.?vec3(.008,.294,.40):vec3(.505,.126,.012);
    if(finishID==9.)dye*=vec3(.67,.62,.68);
    vec3 ring=mix(vec3(.026,.008,.012),dye*grain,smoothstep(-.39,.96,-xy.y));
    ring=mix(ring,vec3(.037,.009,.009),smoothstep(.86-pixel,1.-pixel,r));
    vec3 pupil=mix(vec3(.004,.002,.006),vec3(.018,.012,.023),smoothstep(.016,.68,xy.y));
    vec3 c=mix(pupil,ring,smoothstep(.632-pixel,.67+pixel,r));
    c*=1.-.36*smoothstep(.23,1.,xy.y);
    // Reflection from the snow, just inside the lower rim of the iris.
    c+=vec3(.072,.048,.042)*exp(-160.*(r-.84)*(r-.84))*smoothstep(.42,.85,-xy.y);
    c=mix(c,sclera,smoothstep(1.-pixel,1.+pixel,r));
    float catchlight=1.-smoothstep(.175-pixel,.175+pixel,length(xy-vec2(.337,.396)));
    float fleck=1.-smoothstep(.064-pixel,.07+pixel,length(xy+vec2(.395,.312)));
    return c+vec3(1.48,1.42,1.28)*(catchlight+.82*fleck);
  }
  // Fibres reflect in bands across the lock. The derivatives follow the
  // guide's U coordinate through both skeletal motion and the tip morphs.
  vec3 hairLight(vec3 p,vec3 lit,vec3 dye,vec3 n,vec3 eye,vec3 key,vec3 kick,vec3 edgeTone){
    #ifdef CURLS
    vec3 axis=vComb*inversesqrt(max(dot(vComb,vComb),1.e-12));
    #else
    vec3 dp=dFdx(p),dq=dFdy(p);
    vec2 u=dFdx(threadUV),v=dFdy(threadUV);
    vec3 axis=u.x*dq-v.x*dp;
    axis*=inversesqrt(max(dot(axis,axis),1.e-19));
    axis*=sign(u.x*v.y-v.x*u.y);
    #endif
    float h=threadUV.y;
    float noise=texture2D(swatch,threadUV*vec2(.94,.58)).a;
    float small=texture2D(swatch,threadUV*vec2(2.32,1.)+.084).a;
    float comb=cos(threadUV.x*32.1-1.6*h+sin(7.*h)*.31);
    float gloss=(noise-.5)*.51+(small-.5)*.29;
    vec3 T=normalize(axis+n*(.084+gloss*.43+.081*comb)+vec3(.00001));
    vec3 V=normalize(eye+key);
    float alignment=dot(T,V);
    float part=dot(T,normalize(eye+kick));
    float spec=exp(-19.*alignment*alignment);
    float silk=exp(-41.*(alignment-.22)*(alignment-.22));
    float warm=exp(-12.*part*part);
    float viewDot=clamp(dot(n,eye),0.,1.);
    float soft=pow(1.-viewDot,2.);
    float face=smoothstep(-.24,1.,dot(n,key));
    float rear=smoothstep(-.26,.94,dot(n,kick));
    float fibres=.92+.094*comb+gloss*1.05;
    vec3 chestnut=dye*vec3(1.09,.97,.94);
    vec3 base=mix(lit,chestnut*(.44+1.12*face+.5*rear),.68);
    vec3 sparkle=vec3(1.,.60,.35)*(.103*spec+.052*silk)*face;
    sparkle+=vec3(1.,.47,.17)*.13*warm*rear;
    sparkle*=.76+.24*smoothstep(.02,.3,h);
    vec3 fuzz=(edgeTone*.082+vec3(.205,.092,.032)*rear)*soft;
    // Winter light across lifted fibres, most visible around the silhouette.
    fuzz+=vec3(.052,.031,.027)*max(0.,dot(n,key))*sqrt(soft);
    return (base+sparkle)*fibres+fuzz*(.66+.78*noise);
  }
  vec3 finishSurface(vec3 lit,vec3 dye,vec3 n,vec3 eye,float f,vec3 edgeTone,vec3 local){
    vec3 key=normalize(vec3(-.57,.66,.68));
    vec3 kicker=normalize(vec3(.74,.52,-.43));
    vec3 amber=vec3(1.,.51,.19),sky=vec3(.39,.75,1.);
    vec3 rim=edgeTone*.34+local*1.29;
    float edge=f*f;
    float sun=dot(n,key);
    float back=max(0.,dot(n,kicker));
    vec3 satin=normalize(eye+key);
    // Warm skin bounce in occluded cheeks. Scatter at the terminator
    // instead of the plastic white rim used on helmets and boxes.
    if(finishID==1. || finishID==14.){
      float scatter=pow(max(0.,1.-abs(sun)),3.);
      float fill=smoothstep(-.46,1.,dot(n,normalize(vec3(-.72,.41,.69))));
      vec3 soft=dye*mix(vec3(.48,.28,.385),vec3(1.59,1.31,1.39),fill);
      lit=mix(lit,soft,.62);
      lit*=vec3(1.,.945,1.02);
      lit+=dye*vec3(.16,.024,.021)*(scatter+.48*back);
      lit+=vec3(.098,.064,.057)*shine(n,satin,26.);
      lit+=vec3(.22,.16,.13)*shine(n,satin,122.);
      lit+=edge*(mix(vec3(.30,.09,.05),rim,.68)+amber*back*.89);
      // Tint the soft underside of a cheek with reflected light and
      // retain the shadow of the chin against the scarf.
      lit*=.79+.21*smoothstep(-.91,.37,n.y);
      // A warm return from the scarf and reflected snow on downward planes.
      float lower=smoothstep(.04,.9,-n.y);
      lit+=lower*dye*vec3(.23,.054,.041);
      lit+=vec3(.055,.007,.006)*lower;
      lit+=dye*vec3(.17,.067,.033)*pow(max(0.,1.-abs(n.y)),3.)*max(-n.x,0.);
      lit+=vec3(.18,.087,.033)*pow(back,3.);
      float grain=clothAt(basePoint*4.3).g-.50;
      lit*=1.+grain*(.038+.48*(1.-smoothstep(.067,.22,dye.r)));
      lit*=vec3(1.,1.014,.953);
      if(finishID==14.){
        float stubble=1.-smoothstep(.104,.42,dye.r);
        vec2 st=threadUV*vec2(2.42,.77);
        st.x+=threadUV.x*.18*sin(threadUV.y*12.);
        float hints=texture2D(swatch,st).g;
        float whiskers=texture2D(swatch,st+vec2(.082*st.y,.088)).g;
        vec3 beard=lit*vec3(.76,.67,.67)+vec3(.018,.009,.006)*smoothstep(-.06,.92,sun);
        lit=mix(lit,beard*(.76+.22*hints+.19*whiskers+.17*grain),stubble);
      }
    }else if(finishID==13.){
      lit=hairLight(streetCoord,lit,dye,n,eye,key,kicker,edgeTone);
    }else if(finishID==2.){
      float strand=texture2D(swatch,threadUV*vec2(1.14,.6)).a;
      float band=shine(n,key+eye,13.)+.54*shine(n,kicker+eye,22.);
      lit*=vec3(1.18,1.,.89)*(.52+.92*strand);
      lit+=vec3(1.,.525,.265)*(.086*band+.035*back)*(.33+1.45*strand);
      lit+=edge*(rim*.36+amber*back*.47)*(.41+strand);
      lit+=vec3(.11,.046,.017)*shine(n,kicker+eye,33.)*strand;
    }else if(finishID==3.){
      float yarn=clothAt(basePoint*4.85).r;
      lit*=.31+1.021*yarn;
      lit+=dye*vec3(.32,.23,.175)*f;
      lit+=(rim*.87+sky*.066)*edge*(yarn+.46);
    }else if(finishID==4.){
      float weave=clothAt(basePoint*4.4).b;
      float glint=shine(n,satin,36.)+.75*shine(n,kicker+eye,19.);
      lit=lit*(.65+.46*weave)+(sky*.236+dye*.32)*glint*(.42+weave);
      lit+=(rim*.83+dye*.29)*edge;
    }else if(finishID==5.){
      float grain=clothAt(basePoint*6.4).g;
      lit*=.79+.33*grain;
      lit+=vec3(.085,.056,.037)*shine(n,satin,14.)*(.25+grain*1.5);
      lit+=rim*edge*.69;
    }else if(finishID==6.||(finishID>=9.&&finishID<=11.)){
      // Keep dark pupils and painted iris rings clear behind the cornea.
      vec3 reflected=reflect(-eye,n);
      lit=mix(lit,dye*vec3(1.24,1.10,1.05),.59);
      if(finishID>=9.)lit=irisAt(threadUV,lit);
      lit+=sky*.013*smoothstep(.35,.91,reflected.y)+rim*.14*edge;
      if(finishID>=9.){
        float falloff=smoothstep(.65,1.3,length(threadUV));
        lit*=mix(.85,1.,falloff);
      }
      lit+=vec3(.064,.061,.057)*shine(n,satin,245.);
    }else if(finishID==7.){
      float stray=clothAt(basePoint*4.1).g;
      lit=mix(lit,dye*vec3(1.1,.94,.88),.22)*(.79+.44*stray);
      lit+=f*(rim+vec3(.29,.25,.19))*(.2+1.4*stray);
    }else if(finishID==12.){
      // Narrow warm shopfronts and a long cool sky reflection in the helmet.
      vec3 direction=reflect(-eye,n);
      float gloss=shine(n,eye+key,84.);
      float band=1.-smoothstep(.002,.057,abs(direction.y-.19-.08*direction.x));
      float lamps=pow(abs(cos(direction.x*17.+direction.z*7.)),12.);
      lit*=.83+.18*smoothstep(-.29,.87,direction.y);
      lit+=sky*.107*smoothstep(.27,.42,direction.y);
      lit+=vec3(1.,.82,.48)*(gloss*.38+band*(.021+.152*lamps));
      lit+=rim*edge;
    }else if(finishID==8.){
      vec3 refl=reflect(-eye,n);
      vec3 horizon=mix(vec3(.2,.27,.54),vec3(1.4,1.1,.78),smoothstep(.04,.18,refl.y));
      horizon=mix(horizon,vec3(.34,.58,1.),smoothstep(.18,.67,refl.y));
      lit=mix(lit,dye*horizon,.42)+edge*rim+vec3(.84,.72,.44)*shine(n,satin,76.);
    }
    return lit;
  }
`
export function finishes(){
  const uniform={value:makeSwatch()}
  return function install(shader){
    shader.uniforms.swatch=uniform
    shader.vertexShader=varying+`
      attribute float surface;
      #ifdef CURLS
        attribute vec3 combAxis;
      #endif
    `+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        basePoint=position;
        baseN=normal;
        threadUV=uv;
        finishID=surface;
        #ifdef CURLS
          vComb=mat3(modelMatrix)*combAxis;
        #endif
        #ifdef USE_SKINNING
          if(surface==9. || surface==10.){
            // Vertically the eyelid shrinks by the determinant of its rigid
            // joint with one scaled axis. The neighbouring bone tracks gaze.
            float open=abs(determinant(mat3(skinMatrix)));
            vec3 delta=boneMatY[3].xyz-boneMatX[3].xyz;
            vec3 yAxis=normalize(mat3(skinMatrix)*vec3(0.,.981,-.194));
            vec2 shift=vec2(dot(delta,skinMatrix[0].xyz),dot(delta,yAxis))/1.11;
            threadUV=(uv*vec2(1.,open)-shift)/(surface==10.?.052:.046);
          }
        #endif
      `)
    shader.fragmentShader=varying+functions+shader.fragmentShader
  }
}
