// Resource guardrails for Workshop 0.104 project import.
// These caps are deliberately conservative and must be calibrated against the largest
// real community projects before release.
const PROJECT_LIMITS104 = Object.freeze({
  maxFileBytes: 64 * 1024 * 1024,
  maxFileChars: 64 * 1024 * 1024,
  maxImageBytes: 8 * 1024 * 1024,
  maxImageUrlChars: Math.ceil(8 * 1024 * 1024 * 4 / 3) + 64,
  maxImageCount: 768,
  maxTotalImageBytes: 40 * 1024 * 1024,
  maxImageDimension: 8192,
  maxTotalImagePixels: 160 * 1024 * 1024,
  maxGeometryBufferBytes: 24 * 1024 * 1024,
  maxGeometryBytes: 48 * 1024 * 1024,
  maxModels: 32,
  maxParts: 512,
  maxPieces: 16384,
  maxVertices: 2000000,
  maxTriangles: 4000000,
  maxNodes: 1000000,
  maxDepth: 64,
  maxSurfaces: 32,
  maxPictures: 128
});

function limitProject104(ok, detail) {
  if (!ok) throw new Error("Превышен лимит ресурсов проекта: " + detail);
}

function base64Bytes104(value, maximum = PROJECT_LIMITS104.maxGeometryBufferBytes) {
  if (typeof value !== "string" || !value.length || value.length > Math.ceil(maximum/3)*4 ||
      value.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}(?![\s\S])/.test(value)) return null;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  if (padding && value.length % 4 !== 0) return null;
  const missing = (4 - value.length % 4) % 4;
  // Legacy files may omit padding, but unused final sextet bits must be zero.
  // Reject alternate encodings of the same bytes before decoder allocation.
  const tail = padding || missing;
  if (tail) {
    const last = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(value[value.length-padding-1]);
    if (last < 0 || (last & (tail === 2 ? 15 : 3)) !== 0) return null;
  }
  const bytes = Math.ceil(value.length / 4) * 3 - padding - missing;
  return Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= maximum ? bytes : null;
}

