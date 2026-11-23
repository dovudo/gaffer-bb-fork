// The one script the engine runs on the project's machine for a detached check (ADR 0089), as
// `bash -c SCRIPT gaffer-check <mode> <name> <maxBytes> <command>` in the task's worktree. Modes: `start` (attach to
// the run of this key, or start it), `force` (start without the machine-wide guard), `poll`, `kill`. Its first line:
//   EXIT <code>      the run is over; its output's tail follows
//   RUNNING <secs>   alive (its pid answers and, where /proc or ps can tell, carries the run's marker, so a reused
//                    pid is not taken for it), for so many seconds
//   STARTED          started now, detached (own process group, SIGHUP ignored, no pipes back; macOS nohup refuses
//                    to run without a terminal)
//   BUSY <key>       another live check runs on this machine (start only)
//   GONE             no exit and no live process: the run died (poll only; start starts it again)
//   KILLED           stopped on request; its output's tail follows
// The run's directory is keyed by name (task, check, command hash, stage visit) and HEAD, under the worktree's own
// git dir (gone with the worktree, never committed); runs of an older HEAD are removed when a new one starts. The
// machine's live runs are listed in $GAFFER_CHECKS_ACTIVE (default $TMPDIR/gaffer-checks-<uid>).
export const DETACHED_SCRIPT = `set -u
mode=$1; name=$2; max=$3; cmd=$4
gitdir=$(git rev-parse --absolute-git-dir 2>/dev/null) || gitdir="\${TMPDIR:-/tmp}/gaffer-nogit-$(id -u)/$(pwd | cksum | cut -d' ' -f1)"
sha=$(git rev-parse --short=12 HEAD 2>/dev/null) || sha=nohead
root="$gitdir/gaffer-checks"
key="$name-$sha"
dir="$root/$key"
active="\${GAFFER_CHECKS_ACTIVE:-\${TMPDIR:-/tmp}/gaffer-checks-$(id -u)}"
alive() {
  pid=$(cat "$1/pid" 2>/dev/null) && [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null || return 1
  mark="gaffer-check:$(basename "$1")"
  if [ -r "/proc/$pid/cmdline" ]; then tr '\\0' ' ' < "/proc/$pid/cmdline" | grep -qF "$mark"; return; fi
  args=$(ps -o args= -p "$pid" 2>/dev/null) || return 0
  printf '%s' "$args" | grep -qF "$mark"
}
if [ -f "$dir/exit" ]; then echo "EXIT $(cat "$dir/exit")"; tail -c "$max" "$dir/out" 2>/dev/null; exit 0; fi
if alive "$dir"; then
  if [ "$mode" = kill ]; then
    pid=$(cat "$dir/pid"); kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
    rm -f "$active/$key"; echo KILLED; tail -c "$max" "$dir/out" 2>/dev/null; exit 0
  fi
  echo "RUNNING $(( $(date +%s) - $(cat "$dir/started" 2>/dev/null || date +%s) ))"; exit 0
fi
case "$mode" in start|force) ;; kill) echo KILLED; exit 0 ;; *) echo GONE; exit 0 ;; esac
mkdir -p "$active" "$root" || exit 1
if [ "$mode" = start ]; then
  for entry in "$active"/*; do
    [ -f "$entry" ] || continue
    other=$(cat "$entry" 2>/dev/null)
    if [ -n "$other" ] && [ "$other" != "$dir" ] && alive "$other"; then echo "BUSY $(basename "$entry")"; exit 0; fi
    rm -f "$entry"
  done
fi
for old in "$root"/*; do
  [ -d "$old" ] || continue
  case "$(basename "$old")" in *"-$sha") [ "$old" = "$dir" ] || continue ;; esac
  alive "$old" || rm -rf "$old"
done
mkdir "$dir" 2>/dev/null || { echo "RUNNING 0"; exit 0; }
date +%s > "$dir/started"
printf '%s\\n' "$cmd" > "$dir/cmd"
set -m
bash -c 'trap "" HUP; bash "$1/cmd" > "$1/out" 2>&1; echo $? > "$1/exit.tmp"; mv "$1/exit.tmp" "$1/exit"; rm -f "$2" # gaffer-check:'"$key" gaffer-check "$dir" "$active/$key" > /dev/null 2>&1 < /dev/null &
echo "$!" > "$dir/pid"
printf '%s' "$dir" > "$active/$key"
echo STARTED
`;
