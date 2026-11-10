import { type ReactNode, useState } from "react";
import type { SettingsIssue } from "../../src/board/ui.js";
import {
	type SettingsDraft,
	settingsDraft,
	verifyLocked,
} from "../../src/ui/index.js";
import { topIssues } from "./field-list.js";
import { Fields } from "./fields.js";
import { LinkInfo } from "./link-info.js";
import { SettingsActions } from "./settings-actions.js";
import { SettingsHeader } from "./settings-header.js";
import type { SettingsViewProps } from "./types.js";
import { useSettings } from "./use-settings.js";

// useSettings' form with "" and unmatched issues at the top, Save, Reset to defaults and Close; an invalid
// row shows its issue with only Reset to defaults and Close (ADR 0028).
export const SettingsView = (props: SettingsViewProps): ReactNode => {
	const state = useSettings(props.trackerId);
	const [edited, setEdited] = useState<SettingsDraft | null>(null);
	const [issues, setIssues] = useState<SettingsIssue[]>([]);
	const data = state.settings.value;
	const loaded = data?.settings ?? null;
	const draft = edited ?? (loaded && settingsDraft(loaded));

	// After a write, the form shows the server's settings.
	const finish = (write: Promise<SettingsIssue[]>) =>
		void write.then((found) => {
			setIssues(found);
			setEdited(found.length === 0 ? null : edited);
		});

	return (
		<section className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-6 text-sm">
			<SettingsHeader
				trackerId={props.trackerId}
				data={data}
				error={state.settings.error}
				issues={topIssues(issues)}
				close={props.close}
			/>
			{data && (
				<LinkInfo
					prefix={data.prefix}
					bbProjectId={data.bbProjectId}
					machineId={loaded ? loaded.machineId : undefined}
				/>
			)}
			{loaded && draft && (
				<Fields
					draft={draft}
					setDraft={setEdited}
					issues={issues}
					presetNames={data?.presetNames ?? []}
					verifyLocked={verifyLocked(loaded.verify)}
				/>
			)}
			{data && (
				<SettingsActions
					pending={state.pending}
					save={draft && (() => finish(state.save(draft)))}
					reset={() => finish(state.reset())}
				/>
			)}
		</section>
	);
};
