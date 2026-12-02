#!/usr/bin/env bash
# Smoke test of gaffer-bb on ~/projects/gaffer-demo through `bb gaffer-bb` and the engine RPC.
# Needs the plugin installed and running, a "haiku-demo" preset (permission full), and a clean gaffer-demo main checkout.
set -uo pipefail
: "${REPO:?Set REPO to the path of the demo repository}"
PREFIX=${PREFIX:-GDM}
: "${BB_PROJECT:?Set BB_PROJECT to the demo bb project ID}"
PLUGIN=${PLUGIN:-gaffer-bb}
OUT=${OUT:-/tmp/gaffer-bb-smoke}
mkdir -p "$OUT"
PASS=0; FAIL=0; RESULTS="$OUT/results.json"; echo "[]" > "$RESULTS"

record() { python3 - "$RESULTS" "$1" "$2" "$3" <<'PY'
import json,sys
p,name,status,msg=sys.argv[1:]
d=json.load(open(p)); d.append({"name":name,"status":status,"message":msg}); json.dump(d,open(p,"w"),indent=1)
PY
}
ok() { PASS=$((PASS+1)); echo "PASS $1"; record "$1" passed "${2:-}"; }
ko() { FAIL=$((FAIL+1)); echo "FAIL $1: $2"; record "$1" failed "$2"; }

json_field() { python3 -c "import json,sys;d=json.load(sys.stdin);print(eval(sys.argv[1]))" "$1"; }
gb() { bb "$PLUGIN" "$@"; }
task_id() { gb show "$1" --json | json_field "d['task']['id']"; }
engine() { # engine <taskKey> -> engine state json via engineStates
  echo "{\"taskIds\":[\"$(task_id "$1")\"]}" > "$OUT/in.json"
  bb plugin rpc call "$PLUGIN" engineStates --input-file "$OUT/in.json" --json 2>/dev/null | json_field "json.dumps(d.get('result',d)['states'][0])"
}
stage_of() { engine "$1" | json_field "d['stage']"; }
call() { # call <taskKey> <effect> -> engineCall result
  local state counter; state=$(engine "$1"); counter=$(echo "$state" | json_field "d['counter']")
  echo "{\"taskId\":\"$(task_id "$1")\",\"effect\":\"$2\",\"expectedCounter\":$counter}" > "$OUT/call.json"
  bb plugin rpc call "$PLUGIN" engineCall --input-file "$OUT/call.json" --json 2>&1
}
accepted() { [[ "$1" == *'"ok": true'* || "$1" == *'"ok":true'* ]]; }
wait_stage() { # wait_stage <taskKey> <stage|stage2> <seconds>
  local deadline=$((SECONDS+$3)) s
  while [ $SECONDS -lt $deadline ]; do
    s=$(stage_of "$1" 2>/dev/null)
    if [[ "|$2|" == *"|$s|"* ]]; then echo "$s"; return 0; fi
    sleep 3
  done
  echo "${s:-?}"; return 1
}
create() { gb create --project "$PREFIX" --title "$1" --description "$2" --json | json_field "d['task']['key']"; }

# Setup: a project linked to gaffer-demo.
gb project show "$PREFIX" >/dev/null 2>&1 || gb project create --name "Gaffer demo repo" --prefix "$PREFIX" --bb-project "$BB_PROJECT" >/dev/null
gb settings set --project "$PREFIX" --reset --base main --preset haiku-demo --verify 'tests=node --test sum.mjs' >/dev/null
echo null > "$OUT/null.json"
bb plugin rpc call "$PLUGIN" engineStatus --input-file "$OUT/null.json" --json | grep -q '"ready": *true' && ok "engine ready" || ko "engine ready" "engineStatus not ready"
MAIN_BEFORE=$(git -C "$REPO" rev-parse main)

# S1: a refused move, then plan and cancel.
K1=$(create "Smoke S1: rejected move" "No work. Smoke test.")
out=$(gb move "$K1" done 2>&1); [[ "$out" == *"not allowed"* ]] && ok "S1 backlog→done refused" || ko "S1 backlog→done refused" "$out"
gb move "$K1" todo >/dev/null 2>&1; s=$(wait_stage "$K1" todo 20) && ok "S1 plan → todo" || ko "S1 plan → todo" "stage $s"
gb move "$K1" canceled >/dev/null 2>&1; s=$(wait_stage "$K1" canceled 20) && ok "S1 cancel" || ko "S1 cancel" "stage $s"

# S2: full pipeline with a real agent, real verify and merge into main, then revert.
K2=$(create "Smoke S2: add cube(x)" "In sum.mjs add an exported function cube(x) returning x*x*x and a node:test test for it next to the others. Run node --test sum.mjs. Commit on the current branch.")
gb move "$K2" todo >/dev/null 2>&1
r=$(call "$K2" start); accepted "$r" && ok "S2 start accepted" || ko "S2 start accepted" "$r"
s=$(wait_stage "$K2" "building" 120) && ok "S2 claimed → building" || ko "S2 claimed → building" "stage $s $(engine "$K2")"
s=$(wait_stage "$K2" "review|needs_human" 900); [ "$s" = review ] && ok "S2 agent + verify → review" || ko "S2 agent + verify → review" "stage $s $(engine "$K2" | head -c 600)"
if [ "$s" = review ]; then
  call "$K2" approve >/dev/null
  s=$(wait_stage "$K2" "done|needs_human" 180); [ "$s" = done ] && ok "S2 approve → merged → done" || ko "S2 approve → merged → done" "stage $s $(engine "$K2" | head -c 600)"
  MAIN_AFTER=$(git -C "$REPO" rev-parse main)
  [ "$MAIN_AFTER" != "$MAIN_BEFORE" ] && grep -q "cube" "$REPO/sum.mjs" && ok "S2 main has cube()" || ko "S2 main has cube()" "main $MAIN_BEFORE → $MAIN_AFTER"
  (cd "$REPO" && node --test sum.mjs >/dev/null 2>&1) && ok "S2 tests pass on main" || ko "S2 tests pass on main" "node --test failed"
  if [ "${REVERT:-1}" = 1 ]; then
    call "$K2" revert >/dev/null
    s=$(wait_stage "$K2" "todo" 120) && ok "S2 revert → todo" || ko "S2 revert → todo" "stage $s"
    grep -q "cube" "$REPO/sum.mjs" && ko "S2 main without cube() after revert" "cube still there" || ok "S2 main without cube() after revert"
    gb move "$K2" canceled >/dev/null 2>&1
  fi
fi

# S3: stop a task while the agent builds.
K3=$(create "Smoke S3: stop while building" "In sum.mjs add an exported function negate(x). Commit.")
gb move "$K3" todo >/dev/null 2>&1; call "$K3" start >/dev/null
s=$(wait_stage "$K3" building 120) && ok "S3 → building" || ko "S3 → building" "stage $s"
call "$K3" stop >/dev/null; s=$(wait_stage "$K3" todo 60) && ok "S3 stop → todo" || ko "S3 stop → todo" "stage $s"
gb move "$K3" canceled >/dev/null 2>&1

echo "passed $PASS failed $FAIL; results in $RESULTS"
[ $FAIL -eq 0 ]
