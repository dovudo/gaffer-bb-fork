import type {
	PluginMessageDirectiveProps,
	PluginThreadPanelProps,
} from "@get-bb/plugin-sdk/app";
import { parseTaskKey } from "../../src/ui/index.js";
import { CardRow } from "./card-row/index.js";
import { PanelBody } from "./panel-body.js";

export { ACTION_ID } from "./card-row/index.js";
export { EpicChip } from "./epic-chip.js";

// Chat card for `::gaffer-card{key="ABC-n"}` and its read-only thread side panel. Both read
// the shared live store, so they follow `gaffer-changed`.
export const TaskCard = (props: PluginMessageDirectiveProps) => {
	const key = parseTaskKey(props.attributes.key);

	if (!key) {
		return <>{props.source}</>;
	}

	return <CardRow taskKey={key} fallbackTitle={props.attributes.title} />;
};

const paramKey = (params: PluginThreadPanelProps["params"]) =>
	params && typeof params === "object" && !Array.isArray(params)
		? params.key
		: null;

export const TaskCardPanel = (props: PluginThreadPanelProps) => {
	const key = parseTaskKey(paramKey(props.params));

	if (!key) {
		return <p className="text-sm text-muted-foreground">No task key.</p>;
	}

	return <PanelBody taskKey={key} />;
};
