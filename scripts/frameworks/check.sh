#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
version=${1:-$(python3 ../build.py versions | tail -1)}
base=$(mktemp -d "$PWD/popicons-test.XXXXXXXX")
trap 'rm -rf "$base"' EXIT
python3 ../build.py packages --version "$version" --out "$base/src"
node_modules/.bin/ngc -p "$base/src/angular/tsconfig.json"
mkdir -p "$base/node_modules/@popicons" "$base/packs"
for dir in "$base"/src/*; do
  kind=$(basename "$dir")
  npm pack "$dir" --ignore-scripts --pack-destination "$base/packs" --loglevel=error
  target="$base/node_modules/@popicons/$kind"
  mkdir "$target"
  tar -xzf "$base/packs/popicons-$kind-$version.tgz" -C "$target" --strip-components=1
done
cp check.mjs consumer.ts "$base/"
node_modules/.bin/tsc --noEmit --moduleResolution bundler --module esnext --target es2022 --strict --skipLibCheck "$base/consumer.ts"
node "$base/check.mjs" "$version"
mkdir -p "out/$version"
cp "$base"/packs/*.tgz "out/$version/"
