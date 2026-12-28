#!/bin/bash
# Comprueba la sintaxis del JS ya montado en dist/index.html: el principal y los módulos que se cargan al abrirlos
R="$(cd "$(dirname "$0")/.." && pwd)"
python3 -c "
import re,sys;s=open(sys.argv[1]).read();open('/tmp/built.js','w').write(max(re.findall(r'<script>(.*?)</script>',s,re.S),key=len))
M=re.findall(r'<script type=\"text/plain\" id=\"(mod-[a-z]+)\">(.*?)</script>',s,re.S);assert len(M)==3
for n,t in M: open('/tmp/built-'+n+'.js','w').write(t)" "$R/dist/index.html" && node --check /tmp/built.js && for m in graficos mesa patio; do node --check /tmp/built-mod-$m.js || exit 1; done && echo "bundle OK"
