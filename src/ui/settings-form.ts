import type { SettingsIssue } from "../board/ui.js";
import {
	AutoApprove,
	Delivery,
	GoalDelivery,
	MergeMethod,
} from "../settings/delivery.js";
import { HumanCheck } from "../settings/human-check.js";
import { ThreadsMode } from "../settings/threads-mode.js";
import { WatchdogMode } from "../settings/watchdog-mode.js";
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

	const delivery = Object.values(Delivery).find(
		(value) => value === draft.delivery.trim(),
	);
	const autoApprove = Object.values(AutoApprove).find(
		(value) => value === draft.autoApprove.trim(),
	);

	if (changed("delivery") && delivery) {
		patch.delivery = delivery;
	} else if (changed("delivery")) {
		issues.push({ field: "delivery", message: "must be merge or pr" });
	}

	if (changed("autoApprove") && autoApprove) {
		patch.autoApprove = autoApprove;
	} else if (changed("autoApprove")) {
		issues.push({ field: "autoApprove", message: "must be off or when-green" });
	}

	const goalDelivery = Object.values(GoalDelivery).find(
		(value) => value === draft.goalDelivery.trim(),
	);

	if (changed("goalDelivery") && goalDelivery) {
		patch.goalDelivery = goalDelivery;
	} else if (changed("goalDelivery")) {
		issues.push({ field: "goalDelivery", message: "must be local or pr" });
	}

	const mergeMethod = Object.values(MergeMethod).find(
		(value) => value === draft.prMergeMethod.trim(),
	);

	if (changed("prMergeMethod") && mergeMethod) {
		patch.prMergeMethod = mergeMethod;
	} else if (changed("prMergeMethod")) {
		issues.push({
			field: "prMergeMethod",
			message: "must be merge, squash or rebase",
		});
	}

	const humanCheck = Object.values(HumanCheck).find(
		(value) => value === draft.humanCheck.trim(),
	);

	if (changed("humanCheck") && humanCheck) {
		patch.humanCheck = humanCheck;
	} else if (changed("humanCheck")) {
		issues.push({
			field: "humanCheck",
			message: "must be always or gated",
		});
	}

	const threads = Object.values(ThreadsMode).find(
		(value) => value === draft.threads.trim(),
	);

	if (changed("threads") && threads) {
		patch.threads = threads;
	} else if (changed("threads")) {
		issues.push({ field: "threads", message: "must be tidy or keep" });
	}

	const watchdog = Object.values(WatchdogMode).find(
		(value) => value === draft.watchdog.trim(),
	);

	if (changed("watchdog") && watchdog) {
		patch.watchdog = watchdog;
	} else if (changed("watchdog")) {
		issues.push({ field: "watchdog", message: "must be on or off" });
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

	if (changed("goalTokenBudget")) {
		const value = draft.goalTokenBudget.trim();

		if (value === "") {
			patch.goalTokenBudget = null;
		} else if (WHOLE_NUMBER.test(value) && Number(value) >= 1) {
			patch.goalTokenBudget = Number(value);
		} else {
			issues.push({
				field: "goalTokenBudget",
				message: "целое число токенов или пусто, чтобы без лимита",
			});
		}
	}

	if (changed("roundTokenLimit")) {
		const value = draft.roundTokenLimit.trim();

		if (WHOLE_NUMBER.test(value) && Number(value) >= 1) {
			patch.roundTokenLimit = Number(value);
		} else {
			issues.push({
				field: "roundTokenLimit",
				message: "must be a whole number of tokens, at least 1",
			});
		}
	}

	if (changed("maxWaitHours")) {
		const value = draft.maxWaitHours.trim();

		if (WHOLE_NUMBER.test(value) && Number(value) >= 1 && Number(value) <= 24) {
			patch.maxWaitHours = Number(value);
		} else {
			issues.push({
				field: "maxWaitHours",
				message: "must be a whole number of hours from 1 to 24",
			});
		}
	}

	if (changed("maxRunning")) {
		const value = draft.maxRunning.trim();

		if (WHOLE_NUMBER.test(value) && Number(value) <= 20) {
			patch.maxRunning = Number(value);
		} else {
			issues.push({
				field: "maxRunning",
				message: "must be a whole number from 0 to 20",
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
