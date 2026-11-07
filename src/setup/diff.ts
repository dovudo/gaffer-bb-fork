import type { FlowSpec } from "../spec/index.js";
import { canonicalJson } from "./canonical.js";
import type { KeyedChanges, SpecDiff } from "./types.js";

const keyed = (
	current: ReadonlyMap<string, unknown>,
	next: ReadonlyMap<string, unknown>,
): KeyedChanges => ({
	added: [...next.keys()].filter((key) => !current.has(key)),
	removed: [...current.keys()].filter((key) => !next.has(key)),
	changed: [...next.keys()].filter(
		(key) =>
			current.has(key) &&
			canonicalJson(current.get(key)) !== canonicalJson(next.get(key)),
	),
});

const recordOf = (record: Record<string, unknown>) =>
	new Map(Object.entries(record));

const columnsOf = (spec: FlowSpec | null) =>
	new Map((spec?.columns ?? []).map((column) => [column.stage, column]));

// The stages both specs show, in each spec's column order.
const keptOrder = (spec: FlowSpec, kept: ReadonlySet<string>) =>
	spec.columns.map((column) => column.stage).filter((stage) => kept.has(stage));

// Stages and effects by key, columns by stage, each compared as canonicalJson; a null current
// (no readable active spec) lists everything in next as added.
export const specDiff = (
	current: FlowSpec | null,
	next: FlowSpec,
): SpecDiff => {
	const before = columnsOf(current);
	const kept = new Set(
		next.columns
			.map((column) => column.stage)
			.filter((stage) => before.has(stage)),
	);

	return {
		name:
			current && current.name !== next.name
				? { from: current.name, to: next.name }
				: null,
		stages: keyed(recordOf(current?.stages ?? {}), recordOf(next.stages)),
		effects: keyed(recordOf(current?.effects ?? {}), recordOf(next.effects)),
		columns: keyed(before, columnsOf(next)),
		reordered:
			current !== null &&
			keptOrder(current, kept).join() !== keptOrder(next, kept).join(),
	};
};
