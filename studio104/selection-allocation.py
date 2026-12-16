# Own every GPU allocation from the moment it is created, before its upload.
# This patch deliberately does not change legacy/non-model texture callers.
change('  function makeTex(source, repeat, premul) {\n    const t = gl.createTexture();',
       '  function makeTex(source, repeat, premul, own104) {\n    const t = gl.createTexture();if(own104)own104(t);')
change('  const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };\n',
       '')
change('''      if(signal.aborted)return null;
      const parts = G.parts.map(P => {''','''      if(signal.aborted||gl.isContextLost())return null;
      const allocated104={buffers:[],textures:[]};
      const binding104=[
        gl.ARRAY_BUFFER_BINDING,gl.ELEMENT_ARRAY_BUFFER_BINDING,gl.ACTIVE_TEXTURE,
        gl.TEXTURE_BINDING_2D,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL
      ].map(key=>gl.getParameter(key));
      const ownBuffer104=()=>{
        const buffer=gl.createBuffer();
        if(!buffer)throw Error("WebGL buffer allocation failed");
        allocated104.buffers.push(buffer);return buffer;
      };
      const ownTexture104=texture=>{
        if(!texture)throw Error("WebGL texture allocation failed");
        allocated104.textures.push(texture);
      };
      const buf=data=>{
        const buffer=ownBuffer104();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return buffer;
      };
      try{
      const parts = G.parts.map(P => {''')
change('        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);',
       '        const ib = ownBuffer104(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);')
change('      return { gi: i, G, parts, dTex: makeTex(d, true), eTex: makeTex(e, false), nTex: makeTex(nm || nmFromDiffuse(d), true), bump: nm ? 1.0 : 0.45 };',
'''      return { gi: i, G, parts, dTex: makeTex(d,true,false,ownTexture104), eTex: makeTex(e,false,false,ownTexture104), nTex: makeTex(nm||nmFromDiffuse(d),true,false,ownTexture104), bump: nm ? 1.0 : 0.45 };
      }catch(error){
        // Context loss invalidates the whole generation; otherwise release
        // even handles allocated before the faulting upload returned.
        if(!signal.aborted&&!gl.isContextLost()){
          const errors=[],attempt=fn=>{try{fn()}catch(e){errors.push(e)}};
          for(const b of allocated104.buffers)attempt(()=>gl.deleteBuffer(b));
          for(const t of allocated104.textures)attempt(()=>gl.deleteTexture(t));
          const [array,element,active,texture,flip,premul]=binding104;
          attempt(()=>gl.bindBuffer(gl.ARRAY_BUFFER,array));
          attempt(()=>gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element));
          attempt(()=>gl.activeTexture(active));
          attempt(()=>gl.bindTexture(gl.TEXTURE_2D,texture));
          attempt(()=>gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip));
          attempt(()=>gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premul));
          if(errors.length)throw new AggregateError([error,...errors],"GPU allocation rollback failed");
        }
        throw error;
      }''')
