'use strict';
function fixture(A){
 const part=(id,role,split=false,z=0,normal=[0,0,1])=>{const pos=[0,0,z,1,0,z,1,1,z,0,1,z],uv=[0,0,1,0,1,1,0,1],idx=split?[0,1,4,1,2,4,2,3,4,3,0,4]:[0,1,2,0,2,3];if(split){pos.push(.5,.5,z);uv.push(.5,.5)}return {id,role,pos,uv,idx,nrm:Array.from({length:pos.length/3},()=>normal).flat()}};
 const source={id:'source',parts:[part('s-main','main')]},target={id:'target',parts:[part('t-main','main',true)]};
 const plan={format:'workshop-reprojection',version:1,sourceId:source.id,targetId:target.id,pairs:[{sourcePart:'s-main',targetPart:'t-main',confirmed:true,evidence:'synthetic aligned planes',settings:A.defaults()}],exclusions:[]};
 const texture={width:8,height:8,data:Uint8Array.from({length:256},(_,i)=>i%4===3?255:(i%4===0?Math.floor(i/4)%8*30:i%4===1?Math.floor(i/32)*30:90))};return {part,source,target,plan,texture}
}
if(typeof module!=='undefined')module.exports=fixture;
