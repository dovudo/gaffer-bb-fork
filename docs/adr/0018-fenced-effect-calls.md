# ADR 0018: Fenced effect calls

## Status

Proposed

## Context

`callEffect` checks the stage's actions against a snapshot, then calls the core. Without a counter the core accepts the call even when the task moved in between, and with versions (ADR 0017) a pin can change in between too. The check and the call must agree on one snapshot.

## Decision

- `callEffect` always submits `expectedCounter: snapshot.counter`, the counter of the snapshot its gate checked.
- A caller-given counter is still compared first and answers `Gaffer: <effect> rejected (stale)`.
- A stale refusal from the core maps to the same `rejected (stale)` answer.
- The gate's snapshot is the one fenced: the gate reads the task after it reconciles a pending migration intent, and the call submits that snapshot's counter.

Calls of one project also run one at a time; that ordering is a separate decision, the keyed in-process serializer.

## Alternatives

- Fence only when the caller gives a counter (today): a counterless call can run in a stage the gate never checked.
- Retry on stale: hides a real race from the person who asked.

## Consequences

- A counterless call racing a move answers stale instead of running in the wrong stage.
- Callers that held a counter across a later flow migration get stale.
