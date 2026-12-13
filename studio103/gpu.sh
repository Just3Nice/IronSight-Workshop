set -eu
# Run in studio103 after building. The test needs GCC, Mesa GL and EGL.
python3 - "${1:-../Workshop_103.html}" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text(encoding='utf-8')
vs=s.split('const VS = `attribute vec3 aPos;',1)[1].split('`;',1)[0]
fs=s.split('const FS = (derivs ?',1)[1].split('+ `',1)[1].split('`;',1)[0]
Path('surface.vert').write_text('attribute vec3 aPos;'+vs)
Path('surface.frag').write_text('#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIV 1\n'+fs)
Path('basic.frag').write_text(fs)
PY
gcc -O2 surface.c -l:libGL.so.1 -l:libEGL.so.1 -o surface
export MESA_SHADER_CACHE_DISABLE=true
./surface surface.vert surface.frag
./surface surface.vert basic.frag
