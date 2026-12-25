// Local, bounded archive readers. No paths are written and no archive code is run.
const Archive = (() => {
  'use strict';
  const MiB = 1048576, MAX_META = 32 * MiB, MAX_ENTRIES = 200000;
  const utf8 = new TextDecoder('utf-8', {fatal: true}), legacy = new TextDecoder('windows-1251');
  const fail = reason => { throw Error(reason); };
  const check = (ok, reason = 'broken') => { if (!ok) fail(reason); };
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  const view = b => new DataView(b.buffer, b.byteOffset, b.length);
  const u16 = (b, p) => view(b).getUint16(p, true);
  const u32 = (b, p) => view(b).getUint32(p, true);
  const table = Uint32Array.from({length: 256}, (_, x) => {
    for (let i = 0; i < 8; i++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0);
    return x;
  });
  function crc(bytes) {
    let x = -1;
    for (const y of bytes) x = table[(x ^ y) & 255] ^ (x >>> 8);
    return (~x) >>> 0;
  }
  async function range(f, p, n) {
    check(valid(p) && valid(n) && valid(p + n) && p + n <= f.size);
    const b = new Uint8Array(await f.slice(p, p + n).arrayBuffer());
    check(b.length === n);
    return b;
  }
  function safe(path) {
    return path.length > 0 && path.length <= 2048 &&
      !/^(?:[\\/]|[a-z]:)|[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]|(?:^|[\\/])\.\.(?:[\\/]|$)/i.test(path);
  }
  function decode(raw, utf) {
    try {return utf8.decode(raw);}
    catch {if (utf) fail('broken'); return legacy.decode(raw);}
  }

  // Single-volume ZIP. Only the central directory is indexed. A separate opt-in
  // read validates the chosen entry and inflates at most the advertised size.
  async function zip(f, onItem, limit = MAX_ENTRIES) {
    check(f.size >= 22);
    const tail = await range(f, Math.max(0, f.size - 65557), Math.min(f.size, 65557));
    let e = tail.length - 22;
    for (; e >= 0; e--) {
      if (tail[e] === 80 && u32(tail,e) === 0x06054b50 && e + 22 + u16(tail,e+20) === tail.length) break;
    }
    check(e >= 0);
    const count = u16(tail, e+10), bytes = u32(tail,e+12), base = u32(tail,e+16);
    check(count !== 65535 && bytes !== 0xffffffff && base !== 0xffffffff, 'zip64');
    check(!(u16(tail,e+4) || u16(tail,e+6)) && u16(tail,e+8) === count, 'split');
    check(count <= limit && bytes <= MAX_META, 'limit');
    check(base + bytes === f.size - tail.length + e && count * 46 <= bytes);
    const cd = await range(f, base, bytes);
    let p = 0;
    for (let i = 0; i < count; i++) {
      check(p + 46 <= cd.length && u32(cd,p) === 0x02014b50);
      const flags = u16(cd,p+8), method = u16(cd,p+10), crc32 = u32(cd,p+16);
      const packed = u32(cd,p+20), size = u32(cd,p+24), offset = u32(cd,p+42), len = u16(cd,p+28);
      const next = p+46+len+u16(cd,p+30)+u16(cd,p+32);
      check(next <= cd.length && offset + 30 + packed <= base && len > 0);
      check(u16(cd,p+34) === 0, 'split');
      check(size !== 0xffffffff && packed !== 0xffffffff && offset !== 0xffffffff, 'zip64');
      const raw = cd.subarray(p+46,p+46+len);
      const name = decode(raw, flags & 2048).replaceAll('\\','/');
      if (!name.endsWith('/')) onItem({name,size,packed,offset,flags,method,crc32,raw,base});
      p = next;
    }
    check(p === bytes);
    return {format:'ZIP', count};
  }

  async function readZip(f, item, cap) {
    const {name,size,packed,offset,flags,method,crc32,raw,base} = item;
    check(safe(name), 'unsafe');
    check(size <= cap && packed <= cap + MiB, 'size');
    check(!(flags & 0x2041), 'locked');
    check((method === 0 || method === 8) && !(flags & ~0x080e), 'codec');
    const lh = await range(f,offset,30);
    check(u32(lh,0) === 0x04034b50 && u16(lh,6) === flags && u16(lh,8) === method);
    if (!(flags & 8)) check(u32(lh,14) === crc32 && u32(lh,18) === packed && u32(lh,22) === size);
    const len = u16(lh,26), start = offset + 30 + len + u16(lh,28);
    check(start + packed <= base && len === raw.length);
    const local = await range(f,offset+30,len);
    check(local.every((v,i) => raw[i] === v));
    let bytes;
    if (method === 0) {
      check(packed === size);
      bytes = await range(f,start,size);
    } else {
      let codec;
      try {codec = new DecompressionStream('deflate-raw');} catch {fail('codec');}
      const reader = f.slice(start,start+packed).stream().pipeThrough(codec).getReader();
      bytes = new Uint8Array(size);
      let p = 0;
      try {
        for (;;) {
          const {value, done} = await reader.read();
          if (done) break;
          check(p + value.length <= size);
          bytes.set(value,p);
          p += value.length;
        }
        check(p === size);
      } catch {
        try {await reader.cancel();} catch {}
        fail('broken');
      } finally {reader.releaseLock();}
    }
    check(crc(bytes) === crc32, 'crc');
    return bytes;
  }
  // RAR 3/4 can store an ANSI fallback followed by a compact UTF-16 name.
  // Preserve Cyrillic and other non-ASCII names when the Unicode flag is set.
  function name4(raw, unicode) {
    const split = raw.indexOf(0);
    if (!unicode || split < 0) return decode(raw,false);
    const ansi = raw.subarray(0,split), packed = raw.subarray(split+1);
    if (!packed.length) return decode(ansi,false);
    let at = 1, text = '';
    const next = () => {check(at < packed.length); return packed[at++];};
    const upper = packed[0] << 8;
    while (at < packed.length) {
      const controls = next();
      for (let shift = 6; shift >= 0 && at < packed.length; shift -= 2) {
        const code = (controls >>> shift) & 3;
        const word = next();
        if (code === 3) {
          const length = 2 + (word & 127), corrected = (word & 128) !== 0;
          const adjust = corrected ? next() : 0;
          check(text.length+length <= ansi.length);
          for (let j = 0; j < length; j++) {
            const lo = (ansi[text.length]+adjust) & 255;
            text += String.fromCharCode(lo | (corrected ? upper : 0));
          }
        } else {
          const high = code === 0 ? 0 : code === 1 ? upper : next() << 8;
          text += String.fromCharCode(word | high);
        }
      }
    }
    return text;
  }
  // RAR catalogues use the common header, never the compressed stream.
  // RAR5 vint fields may be padded. Every computed seek must fit a JS integer.
  function cursor(buf, p = 0) {
    return {
      get pos() {return p;},
      bytes(n) {check(valid(n) && p + n <= buf.length); p += n; return buf.subarray(p-n,p);},
      vint() {
        let x = 0, f = 1;
        for (let j = 0; j < 10; j++) {
          check(p < buf.length);
          const t = buf[p++];
          x += (t & 127) * f;
          check(valid(x));
          if (t < 128) return x;
          f *= 128;
        }
        fail('broken');
      }
    };
  }
  async function rar(f, onItem, tick = () => {}) {
    const sig = await range(f,0,8);
    check(u32(sig,0) === 0x21726152 && u16(sig,4) === 0x071a);
    const v5 = sig[6] === 1 && sig[7] === 0;
    check(v5 || sig[6] === 0);
    const format = v5 ? 'RAR5' : 'RAR4';
    let p = v5 ? 8 : 7, used = 0, count = 0, main = false, split = false, ended = false;
    // Bounded read-ahead amortises I/O on archives with many small members.
    let cache = new Uint8Array(), at = 0;
    async function get(pos,n) {
      check(valid(pos) && valid(n) && pos+n <= f.size);
      if (pos < at || pos+n > at+cache.length) {
        at = pos;
        cache = await range(f,pos,Math.min(f.size-pos,Math.max(n,8192)));
      }
      return cache.subarray(pos-at,pos-at+n);
    }
    while (p < f.size) {
      check(++count <= MAX_ENTRIES, 'limit');
      if (count === 1 || count % 128 === 0) tick(p,f.size,count);
      let packed = 0, len = 0;
      if (v5) {
        const lead = cursor(await get(p,Math.min(14,f.size-p)),4);
        const payload = lead.vint();
        len = lead.pos + payload;
        check(payload >= 2 && len <= 2*MiB);
        check((used += len) <= MAX_META, 'limit');
        const b = await get(p,len);
        check(crc(b.subarray(4)) === u32(b,0), 'crc');
        const c = cursor(b,lead.pos);
        const type = c.vint(), flags = c.vint();
        const extra = (flags & 1) ? c.vint() : 0;
        if (flags & 2) packed = c.vint();
        if (flags & 24) split = true;
        if (type === 4) fail('locked');
        if (type === 1) {
          check(!main); main = true;
          if (c.vint() & 1) split = true;
        } else if (type === 2) {
          check(main);
          const ff = c.vint(), size = c.vint();
          c.vint(); // file attributes
          if (ff & 2) c.bytes(4);
          if (ff & 4) c.bytes(4);
          c.vint(); c.vint(); // compression information and host OS
          const name = decode(c.bytes(c.vint()), true).replaceAll('\\','/');
          if (!(ff & 1)) onItem({name,size:(ff & 8) ? null : size});
        } else if (type === 5) {
          if (c.vint() & 1) split = true;
          ended = true;
        } else check(type === 3 || (flags & 4));
        check(c.pos + extra <= len);
      } else {
        const head = await get(p,7);
        const type = head[2], flags = u16(head,3);
        len = u16(head,5);
        check(len >= 7 && len <= 65535);
        check((used += len) <= MAX_META,'limit');
        const b = await get(p,len);
        check((crc(b.subarray(2)) & 65535) === u16(b,0), 'crc');
        if ((flags & 0x8000) || type === 0x74 || type === 0x7a) {
          check(len >= 11);
          packed = u32(b,7);
        }
        if (type === 0x73) {
          check(!main && len >= 13); main = true;
          if (flags & 0x80) fail('locked');
          if (flags & 1) split = true;
        } else if (type === 0x74 || type === 0x7a) {
          check(main && len >= 32);
          let size = u32(b,11), start = 32;
          if (flags & 0x100) {
            check(len >= 40);
            packed += u32(b,32) * 4294967296;
            size += u32(b,36) * 4294967296;
            start += 8;
          }
          if (flags & 3) split = true;
          const n = u16(b,26);
          check(start+n <= len);
          if (type === 0x74 && (flags & 0xe0) !== 0xe0) {
            const raw = b.subarray(start,start+n);
            const name = name4(raw,flags & 0x200).replaceAll('\\','/');
            onItem({name,size:valid(size)?size:null});
          }
        } else if (type === 0x7b) {
          if (flags & 1) split = true;
          ended = true;
        } else check((type >= 0x75 && type <= 0x79) || (flags & 0x4000));
      }
      check(valid(p + len + packed) && p + len + packed <= f.size);
      p += len + packed;
      if (ended) break;
    }
    check(main && ended);
    return {format,count,split};
  }
  return {zip,readZip,rar,crc,safe};
})();
