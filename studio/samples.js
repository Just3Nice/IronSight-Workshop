// Four original, decorative meshes. Coordinates are arbitrary scene units.
// Only these examples declare their own preview anchor and pivot convention.
function workshopSamples(T){
  const spec={
    arc:{name:'ARC  •  07',anchor:[-.48,.612,0],family:'body'},
    nova:{name:'NOVA  •  02',anchor:[-.17,.642,0],family:'body'},
    halo:{name:'HALO',pivot:[0,0,0],family:'scope'},
    pulse:{name:'PULSE',pivot:[0,0,0],family:'scope'}
  };
  function build(key){
    if(!spec[key])throw Error('sample');
    const root=new T.Group();root.name=spec[key].name;
    const mat=(name,color,metalness=.72,roughness=.38)=>{
      const m=new T.MeshStandardMaterial({color,metalness,roughness});m.name=name;return m;
    };
    const body=mat('Titan','#505f71'),dark=mat('Carbon','#202934',.2,.66),
      light=mat('Quartz','#c6d5da'),ink=mat('Onyx','#121c29',.52,.45),
      accent=mat('Ember','#f6833e',.34,.34),aqua=mat('Ion','#56e6d2',.5,.24);
    let count=0;
    function mesh(g,m,x,y,z,r=0){
      const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.z=r;
      o.name=m.name+'_'+String(++count).padStart(3,'0');root.add(o);
      const p=g.getAttribute('uv');
      if(p){
        const box=new T.Box2();
        for(let i=0;i<p.count;i++)box.expandByPoint(new T.Vector2(p.getX(i),p.getY(i)));
        const v=box.getSize(new T.Vector2());
        for(let i=0;i<p.count;i++)p.setXY(i,.01+.98*(p.getX(i)-box.min.x)/(v.x||1),.01+.98*(p.getY(i)-box.min.y)/(v.y||1));
      }
      return o;
    }
    const block=(m,x,y,z,w,h,d,r=0)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,r);
    function plate(m,points,depth,z=0,bevel=.016){
      const path=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
      const geo=new T.ExtrudeGeometry(path,{depth,bevelEnabled:!!bevel,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,steps:1});
      geo.translate(0,0,-depth/2);return mesh(geo,m,0,0,z);
    }
    function barrel(m,x,y,z,length,r,dir='x',sides=28){
      const g=new T.CylinderGeometry(r,r,length,sides);
      if(dir==='x')g.rotateZ(Math.PI/2);
      else if(dir==='z')g.rotateX(Math.PI/2);
      return mesh(g,m,x,y,z);
    }
    const ring=(x,y,r,gauge,m)=>{const g=new T.TorusGeometry(r,gauge,8,40);g.rotateY(Math.PI/2);return mesh(g,m,x,y,0);};
    function both(fn){for(const h of [-1,1])fn(h);}
    const pins=(xy,z)=>both(h=>xy.forEach(([x,y])=>{
      barrel(ink,x,y,h*z,.028,.045,'z',12);barrel(body,x,y,h*(z+.016),.018,.024,'z',6);
    }));
    if(spec[key].family==='body'){
      const short=key==='nova',offset=short?-.88:.27,end=short?1.64:2.28;
      // Chamfered plates and narrow gaps separate the different paint targets.
      plate(body,[[-1.4,.37],[-1.18,.52],[.32,.52],[.65,.36],[.62,-.14],[.2,-.28],[-1.3,-.2]],.53);
      plate(ink,[[-1.39,.38],[-1.22,.46],[1.52,.42],[1.6,.1],[-1.38,.02]],.46);
      plate(dark,[[-1.15,-.07],[.54,-.02],[.38,-.4],[-.98,-.38]],.48);
      if(short){
        plate(light,[[-2.12,.3],[-1.75,.47],[-1.03,.4],[-1.02,-.31],[-1.83,-.43],[-2.12,-.34]],.48);
        block(ink,-2.13,-.035,0,.12,.79,.52);
      }else{
        plate(body,[[-3,.25],[-2.65,.38],[-1.24,.35],[-1.2,-.02],[-2.38,-.08],[-2.93,-.48]],.32);
        plate(light,[[-3,.26],[-2.77,.44],[-1.84,.44],[-1.67,.26],[-1.92,.08],[-2.99,.06]],.405);
        plate(dark,[[-3.13,.32],[-2.99,.29],[-2.9,-.43],[-3.04,-.53]],.46);
        both(h=>{for(let i=0;i<4;i++)block(ink,-2.74+i*.14,.22,.214*h,.053,.145,.02,-.43);});
        block(accent,-1.65,.15,0,.09,.44,.44);
      }
      const grip=short?-.03:-.73;
      plate(dark,[[grip-.15,-.23],[grip+.2,-.24],[grip-.07,-1.12],[grip-.42,-1.04]],.38);
      both(h=>{for(let i=0;i<5;i++)block(body,grip-.058-i*.028,-.49-i*.103,h*.203,.23,.02,.018,-.16);});
      block(body,grip+.31,-.57,0,.54,.054,.19);
      block(ink,grip+.56,-.42,0,.05,.32,.19);
      plate(body,[[offset-.24,-.18],[offset+.21,-.13],[offset+.38,-.89],[offset+.54,-1.18],[offset+.03,-1.34],[offset-.12,-.91]],.37);
      plate(ink,[[offset+.02,-1.3],[offset+.53,-1.14],[offset+.58,-1.25],[offset+.04,-1.425]],.413);
      both(h=>{for(let i=0;i<3;i++)block(dark,offset+.012+i*.115,-.81,h*.2,.055,.62,.018,.244);});
      plate(light,[[.47,.47],[end-.12,.46],[end,.34],[end,-.045],[end-.17,-.19],[.45,-.14]],.49);
      both(h=>{
        const z=h*.266;
        plate(light,[[-1.31,.335],[-1.1,.455],[.22,.449],[.37,.331],[.21,.014],[-1.28,.045]],.021,h*.292,.007);
        plate(body,[[-1.215,.219],[-1.05,.356],[-.32,.343],[-.486,.108],[-1.21,.115]],.025,h*.318,.006);
        block(accent,-.11,.235,h*.326,.21,.264,.019,-.44);
        block(dark,.084,.234,h*.323,.075,.265,.015,-.44);
        block(aqua,-.99,.226,h*.343,.28,.039,.022);
        plate(dark,[[.51,.034],[end-.06,.035],[end-.14,-.092],[.55,-.09]],.025,z,.006);
        const slots=short?5:8;
        for(let i=0;i<slots;i++)block(ink,.637+i*.193,.25,z,.087,.189,.03,-.51);
        for(let i=0;i<3;i++)block(accent,end-.218-i*.093,-.026,h*.292,.044,.068,.029,-.5);
        block(ink,-.79,-.086,h*.284,.75,.052,.032);
      });
      pins([[-1.18,-.11],[.21,-.067],[.49,.33],[end-.106,.189]],.29);
      barrel(ink,end+.29,.119,0,.71,.097);
      barrel(body,end+.633,.119,0,.49,.15);
      for(let i=0;i<4;i++)barrel(dark,end+.47+i*.102,.119,0,.039,.163);
      barrel(ink,end+.88,.119,0,.028,.104);
      barrel(accent,end+.17,.119,0,.09,.124);
      const y=spec[key].anchor[1];
      block(ink,0,y-.084,0,2.85,.1,.373);
      for(let i=0;i<20;i++)block(body,-1.34+i*.141,y-.035,0,.105,.07,.359);
      block(dark,1.115,y+.056,0,.12,.154,.21);
      block(accent,1.115,y+.125,0,.127,.038,.218);
      block(dark,-1.25,y+.028,0,.155,.112,.34);
    }else{
      const tube=key==='pulse';
      const w=tube?1.02:.62;
      block(dark,0,.061,0,w,.122,.409);
      block(body,0,.144,0,w-.056,.062,.453);
      for(const x of [-w*.34,w*.34])barrel(ink,x,.069,0,.488,.048,'z',10);
      if(!tube){
        block(body,0,.199,0,.549,.07,.427);
        both(h=>{
          plate(light,[[-.19,.213],[-.048,.229],[.083,.6],[-.065,.6]],.073,.182*h,.009);
          block(accent,.148,.217,.224*h,.112,.044,.018);
        });
        block(light,.015,.607,0,.149,.064,.425);
        block(aqua,.034,.421,0,.029,.297,.29,-.26);
        block(ink,-.234,.217,0,.132,.072,.243);
        barrel(accent,.188,.285,0,.1,.091,'y');
      }else{
        barrel(body,0,.409,0,1.208,.224);
        for(const x of [-.552,.552]){
          barrel(dark,x,.409,0,.198,.27);
          for(let i=0;i<4;i++)ring(x-.063+.04*i,.409,.269,.009,body);
          barrel(aqua,Math.sign(x)*.655,.409,0,.025,.207);
          ring(Math.sign(x)*.664,.409,.227,.035,ink);
        }
        for(const x of [-.312,.31])ring(x,.409,.22,.026,accent);
        barrel(dark,0,.665,0,.153,.109,'y',16);
        barrel(light,0,.739,0,.034,.112,'y',16);
        barrel(ink,0,.397,0,.624,.13,'z',24);
        for(const z of [-.32,.32])barrel(accent,0,.397,z,.018,.08,'z',14);
      }
    }
    return root;
  }
  return {spec,build};
}
