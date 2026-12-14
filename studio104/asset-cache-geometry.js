const decodedPartCache104=createDecodedPartCache104((p,mutable)=>{
 const vertexCount=mutable.vertexCount,uv=new Uint16Array(b64buf(p.uv)),idx=new Uint16Array(b64buf(p.idx));
 if(uv.length!==vertexCount*2||!idx.length||idx.length%3)throw new Error("Несогласованные массивы геометрии.");
 for(let k=0;k<idx.length;k++)if(idx[k]>=vertexCount)throw new Error("Индекс геометрии выходит за границы вершин.");
 const pid=p.pid?new Uint8Array(b64buf(p.pid)):null;
 if(pid&&pid.length!==vertexCount)throw new Error("Несогласованная карта частей геометрии.");
 return {uv,idx,pid,camo:!!p.camo&&!!p.pid,scale:p.scale,nTri:idx.length/3};
},p=>{
 const pos=new Float32Array(b64buf(p.pos)),nrm=new Int8Array(b64buf(p.nrm)),vertexCount=pos.length/3;
 if(!Number.isInteger(vertexCount)||!vertexCount||nrm.length!==pos.length)throw new Error("Несогласованные массивы геометрии.");
 for(let k=0;k<pos.length;k++)if(!Number.isFinite(pos[k]))throw new Error("Геометрия содержит NaN или Infinity.");
 return {pos,nrm,vertexCount};
});
