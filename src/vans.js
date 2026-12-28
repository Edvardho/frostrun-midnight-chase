import * as T from 'three'
import {Part,lit,shell,bright,paint} from './obstacles.js'

const {PI}=Math
const black=0x172039,tyre=0x242239,steel=0x9aadd0,white=0xf9fcff,ice=0xc9deff
const red=0xff203d,amber=0xffb424,glass=0x173956

const liveries={
  vanZozo:{body:0x0751ed,accent:0x00b7ff,dark:0x092e96,cab:0xf8fbff,word:'Zozo'},
  vanWW:{body:0x9425cd,accent:0xee138e,dark:0x581783,cab:0xc41fb4,word:'WW'},
  vanVamdex:{body:0xffbd14,accent:0xffdd38,dark:0x242433,cab:0xffba04,word:'Вамдекс'}
}

// The cargo, cab and big rear lettering share one small print sheet.
const prints=new Map()
function lettering(kind,word){
  if(!prints.has(kind)){
    const map=paint(512,512,c=>{
      c.textBaseline='middle'
      c.textAlign='center'
      c.fillStyle=kind==='vanVamdex'?'#191826':'#ffffff'
      c.font='bold 160px Arial, sans-serif'
      c.fillText(word,256,86,472)
      // Handling sticker, tracking bars and retroreflective strip.
      c.fillStyle='#fffcf4'
      c.fillRect(0,186,512,155)
      c.fillStyle='#1b2850'
      for(let i=0;i<27;i++)c.fillRect(11+11*i,203,3+i*5%7,121)
      c.fillRect(338,202,150,123)
      c.fillStyle='#fffcf4'
      c.fillRect(379,232,69,62)
      c.fillRect(0,355,512,157)
      c.fillStyle='#fa133e'
      for(let x=-100;x<512;x+=127){
        c.beginPath()
        c.moveTo(x,512);c.lineTo(x+66,512)
        c.lineTo(x+161,355);c.lineTo(x+95,355)
        c.fill()
      }
    })
    prints.set(kind,new T.MeshBasicMaterial({map,alphaTest:.29}))
  }
  const material=prints.get(kind)
  return (parent,row,x,y,z,w,h,angle=0)=>{
    const plane=new T.PlaneGeometry(w,h)
    const uv=plane.attributes.uv
    const start=[0,186,355][row],len=[177,155,157][row]
    for(let i=0;i<4;i++)uv.setXY(i,.012+uv.getX(i)*.976,1-(start+4+(1-uv.getY(i))*(len-8))/512)
    const piece=parent.shape(plane,white,x,y,z,material)
    piece.rotation.y=angle
    return piece
  }
}

function chassis(b,style,roller,barn){
  const {cab,body,accent}=style
  b.box(black,0,.427,-2.16,1.754,.29,4.089,.07)
  b.box(cab,0,.819,-3.489,1.991,.827,1.754,.143,shell)
  b.box(cab,0,1.519,-3.275,1.957,1.029,1.284,.168,shell)
  b.box(glass,0,1.575,-3.82,1.831,.741,.216,.072,shell).rotation.x=.307
  b.box(black,0,.51,-4.271,1.984,.194,.245,.069)
  b.box(ice,0,1.228,-4.068,1.769,.089,.415,.043)
  b.box(barn?accent:cab,0,2.008,-3.154,1.978,.196,1.298,.091,shell)
  b.box(white,0,2.113,-3.16,1.975,.126,1.244,.06)
  if(roller)b.box(white,0,2.211,-3.025,1.764,.352,.754,.117).rotation.x=-.342
  for(const s of [-1,1]){
    b.box(black,s*.986,1.564,-3.269,.032,.751,.91,.016)
    b.box(glass,s*1.005,1.574,-3.269,.02,.662,.83,.009,shell)
    b.box(0x578cae,s*1.017,1.858,-3.269,.007,.054,.75)
    b.box(black,s*1.013,1.067,-2.954,.05,.059,.207,.024)
    b.box(black,s*1.043,1.409,-3.642,.111,.252,.129,.053)
    b.box(cab,s*1.084,1.43,-3.674,.066,.213,.115,.029)
    b.box(body,s*.998,.801,-3.333,.021,.124,1.144)
    b.box(black,s*.97,.409,-2.096,.18,.112,1.656,.032)
    b.box(steel,s*1.054,.432,-2.11,.031,.042,1.497,.011)
    b.box(0xffedb5,s*.682,.823,-4.329,.379,.166,.117,.043,bright)
    for(const z of [-3.55,-.936]){
      const axle=(color,x1,x2,r,n=22)=>b.rod(color,[s*x1,.364,z],[s*x2,.364,z],r,r,lit,n)
      axle(black,.749,1,.364)
      axle(tyre,.969,1.076,.343)
      axle(steel,1.074,1.083,.225)
      axle(black,1.082,1.09,.166)
      axle(0xb7d2ef,1.089,1.099,.091,10)
      for(let i=0;i<6;i++){
        const a=i*PI/3
        b.box(steel,s*1.093,.364+.121*Math.cos(a),z+.121*Math.sin(a),.018,.108,.038).rotation.x=a
      }
    }
  }
}

