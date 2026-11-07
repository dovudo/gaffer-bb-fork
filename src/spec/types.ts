import type { z } from "zod";
import type { DragRule } from "./drag.js";
import type { flowSpec } from "./schema.js";

// A flow as JSON data: stages, the effects they name, and the board's columns.
export type FlowSpec = z.infer<typeof flowSpec>;

// One effect of a spec: its block reference, label and tone.
export type SpecEffect = FlowSpec["effects"][string];

// One problem, at the path of the value it is about.
export type Issue = { path: PropertyKey[]; message: string };

// Every issue is one readable `<path>: <message>` line.
export type ParseResult = { spec: FlowSpec } | { issues: string[] };

// A column's resolved drag and drop rules (columnRules, ADR 0022).
export type ColumnRules = { drag: DragRule; drop: boolean };