function imageDimensions104(source) {
  limitProject104(exportImage(source), "формат или размер изображения");
  const encoded = source.slice(source.indexOf(",") + 1);
  const bytes = base64Bytes104(encoded, PROJECT_LIMITS104.maxImageBytes);
  limitProject104(bytes !== null && bytes > 0, "размер изображения");
  const normalized = encoded.length % 4
    ? encoded + "=".repeat(4 - encoded.length % 4)
    : encoded;
  const mime = source.slice(5, source.indexOf(";")).toLowerCase();
  // Decode only a small aligned window, even when JPEG APP metadata spans
  // multiple 64 KiB segments. The existing compressed-byte cap still applies.
  let offset = 0, raw = atob(normalized.slice(0, mime === "image/jpeg" ? 4096 : 64));
  const byte = i => {
    if (i < 0 || i >= bytes) return 0;
    if (i < offset || i >= offset + raw.length) {
      if (mime !== "image/jpeg") return 0;
      offset = Math.floor(i / 3072) * 3072;
      const start = offset / 3 * 4;
      raw = atob(normalized.slice(start, start + 4096));
    }
    return raw.charCodeAt(i - offset) || 0;
  };
  const u16be = i => byte(i) * 256 + byte(i + 1);
  const u16le = i => byte(i) + byte(i + 1) * 256;
  const u24le = i => byte(i) + byte(i + 1) * 256 + byte(i + 2) * 65536;
  const u32be = i => byte(i) * 16777216 + byte(i + 1) * 65536 + byte(i + 2) * 256 + byte(i + 3);
  const u32le = i => byte(i) + byte(i+1)*256 + byte(i+2)*65536 + byte(i+3)*16777216;
  const fourcc = (i, value) => raw.slice(i, i + 4) === value;
  let width = 0, height = 0;

  if (mime === "image/png") {
    limitProject104(raw.length >= 33 &&
      [137,80,78,71,13,10,26,10].every((v,i) => byte(i) === v) &&
      u32be(8) === 13 && fourcc(12, "IHDR"), "заголовок PNG");
    const depths = {0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]};
    limitProject104(depths[byte(25)]?.includes(byte(24)) &&
      byte(26) === 0 && byte(27) === 0 && byte(28) <= 1, "поля IHDR PNG");
    let crc = 0xffffffff;
    for (let j=12;j<29;j++) {
      crc ^= byte(j);
      for (let k=0;k<8;k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    limitProject104(((crc ^ 0xffffffff) >>> 0) === u32be(29), "контрольная сумма IHDR PNG");
    width = u32be(16);
    height = u32be(20);
  } else if (mime === "image/jpeg") {
    limitProject104(byte(0) === 255 && byte(1) === 216, "заголовок JPEG");
    const sof = new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]);
    let i = 2, segments = 0;
    while (i + 2 <= bytes) {
      limitProject104(++segments <= 4096 && byte(i++) === 255, "маркеры JPEG");
      let fill = 0;
      while (i < bytes && byte(i) === 255) {
        limitProject104(++fill <= 4096, "заполнитель JPEG");
        i++;
      }
      limitProject104(i < bytes, "маркер JPEG");
      const marker = byte(i++);
      if (marker === 217 || marker === 218) break;
      if (marker === 1) continue;
      limitProject104(marker !== 0 && marker !== 216 &&
        !(marker >= 208 && marker <= 215) && i + 2 <= bytes, "маркер JPEG");
      const length = u16be(i);
      limitProject104(length >= 2 && i + length <= bytes, "длина сегмента JPEG");
      if (sof.has(marker)) {
        limitProject104(length >= 11, "длина SOF JPEG");
        const components = byte(i + 7);
        limitProject104(components > 0 && length === 8 + 3 * components, "компоненты SOF JPEG");
        height = u16be(i + 3);
        width = u16be(i + 5);
        break;
      }
      i += length;
    }
  } else if (mime === "image/webp") {
    limitProject104(raw.length >= 25 && fourcc(0, "RIFF") && fourcc(8, "WEBP"), "заголовок WebP");
    const riffEnd = 8 + u32le(4), chunkSize = u32le(16);
    limitProject104(riffEnd >= 20 && riffEnd <= bytes &&
      20 + chunkSize + (chunkSize & 1) <= riffEnd, "размер контейнера WebP");
    if (fourcc(12, "VP8X")) {
      limitProject104(chunkSize === 10 && raw.length >= 30 &&
        (byte(20) & 0xc1) === 0 && u24le(21) === 0, "заголовок VP8X");
      width = 1 + u24le(24);
      height = 1 + u24le(27);
    } else if (fourcc(12, "VP8 ") && chunkSize >= 10 && raw.length >= 30 &&
      (byte(20) & 1) === 0 && byte(23) === 157 && byte(24) === 1 && byte(25) === 42) {
      width = u16le(26) & 16383;
      height = u16le(28) & 16383;
    } else if (fourcc(12, "VP8L") && chunkSize >= 5 && byte(20) === 47 && (byte(24) & 0xe0) === 0) {
      const b1 = byte(21), b2 = byte(22), b3 = byte(23), b4 = byte(24);
      width = 1 + b1 + ((b2 & 63) << 8);
      height = 1 + ((b2 >> 6) & 3) + (b3 << 2) + ((b4 & 15) << 10);
    }
  }

  limitProject104(Number.isSafeInteger(width) && Number.isSafeInteger(height) &&
    width > 0 && height > 0, "не удалось безопасно определить размеры изображения");
  return { width, height, bytes };
}

// Validate geometry before import/export, including already-known model IDs.
 // 12288 encoded characters = 9216 bytes, divisible by 4, 2 and 3.
 // Keep the existing unpadded Base64 compatibility; no full decoded copy here.
