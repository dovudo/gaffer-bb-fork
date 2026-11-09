import type { SettingsIssue } from "../board/ui.js";
import {
	ATTEMPTS_FIELDS,
	NULLABLE_FIELDS,
	settingsDraft,
	TEXT_FIELDS,
} from "./settings-fields.js";
import { verifyEdit } from "./settings-verify.js";
import type { LoadedSettings, SettingsDraft } from "./types-setup.js";

const WHOLE_NUMBER = /^\d+$/;

// Only the fields that differ from `loaded`; an emptied nullable field is null (ADR 0028). An emptied
// non-nullable field, a non-integer attempts value or a verify parse issue is a SettingsIssue for that field.
export const settingsPatchOf = (
	loaded: LoadedSettings,
	draft: SettingsDraft,
): { patch: Partial<LoadedSettings> } | { issues: SettingsIssue[] } => {
	const shown = settingsDraft(loaded);
	const changed = (field: keyof SettingsDraft) => draft[field] !== shown[field];
	const patch: Partial<LoadedSettings> = {};
	const issues: SettingsIssue[] = [];

	for (const field of TEXT_FIELDS.filter(changed)) {
		const value = draft[field].trim();

		if (value === "") {
			issues.push({ field, message: "required" });
		} else {
			patch[field] = value;
		}
	}

	for (const field of NULLABLE_FIELDS.filter(changed)) {
		const value = draft[field].trim();

		patch[field] = value === "" ? null : value;
	}

	for (const field of ATTEMPTS_FIELDS.filter(changed)) {
		const value = draft[field].trim();

		if (WHOLE_NUMBER.test(value)) {
			patch[field] = Number(value);
		} else {
			issues.push({ field, message: "must be a whole number" });
		}
	}

	if (changed("tokenBudget")) {
		const value = draft.tokenBudget.trim();

		if (value === "") {
			patch.tokenBudget = null;
		} else if (WHOLE_NUMBER.test(value) && Number(value) >= 1) {
			patch.tokenBudget = Number(value);
		} else {
			issues.push({
				field: "tokenBudget",
				message: "must be a whole number of tokens, or empty for no limit",
			});
		}
	}

	const verify = verifyEdit(loaded.verify, draft.verify);

	if (verify !== null && "issue" in verify) {
		issues.push({ field: "verify", message: verify.issue });
	} else if (verify !== null) {
		patch.verify = verify.commands;
	}

	return issues.length > 0 ? { issues } : { patch };
};
