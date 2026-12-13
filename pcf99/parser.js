function parsePCF96(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),utf=new TextDecoder();let p=0,budget=1000000;
 function take(n){if(n<0||n>bytes.length-p)throw Error('EOF '+p);const k=p;p+=n;return k}
 function count(max){let x=int();if(x<0||x>max)throw Error('count '+x);return x}
 const int=()=>d.getInt32(take(4),true),short=()=>d.getUint16(take(2),true),float=()=>d.getFloat32(take(4),true);
 function str(){const i=bytes.indexOf(0,p);if(i<0||i-p>16384)throw Error('string');let s=utf.decode(bytes.subarray(p,i));p=i+1;return s}
 if(str().trim()!=='<!-- dmx encoding binary 2 format pcf 1 -->')throw Error('DMX');
 const dict=Array.from({length:short()},str);
 function key(){let k=short();if(k>=dict.length)throw Error('key '+k+' at '+p);return dict[k]}
 const list=Array.from({length:count(60000)},()=>{const type=key(),name=str();take(16);return {type,name,a:Object.create(null)}});
 function val(t){if(--budget<0)throw Error('limit');
  if(t===1){let i=int();if(i===-2)str();return list[i]}
  if(t===2||t===7)return int();
  if(t===3)return float();
  if(t===4)return !!bytes[take(1)];
  if(t===5)return str();
  if(t===6){take(count(bytes.length));return null}
  if(t===8)return Array.from(bytes.subarray(take(4),p));
  if(t>=9&&t<=14)return Array.from({length:[2,3,4,3,4,16][t-9]},float);
  throw Error('type '+t+' at '+p)
 }
 for(const el of list)for(let i=count(1024);i;i--){
  const k=key(),t=bytes[take(1)];
  el.a[k]=t>14?Array.from({length:count(60000)},()=>val(t-14)):val(t)
 }
 if(p!==bytes.length)throw Error('tail '+(bytes.length-p));
 return list[0].a.particleSystemDefinitions.filter(Boolean)
}
function compile96(root){
 const layers=[],seen=new Set(),zero=[0,0,0],white=[255,255,255];
 function walk(s,delay){
  if(!s||seen.has(s)||seen.size>=64||layers.length>=12)return;
  seen.add(s);
  const a=s.a,ops=[...a.initializers||[],...a.operators||[]].filter(Boolean);
  const op=name=>ops.find(o=>o.name.toLowerCase()===name)?.a||{};
  const sphere=op('position within sphere random'),box=op('position within box random'),offset=op('position modify offset random'),velocity=op('velocity random'),move=op('movement basic'),rot=op('movement rotate particle around axis'),life=op('lifetime random'),size=op('radius random'),scale=op('radius scale'),color=op('color random'),fade=op('color fade'),alpha=op('alpha random');
  const emit=a.emitters?.find(e=>e?.a.emission_rate>0)?.a||a.emitters?.[0]?.a||{};
  const burst=emit.num_to_emit||a.initial_particles||0;
  if(emit.emission_rate>0||burst>0){
   const lo=life.lifetime_min??1,hi=life.lifetime_max??lo,c=color.color1||a.color||white;
   const spin=op('rotation spin roll'),rotation=op('rotation random'),decay=op('alpha fade and decay'),fadeIn=op('alpha fade in random'),fadeOut=op('alpha fade out random');
   const sequence=op('sequence random'),renderer=a.renderers?.find(x=>x?.a?.functionName==='render_animated_sprites')?.a||{};
   layers.push({seq98:sequence.sequence_min??a.sequence_number??0,last98:sequence.sequence_max??a.sequence_number??0,fit98:!!renderer.animation_fit_lifetime,fps98:!!renderer['use animation rate as FPS'],rate98:renderer['animation rate']||0,roll97:[rotation.rotation_initial||0,rotation.rotation_offset_min||0,rotation.rotation_offset_max||0,spin.spin_rate_degrees||0,spin.spin_stop_time||0],
    ease97:[decay.end_fade_in_time??fadeIn['fade in time min']??.11,decay.start_fade_out_time??(1-(fadeOut['fade out time min']??.25))],delay:delay+(emit.emission_start_time||0),rate:emit.emission_rate||0,burst,max:a.max_particles||100,duration:emit.emission_duration||0,
    life:[lo,hi],color:[c,color.color2||c],fade:fade.color_fade,alpha:[alpha.alpha_min??255,alpha.alpha_max??255],
    radius:[size.radius_min??a.radius??1,size.radius_max??a.radius??1],scale:[scale.radius_start_scale??1,scale.radius_end_scale??1],
    dist:[sphere.distance_min||0,sphere.distance_max||0],bias:sphere.distance_bias||[1,1,1],
    box:[box.min||zero,box.max||zero],offset:[offset['offset min']||zero,offset['offset max']||zero],
    speed:[velocity.random_speed_min??sphere.speed_min??0,velocity.random_speed_max??sphere.speed_max??0],
    v:[velocity.speed_in_local_coordinate_system_min||sphere.speed_in_local_coordinate_system_min||zero,velocity.speed_in_local_coordinate_system_max||sphere.speed_in_local_coordinate_system_max||zero],
    gravity:move.gravity||zero,drag:move.drag||0,spin:rot['Rotation Rate']||0,material:String(a.material||'').slice(0,160)})
  }
  for(const child of a.children||[])walk(child?.a.child,delay+(child?.a.delay||0))
 }
 walk(root,0);
 return {name:root.name.slice(0,160),layers}
}
function particles96(spec,time){
 const out=[],mix=(a,b,k)=>a+(b-a)*k,range=(r,k)=>mix(r[0],r[1],k),limit=(n,a,b)=>Math.min(b,Math.max(a,n));
 let extent=.1;
 for(const [j,l] of spec.layers.slice(0,12).entries()){
  const maxAge=limit(Math.max(...l.life),.08,16),n=limit(Math.ceil(l.burst+l.rate*maxAge),1,Math.min(96,l.max||96));
  const span=Math.max(.1,maxAge+(l.duration||0)),local=time-l.delay;
  if(local<0)continue;
  for(let i=0;i<n;i++){
   let seed=(i+1)*54371+(j+1)*31991,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const life=limit(range(l.life,rand()),.08,16),period=l.duration||!l.rate?span:maxAge,age=(local%period)-(i<l.burst?0:(i-l.burst)/Math.max(1,n-l.burst)*(l.duration||maxAge));
   const t=age<0&&!l.duration?age+period:age;
   const angle=rand()*6.283185,z=2*rand()-1,h=Math.sqrt(1-z*z),dir=[h*Math.cos(angle),h*Math.sin(angle),z],dist=range(l.dist,rand()),speed=range(l.speed,rand());
   const pos=dir.map((v,k)=>{
    const start=v*dist*l.bias[k]+mix(l.box[0][k],l.box[1][k],rand())+mix(l.offset[0][k],l.offset[1][k],rand());
    const vel=v*speed+mix(l.v[0][k],l.v[1][k],rand());
    extent=Math.max(extent,Math.abs(start)+Math.abs(vel)*life+.5*Math.abs(l.gravity[k])*life*life,Math.abs(l.radius[1])*1.5);
    return start+vel*t/(1+Math.max(0,l.drag)*t)+.5*l.gravity[k]*t*t
   });
   if(t<0||t>=life)continue;
   const phase=t/life,a=l.spin*Math.PI/180*t,cs=Math.cos(a),sn=Math.sin(a),k=rand();
   const rgb=[0,1,2].map(c=>{const v=mix(l.color[0][c],l.color[1][c],k);return (l.fade?mix(v,l.fade[c],phase):v)/255});
   const [enter,exit]=l.ease97||[.11,.75],ramp=Math.min(1,phase/limit(enter,.001,1),(1-phase)/limit(1-exit,.001,1));
   const alpha=range(l.alpha,rand())/255*ramp*ramp*(3-2*ramp);
   const radius=Math.abs(range(l.radius,rand())*range(l.scale,phase));
   const [base,min,max,rate,stop]=l.roll97||[0,0,0,0,0],roll=(base+mix(min,max,rand())+rate*(stop>0?Math.min(t,stop):t))*Math.PI/180;
   const point=[pos[0]*cs-pos[1]*sn,pos[0]*sn+pos[1]*cs,pos[2],radius,...rgb,alpha,j,roll,...frame98(l,t,phase,rand())];
   if(point.every(Number.isFinite))out.push(point)
  }
 }
 return {out,extent}
}
