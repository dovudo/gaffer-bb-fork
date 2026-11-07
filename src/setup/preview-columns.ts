import { columnRules, type FlowSpec } from "../spec/index.js";
import type { PreviewColumn } from "./types-rpc.js";

// spec.columns in order, drag and drop resolved by columnRules; no fallback columns.
export const previewColumns = (spec: FlowSpec): PreviewColumn[] =>
	spec.columns.map((column) => ({
		stage: column.stage,
		title: column.title,
		icon: column.icon,
		...columnRules(column),
	}));
