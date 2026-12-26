#!/bin/sh
# Compiles the Scales for the browser and writes shared/weighModule.ts. Needs clang with wasm-ld (LLVM 15 or later).
# Run it after a change to core.h or weigh.cpp. Card numbers and passives are read from the game itself: no rebuild for those.
set -e
cd "$(dirname "$0")"
OUT=$(mktemp)
clang++ --target=wasm32 -O3 -std=c++17 -nostdlib -ffreestanding -fno-exceptions -fno-rtti -fno-threadsafe-statics -mbulk-memory \
  -fvisibility=hidden -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -Wl,-z,stack-size=262144 -o "$OUT" weigh.cpp
{
  echo "/** The rules of the game, compiled from tools/scales (build.sh). Do not edit. */"
  printf 'export const WEIGH_MODULE =\n  "%s";\n' "$(base64 -w0 "$OUT")"
} > ../../shared/weighModule.ts
rm -f "$OUT"