function geometryChunks104(encoded, visit) {
  const block = 12288;
  for (let offset = 0; offset < encoded.length; offset += block) {
    let segment = encoded.slice(offset,offset+block);
    if(segment.length%4)segment += "=".repeat(4-segment.length%4);
    visit(atob(segment));
  }
}
function validateGeometryValues104(model, part, vertices) {
  geometryChunks104(part.pos, raw => {
    for(let i=0;i<raw.length;i+=4) {
      // Float32 little-endian exponent all ones is either Infinity or NaN.
      const exponent=((raw.charCodeAt(i+3)&127)<<1)|(raw.charCodeAt(i+2)>>>7);
      limitProject104(exponent!==255,"неконечные координаты геометрии");
    }
  });
  geometryChunks104(part.idx,raw=>{
    for(let i=0;i<raw.length;i+=2)
      limitProject104((raw.charCodeAt(i)|(raw.charCodeAt(i+1)<<8))<vertices,"индекс вершины геометрии");
  });
  if(part.pid)geometryChunks104(part.pid,raw=>{
    for(let i=0;i<raw.length;i++)
      limitProject104(raw.charCodeAt(i)<model.pieces.length,"идентификатор детали геометрии");
  });
}
// V6 stores encoded images once, but prepareStacks101 creates an independent
// live layer for every reference. Apply the existing decoded-pixel limit to
// the worst individual bank set before any image or canvas allocation.
// Inactive sets are serialized; they do not all have resident canvases.
function validatePoolBudget104(data,imagePixels,headers) {
  if(data.version!==6)return;
  const L=PROJECT_LIMITS104,saved=data.patternBank101;
  limitProject104(saved&&Array.isArray(saved.pool)&&saved.pool.length<=L.maxImageCount&&
    Array.isArray(saved.entries)&&saved.entries.length<L.maxModels,"структура пула изображений");
  const pixels=saved.pool.map(src=>{
    const info=headers.get(src);
    limitProject104(!!info,"изображение пула");
    return info.width*info.height;
  });
  function checkSet(set){
    limitProject104(Array.isArray(set?.patterns)&&set.patterns.length===2,"структура набора слоёв");
    const seen=new Set();
    let expanded=imagePixels;
    function charge(i){
      limitProject104(Number.isInteger(i)&&i>=0&&i<pixels.length,"ссылка на изображение пула");
      if(seen.has(i)){
        expanded+=pixels[i];
        limitProject104(expanded<=L.maxTotalImagePixels,"пиксели повторно используемых изображений");
      }
      seen.add(i);
    }
    for(const pattern of set.patterns){
      limitProject104(Array.isArray(pattern?.layers)&&pattern.layers.length>0&&pattern.layers.length<=10,"число слоёв набора");
      for(const layer of pattern.layers){
        limitProject104(!!layer&&!!layer.up,"структура слоя пула");
        charge(layer.pixels);
        if(layer.up.image!=null)charge(layer.up.image);
      }
    }
  }
  checkSet({patterns:data.patterns});
  if(saved.seed!=null)checkSet(saved.seed);
  for(const entry of saved.entries){
    limitProject104(Array.isArray(entry)&&entry.length===2,"запись банка слоёв");
    checkSet(entry[1]);
  }
}
function validateProjectLimits104(data) {
  limitProject104(!!data && typeof data === "object" && !Array.isArray(data), "корневой объект");
  const L = PROJECT_LIMITS104;
  let nodes = 0, imageCount = 0, imageBytes = 0, imagePixels = 0;
  // Traverse only one branch at a time, with a bounded recursion depth.
  // Charge each serialized reference; reject cycles but permit shared objects.
  const ancestors = new Set(),headers = new Map();
  function visit(value,depth) {
    limitProject104(++nodes <= L.maxNodes, "слишком много элементов данных");
    if(typeof value==="number")limitProject104(Number.isFinite(value),"некорректное число");
    if (typeof value === "string") {
      if (/^data:image\//i.test(value)) {
        limitProject104(++imageCount <= L.maxImageCount, "слишком много изображений");
        let info = headers.get(value);
        if(!info){info=imageDimensions104(value);headers.set(value,info)}
        imageBytes += info.bytes;
        imagePixels += info.width * info.height;
        limitProject104(imageBytes <= L.maxTotalImageBytes, "общий объём изображений");
        limitProject104(info.width <= L.maxImageDimension && info.height <= L.maxImageDimension,
          "размерность изображения");
        limitProject104(imagePixels <= L.maxTotalImagePixels, "суммарное число пикселей");
      }
      return;
    }
    if (!value || typeof value !== "object") return;
    limitProject104(depth <= L.maxDepth, "слишком глубокая структура проекта");
    limitProject104(!ancestors.has(value), "циклическая структура проекта");
    ancestors.add(value);
    try {
      if(Array.isArray(value)) {
        // JSON serializes every array slot, including holes.
        limitProject104(value.length<=L.maxNodes-nodes,"размер массива");
        for(let i=0;i<value.length;i++)visit(value[i],depth+1);
      } else {
        for(const key in value)if(Object.hasOwn(value,key))visit(value[key],depth+1);
      }
    } finally { ancestors.delete(value); }
  }
  visit(data,0);

  limitProject104(Array.isArray(data.models) && data.models.length > 0 &&
    data.models.length <= L.maxModels, "количество моделей");

  let partCount = 0, pieceCount = 0, vertices = 0, triangles = 0, geometryBytes = 0;
  for (const model of data.models) {
    limitProject104(Array.isArray(model.parts) && model.parts.length > 0 &&
      Array.isArray(model.pieces), "структура модели");
    pieceCount += model.pieces.length;
    limitProject104(pieceCount <= L.maxPieces, "количество частей модели");
    for (const part of model.parts) {
      partCount++;
      limitProject104(partCount <= L.maxParts, "количество геометрических подмешей");
      const pos = base64Bytes104(part.pos);
      const nrm = base64Bytes104(part.nrm);
      const uv = base64Bytes104(part.uv);
      const idx = base64Bytes104(part.idx);
      limitProject104(pos !== null && pos > 0 && pos % 12 === 0 &&
        nrm !== null && uv !== null && idx !== null &&
        nrm === pos / 4 && uv === pos / 3 && idx > 0 && idx % 6 === 0,
        "длины массивов геометрии");
      const count = pos / 12, tris = idx / 6;
      const pid = part.pid ? base64Bytes104(part.pid) : null;
      limitProject104(!part.pid || pid === count, "длина массива идентификаторов геометрии");
      vertices += count;
      triangles += tris;
      geometryBytes += pos + nrm + uv + idx + (pid || 0);
      limitProject104(vertices <= L.maxVertices, "общее число вершин");
      limitProject104(triangles <= L.maxTriangles, "общее число треугольников");
      limitProject104(geometryBytes <= L.maxGeometryBytes, "общий объём геометрии");
      validateGeometryValues104(model,part,count);
    }
  }

  if (data.surfaces !== undefined) {
    limitProject104(Array.isArray(data.surfaces) && data.surfaces.length <= L.maxSurfaces,
      "число поверхностей");
    let layers = 0;
    for (const surface of data.surfaces) {
      limitProject104(Array.isArray(surface.layers) && surface.layers.length <= 8,
        "слои поверхности");
      layers += surface.layers.length;
    }
    limitProject104(layers <= 256, "общее число слоёв поверхностей");
  }
  if (data.pictures && typeof data.pictures === "object") {
    limitProject104(Object.keys(data.pictures).length <= L.maxPictures,
      "число пользовательских изображений");
  }
  if (data.design?.stickers) {
    limitProject104(data.design.stickers.length <= 2048, "число наклеек");
  }
  validatePoolBudget104(data,imagePixels,headers);
  return true;
}

