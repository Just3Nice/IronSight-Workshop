// Pure geometry for the optional XZ plan editor. Lengths are centimetres.
// Nothing in a .map.json v1 brush needs a custom schema to be read back.
function planShape(){
  'use strict';
  const L=[[0,0],[400,0],[400,100],[150,100],[150,300],[0,300]];
  const triangle=[[0,0],[300,0],[0,220]];
  const test=(condition,k='outline')=>{if(!condition)throw Object.assign(Error(k),{plan:k});};
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=100000);
  const area=points=>Math.abs(points.reduce((sum,[x,z],i)=>{
    const [a,b]=points[(i+1)%points.length];return sum+x*b-z*a;
  },0))/20000;
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const orient=(...args)=>{const v=cross(...args);return Math.abs(v)<1e-7?0:Math.sign(v);};
  const on=(a,b,c)=>c.every((x,i)=>x<=Math.max(a[i],b[i])&&x>=Math.min(a[i],b[i]));
  function intersect(a,b,c,d){
    const p=orient(a,b,c),q=orient(a,b,d),s=orient(c,d,a),t=orient(c,d,b);
    return (p*q<0&&s*t<0)||(!p&&on(a,b,c))||(!q&&on(a,b,d))||(!s&&on(c,d,a))||(!t&&on(c,d,b));
  }
  function regular(n,r=150){
    test(Number.isInteger(n)&&n>=3&&n<=64,'sides');
    test(Number.isFinite(r)&&r>=1&&r<=25000,'radius');
    return Array.from({length:n},(_,i)=>{
      const a=i*Math.PI*2/n-Math.PI*.5;
      return [r*(1+Math.cos(a)),r*(1+Math.sin(a))].map(x=>+x.toFixed(7));
    });
  }
  function check(a){
    test(a&&a.v===1&&Array.isArray(a.points)&&a.points.length>=3&&a.points.length<=128&&a.points.every(point));
    test(Number.isFinite(a.height)&&a.height>=1&&a.height<=100000,'height');
    test(typeof a.color==='string'&&/^#[a-f0-9]{6}$/i.test(a.color));
    const p=a.points,n=p.length;
    for(let i=0;i<n;i++){
      const b=p[(i+1)%n];
      test(Math.hypot(b[0]-p[i][0],b[1]-p[i][1])>=.01);
      test(orient(p[(i+n-1)%n],p[i],b)!==0);
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        test(!intersect(p[i],b,p[j],p[(j+1)%n]));
      }
    }
    test(area(p)>1e-6);
    return {v:1,points:p.map(pair=>pair.slice()),height:a.height,color:a.color};
  }
  function centre(p){
    return [0,1].map(i=>(Math.max(...p.map(q=>q[i]))+Math.min(...p.map(q=>q[i])))*.5);
  }
  function preset(kind,n=8,r=150){
    test(['L','triangle','round'].includes(kind));
    return check({v:1,points:kind==='L'?L:kind==='triangle'?triangle:regular(n,r),
      height:kind==='triangle'?14:20,color:kind==='L'?'#36ad9d':kind==='triangle'?'#f09b5d':'#678ddd'});
  }
  function build(T,profile){
    const plan=check(profile),[x,z]=centre(plan.points);
    const outline=new T.Shape(plan.points.map(([u,v])=>new T.Vector2((u-x)/100,(z-v)/100)));
    const g=new T.ExtrudeGeometry(outline,{depth:plan.height/100,bevelEnabled:false,steps:1});
    g.rotateX(-Math.PI*.5);g.computeBoundingBox();g.computeBoundingSphere();
    const m=new T.Mesh(g,new T.MeshStandardMaterial({color:plan.color,metalness:.02,roughness:.85}));
    m.name='Plan';m.userData.revivalPlan=plan;
    return m;
  }
  // The cut is local to the selected cuboid. Both centres shift under the
  // same rotation and scale. Preserve any source surface, appearance and group.
  function cut(d,axis,cm,id,position,defaults){
    test(d?.type==='brush'&&['box','wall','floor','cover'].includes(d.ref)&&!d.locked&&!d.hidden,'cuboid');
    test((axis===0||axis===2)&&Number.isFinite(cm)&&typeof id==='string'&&id.length&&id!==d.id,'cutRange');
    const size=d.size||defaults?.[d.ref]?.[2];
    test(size?.length===3,'cuboid');
    const width=size[axis]*100;
    test(cm>=1&&cm<=width-1,'cutRange');
    return [0,1].map(i=>{
      const part=structuredClone(d),p=[0,0,0];
      part.size=size.slice();part.size[axis]=(i?width-cm:cm)/100;
      p[axis]=(i?cm:cm-width)/200;
      part.pos=position(d,p).map(n=>+(n*100).toFixed(8));
      if(i)part.id=id;
      return part;
    });
  }
  return {check,regular,preset,area,centre,build,cut};
}
if(typeof module==='object'&&module.exports)module.exports=planShape;
