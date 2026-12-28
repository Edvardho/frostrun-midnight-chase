import * as T from 'three'

export function createDistrict({Block,box,oval,pole,taper,cap,spire,basis,unit,axis}) {
  const {PI,sin,cos} = Math, TAU=2*PI
  const white=0xf5fbff, deep=0x142558, gold=0xffb226
  const green=0x087060, ruby=0xf51f3b, copper=0xd88533, pineDark=0x064c54
  const festive=[ruby,0xffcb2d,0x24bebb,0xdd1335,0xffc72b]
  const crystal=new T.SphereGeometry(1,8,4)
  const glassBall=new T.SphereGeometry(1,10,6)
  const snowball=new T.SphereGeometry(1,20,12)
  const turned=new T.CylinderGeometry(1,1,1,16)
  const narrowBand=new T.CylinderGeometry(1,1,1,12)
  const bead=new T.SphereGeometry(1,5,3)
  const fleck=new T.OctahedronGeometry()
  fleck.setIndex(Array.from({length:fleck.attributes.position.count},(_,i)=>i))
  const cache=new Map()
  function trim(b,color,x,y,z,r,h,shine=0){
    b.part(b.far?pole:r<.3?narrowBand:turned,color,x,y,z,r,h,r,0,b.far?0:shine)
  }
  function mesh(key,create){
    if(cache.has(key))return cache.get(key)
    const xyz=[], indices=[]
    create(xyz, indices)
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.computeVertexNormals()
    cache.set(key,g)
    return g
  }

  // Revolve asymmetric profiles. Layered branches are closed at the bottom;
  // the shorter white shell curls over and hangs off the tips.
  function profile(name,rings,n,perturb){
    return mesh(name,(xyz,indices)=>{
      rings.forEach(([r,h],row)=>{
        if(!r&&row===rings.length-1){
          const end=xyz.length/3,start=end-n
          xyz.push(0,h,0)
          for(let j=0;j<n;j++)indices.push(start+j,start+(j+1)%n,end)
          return
        }
        for(let j=0;j<n;j++){
          const a=TAU*j/n
          const [radius,y]=perturb?perturb(r,h,a,j):[r,h]
          xyz.push(radius*sin(a),y,radius*cos(a))
          if(row===0)continue
          const p=(row-1)*n+j,q=(row-1)*n+(j+1)%n
          indices.push(p,q,p+n,q,q+n,p+n)
        }
      })
    })
  }
  const socket=profile('baubleCap',[[1,-.5],[.83,.37],[0,.52]],7)
  function bough(layer,far,snow) {
    const count=[9,8,7,6,5][layer]
    const rings=snow ?
      (far?[[.91,.37],[.042,1.04]]:[[.50,.36],[.89,.275],[.974,.334],[.985,.417],[.864,.548],[.487,.776],[.09,1.012],[0,1.024]]) :
      (far?[[1,.03],[.075,.95]]:[[.02,.08],[.89,-.035],[.963,.094],[.06,.976]])
    // Sample the rolled rim more densely than the foliage beneath it.
    // The snow is one continuous surface, even where it curls over a twig.
    return profile('branch'+layer+far+snow,rings,count*(far?2:snow?7:3),(r,h,a)=>{
      const tip=.5+.5*cos(count*a+.12*sin(3*a))
      const irregular=.043*cos(a*3+layer*7)+.042*sin(a*2+layer*2)
      if(snow&&!far){
        const curl=(.04-.134*tip+.041*sin(a*5+layer)+irregular*.76)*r*r
        return [r*(.875+.137*tip+irregular),h+curl]
      }
      const drop=h<.45?1:.5
      return [r*(.822+.167*tip+irregular),h+r*drop*(.058-.149*tip+irregular*.82+.028*sin(2*count*a))]
    })
  }
  // Tangled fans underneath the snow cap. Each twig bends at its tip,
  // with the tips splayed in different directions along the silhouette.
  function tips(layer,j){
    return mesh('tips'+layer+j,(xyz,indices)=>{
      const n=9-layer
      const a=TAU*j/n
      const wind=.043*cos(a*3+layer*7)+.042*sin(a*2+layer*2)
      for(let k=-1;k<=1;k++){
        const side=k!==0,steps=side?4:6
        for(let ring=0;ring<4;ring++){
          const t=ring/3
          const width=(side?.117:.158)*(9/n)*[.64,1,.76,.045][ring]
          const height=.126*[.86,1,.78,.08][ring]
          const spine=.26+wind-(side?.218:.202)*t+.055*sin(PI*t)
          for(let u=0;u<steps;u++){
            const theta=TAU*u/steps
            const offset=width*cos(theta)+k*(.128+.104*t)*9/n
            const length=.53+wind+(side?.443:.541)*t
            xyz.push(length*sin(a)+offset*cos(a),spine+height*sin(theta),length*cos(a)-offset*sin(a))
            if(!ring)continue
            const p=xyz.length/3-steps-1,q=p+(u===steps-1?1-steps:1)
            indices.push(p,q,p+steps,q,q+steps,p+steps)
          }
        }
      }
    })
  }
  function star(b,x,y,z,size,angle=0){
    const g=mesh('star',(xyz,idx)=>{
      xyz.push(0,0,.37,0,0,-.37)
      for(let i=0;i<10;i++){
        const a=i*PI/5,r=i%2?.472:1,j=i+2,k=(i+1)%10+2
        xyz.push(sin(a)*r,cos(a)*r,0)
        idx.push(0,k,j,1,j,k)
      }
    })
    b.part(g,0xffc423,x,y,z,size,size,size,angle,true)
    b.bulb(x,y,z+.38*size,0xffaa34,4.4*size)
  }
  function bow(b,x,y,z,size,yaw=0) {
    const q=new T.Quaternion(),e=new T.Euler()
    const satin=!b.far&&Math.abs(x)<6?glassBall:bead
    for(const s of [-1,1]){
      const dx=size*.55*s
      q.setFromEuler(e.set(0,yaw,s*.45,'YXZ'))
      b.part(satin,ruby,x+dx*cos(yaw),y+size*.14,z-dx*sin(yaw),size*.645,size*.51,size*.39,q,.12)
      q.setFromEuler(e.set(0,yaw,s*.4,'YXZ'))
      b.part(box,0xd80939,x+dx*.53*cos(yaw),y-size*.57,z-dx*.53*sin(yaw),size*.42,size*1.14,size*.19,q)
    }
    b.part(satin,gold,x+.28*size*sin(yaw),y,z+.28*size*cos(yaw),size*.37,size*.37,size*.37,0,.29)
  }
  function pine(b,x,z,scale,decor=true){
    const s=scale
    const base=Math.abs(x)>4.4?.265:0
    b.tube(0x65303b,x,base+.43*s,z,.155*s,.91*s)
    b.spot(x,z,3.8*s,3.65*s,base?.319:.04)
    const seed=Math.abs(z+.27*x)
    for(let i=0;i<5;i++){
      const r=[1.29,1.15,.975,.765,.504][i]*s
      const h=(i===4?1.12:1.41-.041*i)*s
      const y=base+(.595+.715*i)*s
      const angle=i*1.874+seed
      const q=new T.Quaternion().setFromAxisAngle(axis,angle)
      const needles=i%2?pineDark:green, frost=i%2?0xe5f2ff:white
      b.part(bough(i,b.far,false),needles,x,y,z,r,h,r,q)
      b.part(bough(i,b.far,true),frost,x,y,z,r,h,r,q)
      if(!decor||b.far)continue
      const stems=9-i, layerPhase=i*7
      for(let j=0;j<stems;j++){
        const a=angle+j*TAU/stems
        // The rear of street trees is hidden by the crown in every lane.
        if(base && cos(a)-Math.sign(x)*.68*sin(a)<-.44)continue
        b.part(tips(i,j),i%2?0x08765d:0x079374,x,y,z,r,h,r,q)
        const wind=.043*cos((a-angle)*3+layerPhase)+.042*sin((a-angle)*2+i*2)
        const xx=x+sin(a)*r*(1.066+wind),zz=z+cos(a)*r*(1.066+wind)
        // Attach the cap directly to the centre twig, including its bend.
        const ornament=festive[(i+j*3+Math.floor(seed*8))%festive.length],size=(j%3===0?.144:.109)*s
        const yy=y+h*(.058+wind)-size*1.18
        b.part(glassBall,ornament,xx,yy,zz,size,size*1.055,size,0,.32)
        b.part(socket,gold,xx,yy+size*1.10,zz,size*.295,size*.36,size*.295,0,.46)
        if(j%2)continue
        const theta=a+PI/stems
        const bx=x+.975*r*sin(theta),bz=z+.975*r*cos(theta)
        b.part(fleck,0xffdb63,bx,yy+h*.237,bz,.045*s,.058*s,.045*s,0,true)
        b.bulb(bx,yy+h*.237,bz,0xffb138,.67*s)
      }
    }
    if(decor) star(b,x,base+4.766*s,z,.314*s,-.08)
  }

  function lamp(b,x,z){
    const p=0x16254b, brass=0xea9c35
    b.spot(x,z,1.65,1.56)
    const n=b.far?8:16
    const shafts=[[.277,.31],[.277,.46],[.232,.52],[.196,1.06],[.24,1.14],[.128,1.25],[.088,3.47],[.222,3.69]]
    const lid=[[.48,4.57],[.486,4.65],[.317,4.757],[.128,4.992],[.084,5.067],[0,5.07]]
    const glass=[[.19,3.76],[.24,3.836],[.41,4.46],[.40,4.57]]
    b.part(profile('iron'+n,shafts,n),p,x,0,z,1,1,1)
    b.part(profile('roof'+n,lid,n),p,x,0,z,1,1,1)
    b.part(profile('glass',glass,8),0xffcf59,x,0,z,1,1,1,0,true)
    // Amber at the edges, a white-hot core on the illuminated panes.
    for(let i=0;i<32;i++){
      const row=Math.floor(i/8),k=b.rgb.length-96+i*3
      b.rgb[k+1]=[.19,.52,.79,.43][row]
      b.rgb[k+2]=[.026,.082,.256,.068][row]
    }
    b.bulb(x,4.15,z+.273,0xffa53a,3.72)
    b.bulb(x-Math.sign(x)*.24,4.15,z+.19,0xffca4e,1.62)
    trim(b,p,x,3.729,z,.287,.125)
    trim(b,brass,x,4.57,z,.449,.076,.24)
    trim(b,brass,x,3.737,z,.294,.053,.29)
    if(b.far)b.part(cap,white,x,4.863,z,.468,.32,.468)
    else{
      const snow=profile('lampSnow',[[.33,4.72],[.451,4.676],[.482,4.726],[.416,4.798],[.212,4.99],[.131,5.035],[0,5.043]],20,
        (r,y,a)=>[r,y+.065*r*cos(a*5)+.023*r*sin(a*3)])
      b.part(snow,white,x,0,z,1,1,1)
    }
    b.part(b.far?bead:glassBall,gold,x,5.084,z,.106,.157,.106,0,.32)
    if(b.far)return
    for(let i=0;i<4;i++){
      const a=PI*.25+i*PI*.5
      b.rod(p,[x+.206*sin(a),3.765,z+.206*cos(a)],[x+.43*sin(a),4.595,z+.43*cos(a)],.036)
      for(const s of [-1,1]){
        const end=a+s*PI/4
        b.rod(p,[x+.424*sin(a),4.575,z+.424*cos(a)],[x+.367*sin(end),4.326,z+.367*cos(end)],.019)
      }
      const foot=(r,y)=>[x+r*sin(a),y,z+r*cos(a)]
      b.rod(p,foot(.119,3.411),foot(.344,3.629),.031)
      b.rod(p,foot(.344,3.629),foot(.266,3.835),.036)
      b.part(bead,brass,...foot(.335,3.632),.066,.093,.066,0,.32)
      b.rod(0x394473,foot(.214,.565),foot(.192,1.052),.026)
    }
    trim(b,brass,x,3.918,z,.269,.032,.24)
    // Clear the widest point of each tapered shoulder to avoid a band
    // flickering in and out of the cast iron as the camera passes.
    for(const [y,r] of [[.5,.276],[1.103,.247],[1.276,.145],[2.966,.126],[3.45,.139],[3.592,.193]]){
      trim(b,brass,x,y,z,r,.052,.25)
    }
    for(let k=0;k<8;k++){
      const a=k*PI/4
      b.part(bead,k%2?pineDark:green,x+.172*cos(a),3.21+.047*sin(3*a),z+.15*sin(a),.18,.21,.21)
    }
    bow(b,x,3.218,z+.28,.272,-Math.sign(x)*.54)
    for(let i=0;i<3;i++)b.ball(white,x+.129*(i-1),3.414,z+.154,.12,.064,.125)
    b.ball(white,x-.12,.392,z+.08,.367,.146,.384)
  }

  const pearl=[0xffbf5b,0xffe684,0xfff8be,0xffb157,0xffe395]
  function wire(b,z,y){
    let prev
    for(let i=-16;i<=16;i++){
      const x=i*.49,h=y+x*x*.035
      if(prev)b.rod(0x1d2051,prev,[x,h,z],.015)
      prev=[x,h,z]
      const long=i%4===0
      const len=long?.306:.119
      if(!b.far)b.rod(deep,prev,[x,h-len,z],.018)
      const col=pearl[(i+20)%5]
      if(i===0){
        star(b,x,h-.312,z,.213)
      }else{
        const rad=long?.096:.064
        b.part(b.far?fleck:bead,col,x,h-len,z,rad,rad*1.33,rad,0,true)
        if(!b.far&&long)b.part(box,copper,x,h-len+.109,z,.076,.085,.074)
        b.bulb(x,h-len,z,col,long?1.26:.78)
      }
    }
  }

  // Pivot a finished figure towards the runner once, before batching.
  function faceStreet(b,start,x,z){
    const a=-Math.sign(x)*.63
    for(let i=start;i<b.xyz.length;i+=3){
      const dx=b.xyz[i]-x,dz=b.xyz[i+2]-z,nx=b.normals[i],nz=b.normals[i+2]
      b.xyz[i]=x+dx*cos(a)+dz*sin(a)
      b.xyz[i+2]=z+dz*cos(a)-dx*sin(a)
      b.normals[i]=nx*cos(a)+nz*sin(a)
      b.normals[i+2]=nz*cos(a)-nx*sin(a)
    }
  }

  function snowman(b,x,z){
    const start=b.xyz.length
    b.spot(x,z,2.1,1.6)
    const body=b.far?oval:snowball
    b.part(body,white,x,.77,z,.625,.66,.625)
    b.part(body,white,x,1.61,z,.49,.49,.49)
    if(b.far){
      b.tube(ruby,x,1.25,z,.467,.217)
      b.cube(ruby,x+.206,1.058,z+.535,.19,.53,.112,.187)
      b.tube(deep,x,1.983,z,.55,.09)
      b.tube(white,x,2.463,z,.365,.075)
    }else{
      // The rolled edges seat the scarf beneath the chin and round the
      // underside of the hat brim, both visible against the snow.
      const scarf=profile('scarf',[[.36,1.116],[.443,1.125],[.481,1.181],[.462,1.304],[.425,1.355],[.33,1.36]],20)
      const brim=profile('brim',[[.295,1.933],[.513,1.937],[.551,1.972],[.539,2.011],[.494,2.033],[.321,2.024]],20)
      b.part(scarf,ruby,x,0,z,1,1,1)
      b.part(brim,deep,x,0,z,1,1,1)
      b.part(glassBall,ruby,x+.206,1.045,z+.542,.127,.317,.083,.187)
      b.part(glassBall,white,x,2.454,z,.382,.115,.382)
    }
    trim(b,gold,x,1.244,z,.476,.046,.16)
    trim(b,deep,x,2.172,z,.36,.53)
    trim(b,ruby,x,2.091,z,.37,.11)
    b.part(spire,0xff7214,x,1.598,z+.606,.093,.422,.093,basis.setFromAxisAngle(unit.set(1,0,0),PI/2-.123))
    for(const i of [-1,1]){
      b.part(b.far?bead:glassBall,deep,x+i*.176,1.721,z+.442,.065,.083,.05,0,.24)
      b.rod(0x783c48,[x+.42*i,.95,z],[x+.925*i,1.35,z],.05)
      b.part(b.far?bead:glassBall,ruby,x+.925*i,1.35,z,.148,.204,.156,-i*.73)
      if(!b.far){
        b.ball(white,x+i*.176-.015,1.754,z+.486,.022,.024,.021,true)
        b.part(crystal,0xff979c,x+i*.265,1.576,z+.406,.084,.052,.044,0,.18)
        b.ball(ruby,x+.815*i,1.394,z+.074,.087)
        b.part(glassBall,white,x+.785*i,1.219,z,.173,.086,.165,-.84*i)
        b.part(crystal,white,x+.222+.018*i,.976-.1*i,z+.55,.129-.017*i,.032,.081-.009*i,.187)
        b.part(bead,green,x-.21+.081*i,2.169+.067*i,z+.32,.114,.071,.044,-.45*i)
        b.ball(ruby,x-.234+.086*i,2.112,z+.352,.063)
      }
    }
    if(!b.far){
      b.part(glassBall,ruby,x+.184,1.265,z+.428,.163,.144,.151)
      for(let j=-2;j<=2;j++)b.ball(deep,x+j*.072,1.449+j*j*.013,z+.466-j*j*.003,.024)
      for(let k=0;k<6;k++){
        const a=TAU*k/6
        b.part(crystal,white,x+.229*cos(a),2.49+.022*cos(3*a),z+.23*sin(a),.181,.097,.174)
      }
    }
    for(const j of [0,1,2])b.part(b.far?bead:crystal,deep,x,.537+j*.221,z+(j===1?.622:.589),.064,.064,.06,0,.18)
    faceStreet(b,start,x,z)
  }

  // At five to midnight, a station clock and a letter box for Father Frost.
  const dial=new T.CylinderGeometry(1,1,1,24).rotateX(PI/2)
  function clock(b,x,z){
    const start=b.xyz.length
    b.spot(x,z,1.87,1.62)
    trim(b,deep,x,1.521,z,.115,2.56)
    b.part(taper,deep,x,.71,z,.321,.793,.321)
    for(const y of [.44,1.013,1.329,2.293])trim(b,copper,x,y,z,y<.5?.312:.163,.085,.23)
    b.part(dial,deep,x,3.176,z,.817,.817,.288)
    b.part(dial,gold,x,3.176,z+.132,.763,.763,.144,0,.49)
    b.part(dial,0xffebbb,x,3.176,z+.218,.674,.674,.052,0,.82)
    if(!b.far){
      for(let i=0;i<12;i++){
        const a=TAU*i/12
        b.cube(deep,x-.544*sin(a),3.176+.544*cos(a),z+.255,i%3?.041:.082,i%3?.102:.173,.036,a)
      }
      b.rod(deep,[x,3.176,z+.259],[x-.251,3.626,z+.259],.038)
      b.rod(deep,[x,3.176,z+.259],[x-.014,3.516,z+.259],.047)
      b.ball(ruby,x,3.176,z+.285,.069)
      for(let j=-3;j<=3;j++){
        const a=j*.245
        b.part(bead,white,x+.794*sin(a),3.176+.794*cos(a),z,.206,.098+.028*cos(7*a),.258,-a)
        b.part(bead,green,x+.803*sin(a),3.176-.803*cos(a),z,.202,.143,.178,a)
      }
      bow(b,x,2.341,z+.164,.287)
    }
    faceStreet(b,start,x,z)
  }

  function letterbox(b,x,z){
    const start=b.xyz.length
    b.spot(x,z,2.12,1.86)
    trim(b,deep,x,.536,z,.447,.487)
    trim(b,0xd61237,x,1.27,z,.462,1.252,.16)
    trim(b,gold,x,.697,z,.475,.067,.35)
    trim(b,gold,x,1.845,z,.483,.06,.35)
    trim(b,0xbb092d,x,1.956,z,.554,.165,.19)
    if(b.far)b.ball(white,x,2.043,z,.553,.226,.553)
    else{
      const snow=profile('mailSnow',[[.48,1.991],[.553,1.994],[.568,2.067],[.497,2.156],[.308,2.224],[0,2.269]],20,
        (r,y,a)=>[r,y+.053*r*sin(a*4)+.04*r*cos(a*7)])
      b.part(snow,white,x,0,z,1,1,1)
    }
    b.cube(gold,x,1.654,z+.422,.579,.235,.12)
    b.cube(deep,x,1.657,z+.456,.504,.147,.093)
    b.cube(white,x,1.189,z+.42,.56,.365,.132)
    for(const k of [-1,1])b.rod(ruby,[x+.263*k,1.353,z+.487],[x,1.151,z+.487],.017)
    if(!b.far){
      b.cube(white,x-.102,1.589,z+.552,.288,.128,.165,-.188)
      b.cube(gold,x+.181,1.508,z+.477,.152,.206,.092)
      b.ball(copper,x+.181,1.508,z+.526,.045)
    }
    faceStreet(b,start,x,z)
  }

  const walls=[0xc77673,0x5577b8,0x997bb6,0x26848e,0xb14a5e,0x6357a5,0xd78b56,0x4688c0]
  const roofs=[0x3c4774,0x154875,0x87314b,0x383468]
  const frames=[0xffdcc4,0xb8deff,0xeed4b2,0xe4c7f1]
  const awnings=[0xbd0f32,0xda2242,0x07586a,0xac1d42]
  const warmGlass= [0xa53617,0xff9834,0xffd675,0xffbf5a,0xd76924].map(h=>new T.Color(h))
  const coolGlass= [0x263164,0x39518e,0x607dc8,0x5c75bd,0x3e558b].map(h=>new T.Color(h))

  // Recessed, arched window panes share a single illuminated mesh with the
  // masonry. Vertex gradients leave the reveals dark and the panes luminous.
  function windowPane(b,side,x,y,z,w,h,arch,warm){
    const n=b.far?2:5
    const g=mesh('pane'+side+arch+n,(xyz,idx)=>{
      for(let i=0;i<5;i++){
        for(let j=0;j<=n;j++){
          const u=(j/n-.5)*2
          const rise=arch?.188*Math.sqrt(Math.max(0,1-u*u)):0
          xyz.push(0,(i*.25)*(1+rise)-.5,u*.5)
          if(!i||!j)continue
          const a=i*(n+1)+j,d=a-n-1
          if(side>0)idx.push(d-1,d,a-1,a-1,d,a)
          else idx.push(a-1,d,d-1,a,d,a-1)
        }
      }
    })
    b.part(g,white,x,y,z,.01,h,w,0,true)
    const offset=b.rgb.length-g.attributes.position.count*3
    const palette=warm?warmGlass:coolGlass
    for(let i=0;i<5;i++){
      const ink=palette[i]
      for(let j=0;j<=n;j++){
        const k=offset+3*(i*(n+1)+j)
        const roll=(j===0||j===n)?.60:1
        b.rgb[k]=ink.r*roll
        b.rgb[k+1]=ink.g*roll*roll
        b.rgb[k+2]=ink.b*roll
      }
    }
  }

  function swag(b,x,y,z,side){
    let previous
    const n=b.far?8:24
    for(let k=0;k<=n;k++){
      const p=k/n,dz=z+(p-.5)*7.52
      const f=.5+.5*cos(TAU*p*3)
      const yy=y+f*.304
      if(b.far){
        if(previous)b.rod(pineDark,previous,[x,yy,dz],.15)
      }else{
        b.part(bead,k%2?pineDark:green,x,yy,dz,.202,.193,.33)
        if(k%2===0)b.part(bead,white,x-.028*side,yy+.138,dz,.19,.084,.331)
        if(k%24===0)bow(b,x-side*.21,yy-.026,dz,.29,-side*PI/2)
        else if(k%2===0)b.part(bead,k%4===0?ruby:gold,x-side*.184,yy-.087,dz,.1,.132,.11)
      }
      if(k%2===1)b.bulb(x-side*.194,yy,dz,0xffbd3d,.54)
      previous=[x,yy,dz]
    }
  }

  function shopSign(b,x,z,side,candy){
    const mount=x+side*2.374
    b.rod(deep,[mount,4.507,z],[x-.641*side,4.507,z],.05)
    b.rod(deep,[mount,5.295,z],[x+.36*side,4.507,z],.041)
    b.ball(gold,x-.658*side,4.51,z,.099)
    for(const k of [-1,1])b.rod(copper,[x+.181*k,4.537,z],[x+.181*k,4.193,z+.13*k*side],.026)
    const start=b.xyz.length
    b.part(dial,0x552c4f,x,3.602,z,.679,.679,.17)
    b.part(dial,gold,x,3.602,z+.07,.625,.625,.103,0,.33)
    b.part(dial,candy?white:0x15547b,x,3.602,z+.103,.569,.569,.067)
    if(candy){
      // Carved peppermint swirls, with enough relief to read when passing.
      const sectors=mesh('peppermint',(v,idx)=>{
        for(let i=0;i<7;i++){
          for(let j=0;j<=5;j++){
            const t=j/5
            for(let k=0;k<2;k++){
              const a=TAU*(i+k*.487)/7+t*1.14
              v.push(t*cos(a),t*sin(a),1-t*t)
            }
            if(j){
              const p=v.length/3-4
              idx.push(p,p+2,p+3,p,p+3,p+1)
            }
          }
        }
      })
      b.part(sectors,ruby,x,3.602,z+.141,.566,.566,.016)
    }else{
      for(let i=0;i<6;i++){
        const a=i*TAU/6
        const tip=(r,k=0)=>[x+r*sin(a)+k*cos(a),3.602+r*cos(a)-k*sin(a),z+.155]
        b.rod(white,tip(0),tip(.486),.033)
        for(const k of [-1,1])b.rod(white,tip(.237),tip(.361,.127*k),.023)
      }
    }
    for(let j=-2;j<=2;j++){
      const a=j*.293
      b.part(bead,white,x+.647*sin(a),3.602+.647*cos(a),z,.207,.092,.146,-a)
    }
    faceStreet(b,start,x,z)
  }

  function shop(b,side,z,index){
    const tone=walls[index%8], stone=frames[index%4], roof=roofs[index%4]
    const height=7.65+index%3*2.39+.29*cos(index*7)
    const x=side*(8.18+.16*sin(index*11)), w=7.99
    const cherry=awnings[index%4],wood=index%3===2?0x184761:0x783143
    function rect(col,inset,y,off,width,h,d,angle=0,lit=false) {
      b.cube(col,x-side*inset,y,z+off,width,h,d,angle*side,lit)
    }
    rect(tone,-2.73,height*.5,0,5.46,height,w)
    rect(wood,.028,1.98,0,.18,4,w)
    rect(roof,-2.66,height+.71,0,5.5,1.45,w)
    rect(white,-2.53,height+1.53,0,5.89,.2,8.05)
    if(index%2===1){
      const zz=z+(index%3-1)*1.95
      b.tube(tone,x+side*1.1,height+.81,zz,1.28,1.74)
      b.tube(white,x+side*1.1,height+1.68,zz,1.41,.2)
      b.part(spire,roof,x+side*1.1,height+3.06,zz,1.44,2.77,1.44)
      b.part(spire,white,x+side*1.1,height+3.86,zz,.78,1.43,.78)
      b.ball(gold,x+side*1.1,height+4.57,zz,.168)
    }else{
      rect(roof,-1.69,height+1.61,.8,.82,1.55,.97)
      rect(stone,-1.69,height+2.36,.8,.96,.23,1.09)
      rect(white,-1.69,height+2.54,.8,1.04,.186,1.162)
    }

    for(const yy of [height,3.8]){
      rect(roof,.11,yy-.21,0,.44,.28,w)
      rect(stone,.18,yy,0,.51,.22,w)
      rect(white,.16,yy+.15,0,.69,.135,w)
    }
    for(const offset of [-3.84,3.84]){
      rect(stone,.072,height*.5,offset,.28,height,.31)
      rect(roof,.192,.56,offset,.484,1,.43)
      rect(roof,.192,2.13,offset,.34,2.18,.32)
      rect(copper,.205,3.27,offset,.484,.125,.43)
      if(!b.far){
        for(let k=0;k<6;k++){
          rect(stone,.158,4.52+.44*k,offset,.304,.38,.307+(k%2)*.116)
        }
      }
    }

    // Rounded upper-floor windows alternate with straight bays. Curtains
    // sit behind the crossbars, snow projects past the limestone sills.
    for(let floor=0;floor<=index%3;floor++){
      for(let i=-1;i<=1;i++){
        const dz=i*2.37,yy=5.63+floor*2.39
        const warm=(2*floor+i+index+5)%4!==0
        const arch=!!((floor+index)%2)
        const yw=yy-(arch?.083:0)
        const hp=arch?1.426:1.75
        const top=yw+hp*.5
        windowPane(b,side,x-.159*side,yw,z+dz,1.34,hp,arch,warm)
        if(b.far)continue
        rect(roof,.093,yw,dz,.108,hp+.09,1.51)
        for(const s of [-1,1]){
          rect(stone,.132,yw,dz+s*.731,.281,hp+.164,.126)
          if(warm)rect(0xaa3936,.17,yw+.16,dz+s*.581,.02,hp-.399,.183)
        }
        if(arch){
          let prev
          for(let j=-4;j<=4;j++){
            const a=j*PI/8
            const v=[x-.165*side,top+cos(a)*.328,z+dz+sin(a)*.742]
            if(prev)b.rod(stone,prev,v,.069)
            prev=v
          }
          rect(stone,.205,top+.292,dz,.33,.31,.248)
        } else {
          rect(stone,.205,top+.061,dz,.336,.171,1.701)
        }
        rect(wood,.22,yw+(arch?.114:0),dz,.091,hp+(arch?.26:0),.067)
        rect(wood,.224,yw+.279,dz,.087,.07,1.39)
        rect(stone,.18,yw-hp*.5-.064,dz,.48,.16,1.661)
        rect(white,.26,yw-hp*.5+.039,dz,.538,.13,1.631)
      }
    }

    // Projecting display bays on either side of a recessed entrance.
    for(let j=-1;j<2;j++){
      const dz=j*2.36,door=j===0
      const width=door?1.857:2.19, dept=door?.303:.543
      rect(wood,.15,1.61,dz,.17,2.8,width+.162)
      windowPane(b,side,x-.251*side,1.767,z+dz,width,2.008,false,true)
      rect(roof,dept-.122,.52,dz,dept+.12,.488,width+.225)
      rect(copper,dept+.026,.778,dz,.14,.088,width+.086)
      if(b.far)continue
      for(const s of [-1,1]){
        rect(wood,dept-.123,1.81,dz+s*(width*.5+.057),.253,2.025,.116)
        rect(copper,dept+.065,1.81,dz+s*width*.5,.047,2.052,.049)
      }
      rect(wood,dept,2.368,dz,.082,.107,width)
      rect(white,dept+.04,.806,dz,.245,.093,width+.143)
      if(door){
        rect(wood,.305,1.599,dz,.144,2.187,.154)
        rect(stone,.412,.362,dz,.631,.126,width+.249)
        rect(wood,.36,.78,dz,.277,.76,width+.141)
        b.ball(gold,x-side*.49,1.388,z+dz+.192,.063)
        for(let k=0;k<12;k++){
          const a=k*TAU/12
          b.part(bead,k%2?green:pineDark,x-side*.46,1.907+cos(a)*.319,z+dz+sin(a)*.319,.11,.128,.145)
        }
        bow(b,x-side*.57,2.168,z+dz,.163,-side*PI/2)
      }else{
        for(const s of [-1,1])rect(wood,dept+.02,1.802,dz+.668*s,.05,1.998,.048)
        b.bulb(x-side*.412,1.937,z+dz+.51,0xff8829,.96)
        const zz=z+dz-.267
        // Ornaments hang in front of the upper glass.
        for(const k of [-1,1]){
          const xx=x-.511*side, zz=z+dz+k*.484
          const yy=2.175+k*.054
          b.rod(copper,[xx,2.38,zz],[xx,yy,zz],.013)
          b.part(bead,k>0?gold:ruby,xx,yy,zz,.106,.133,.106,0,.23)
        }
        const display=(index+j+3)%3
        if(display===0){
          b.ball(0x9a4f23,x-side*.421,1.234,zz,.29,.432,.374)
          b.ball(0xbd672f,x-side*.421,1.752,zz,.288,.335,.411)
          for(const s of [-1,1]){
            b.ball(copper,x-side*.405,2.022,zz+.281*s,.12)
            b.ball(deep,x-side*.69,1.794,zz+.131*s,.047)
            b.part(bead,0xbd672f,x-side*.482,1.273,zz+.359*s,.145,.186,.155)
            b.part(bead,0xffbb75,x-side*.599,1.017,zz+.195*s,.158,.135,.137)
            b.part(bead,ruby,x-side*.71,1.425,zz+.089*s,.07,.092,.115)
          }
          b.ball(0xffc680,x-side*.657,1.641,zz,.087,.111,.187)
          b.ball(deep,x-side*.731,1.679,zz,.051)
          b.part(bead,gold,x-side*.76,1.426,zz,.061,.061,.061)
        }else if(display===1){
          // A toy locomotive with a glowing headlamp.
          rect(0x086761,.449,1.339,dz-.516,.311,.692,.399)
          rect(ruby,.453,1.703,dz-.516,.385,.088,.503)
          rect(0xffcf52,.622,1.473,dz-.516,.053,.192,.218,0,true)
          rect(ruby,.451,1.263,dz-.061,.308,.32,.54)
          rect(deep,.451,1.44,dz+.069,.168,.348,.142)
          rect(gold,.451,1.602,dz+.069,.213,.088,.19)
          rect(copper,.466,1.07,dz-.219,.363,.128,1.099)
          b.ball(0xffe189,x-side*.488,1.242,z+dz+.248,.079,.081,.065,true)
          for(let k=0;k<3;k++){
            const w=z+dz-.554+.321*k
            b.part(crystal,deep,x-side*.616,1.009,w,.06,.147,.147)
            b.part(bead,gold,x-side*.672,1.009,w,.023,.06,.06)
            const radius=.066+k*.029
            b.part(bead,white,x-side*.441,1.717+.172*k,z+dz+.069-.112*k,radius,radius,radius)
          }
          continue
        }else{
          for(let layer=0;layer<3;layer++){
            b.part(taper,layer%2?pineDark:green,x-side*.428,1.256+layer*.323,zz,.2,.804,.481-layer*.09)
          }
          b.ball(gold,x-side*.467,2.274,zz,.093)
        }
        for(let k=0;k<3;k++){
          const off=dz+.16+.299*k
          rect([ruby,0x17b7a4,0xa848be][k],.478,1.07-.032*k,off,.208,.431-.064*k,.281)
          rect(gold,.586,1.07-.032*k,off,.043,.436-.064*k,.071)
        }
      }
    }

    const striped=index%3===0
    for(let i=-5;i<=5;i++){
      const dz=i*.667
      const col=striped&&i%2===0?0xffead3:cherry
      rect(col,1.263,2.867,dz,.127,.369,.666)
      if(!b.far){
        rect(col,.68,3.25,dz,1.32,.19,.669,.41)
        b.part(bead,col,x-side*1.261,2.741,z+dz,.071,.172,.371)
        b.part(bead,gold,x-side*1.252,2.679,z+dz,.069,.138,.376)
      }
      b.bulb(x-side*1.38,2.643,z+dz,0xffa53a,.768)
    }
    rect(cherry,.668,3.226,0,1.26,.162,7.36,.41)
    rect(white,.666,3.384,0,1.245,.194,7.36,.41)
    rect(copper,1.33,2.958,0,.054,.083,7.36)
    if(!b.far){
      for(let i=-5;i<=5;i++){
        b.part(bead,white,x-side*1.236,3.196+.04*cos(i*4),z+i*.661,.2,.107+.057*sin(i*8),.486)
      }
    }
    swag(b,x-.485*side,4.083,z,side)
    if(!b.far&&index%3===1&&index%4!==1)shopSign(b,x-2.37*side,z+.242,side,index%2===0)
  }

  function block(index,far=false,overhead=true){
    const b = new Block(far)
    for(const s of [-1,1]){
      const i=index+(s>0?5:0)
      b.cube(0xb2ccfa,6.42*s,.1,0,4,.21,16)
      b.cube(0xccdefd,6.42*s,.255,0,4,.1,16)
      b.cube(0x5577b7,4.41*s,.125,0,.24,.25,16)
      b.cube(0xfffdff,4.4*s,.268,0,.29,.12,16)
      if(!far)for(let k=-7;k<=7;k+=2){
        b.part(oval,k%3?0xdaebff:white,4.77*s,.245,k,.512,.225+.119*cos(i+k),1.506)
      }
      shop(b,s,-4,i*3)
      shop(b,s,4,i*3+1)
      lamp(b,4.94*s,2.86)
      pine(b,5.93*s,-3.39,.87+.17*cos(i*4))
      if(i%4===0)clock(b,5.315*s,-1.23)
      else if(i%4===1)letterbox(b,5.52*s,-.693)
      if(i%3===0)snowman(b,5.7*s,6.17)
      else if(i%3===1)pine(b,6.15*s,7,.62,false)
      else {
        for(let j=-1;j<=1;j++){
          const d=6+.833*j, px=(5.657+.186*j)*s
          const rise=[.68,.928,.514][j+1],py=.305+rise*.5
          const tint=[0xdb1846,0x02878a,0x8034b5][j+1]
          b.spot(px,d,1.68,1.56)
          b.cube(tint,px,py,d,.752,rise,.701)
          b.cube(tint,px,.254+rise,d,.801,.141,.757)
          b.cube(gold,px,py+.012,d,.811,rise+.047,.131)
          b.cube(gold,px,py+.014,d,.143,rise+.043,.768)
          if(!far){
            for(const k of [-1,1])b.part(bead,gold,px+.103*k,.411+rise,d,.143,.082,.093,.379*k)
            b.ball(copper,px,.382+rise,d,.068)
          }
        }
      }
    }
    if(overhead)wire(b,2.9,6.17)
    return b.finish()
  }

  return {block,pine,lamp}
}
