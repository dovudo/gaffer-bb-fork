# ADR 0095: Explicit setup for optional integrations

## Status

Proposed. Updates the defaults in [ADR 0071](0071-hermes-in-gaffer.md) and [ADR 0073](0073-sync-boards-linear-inbox.md).

## Context

A new bb server may not have Hermes Bridge or use the same Linear teams as the original installation.

## Decision

- The `hermesReview` plugin setting accepts `auto`, `on` and `off`. The default `auto` enables imports and background sync when the store has mirror records or an active Hermes project. `on` also allows the initial import from Find unfinished. `off` pauses those two paths. Existing cards remain accessible with their explicit actions.
- The Linear team mapping defaults to empty. Gaffer still matches an unmapped Linear team to a project with the same prefix and asks for a destination if it finds none.

## Consequences

- New installations run their main task flow and thread triage without Hermes Bridge.
- An installation relying on implicit Linear mappings must set those pairs explicitly. Saved mappings and Hermes mirror records are preserved.