// Measure the UTF-8 JSON payload without building the full serialized string.
// captureProject returns JSON data; reject executable serialization hooks rather
// than invoking them twice. Preserve JSON's omissions and array null semantics.
function projectJSONBytes104(root,cap=PROJECT_LIMITS104.maxFileBytes){
  let bytes=0;
  const exceeded={};
  const ancestors=new Set();
  const charge=n=>{bytes+=n;if(bytes>cap)throw exceeded};
  const omitted=v=>v===undefined||typeof v==="function"||typeof v==="symbol";
  function string(v){
    // Each UTF-16 code unit needs at least one output byte; reject very large
    // strings before scanning. Base64 and plain ASCII use the fast path.
    charge(v.length+2);
    if(!/["\\\u0000-\u001f\u0080-\uffff]/.test(v))return;
    for(let i=0;i<v.length;i++){
      const c=v.charCodeAt(i);
      if(c===34||c===92)charge(1);
      else if(c<32)charge(c===8||c===9||c===10||c===12||c===13?1:5);
      else if(c<128)continue;
      else if(c<2048)charge(1);
      else if(c>=0xd800&&c<=0xdbff){
        const next=v.charCodeAt(i+1);
        if(next>=0xdc00&&next<=0xdfff){charge(2);i++}
        else charge(5);
      }else if(c>=0xdc00&&c<=0xdfff)charge(5);
      else charge(2);
    }
  }
  function visit(v,depth){
    if(v===null||omitted(v)){charge(4);return}
    if(typeof v==="string"){string(v);return}
    if(typeof v==="number"){charge(Number.isFinite(v)?String(v).length:4);return}
    if(typeof v==="boolean"){charge(v?4:5);return}
    limitProject104(typeof v==="object"&&typeof v.toJSON!=="function","недопустимый тип сериализации");
    // Boxed primitives have different JSON semantics. A captured .workshop
    // contains data records/arrays, never boxed primitives.
    limitProject104(!["[object Number]","[object String]","[object Boolean]","[object BigInt]"].includes(Object.prototype.toString.call(v)),"недопустимый тип сериализации");
    limitProject104(depth<=PROJECT_LIMITS104.maxDepth&&!ancestors.has(v),"структура сериализации");
    ancestors.add(v);
    try{
      charge(2);
      if(Array.isArray(v)){
        if(v.length)charge(v.length-1);
        for(let i=0;i<v.length;i++)visit(v[i],depth+1);
      }else{
        let first=true;
        for(const key in v)if(Object.hasOwn(v,key)){
          const value=v[key];if(omitted(value))continue;
          if(!first)charge(1);first=false;
          string(key);charge(1);visit(value,depth+1);
        }
      }
    }finally{ancestors.delete(v)}
  }
  try{visit(root,0);return bytes}catch(error){if(error===exceeded)return cap+1;throw error}
}

// A loaded catalog model is shared by every document. Never silently
// substitute its data for a differing model payload with the same identity.
function modelDataEqual104(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a)){
    if(a.length!==b.length)return false;
    for(let i=0;i<a.length;i++)if(!modelDataEqual104(a[i],b[i]))return false;
    return true;
  }
  const ak=Object.keys(a).filter(k=>a[k]!==undefined),bk=Object.keys(b).filter(k=>b[k]!==undefined);
  if(ak.length!==bk.length)return false;
  return ak.every(k=>Object.hasOwn(b,k)&&modelDataEqual104(a[k],b[k]));
}
function modelPayloadConflict104(saved,local,version){
  for(const key of ["d","m","edge","nm"]){
    // Older schemas may not have provided an optional normal map.
    if(key==="nm"&&version<6&&!Object.hasOwn(saved,key))continue;
    if((saved[key]??null)!==(local[key]??null))return key;
  }
  if(!modelDataEqual104(saved.parts,local.parts))return "parts";
  if(!modelDataEqual104(saved.pieces,local.pieces)){
    // geo() computes default zones lazily. Historical exports can contain
    // the computed vector while an unvisited catalog model still has raw z.
    // Compare every other piece field exactly; only accept a complete,
    // independently reproduced classifier vector or the recorded raw vector.
    if(!Array.isArray(saved.pieces)||!Array.isArray(local.pieces)||saved.pieces.length!==local.pieces.length)return "pieces";
    for(let i=0;i<saved.pieces.length;i++){
      const {z:sz,...a}=saved.pieces[i],{z:lz,...b}=local.pieces[i];
      if(!modelDataEqual104(a,b)||!Number.isInteger(sz)||sz<0||sz>3)return "pieces";
    }
    const raw=originalPieceZones104.get(local);
    const computed=classify91(decodeGeometry(local)).a.map(p=>p.zone);
    const matches=vector=>vector&&vector.length===saved.pieces.length&&saved.pieces.every((p,i)=>p.z===vector[i]);
    if(!matches(computed)&&!matches(raw))return "pieces";
  }
  return null;
}

const exportId = value => typeof value === "string" && /^[a-z0-9_-]{1,64}$/.test(value);
const exportImage = value => typeof value === "string" &&
  value.length <= PROJECT_LIMITS104.maxImageUrlChars &&
  /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}(?![\s\S])/i.test(value);

