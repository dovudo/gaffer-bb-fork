# Smoke test

End-to-end run of the pipeline on `/home/bb/projects/gaffer-demo` (bb project `proj_45e84af39g`), through `bb gaffer-bb` and the engine RPC (`engineStatus`, `engineStates`, `engineCall`). It runs a real agent and merges into the real `main` of gaffer-demo. Run it only with approval.

## Needs

- The plugin installed and running (`bb plugin install <repo>`); `bb gaffer-bb status` shows the engine ready.
- A preset `haiku-demo` with permission `full` (`bb gaffer-bb preset list`).
- A clean `main` checkout in gaffer-demo.
- `python3`, `git`, `node`.

## Run

```sh
smoke/smoke.sh
```

Settings through the environment: `REPO`, `PREFIX` (task key prefix, default `GDM`), `BB_PROJECT`, `PLUGIN` (default `gaffer-bb`), `OUT` (default `/tmp/gaffer-bb-smoke`), `REVERT=0` to keep the merged change on main.

## Scenarios

| Scenario | Checks |
| --- | --- |
| S1 | `backlog → done` is refused ("not allowed"); `plan` moves to `todo`; cancel reaches `canceled`. |
| S2 | `start` → `claiming` → `building` → agent commits → `verifying` → `review` → `approve` → `merging` → `done`; `main` moved and has `cube()`, tests pass; `revert` returns to `todo` and `main` is without `cube()` again. |
| S3 | `stop` while `building` returns the task to `todo`. |

Setup overwrites all settings of the smoke project: `--reset --base main --preset haiku-demo --verify 'tests=node --test sum.mjs'`.

The script prints `PASS`/`FAIL` per check, writes `$OUT/results.json`, and exits 1 on any failure. It leaves its tasks in `canceled` (S2 stays `done` with `REVERT=0`) and the project in the board.
