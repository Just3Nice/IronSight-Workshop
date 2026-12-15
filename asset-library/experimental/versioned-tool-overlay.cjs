'use strict';

function planOverlay(installed, manifest, options={}) {
  // Metadata planning only. This does not authenticate, download or apply a package.
  const fail=(message)=>{throw new TypeError(message);};
  const record=(v)=>v!==null&&typeof v==="object"&&!Array.isArray(v);
  const digest=(v)=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
  const version=(v)=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(v);
  const bytes=(v)=>Number.isSafeInteger(v)&&v>0;
  if(!record(installed)||!digest(installed.baseSha256)||!version(installed.version)||
     !(installed.overlaySha256===null||digest(installed.overlaySha256)))fail("invalid installed state");
  if(!record(manifest)||!digest(manifest.baseSha256)||!digest(manifest.overlaySha256)||
     !version(manifest.version)||!bytes(manifest.packageBytes)||!Array.isArray(manifest.files)||
     manifest.files.length===0)fail("invalid overlay metadata");
  if(!record(options))fail("invalid limits");
  const maxPackageBytes=options.maxPackageBytes??64*1024*1024;
  const maxExpandedBytes=options.maxExpandedBytes??128*1024*1024;
  const maxFiles=options.maxFiles??1024;
  if(!bytes(maxPackageBytes)||!bytes(maxExpandedBytes)||!bytes(maxFiles))fail("invalid limits");
  if(manifest.baseSha256!==installed.baseSha256)fail("base mismatch");
  if(manifest.packageBytes>maxPackageBytes||manifest.files.length>maxFiles)fail("overlay budget exceeded");
  const seen=new Set(), paths=new Set(), directories=new Set(), files=[];
  let expandedBytes=0;
  for(const entry of manifest.files){
    if(!record(entry)||typeof entry.path!=="string"||entry.path.length>240||
       !digest(entry.sha256)||!Number.isSafeInteger(entry.bytes)||entry.bytes<0)fail("invalid file metadata");
    const parts=entry.path.split("/");
    for(const part of parts){
      if(!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,79}$/.test(part)||part.endsWith(".")||
         /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part))fail("unsafe portable path");
    }
    const key=entry.path.toLowerCase();
    if(seen.has(key)||directories.has(key))fail("path collision");
    let prefix="";
    for(let i=0;i<parts.length-1;i++){
      prefix+=(i?"/":"")+parts[i].toLowerCase();
      if(paths.has(prefix))fail("file-directory collision");
      directories.add(prefix);
    }
    seen.add(key);paths.add(key);
    if(entry.bytes>maxExpandedBytes-expandedBytes)fail("expanded budget exceeded");
    expandedBytes+=entry.bytes;
    files.push(Object.freeze({path:entry.path,sha256:entry.sha256,bytes:entry.bytes}));
  }
  files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  const alreadyRecorded=installed.overlaySha256===manifest.overlaySha256;
  if(alreadyRecorded&&installed.version!==manifest.version)fail("inconsistent version for recorded overlay");
  return Object.freeze({
    action:alreadyRecorded?"verify-recorded-overlay":"stage-overlay",
    downloadBytes:alreadyRecorded?0:manifest.packageBytes,
    expandedBytes,
    files:Object.freeze(files),
    // Caller must verify actual bytes and commit only after staging succeeds.
    nextRecord:Object.freeze({baseSha256:manifest.baseSha256,overlaySha256:manifest.overlaySha256,version:manifest.version}),
    previousRecord:Object.freeze({baseSha256:installed.baseSha256,overlaySha256:installed.overlaySha256,version:installed.version})
  });
}

module.exports={planOverlay};
