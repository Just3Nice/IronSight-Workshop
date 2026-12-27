// Only used by the offline test harness. The user's generated builds contain no probe.
async function commonChecks(){
  const {Local}=Q;
  const ok=(value,why)=>{if(!value)throw Error(why);};
  const eq=(actual,expected,why)=>ok(JSON.stringify(actual)===JSON.stringify(expected),why+' '+JSON.stringify(actual).slice(0,120));
  const ui=id=>document.getElementById(id);
  const bad=()=>ui('dInfo').open;
  function close(){
    const error=ui('infoB').innerText;
    if(bad())ui('dInfo').close();
    return error;
  }
  const write=Local.save,files=[];
  Local.save=async (name,data)=>{files.push({name,data});return true;};
  const pack=()=>{const f=files.at(-1);ok(f&&f.name.endsWith('.zip'),'no ZIP '+close());return fflate.unzipSync(f.data);};
  const find=(files,end)=>files[Object.keys(files).find(k=>k.endsWith(end))];
  const json=(files,end)=>JSON.parse(new TextDecoder().decode(find(files,end)));
  const glb=async files=>{
    const data=find(files,'.glb');
    const buf=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
    Local.validGlb(buf,true);
    const pack=await new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej));
    const scene=await Local.mesh.order(pack);
    // Check against the GLB's own node list, independent of the sort routine.
    const chunk=new DataView(buf).getUint32(12,true);
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,chunk)));
    const check=(parent,list=[])=>{
      if(!list.length)return;
      const order=parent.children.filter(c=>Number.isInteger(pack.parser.associations.get(c)?.nodes));
      eq(order.map(c=>pack.parser.associations.get(c).nodes),list,'declared GLB node order');
      order.forEach((node,i)=>check(node,doc.nodes[list[i]].children));
    };
    check(scene,doc.scenes[doc.scene??0].nodes);
    return scene;
  };
  const makeModel=async()=>{
    const root=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:0x148e93});
    mat.name='layer A';
    for(let i=0;i<2;i++){
      const m=new THREE.Mesh(new THREE.BoxGeometry(1+i,0.5,0.5),mat);
      m.name='Block'+i;m.position.x=i*3;root.add(m);
    }
    return Local.glbOf(root);
  };
  const failExport=async fn=>{
    const n=files.length,old=THREE.GLTFExporter.prototype.parse;
    THREE.GLTFExporter.prototype.parse=(_,res,rej)=>rej(new Error('Simulated GLB error'));
    try{await fn();ok(bad()&&close().includes('GLB')&&files.length===n,'partial ZIP on GLB error');}
    finally{THREE.GLTFExporter.prototype.parse=old;}
  };
  const race=async(task,change)=>{
    const real=Local.glbOf;let done;
    const gate=new Promise(r=>{done=r;});
    Local.glbOf=async root=>{await gate;return real(root);};
    try{const job=task();change();done();await job;ok(!bad(),'export race '+close());}
    finally{done();Local.glbOf=real;}
  };
  const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
  const file=(json,end)=>new File([JSON.stringify(json)],'example.'+end+'.json',{type:'application/json'});
  const expectReject=async(fn,why)=>{let rejected=false;try{await fn();}catch{rejected=true;}ok(rejected,why);};
  return {ok,eq,ui,bad,close,files,pack,find,json,glb,makeModel,failExport,race,b64,file,expectReject,write};
}
