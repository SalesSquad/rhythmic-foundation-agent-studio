#!/bin/sh
# Execute ONLY inside the original owner-admitted Linux/Forge job.
# Does not provision, reserve, submit jobs or download toolchains.
set -eu
[ "$#" = 2 ] || { echo "usage: $0 EXPECTED_COMMIT PRIVATE_OUTPUT_DIR" >&2; exit 2; }
[ "$(uname -s)" = Linux ] || { echo "Linux host required" >&2; exit 2; }
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$root"
[ "$(git rev-parse HEAD)" = "$1" ] && [ -z "$(git status --porcelain)" ] || { echo "Source identity mismatch or dirty checkout" >&2; exit 2; }
case "$2" in /*) ;; *) echo "Absolute private output path required" >&2; exit 2;; esac
browser_candidate=${CHROME_BIN:-}
case "$browser_candidate" in
 /*|*/*) ;;
 "") ;;
 *) browser_candidate=$(command -v -- "$browser_candidate") || browser_candidate= ;;
esac
if [ ! -f "$browser_candidate" ] || [ ! -x "$browser_candidate" ]; then
 echo "Full V4 qualification requires an executable CHROME_BIN" >&2
 exit 2
fi
export CHROME_BIN="$browser_candidate"
umask 077
mkdir "$2"
out=$(CDPATH= cd -- "$2" && pwd)
case "$out/" in "$root/"*) echo "Output must be outside source checkout" >&2; exit 2;; esac
{
  printf 'source_commit=%s\n' "$1"
  printf 'os=%s arch=%s\n' "$(uname -s)" "$(uname -m)"
  rustc --version
  cargo --version
  node --version
  npm --version
} > "$out/identity.txt"
run() {
  name=$1;shift
  if "$@" > "$out/$name.log" 2>&1; then printf '%s PASS\n' "$name" >> "$out/status.txt"
  else printf '%s FAIL\n' "$name" >> "$out/status.txt"; cat "$out/$name.log" >&2; exit 1;fi
}
run rust cargo test --manifest-path engine/Cargo.toml --locked --offline
run npm-install npm ci --offline --ignore-scripts --no-audit --no-fund
export CARGO_NET_OFFLINE=true
run wasm-tests npm test
run build npm run build
run native-pcm-benchmark cargo run --manifest-path engine/Cargo.toml --release --locked --offline --example benchmark_production -- "$out/native-pcm.wav"
run wasm-pcm-benchmark node scripts/benchmark-production.mjs "$out/native-pcm.wav"
run browser npm run test:browser
(cd "$out" && sha256sum identity.txt status.txt *.log native-pcm.wav > SHA256SUMS)
cat "$out/status.txt"
