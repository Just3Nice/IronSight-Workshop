// Exercise the real page controllers against a minimal in-memory DOM and
// synthetic local files. No rendering, network, editors or game files required.
'use strict';
async function runFlow(start,standalone) {
  let checks=0;
  function ok(value,desc){if(!value)throw Error(desc);checks++;}
  const copy=v=>JSON.parse(JSON.stringify(v));
  class Node {
    constructor(tag){
      this.tag=tag;this.children=[];this.className='';this.selectedIndex=0;
      this.hidden=false;this.attrs={};
    }
    set textContent(txt){this.children=[String(txt)];}
    get textContent(){return this.children.map(c=>typeof c==='string'?c:c.textContent).join('');}
    append(...c){this.children.push(...c);}
    prepend(...c){this.children.unshift(...c);}
    setAttribute(k,v){this.attrs[k]=v;}
    replaceChildren(...c){this.children=c;}
    focus(){this.focused=true;}
    click(){return this.onclick?.();}
    querySelectorAll(sel){
      const [k,...rest]=sel.split(' '),out=[];
      for(const n of this.children)if(n instanceof Node){
        if(n.tag===k||'#'+n.id===k||'.'+n.className===k){
          if(rest.length)out.push(...n.querySelectorAll(rest.join(' ')));else out.push(n);
        }else out.push(...n.querySelectorAll(sel));
      }
      return out;
    }
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
  }
  const raw=s=>new TextEncoder().encode(s);
  const data=v=>v instanceof Uint8Array?v:raw(typeof v==='string'?v:JSON.stringify(v));
  const file=(name,value)=>{
    const bytes=data(value);
    return {name,size:bytes.length,async arrayBuffer(){return bytes.slice().buffer;},
            slice(a,b){return file('slice',bytes.slice(a,b));}};
  };
  function storedZip(entries,crc){
    const values=[];
    const w=(v,n)=>{for(let j=0;j<n;j++)values.push((v>>>(8*j))&255);};
    const parts=[];
    for(const [filename,content,bad] of entries){
      const name=raw(filename),bytes=data(content),n=bytes.length,offset=values.length;
      const sum=crc(bytes)^(bad?1:0);
      function common(){
        w(20,2);w(0x800,2);w(0,2);w(0,4);w(sum,4);w(n,4);w(n,4);w(name.length,2);w(0,2);
      }
      w(0x04034b50,4);common();values.push(...name,...bytes);
      parts.push(()=>{w(0x02014b50,4);w(20,2);common();w(0,2);w(0,2);w(0,2);w(0,4);w(offset,4);values.push(...name);});
    }
    const base=values.length;
    for(const entry of parts)entry();
    const size=values.length-base;
    w(0x06054b50,4);w(0,4);w(parts.length,2);w(parts.length,2);w(size,4);w(base,4);w(0,2);
    return file('private-bundle.zip',Uint8Array.from(values));
  }
  for(const page of [standalone,start]){
    const markup=page.includes('<template id="checkTemplate">')?page.split('<template id="checkTemplate">')[1].split('</template>')[0]:page.split('<!-- ARCHIVE BEGIN -->')[0];
    const root=new Node('root');
    for(const match of markup.matchAll(/<(\w+)\b[^>]*>/g)){
      const node=new Node(match[1]);
      node.id=match[0].match(/\bid="([^"]+)"/)?.[1];
      node.className=match[0].match(/\bclass="([^"]+)"/)?.[1]||'';
      if(node.id)ok(!root.querySelector('#'+node.id),'unique id '+node.id);
      root.append(node);
    }
    const $=k=>root.querySelector('#'+k);
    const script=page.split('<!-- ARCHIVE BEGIN -->')[1].split('<!-- ARCHIVE END -->')[0].split('<script>')[1].split('</script>')[0];
    const checker='function projectChecker(root)'+page.split('function projectChecker(root)')[1].split('</script>')[0].replace('projectChecker(document);','');
    const doc={createElement:tag=>new Node(tag),documentElement:{}};
    const {projectChecker,Archive}=new Function('document','window','TextDecoder',
      script+'\n'+checker+'\nreturn {projectChecker,Archive};')(doc,{addEventListener(){}},TextDecoder);
    const api=projectChecker(root);
    const report=()=>JSON.parse($('reportText').textContent);
    const series=()=>JSON.parse($('seriesData').textContent);
    const submit=files=>{$('seriesInput').files=files;return $('seriesInput').onchange();};
    const zip=items=>storedZip(items,Archive.crc);
    const a={format:'ironsight-skin',version:1,model:{id:'private-model',kind:'game'},saved:'date',
      imgs:{'private-id':{src:'private-image'}},
      slots:[{layers:[{type:'camo',opacity:0.01,img:'private-id',where:'private-target'}]}],
      zones:{Main:{parts:[1,2],fill:'Pattern A',finish:{metal:0.55,scratches:0},moving:true},
             Accent:{parts:[4],fill:'Plain',finish:{tintColor:'private-paint'}},Detail:{parts:[5]},Extra:{parts:[]}}};
    const b=copy(a);
    b.model.id='private-other';
    b.zones.Main.finish.metal=0.9;
    b.zones.Main.scale=2;
    delete b.zones.Accent;
    const skin=(value,name='private.skin.json')=>file(name,value);
    const map=value=>file('private.map.json',value);
    ok($('seriesPick').disabled,'requires reference');
    await api.load(0,skin(a));
    ok(!$('seriesPick').disabled&&report().files[0].skinSignals.zones.Main.parts===2,'ready to compare');
    await api.load(1,skin(b));
    const pair=report(),summary=pair.comparison.skinSignals;
    ok(summary.model==='different'&&summary.zones.Main.finish.changed===1,'model and finish changes');
    ok(summary.zones.Accent.finish.removed===1&&summary.zones.Main.placement.added===1,'zone loss and placement');
    ok(!JSON.stringify(pair).includes('private-'),'pair report strips names, IDs, values');
    const main=root.querySelector('main');
    ok(main.textContent.includes('0.55  →  0.9')&&main.querySelectorAll('.zoneCard').length===8,'local changes and zone cards');
    const multi=zip([['a/unchanged.skin.json',{...a,saved:'later'}],['b/test.skin.json',b],
      ['bad.skin.json',a,true],['file.glb','DEMO'],['other.map.json',{format:'ironsight-map'}]]);
    await submit([multi,skin('{"x":1,"x":2}'),skin('invalid'),skin({...a,model:b.model})]);
    const result=series();
    const rows=result.candidates;
    ok(rows.length===7&&rows[0].total===0&&rows[0].excludeRootSaved,'saved time and archive contents');
    ok(rows[1].skin.groups.finish.removed===1&&rows[1].skin.groups.finish.changed===1,'batch field counters');
    ok(rows.slice(2,6).map(x=>x.error).join('/')==='crc/mismatch/duplicate/invalid','errors isolated');
    ok(rows[6].skin.model==='different'&&rows[6].total===1,'continue after failure');
    ok(!JSON.stringify(result).includes('private-')&&!JSON.stringify(result).includes('test.skin.json'),'anonymous batch report');
    ok($('seriesRows').querySelectorAll('button').length===3,'only valid rows reopen');
    for(const [i,locale] of ['ru','en','fr','de','ko'].entries()){
      api.setLanguage(i);
      ok(doc.documentElement.lang===locale&&!root.textContent.includes('undefined'),'translation '+locale);
      ok(JSON.stringify(series())===JSON.stringify(result),'report independent of locale '+locale);
    }
    await $('seriesRows').querySelectorAll('button')[0].click();
    ok(main.focused&&report().comparison.total===0&&report().files[1].zip.projectCount===4,'open exact ZIP item in B');
    await submit([zip([['../bad.skin.json',a]]),zip([['x.skin.json',a],['X.skin.json',a]]),zip([['only.glb','demo']])]);
    ok(series().candidates.map(v=>v.error).join('/')==='unsafe/unsafe/noProject','paths, duplicates and empty archives');
    const batch=Array.from({length:128},(_,i)=>{
      const example=copy(a);
      if(i%4===1)delete example.zones;
      if(i%4===2){example.zones.Main.moving=false;example.zones.Accent.finish.tintColor='private-adjusted';}
      if(i%4===3){example.model.id='private-variant-'+i;example.zones.Main.repeats=[2,3];}
      return skin(example,'private-'+i+'.skin.json');
    });
    await submit(batch);
    const full=series().candidates;
    ok(full.length===128&&full.every(r=>!r.error)&&!$('seriesSave').hidden,'full batch');
    ok(full.filter(r=>r.total===0).length===32,'unchanged saves in full batch');
    ok(full.filter(r=>!r.skin.observed.definitions).length===32,'zone losses in full batch');
    ok(full.filter(r=>r.skin.groups.motion.changed&&r.skin.groups.finish.changed).length===32,'motion and finish changes');
    ok(full.filter(r=>r.skin.model==='different'&&r.skin.groups.placement.added===2).length===32,'different models and tiling');
    ok(!JSON.stringify(full).includes('private-'),'no source fields in full batch');
    await submit(Array(129).fill(skin(a)));
    ok($('seriesSave').hidden&&!$('seriesData').textContent,'too many projects');
    await submit(Array(9).fill({name:'big.skin.json',size:64*1048576}));
    ok($('seriesSave').hidden&&!$('seriesData').textContent,'budget before reading');
    await submit([{name:'large.skin.json',size:65*1048576},skin(a)]);
    ok(series().candidates[0].error==='size'&&series().candidates[1].total===0,'single oversized file');
    let release;
    const slow=()=>({name:'deferred.skin.json',size:1,arrayBuffer:()=>new Promise(done=>{release=()=>done(data(b).buffer);})});
    const job=submit([slow()]);
    $('seriesClear').click();release();await job;
    ok($('seriesData').textContent===''&&$('seriesRows').textContent==='','cancel ignores late results');
    const old=submit([slow()]);
    const obj=(id,k)=>({id,type:'brush',ref:'box',pos:[k,0,0]});
    const level={format:'ironsight-map',version:1,objects:[obj('private-left',1),obj('private-right',2)]};
    await api.load(0,map(level));
    release();await old;
    ok($('seriesData').textContent===''&&$('save').disabled,'replace reference while reading');
    await submit([map({...level,objects:[obj('private-right',2),obj('private-left',3)]}),map({...level,objects:level.objects.slice().reverse()}),skin(b)]);
    const levels=series().candidates;
    ok(levels[0].reordered&&levels[0].byId&&levels[0].total===1,'map batch matching');
    ok(levels[1].total===0&&levels[1].reordered&&levels[2].error==='mismatch','map reorder only');
    ok(!JSON.stringify(series()).includes('private-'),'anonymous map summary');
    await api.load(1,skin(level));
    ok($('save').disabled,'map in a skin filename');
    api.clear();
    ok($('seriesPick').disabled&&$('save').disabled&&!$('seriesData').textContent&&!main.textContent,'reset all');
  }
  return checks;
}
if(typeof module!=='undefined'&&require.main===module){
  const fs=require('node:fs'),path=require('node:path');
  const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  runFlow(read('Start.html'),read('ProjectCheck.html')).then(n=>console.log('PASS',n,'checks')).catch(e=>{console.error(e);process.exitCode=1;});
}
