import type { KeyedChanges, SpecDiff } from "./types.js";

const keyedLines = (noun: string, changes: KeyedChanges): string[] => [
	...changes.added.map((key) => `added ${noun} ${key}`),
	...changes.removed.map((key) => `removed ${noun} ${key}`),
	...changes.changed.map((key) => `changed ${noun} ${key}`),
];

// One line per change, in this order: `renamed flow <from> to <to>`, then for stages, effects and
// columns `added|removed|changed <stage|effect|column> <key>`, then `columns reordered`. [] when equal.
export const diffLines = (diff: SpecDiff): string[] => [
	...(diff.name ? [`renamed flow ${diff.name.from} to ${diff.name.to}`] : []),
	...keyedLines("stage", diff.stages),
	...keyedLines("effect", diff.effects),
	...keyedLines("column", diff.columns),
	...(diff.reordered ? ["columns reordered"] : []),
];
