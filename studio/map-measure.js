// Map Maker v1. Scene geometry is measured *after* a GLB has been reopened.
// This code never trusts pos_cm, rot_deg, mesh bounds or a preview image as
// evidence of correct vertex placement. Input geometry remains read-only.
function mapMeasure(T,restoreOrder){
  'use strict';
  const metre=2e-5,areaTolerance=1e-4,limit=3000000;
  const bruteLimit=1500000;
  const rad=x=>x*Math.PI/180;
  const number=v=>Number.isFinite(v);
  const near=(x,y,t=metre)=>Math.abs(x-y)<=t;
  function insist(ok,key){if(!ok)throw Object.assign(Error(key),{metric:key});}
  const metric=(vertices=0)=>({vertices,triangles:0,area:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
  const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const vector=(x,y,z)=>new T.Vector3(x,y,z);
  const extent=b=>Math.max(1,...b.min.map(Math.abs),...b.max.map(Math.abs));
  const epsilon=b=>Math.max(metre,extent(b)*.0000004);
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  // Independent of the editor's place(), Object3D and Euler setters. Apply
  // scale then Z, X and Y rotations, with the bottom centre as the origin.
  function position(d,p){
    let [x,y,z]=p.map(v=>v*(d.scale??1));
    const [rx,ry,rz]=(d.rot||[0,0,0]).map(rad),s=Math.sin,c=Math.cos;
    [x,y]=[x*c(rz)-y*s(rz),x*s(rz)+y*c(rz)];
    [y,z]=[y*c(rx)-z*s(rx),y*s(rx)+z*c(rx)];
    [x,z]=[x*c(ry)+z*s(ry),-x*s(ry)+z*c(ry)];
    return [x+d.pos[0]/100,y+d.pos[1]/100,z+d.pos[2]/100];
  }
  function expectedBrush(d,size){
    const points=[];
    const add=(...p)=>points.push(position(d,p.map((v,k)=>v*size[k])));
    function box(x0,x1,y0,y1,z0,z1){
      for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])add(x,y,z);
    }
    if(d.ref==='stairs'){
      for(let i=0;i<10;i++)box(-.5,.5,0,(i+1)/10,-.5+i/10,-.5+(i+1)/10);
    }else if(d.ref==='ramp'){
      for(const x of [-.5,.5]){add(x,0,-.5);add(x,0,.5);add(x,1,-.5);}
    }else if(d.ref==='door'){
      box(-.5,-.25,0,1,-.5,.5);box(.25,.5,0,1,-.5,.5);box(-.25,.25,.8,1,-.5,.5);
    }else if(d.ref==='cyl'){
      for(const y of [0,1]){
        add(0,y,0);
        for(let i=0;i<24;i++)add(Math.sin(Math.PI*i/12)/2,y,Math.cos(Math.PI*i/12)/2);
      }
    }else box(-.5,.5,0,1,-.5,.5);
    return {points,triangles:({stairs:120,door:36,cyl:96,ramp:8})[d.ref]||12};
  }
  function dispose(root){
    const owned=new Set();
    root.traverse(o=>{
      if(o.geometry)owned.add(o.geometry);
      for(const mat of [].concat(o.material||[])){
        owned.add(mat);
        for(const x of Object.values(mat))if(x?.isTexture)owned.add(x);
      }
    });
    for(const v of owned){v.dispose?.();if(v.isTexture)v.image?.close?.();}
  }
  async function load(raw){
    const buf=raw instanceof ArrayBuffer?raw:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
    const pack=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(buf,'',resolve,reject));
    insist(pack.scene,'scene');
    if(restoreOrder)await restoreOrder(pack);
    pack.scene.updateMatrixWorld(true);
    return pack.scene;
  }
  function traverse(root,visit,budget={left:limit}){
    root.updateWorldMatrix(true,true);
    const p=[vector(),vector(),vector()];
    root.traverseVisible(o=>{
      if(!o.isMesh)return;
      insist(!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences?.some(v=>v!==0),'dynamic');
      const geo=o.geometry,index=geo.getIndex(),a=geo.getAttribute('position');
      insist(a&&a.itemSize===3,'position');
      const n=index?index.count:a.count;
      insist(Number.isSafeInteger(n)&&n>0&&n%3===0,'indices');
      budget.left-=n;insist(budget.left>=0,'budget');
      for(let i=0;i<n;i+=3){
        for(let j=0;j<3;j++){
          const k=index?index.getX(i+j):i+j;
          insist(k>=0&&k<a.count&&Number.isInteger(k),'indices');
          const v=p[j].fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld);
          insist(number(v.x)&&number(v.y)&&number(v.z),'nonfinite');
        }
        visit(p[0],p[1],p[2],o);
      }
    });
  }
  function sample(root,budget){
    // Store triples in chunks instead of millions of tiny JS arrays. The
    // reference and exported positions together take at most 144 MB.
    const m=metric(),ab=vector(),ac=vector(),chunks=[];
    let data=null,offset=0;
    const colours=new Set(),sequence=[];
    let orderedColour=null;
    const getPoint=(index,tmp)=>{
      const b=chunks[Math.floor(index/4096)],at=3*(index%4096);
      tmp[0]=b[at];tmp[1]=b[at+1];tmp[2]=b[at+2];return tmp;
    };
    let previous=null;
    traverse(root,(a,b,c,o)=>{
      if(previous!==o){
        previous=o;
        for(const mat of [].concat(o.material||[]))if(mat.color){
          const col=mat.color.getHexString();
          colours.add(col);if(orderedColour!==col)sequence.push(col);
          orderedColour=col;
        }
      }
      m.triangles++;
      m.area+=.5*ab.subVectors(b,a).cross(ac.subVectors(c,a)).length();
      for(const v of [a,b,c]){
        if(!data||offset===data.length){
          if(!data){data=new Float64Array(3*64);chunks.push(data);}
          else if(data.length<3*4096){
            const larger=new Float64Array(data.length*4);
            larger.set(data);chunks[chunks.length-1]=data=larger;
          }else{data=new Float64Array(3*4096);chunks.push(data);offset=0;}
        }
        data[offset++]=v.x;data[offset++]=v.y;data[offset++]=v.z;
        m.vertices++;
        for(let k=0;k<3;k++){
          const n=v.getComponent(k);m.min[k]=Math.min(m.min[k],n);m.max[k]=Math.max(m.max[k],n);
        }
      }
    },budget);
    insist(m.vertices>0,'empty');
    return {m,chunks,getPoint,colours:[...colours].sort(),sequence};
  }
  function idMap(scene,doc){
    const allowed=new Set(doc.objects.map(x=>x.id));
    const result=new Map();
    let duplicate=false,unknown=false,loose=false;
    function visit(o){
      const data=o.userData||{};
      let k=data.mapId;
      // Older exports sometimes preserve the ID only at the end of the node name.
      const name=String(o.name?.includes('#')?o.name:data.name||o.name||'');
      if(!k&&name.includes('#'))k=name.slice(name.lastIndexOf('#')+1);
      if(k){
        if(result.has(k))duplicate=true;
        if(!allowed.has(k))unknown=true;
        result.set(k,o);
        return;
      }
      if(o.isMesh)loose=true;
      o.children.forEach(visit);
    }
    visit(scene);
    const visible=doc.objects.filter(d=>!d.hidden);
    const isolated=!result.size&&visible.length===1&&loose;
    if(isolated){result.set(visible[0].id,scene);loose=false;}
    return {result,duplicate,unknown,loose,isolated};
  }
  function corners(a,b){
    let max=0;
    for(const v of a){
      let best=Infinity;
      for(const u of b)best=Math.min(best,distance(v,u));
      max=Math.max(max,best);
    }
    return max;
  }
  function compare(doc,root,reference=null,defaults={}){
    const actual=idMap(root,doc),expected=reference?idMap(reference,doc):null;
    const budget={left:limit},refBudget={left:limit},order=[...actual.result.keys()];
    const report={format:'revival-geometry-check',version:1,unit:'m',tolerance:metre,
      reference:!!reference,match:actual.isolated?'isolated':'id',objects:doc.objects.length,hidden:0,visible:0,locked:0,checked:0,triangles:0,
      maxVertexError:0,maxAreaError:0,colourChecks:0,reordered:false,errors:[],unchecked:0};
    const issue=(kind,row=0,detail={})=>{if(report.errors.length<32)report.errors.push({kind,row,...detail});};
    if(actual.duplicate)issue('duplicate');
    if(actual.unknown)issue('unknown');
    if(actual.loose)issue('unidentified');
    let previous=-1;
    const orderById=new Map(order.map((id,i)=>[id,i]));
    for(const [i,d] of doc.objects.entries()){
      const row=i+1;
      if(d.locked)report.locked++;
      const node=actual.result.get(d.id),original=expected?.result.get(d.id);
      if(d.hidden){report.hidden++;if(node)issue('hidden',row);continue;}
      report.visible++;
      if(!node){issue('missing',row);continue;}
      const index=orderById.get(d.id);
      if(index<previous)report.reordered=true;
      previous=index;
      try{
        const {m,chunks,getPoint,colours,sequence}=sample(node,budget);
        report.triangles+=m.triangles;
        const tolerance=epsilon(m);
        report.tolerance=Math.max(tolerance,report.tolerance);
        let error=0,measured=false;
        if(!actual.isolated){
          const n=node.userData;
          if(n.type!=null&&n.type!==d.type||n.ref!=null&&n.ref!==d.ref)issue('identity',row);
          if(n.locked!=null&&n.locked!==!!d.locked||n.collision!=null&&n.collision!==(d.collision!==false))issue('flags',row);
          if(n.mapId&&(!equal(n.surface??null,d.surface??null)||!equal(n.groupId??null,d.group??null)))issue('surfaceOrGroup',row);
          const basis=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
          for(const p of basis)error=Math.max(error,distance(position(d,p),vector(...p).applyMatrix4(node.matrixWorld).toArray()));
        }
        if(d.type==='brush'){
          const dims=d.size||defaults[d.ref]?.[2];
          if(dims){
            const e=expectedBrush(d,dims);
            if(m.triangles!==e.triangles)issue('triangles',row,{expected:e.triangles,actual:m.triangles});
            if(m.vertices<=5000){
              const points=Array.from({length:m.vertices},(_,i)=>getPoint(i,[]));
              error=Math.max(error,corners(points,e.points),corners(e.points,points));
              measured=true;
            }
          }
          const color=d.color||defaults[d.ref]?.[3];
          if(color!=null){
            report.colourChecks++;
            if(!equal(colours,[new T.Color(color).getHexString()]))issue('colour',row);
          }
        }
        if(original){
          const ref=sample(original,refBudget);
          if(!equal(colours,ref.colours)||!equal(sequence,ref.sequence))issue('material',row);
          if(ref.m.vertices!==m.vertices)issue('topology',row,{expected:ref.m.vertices,actual:m.vertices});
          else for(let j=0;j<chunks.length;j++){
            const a=chunks[j],b=ref.chunks[j];
            for(let k=0;k<a.length;k+=3)error=Math.max(error,Math.hypot(a[k]-b[k],a[k+1]-b[k+1],a[k+2]-b[k+2]));
          }
          const area=Math.abs(ref.m.area-m.area);
          report.maxAreaError=Math.max(report.maxAreaError,area);
          if(area>Math.max(areaTolerance,ref.m.area*2e-5))issue('area',row,{expected:ref.m.area,actual:m.area});
          measured=true;
        }
        if(measured)report.checked++;else report.unchecked++;
        report.maxVertexError=Math.max(report.maxVertexError,error);
        if(error>tolerance)issue('world',row,{delta:error,tolerance});
      }catch(e){
        report.unchecked++;
        if(!['dynamic','budget'].includes(e.metric))issue(e.metric||'geometry',row);
      }
    }
    report.status=report.errors.length?'failed':report.unchecked?'partial':'passed';
    return report;
  }
  const cross=(p,a,b)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  const area=poly=>poly.reduce((s,p,i)=>{
    const q=poly[(i+1)%poly.length];return s+p[0]*q[1]-q[0]*p[1];
  },0)/2;
  function clip(polygon,convex){
    let out=polygon;
    const sign=Math.sign(area(convex));
    for(let k=0;k<convex.length&&out.length;k++){
      const a=convex[k],b=convex[(k+1)%convex.length],input=out;out=[];
      for(let j=0;j<input.length;j++){
        const p=input[j],q=input[(j+1)%input.length],u=cross(p,a,b)*sign,v=cross(q,a,b)*sign;
        if(u>=0)out.push(p);
        if((u>=0)!==(v>=0)){
          const t=u/(u-v);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);
        }
      }
    }
    return Math.abs(area(out));
  }
  function top(root,kind){
    const isL=kind==='L';
    insist(isL||kind==='cut','fixture');
    const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    const zones=isL?[rect(0,0,4,1),rect(0,1,1.5,3)]:[rect(0,0,1,2),rect(1,0,4,2)];
    const target=isL?[4,3]:[2,6];
    let y=-Infinity;
    traverse(root,(a,b,c)=>{y=Math.max(y,a.y,b.y,c.y);});
    insist(Number.isFinite(y),'top');
    const projected=[0,0],list=[],seams=[[],[]];
    let total=0,overlap=0,crossing=0,wrongWay=0,pairs=0;
    traverse(root,(a,b,c)=>{
      if(!near(a.y,y)||!near(b.y,y)||!near(c.y,y))return;
      const tri=[a,b,c].map(p=>[p.x,p.z]);
      const size=area(tri);
      if(Math.abs(size)<1e-12)return;
      if(size>0)wrongWay++;
      total+=Math.abs(size);
      zones.forEach((z,i)=>projected[i]+=clip(tri,z));
      const xs=tri.map(p=>p[0]),zs=tri.map(p=>p[1]);
      const lo=Math.min(...xs),hi=Math.max(...xs);
      if(!isL){
        if(lo<1-metre&&hi>1+metre)crossing++;
        const edge=tri.filter(p=>near(p[0],1)).map(p=>p[1]);
        if(edge.length===2)seams[hi<=1+metre?0:1].push([Math.min(...edge),Math.max(...edge)]);
      }
      list.push({tri,lo,hi,z0:Math.min(...zs),z1:Math.max(...zs)});
    });
    list.sort((a,b)=>a.lo-b.lo);
    for(let i=0;i<list.length;i++){
      const a=list[i];
      for(let j=i+1;j<list.length&&list[j].lo<a.hi;j++){
        const b=list[j];insist(++pairs<=bruteLimit,'budget');
        if(a.z1>b.z0&&b.z1>a.z0)overlap+=clip(a.tri,b.tri);
      }
    }
    function complete(intervals){
      let end=0;
      for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){
        if(!near(lo,end)||hi<lo)return false;
        end=hi;
      }
      return near(end,2);
    }
    const seam=isL?null:seams.every(complete);
    const outside=Math.max(0,total-projected[0]-projected[1]);
    const ok=list.length>0&&!wrongWay&&!crossing&&overlap<=areaTolerance&&seam!==false&&outside<=areaTolerance&&
      target.every((v,i)=>near(v,projected[i],areaTolerance));
    return {kind,ok,topTriangles:list.length,topY:y,expected:target,areas:projected,total,overlap,outside,crossing,seam,wrongWay,areaTolerance};
  }
  return {load,compare,top,position,expectedBrush,sample,dispose,area,clip,metre,areaTolerance};
}
if(typeof module==='object'&&module.exports)module.exports=mapMeasure;
