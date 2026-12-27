// Local audit of a user's ZIP, independent of the launcher and Three's loader.
// Read the active GLB scene, numeric transforms, triangle positions, indices
// and untextured base colours. No URI, image or embedded script is executed.
function mapGlbReader(T,parse){
  'use strict';
  const fail=(ok,key='glb')=>{if(!ok)throw Object.assign(Error(key),{mapCode:key});};
  const int=n=>Number.isSafeInteger(n)&&n>=0;
  const pick=(a,k)=>{fail(Array.isArray(a)&&int(k)&&k<a.length&&a[k]);return a[k];};
  const vec=(v,n)=>{fail(Array.isArray(v)&&v.length===n&&v.every(Number.isFinite));return v;};
  const utf8=new TextDecoder('utf-8',{fatal:true});
  const allowance=()=>({nodes:40000,vertices:3000000,indices:3000000});
  function read(raw,budget=allowance()){
    const bytes=raw instanceof Uint8Array?raw:new Uint8Array(raw);
    const size=bytes.length,view=new DataView(bytes.buffer,bytes.byteOffset,size);
    const u32=p=>view.getUint32(p,true);
    fail(size>=36&&size<=128*1048576&&u32(0)===0x46546c67&&u32(4)===2&&u32(8)===size);
    const jsonSize=u32(12),bin=28+jsonSize;
    fail(jsonSize>=4&&jsonSize<=16*1048576&&jsonSize%4===0&&u32(16)===0x4e4f534a&&bin<=size);
    const data=parse(utf8.decode(bytes.subarray(20,20+jsonSize)));
    fail(data?.asset?.version==='2.0'&&u32(bin-4)===0x004e4942&&u32(bin-8)===size-bin&&(size-bin)%4===0);
    fail(data.buffers?.length===1&&data.buffers[0].uri==null);
    const byteCount=data.buffers[0].byteLength;
    fail(int(byteCount)&&byteCount<=size-bin&&size-bin-byteCount<4);
    // Unsupported compressed or animated geometry must not get a green tick.
    fail((data.extensionsRequired||[]).every(e=>['KHR_materials_unlit','KHR_texture_transform','KHR_materials_emissive_strength','KHR_lights_punctual'].includes(e)),'unsupported');
    fail(!data.animations?.length,'unsupported');
    const cache=new Map(),materials=new Map(),used=new Set();
    function attribute(id,point){
      const a=pick(data.accessors,id),v=pick(data.bufferViews,a.bufferView);
      const n=point?3:1,type=a.componentType,bytesPer=type===5121?1:type===5123?2:4;
      fail(!a.sparse&&!a.normalized&&v.buffer===0&&!v.extensions?.EXT_meshopt_compression,'unsupported');
      fail(point?a.type==='VEC3'&&type===5126:a.type==='SCALAR'&&[5121,5123,5125].includes(type),'unsupported');
      const b=v.byteOffset??0,k=a.byteOffset??0,m=a.count,stride=v.byteStride??n*bytesPer;
      fail(int(b)&&int(k)&&int(m)&&m>0&&int(v.byteLength)&&int(stride)&&stride>=n*bytesPer&&stride<=252);
      fail(k%bytesPer===0&&(b+k)%bytesPer===0&&stride%bytesPer===0);
      fail(b+v.byteLength<=byteCount&&k+(m-1)*stride+n*bytesPer<=v.byteLength);
      if(point){budget.vertices-=m;fail(budget.vertices>=0,'budget');}
      else{budget.indices-=m;fail(budget.indices>=0,'budget');}
      if(cache.has(id))return cache.get(id);
      const out=point?new Float32Array(m*3):new Uint32Array(m);
      for(let i=0;i<m;i++){
        const pos=bin+b+k+i*stride;
        if(point)for(let j=0;j<3;j++){
          const value=view.getFloat32(pos+j*4,true);
          fail(Number.isFinite(value)&&Math.abs(value)<=1e9);out[i*3+j]=value;
        }
        else out[i]=bytesPer===1?view.getUint8(pos):bytesPer===2?view.getUint16(pos,true):u32(pos);
      }
      const attr=new T.BufferAttribute(out,n);
      cache.set(id,attr);return attr;
    }
    function appearance(id){
      if(materials.has(id))return materials.get(id);
      const src=id==null?{}:pick(data.materials,id);
      const col=vec(src.pbrMetallicRoughness?.baseColorFactor??[1,1,1,1],4);
      fail(col.every(n=>n>=0&&n<=1));
      const material=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true,roughness:.8,metalness:0,
        color:new T.Color(col[0],col[1],col[2]),opacity:col[3],transparent:col[3]<1});
      materials.set(id,material);return material;
    }
    function node(id,depth){
      fail(depth<=96&&--budget.nodes>=0,'budget');
      fail(!used.has(id));used.add(id);
      const def=pick(data.nodes,id),obj=new T.Group();
      obj.name=typeof def.name==='string'?def.name:'';
      const extra=def.extras;
      if(extra&&typeof extra==='object')for(const k of ['mapId','groupId','surface','locked','collision','type','ref']){
        if(Object.hasOwn(extra,k))obj.userData[k]=extra[k];
      }
      fail(def.skin==null&&!def.extensions?.EXT_mesh_gpu_instancing,'unsupported');
      if(def.matrix!=null){
        fail(def.translation==null&&def.rotation==null&&def.scale==null);
        const m=vec(def.matrix,16);fail(m[3]===0&&m[7]===0&&m[11]===0&&m[15]===1);
        obj.matrix.fromArray(m);obj.matrixAutoUpdate=false;
      }else{
        if(def.translation)obj.position.fromArray(vec(def.translation,3));
        if(def.scale)obj.scale.fromArray(vec(def.scale,3));
        if(def.rotation){
          obj.quaternion.fromArray(vec(def.rotation,4));fail(Math.abs(obj.quaternion.length()-1)<1e-4);
        }
      }
      if(def.mesh!=null){
        const mesh=pick(data.meshes,def.mesh);
        fail(Array.isArray(mesh.primitives)&&mesh.primitives.length>0);
        for(const p of mesh.primitives){
          fail(--budget.nodes>=0,'budget');
          fail((p.mode??4)===4&&!p.targets&&!p.extensions?.KHR_draco_mesh_compression,'unsupported');
          const geometry=new T.BufferGeometry();
          const pos=attribute(p.attributes?.POSITION,true);
          geometry.setAttribute('position',pos);
          if(p.indices!=null){
            const indices=attribute(p.indices,false);
            fail(indices.count%3===0&&indices.array.every(v=>v<pos.count));
            geometry.setIndex(indices);
          }else fail(pos.count%3===0);
          obj.add(new T.Mesh(geometry,appearance(p.material)));
        }
      }
      for(const child of def.children||[])obj.add(node(child,depth+1));
      return obj;
    }
    const scene=pick(data.scenes,data.scene??0);
    fail(Array.isArray(scene.nodes)&&scene.nodes.length>0);
    const root=new T.Group();
    for(const id of scene.nodes)root.add(node(id,0));
    root.updateMatrixWorld(true);
    root.traverse(o=>fail(o.matrixWorld.elements.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e10)));
    return root;
  }
  function imports(doc){
    const base=new T.Group(),loaded=new Map(),bytes=allowance();
    const resources=new Map();
    let count=0;
    for(const row of doc.objects){
      if(row.hidden||row.type!=='import')continue;
      if(!loaded.has(row.ref)){
        const src=doc.imports[row.ref].glb;
        fail(typeof src==='string'&&src.length<90*1048576);
        const mesh=read(Uint8Array.from(atob(src),c=>c.charCodeAt(0)),bytes);
        let n=0;mesh.traverse(()=>{n++;});resources.set(row.ref,n);
        loaded.set(row.ref,mesh);
      }
      count+=resources.get(row.ref);fail(count<=40000,'budget');
      const container=new T.Group();container.userData.mapId=row.id;
      const a=row.rot||[0,0,0];
      container.position.fromArray(row.pos).multiplyScalar(.01);
      container.rotation.set(...a.map(v=>v*Math.PI/180),'YXZ');
      container.scale.setScalar(row.scale??1);
      container.add(loaded.get(row.ref).clone(true));
      base.add(container);
    }
    base.updateMatrixWorld(true);
    return base.children.length?base:null;
  }
  return {read,imports};
}
if(typeof module==='object'&&module.exports)module.exports=mapGlbReader;
