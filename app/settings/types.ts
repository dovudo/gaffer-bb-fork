import type { ProjectSettings, SettingsIssue } from "../../src/board/ui.js";
import type { SettingsDraft } from "../../src/ui/index.js";
import type { QuerySnapshot } from "../shared/index.js";

// useSettings' result. save and reset resolve to the issues to show, [] after a successful write.
export interface SettingsState {
	settings: QuerySnapshot<ProjectSettings>;
	pending: boolean;
	// settingsPatchOf against the loaded settings, then saveSettings with the patch.
	save: (draft: SettingsDraft) => Promise<SettingsIssue[]>;
	// saveSettings with `reset: true` and an empty patch.
	reset: () => Promise<SettingsIssue[]>;
}

export interface SettingsViewProps {
	trackerId: string;
	close: () => void;
}

// The form fields; an issue goes to the field named by its path's first segment (ADR 0028).
export interface FieldsProps {
	draft: SettingsDraft;
	setDraft: (draft: SettingsDraft) => void;
	issues: SettingsIssue[];
	presetNames: string[];
	verifyLocked: boolean;
}
