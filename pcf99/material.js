
function vtf97(bytes,index=0){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),u=i=>d.getUint32(i,true),h=i=>d.getUint16(i,true);
 if(u(0)!==0x00465456||u(4)!==7||u(8)>5||u(20)&0x4000)throw Error('VTF');
 const ver=u(8),W=h(16),H=h(18),fmt=u(52),mips=bytes[56],frames=h(24);
 if(!W||!H||W>4096||H>4096||!frames||!mips||mips>16||ver>=2&&h(63)>1)throw Error('size');
 function size(w,h,f){
  if(f===0xffffffff||!w||!h)return 0;
  if([13,14,15,20].includes(f))return Math.ceil(w/4)*Math.ceil(h/4)*([13,20].includes(f)?8:16);
  if([0,1,11,12,16].includes(f))return w*h*4;
  if([2,3].includes(f))return w*h*3;
  if(f===22)return w*h*2;
  if(f===5||f===8)return w*h;
  throw Error('format '+f)
 }
 let p=u(12)+size(bytes[61],bytes[62],u(57));
 if(ver>=3){const n=u(68);if(n>128)throw Error('resources');for(let i=0;i<n;i++)if((u(80+8*i)&0xffffff)===48)p=u(84+8*i)}
 for(let m=mips-1;m>0;m--)p+=size(Math.max(1,W>>m),Math.max(1,H>>m),fmt)*frames;
 if(index>=frames)throw Error('frame');p+=index*size(W,H,fmt);
 if(p+size(W,H,fmt)>bytes.length)throw Error('truncated');
 const data=new Uint8ClampedArray(W*H*4);
 if([13,14,15,20].includes(fmt)){
  const rgb=v=>[(v>>11)*255/31,((v>>5)&63)*255/63,(v&31)*255/31];
  for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){
   const alpha=p;if(fmt===14||fmt===15)p+=8;
   const a=h(p),b=h(p+2),A=rgb(a),B=rgb(b),mix=t=>A.map((v,k)=>v*(1-t)+B[k]*t),half=a<=b&&(fmt===13||fmt===20);
   const palette=[A,B,mix(half?.5:1/3),mix(2/3)],ids=u(p+4);p+=8;
   for(let j=0;j<16;j++){
    const X=x+j%4,Y=y+(j>>2);if(X>=W||Y>=H)continue;
    const idx=ids>>>(j*2)&3,o=4*(X+Y*W);
    let opacity=half&&idx===3?0:255;
    if(fmt===14)opacity=((bytes[alpha+(j>>1)]>>((j&1)*4))&15)*17;
    if(fmt===15){
     const lo=bytes[alpha],hi=bytes[alpha+1],k=h(alpha+2+((3*j)>>3))>>((3*j)&7)&7;
     opacity=k===0?lo:k===1?hi:lo<=hi&&k>=6?(k===6?0:255):lo+(hi-lo)*(k-1)/(lo>hi?7:5)
    }
    data.set(palette[idx],o);data[o+3]=opacity
   }
  }
 }else{
  const map={0:'0123',1:'3210',2:'012x',3:'210x',11:'1230',12:'2103',16:'210x',5:'000x',8:'xxx0',22:'01xx'}[fmt],step=size(1,1,fmt);
  for(let i=0;i<data.length;i+=4,p+=step)for(let c=0;c<4;c++)data[i+c]=map[c]==='x'?255:bytes[p+Number(map[c])]
 }
 return {W,H,data}
}
function vmt97(text){
 const t=text.replace(/\/\/[^\r\n]*/g,'').replaceAll('"','');
 const get=k=>t.match(new RegExp('\\$'+k+'\\s+([^\\s{}]+)','i'))?.[1];
 const tex=get('basetexture')||'',translucent=Number(get('translucent'))===1;
 const add=Number(get('additive'))===1||Number(get('spriterendermode'))===5;
 // Keep soft edges on blended cards unless the material specifies a cutout reference.
 const ref=Number(get('alphatestreference')),cut=Number(get('alphatest'))===1?
  Number.isFinite(ref)?Math.max(0,Math.min(1,ref)):translucent?1/255:.5:0;
 const skip=!tex&&/^\s*refract\b/i.test(t);
 return {tex,add,translucent,cut,skip,gain:Math.min(3,Math.max(.1,Number(get('overbrightfactor'))||1))}
}
const norm97=s=>String(s).toLowerCase().replaceAll('\\','/').replace(/^.*?materials\//,'').replace(/\.(vmt|vtf)$/,'').replace(/^\/+/,'');
function style97(l){
 const name=norm97(l.material);
 if(/smoke|cloud|mist|dust|steam|fog/.test(name))return 'mist';
 if(/ring|circle|shockwave/.test(name))return 'ring';
 if(/spark|star|glint|flare|shine/.test(name))return 'star';
 if(/flame|fire|ember/.test(name))return 'flame';
 return 'soft'
}