export function deliveryVan(kind){
  const style=liveries[kind]
  const {body,accent,dark,word}=style
  const roller=kind==='vanZozo',barn=kind==='vanWW'
  const print=lettering(kind,word)
  const b=new Part()
  b.surface=12
  const mark=(p,x,y,z,w,h,angle=0)=>print(p,0,x,y,z,w,h,angle)
  chassis(b,style,roller,barn)

  // Recessed load bay. The cargo wall sits well behind the lamp rails.
  b.box(body,0,1.487,-2.104,2.096,2.041,1.295,.111,shell)
  b.box(black,0,1.401,-1.452,1.858,1.713,.062,.025)
  b.box(dark,0,.58,-.811,2.092,.204,1.342,.045)
  b.box(steel,0,.66,-.726,1.766,.054,1.243,.021)
  const roof=roller?2.492:barn?2.401:2.398
  for(const s of [-1,1]){
    b.box(body,s*.953,1.503,-1.428,.191,1.922,2.536,.069,shell)
    b.box(dark,s*.887,1.403,-.796,.063,1.482,1.105,.029)
    b.box(steel,s*.847,1.35,-.797,.026,.057,1.112)
    b.box(accent,s*1.05,.921,-1.444,.021,barn?.45:.173,2.404)
    mark(b,s*1.072,1.729,-1.446,barn?1.18:1.923,.522,s*PI/2)
    for(let i=0;i<3;i++)b.box(amber,s*1.057,.616,-.329-i*1.062,.023,.056,.158,.008,bright)
    // Tail lamps sit proud of the two outer posts.
    const y=barn?1.053:.854
    b.box(dark,s*.954,y,-.149,.201,barn?1.094:.584,.112,.043)
    b.box(red,s*.954,y,-.085,.137,barn?.957:.469,.054,.023,bright)
    b.box(0xffab71,s*.929,y+.059,-.055,.047,barn?.642:.233,.013,.006,bright)
    b.box(white,s*.954,y-.139,-.047,.138,.049,.016,.006,bright)
    b.box(amber,s*.954,2.301,-.159,.134,.078,.099,.033,bright)
  }
  b.box(body,0,roof-.093,-1.457,2.113,.264,2.696,.118,shell)
  b.box(ice,0,roof+.023,-1.448,2.145,.128,2.67,.062)
  b.box(white,0,roof+.075,-1.461,2.127,.119,2.625,.058)
  b.box(0xffeca3,0,2.16,-.95,1.431,.061,.182,.019,bright)
  b.box(black,0,.421,-.182,2.134,.264,.307,.083)
  b.box(steel,0,.532,-.092,2.04,.057,.183,.017)
  for(const s of [-1,1])print(b,2,s*.73,.412,-.022,.484,.107)
  b.box(0x364058,0,.369,.073,1.278,.113,.347,.035)
  for(let i=-3;i<=3;i++)b.box(steel,i*.151,.431,.11,.08,.019,.184)

  // A roll-up shutter, asymmetric barn doors or a raised tailgate.
  if(roller){
    b.box(body,0,2.104,-.185,1.743,.648,.155,.059,shell)
    for(let i=0;i<2;i++)b.box(accent,0,1.866+i*.493,-.101,1.69,.019,.016)
    mark(b,0,2.13,-.086,1.469,.41)
    b.box(steel,0,1.797,-.091,1.781,.063,.078,.022)
    b.box(dark,0,1.807,-.048,.415,.082,.041,.016)
  }else if(barn){
    const door=b.child(-.846,1.496,-.163)
    door.rotation.y=-.244
    door.box(body,.428,0,0,.869,1.708,.099,.041,shell)
    door.box(accent,.428,.121,.049,.821,1.208,.028,.012)
    door.box(dark,.428,.426,.068,.627,.431,.034,.016,shell)
    mark(door,.428,.43,.089,.559,.314)
    door.box(steel,.734,-.112,.083,.045,1.16,.031,.014)
    door.box(black,.633,-.326,.112,.228,.066,.056,.024)
    const open=b.child(.846,1.495,-.239)
    open.rotation.y=1.77
    open.box(accent,-.42,0,0,.844,1.668,.107,.041,shell)
    open.box(dark,-.438,0,-.065,.689,1.39,.039,.017)
    for(let j=0;j<3;j++)open.box(steel,-.411,-.487+j*.477,-.103,.714,.044,.036)
    b.box(accent,0,2.362,-1.368,2.166,.177,2.576,.085,shell)
    for(const s of [-1,1])b.box(steel,s*.727,roof+.163,-1.502,.056,.084,2.26,.025)
  }else{
    const hatch=b.child(0,2.315,-.213)
    hatch.rotation.x=.248
    hatch.box(body,0,0,.437,1.893,.141,1.014,.055,shell)
    hatch.box(white,0,.078,.397,1.927,.073,.97,.033)
    hatch.box(body,0,-.029,.909,1.928,.379,.082,.036,shell)
    mark(hatch,0,-.03,.957,1.715,.32)
    for(const s of [-1,1]){
      b.rod(steel,[s*.84,1.378,-.19],[s*.84,2.107,.436],.026)
      b.rod(black,[s*.84,1.376,-.19],[s*.84,1.832,.197],.041)
    }
    b.box(black,0,2.533,-2.164,.832,.117,.364,.044)
    b.box(amber,0,2.612,-2.164,.758,.119,.257,.049,bright)
  }

  // Floor cartons and parcels halfway down the tail lift.
  function parcel(x,y,z,w,h,d,yaw,card=false){
    const p=b.child(x,y,z)
    p.rotation.y=yaw
    p.surface=card?4:12
    const color=card?0xd89a54:body
    const tape=card?0xffdda2:accent
    p.box(color,0,h*.5,0,w,h,d,.029)
    p.box(tape,-w*.366,h*.5,0,.078*w,h+.01,d+.01)
    p.box(tape,0,h*.858,0,w+.01,.033,d+.014)
    if(!card)mark(p,w*.044,h*.433,d*.5+.011,w*.7,kind==='vanVamdex'?w*.155:h*.411)
    else print(p,1,w*.071,h*.447,d*.5+.012,w*.57,h*.313)
    print(p,1,0,h+.006,-.03,w*.379,d*.211).rotation.x=-PI/2
  }
  if(roller){
    parcel(-.394,.687,-.616,.839,.416,.802,-.062,true)
    parcel(-.439,1.104,-.605,.703,.503,.624,.153)
    parcel(.461,.687,-.671,.722,.649,.79,.095)
    parcel(.386,1.338,-.677,.637,.353,.625,-.149,true)
    parcel(.535,0,.342,.734,.577,.669,.119)
    parcel(.473,.582,.31,.544,.431,.545,-.131,true)
  }else if(barn){
    parcel(.421,.687,-.561,.707,.746,.651,.036)
    parcel(.382,1.434,-.566,.536,.418,.611,-.149,true)
    parcel(-.394,0,.447,.72,.461,.478,-.14,true)
    parcel(-.368,.463,.455,.611,.539,.436,.199)
    parcel(.327,0,.393,.591,.514,.518,.181)
  }else{
    parcel(-.384,.687,-.534,.86,.852,.73,-.074)
    parcel(-.35,1.544,-.578,.638,.394,.682,.129,true)
    parcel(.476,.687,-.579,.644,.578,.722,-.048,true)
    parcel(.479,1.27,-.55,.724,.511,.642,.026)
    parcel(-.115,.428,.342,.824,.567,.603,-.173)
    parcel(.026,1.003,.282,.543,.427,.527,.199,true)
    parcel(.664,0,.408,.507,.456,.504,-.14)
  }
  for(const s of [-1,1]){
    b.ball(ice,s*.763,.018,.122,.647,.18,.539,lit,8)
    b.ball(white,s*.965,.044,.177,.289,.147,.311,lit,8)
    b.ball(white,s*.522,roof+.095,-.214,.733,.12,.244,lit,8)
  }
  return b.bake()
}
