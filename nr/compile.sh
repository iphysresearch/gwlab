#!/bin/sh
set -eu
cd "$(dirname "$0")"
"${ZIG:-zig}" cc -target wasm32-freestanding -O3 -fno-builtin -nostdlib -Wl,--no-entry -Wl,--export=layout -Wl,--export=grid -Wl,--export=clockptr -Wl,--export=info -Wl,--export=pixels -Wl,--export=setup -Wl,--export=sample -Wl,--export=probe -Wl,--export=render -s dynamic.c -o dynamic.wasm
node -e "new WebAssembly.Instance(new WebAssembly.Module(require('fs').readFileSync('dynamic.wasm')),{})"
