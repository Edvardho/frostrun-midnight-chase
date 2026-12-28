import * as T from 'three'

const {PI,sin,cos,min,max,exp}=Math
const {smoothstep,lerp}=T.MathUtils
const gold=[1,.43,.042],champagne=[1,.80,.31],rose=[1,.035,.25],teal=[.025,.95,.79],ice=[.12,.66,1]
const capacity=2400
const flake=0,peony=1,willow=2
// Seconds from the finish, x, height, depth, radius, colour, pattern.
// The first two volleys frame the tower, the next pair follows the
// camera down to the handoff. The final gold trails fall past the gift.
const salvos=[
  [1.43,-6.69,8.68,-7.4,3.43,rose,peony],[1.56,6.12,8.15,-7,3.18,ice,flake],
  [2.22,-4.84,5.68,-5.7,2.34,teal,flake],[2.36,5.3,5.07,-5.6,2.7,gold,peony],
  [3.40,3.19,3.34,-3.6,1.61,rose,peony],[3.57,-3.02,3.17,-3.4,1.36,ice,peony],
  [4.27,-4.45,3.71,-4.65,2.18,gold,willow],[4.36,4.42,3.65,-4.6,2.19,gold,willow]
]

// One additive batch. Expand each trail between two ballistic positions in
// view space so the bright core stays continuous even at low frame rates.
function fireworks(){
  const g=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(2,2)
  g.setIndex(quad.index)
  g.setAttribute('position',quad.attributes.position)
  const attribute=key=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    a.setUsage(T.DynamicDrawUsage)
    g.setAttribute(key,a)
    return a
  }
  const head=attribute('head'),tail=attribute('tail'),light=attribute('light')
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec4 head,tail,light;
      varying vec4 tint;
      varying vec2 uvSpark;
      varying float kind;
      void main(){
        vec4 a=modelViewMatrix*vec4(head.xyz,1.);
        vec4 b=modelViewMatrix*vec4(tail.xyz,1.);
        vec2 axis=a.xy-b.xy;
        float len=length(axis);
        vec2 u=len>.00001 ? axis/len : vec2(1.,0.);
        float r=max(head.w,-a.z*.0025);
        vec4 p=mix(b,a,position.x*.5+.5);
        p.xy+=u*(r*position.x)+vec2(-u.y,u.x)*r*position.y;
        gl_Position=projectionMatrix*p;
        uvSpark=position.xy;
        tint=light;
        kind=tail.w;
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec2 uvSpark;
      varying float kind;
      void main(){
        vec2 p=abs(uvSpark);
        float d=dot(p,p);
        float falloff=max(0.,1.-d);
        vec3 col=tint.rgb;
        float a;
        if(kind<.5){
          float core=exp(-19.*p.y*p.y);
          a=(core+.26*exp(-4.*p.y*p.y))*(.74+.26*uvSpark.x)*(1.-smoothstep(.72,1.,p.x));
        }else if(kind<1.5){
          float rays=exp(-54.*min(p.x,p.y))*falloff;
          a=(.43*exp(-3.2*d)+rays+1.55*exp(-36.*d))*falloff;
          col+=vec3(.69,.66,.48)*exp(-23.*d);
        }else{
          a=falloff*falloff*falloff;
        }
        gl_FragColor=vec4(col,tint.a*a);
      }`
  })
  const obj=new T.Mesh(g,m)
  obj.frustumCulled=false
  obj.visible=false
  obj.renderOrder=3
  const stamp=(x,y,z,px,py,pz,r,c,alpha,kind=0)=>{
    if(alpha<=.001||g.instanceCount>=capacity)return
    const n=g.instanceCount++
    head.setXYZW(n,x,y,z,r)
    tail.setXYZW(n,px,py,pz,kind)
    light.setXYZW(n,c[0],c[1],c[2],alpha)
  }
  const dot=(x,y,z,r,c,alpha,kind=1)=>stamp(x,y,z,x,y,z,r,c,alpha,kind)
  function flush(){
    obj.visible=g.instanceCount>0
    if(!obj.visible)return
    head.needsUpdate=tail.needsUpdate=light.needsUpdate=true
  }
  return {obj,stamp,dot,flush}
}

export function midnight({scene,reduce}){
  const {obj,stamp,dot,flush}=fireworks()
  scene.add(obj)

  // Six arms eject two smaller pairs of crystals each. The little
  // branches open a beat after the first six stars leave the shell.
  function snowflake(x,y,z,size,color,age,alpha,calm){
    const spread=calm?1:1-exp(-6*age)
    const reach=calm?1:smoothstep(age,.105,.35)
    const radius=size*spread
    const cy=y-(calm?0:.31*size*age*age)
    const spin=calm?0:(x>0?1:-1)*.25*age
    dot(x,cy,z,size*.126,champagne,alpha)
    for(let i=0;i<6;i++){
      const a=i*PI/3+spin,dx=radius*sin(a),dy=radius*cos(a)
      const tx=x+dx,ty=cy+dy
      stamp(tx,ty,z,x,cy,z,size*.031,color,.85*alpha)
      dot(tx,ty,z,size*.112,champagne,alpha)
      if(!reach)continue
      for(let j=0;j<2;j++){
        const k=.39+.27*j
        const bx=x+dx*k,by=cy+dy*k
        const w=(.23-.05*j)*reach
        for(let side=-1;side<=1;side+=2){
          const ex=bx+(dx+dy*side)*w,ey=by+(dy-dx*side)*w
          stamp(ex,ey,z,bx,by,z,size*.026,color,alpha*reach)
          dot(ex,ey,z,size*.064,color,alpha*reach)
        }
      }
    }
  }

  // Reconstruct each trail backwards from its age. Stable seeds keep the
  // same paths and glints when a frame is skipped, or the viewport changes.
  function bloom(x,y,z,size,color,age,alpha,falling){
    const count=falling?48:42
    for(let i=0;i<count;i++){
      const seed=.5+.5*sin(i*74.79+z*53)
      const life=(falling?1.12:.84)+.52*seed
      if(age>=life)continue
      const strength=alpha*(1-smoothstep(age/life,.42,1))
      const a=i*2*PI/count+z*2.7
      const len=size*(i%3===0?.58:1)*(.81+.26*seed)
      const dx=cos(a)*len,dy=(falling?.28+.67*sin(a):sin(a))*len,dz=cos(a*13)*len*.27
      const c=i%3===0?champagne:color
      const twinkle=.82+.4*sin(age*22+i*12)
      const segments=falling?7:4,interval=.047+.033*seed
      let px=x,py=y,pz=z
      for(let j=0;j<=segments;j++){
        const dt=max(0,age-j*interval)
        const u=1-exp(-(falling?2.36:3.71)*dt)
        const bx=x+dx*u,by=y+dy*u-.66*size*dt*dt,bz=z+dz*u
        if(!j)dot(bx,by,bz,size*(.055+.045*seed),c,strength*1.35*twinkle)
        else{
          const fade=strength*(1-j/(segments+1))
          stamp(px,py,pz,bx,by,bz,size*.022,c,fade)
          if(falling&&j%2&&dt>.15)dot(bx,by,bz,size*.055,champagne,fade*(1.4-twinkle))
        }
        px=bx;py=by;pz=bz
        if(!dt)break
      }
    }
  }

  return (r,now)=>{
    obj.visible=false
    if(r.training||r.showroom||r.d<r.goal||r.lives<=0||r.escaped)return
    const t=now-r.time
    if(t<.94||t>5.85)return
    const calm=reduce||r.calm
    const aspect=globalThis.innerWidth/globalThis.innerHeight||1
    const narrow=1-smoothstep(aspect,.44,1.45)
    const fade=1-smoothstep(t,5.02,5.85)
    obj.geometry.instanceCount=0
    for(const [at,x0,y0,z,radius,color,pattern] of salvos){
      const age=t-at
      if(age<-.49||age>1.65)continue
      const wide=at<3
      const x=x0*(1-(wide?.57:.47)*narrow),y=y0+(wide?.88:1.55)*narrow
      const size=radius*(1-(wide?.59:.51)*narrow)
      if(calm){
        // A still, gently appearing crystal instead of a moving shell.
        const level=fade*smoothstep(age,-.17,.23)*(1-smoothstep(age,.48,1.13))
        if(level>0)snowflake(x,y,z,size*.78,color,age,.67*level,true)
        continue
      }
      if(age<0){
        const p=1+age/.49, q=max(0,p-.23)
        const height=lerp(.83,y,p*(1.55-.55*p))
        stamp(x*p*.31+x*.69,height,z,x*q*.31+x*.69,lerp(.83,y,q*(1.55-.55*q)),z,.049,champagne,fade)
        dot(x*p*.31+x*.69,height,z,.19,gold,1.33*fade)
        continue
      }
      const pulse=smoothstep(age,0,.08)*(1-smoothstep(age,.09,.52))
      dot(x,y,z,size*1.16,color,.24*pulse*fade,2)
      dot(x,y,z,size*.27,champagne,.81*pulse*fade)
      if(pattern===flake)snowflake(x,y,z,size,color,age,fade*(1-smoothstep(age,.48,1.03)),false)
      else bloom(x,y,z,size,color,age,fade,pattern===willow)
    }
    const finish=fade*smoothstep(t,3.08,3.65)
    if(finish>0){
      // These lights and fountains sit behind the actors and gift, in
      // front of the large tree. Preserve all foreground depth tests.
      dot(.06,1.51,-2.43,2.15,gold,.29*finish,2)
      if(!calm)for(const side of [-1,1]){
        const x=side*(2.37-.49*narrow)
        dot(x,.53,-2.07,1.16,gold,.39*finish,2)
        for(let i=0;i<41;i++){
          const age=(t+2+i*.618)%1
          const v=1.8+.85*cos(7*i)
          const px=x+side*(.35+.64*sin(i*41))*age
          const py=.28+4*v*age*(1-age)
          const alpha=finish*(1-smoothstep(age,.49,.95))
          stamp(px,py,-2.07,px-.015*side,py-.135*v*(1-2*age),-2.07,.028,gold,alpha*.85)
          dot(px,py,-2.07,.062,champagne,alpha)
        }
      }
    }
    flush()
  }
}
