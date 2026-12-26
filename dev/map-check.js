// Matching by object ID prevents one deletion from changing every later entry.
function compare(a,b,ignore,byId){
  const changes=[];
  let count=0,reordered=false;
  function visit(x,y,p,op='~',right=p){
    if(op==='~'&&Object.is(x,y))return;
    if(op==='~'&&x&&y&&typeof x==='object'&&kind(x)===kind(y)){
      if(byId&&p==='/objects'){
        const index=new Map(y.map((v,i)=>[v.id,i]));
        let lastIndex=-1;
        x.forEach((o,i)=>{
          if(!index.has(o.id))return visit(o,undefined,path(p,i),'-');
          const j=index.get(o.id);index.delete(o.id);
          if(j<lastIndex)reordered=true;
          lastIndex=j;
          visit(o,y[j],path(p,i),'~',path(right,j));
        });
        for(const j of index.values())visit(undefined,y[j],path(right,j),'+');
        return;
      }
      for(const k of Object.keys(x)){
        if(!p&&ignore&&k==='saved')continue;
        if(own(y,k))visit(x[k],y[k],path(p,k),'~',path(right,k));
        else visit(x[k],undefined,path(p,k),'-');
      }
      for(const k of Object.keys(y))if(!own(x,k)&&(p||!ignore||k!=='saved'))visit(undefined,y[k],path(right,k),'+');
      return;
    }
    count++;
    if(changes.length<200)changes.push({op,path:p,right,x,y});
  }
  visit(a,b,'');
  return {count,changes,ignore,byId,reordered};
}
function checkMapStats(v,e){
  const s=v.map.totals;
  const group=(key,fields)=>add(e,'div',t(key)+' — '+fields.map(k=>s[k]).join(' / '),'stats');
  group('mapKinds',['brush','entity','model','import']);
  group('mapExtra',['groups','pieces','hidden','locked']);
  group('mapSpawn',['naf','eden']);
}
