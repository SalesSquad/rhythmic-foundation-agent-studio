#!/bin/sh
# Portable preflight regression. Does not start the real qualification workload.
set -eu
source_dir=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
sandbox=$(mktemp -d)
trap 'rm -rf "$sandbox"' EXIT
repo="$sandbox/repo"
mkdir -p "$repo/scripts" "$sandbox/bin"
cp "${RH_READY_RUNNER:-$source_dir/scripts/qualify-linux.sh}" "$repo/scripts/qualify-linux.sh"
git -C "$repo" init -q
git -C "$repo" add scripts/qualify-linux.sh
git -C "$repo" -c user.name=Fixture -c user.email=fixture@example.invalid commit -qm fixture
head=$(git -C "$repo" rev-parse HEAD)
printf '%s\n' '#!/bin/sh' 'echo "unexpected workload step" >&2; exit 23' > "$sandbox/bin/rustc"
printf '%s\n' '#!/bin/sh' 'exit 0' > "$sandbox/bin/dummy-chrome"
printf '%s\n' '#!/bin/sh' 'exit 0' > "$sandbox/noexec-chrome"
chmod 755 "$sandbox/bin/rustc" "$sandbox/bin/dummy-chrome"
export PATH="$sandbox/bin:$PATH"

refused() {
 name=$1
 shift
 code=0
 "$@" sh "$repo/scripts/qualify-linux.sh" "$head" "$sandbox/out-$name" > "$sandbox/$name.log" 2>&1 || code=$?
 if [ "$code" != 2 ] || [ -e "$sandbox/out-$name" ] || ! grep -Fxq 'Full V4 qualification requires an executable CHROME_BIN' "$sandbox/$name.log"; then
  printf '%s: expected preflight refusal with no workload/receipt; observed exit %s\n' "$name" "$code" >&2
  cat "$sandbox/$name.log" >&2
  return 1
 fi
 printf '%s: refused without workload or receipt\n' "$name"
}
failed=0
refused unset env -u CHROME_BIN || failed=1
refused empty env CHROME_BIN= || failed=1
refused missing-file env CHROME_BIN="$sandbox/missing" || failed=1
refused nonexecutable env CHROME_BIN="$sandbox/noexec-chrome" || failed=1
refused directory env CHROME_BIN="$sandbox/bin" || failed=1
[ "$failed" = 0 ]
code=0
CHROME_BIN=dummy-chrome sh "$repo/scripts/qualify-linux.sh" "$head" "$sandbox/out-path" > "$sandbox/path.log" 2>&1 || code=$?
[ "$code" = 23 ] && grep -Fxq 'unexpected workload step' "$sandbox/path.log"
printf '%s\n' 'existing PATH executable admits preflight (workload stub only)'
