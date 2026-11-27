#!/bin/bash
# Comprueba la sintaxis del JS ya montado en dist/index.html
R="$(cd "$(dirname "$0")/.." && pwd)"
python3 -c "
import re,sys;s=open(sys.argv[1]).read();open('/tmp/built.js','w').write(max(re.findall(r'<script>(.*?)</script>',s,re.S),key=len))" "$R/dist/index.html" && node --check /tmp/built.js && echo "bundle OK"
