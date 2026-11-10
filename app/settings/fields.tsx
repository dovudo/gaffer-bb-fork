import type { ReactNode } from "react";
import { HUMAN_CHECK_LABEL, type SettingsDraft } from "../../src/ui/index.js";
import { CONTROL } from "../shared/index.js";
import { INPUT_FIELDS, issuesOf } from "./field-list.js";
import { FieldRow } from "./field-row.js";
import { HumanCheckField } from "./human-check-field.js";
import { PresetField } from "./preset-field.js";
import { RunbookField } from "./runbook-field.js";
import type { FieldsProps } from "./types.js";
import { VerifyField } from "./verify-field.js";

// One input per SettingsDraft field, the preset select with a CLI hint when empty, the verify textarea.
export const Fields = (props: FieldsProps): ReactNode => {
	const { draft, issues } = props;
	const set = (field: keyof SettingsDraft) => (value: string) =>
		props.setDraft({ ...draft, [field]: value });

	return (
		<div className="flex flex-col gap-3">
			<FieldRow label="Agent preset" issues={issuesOf(issues, "presetName")}>
				<PresetField
					value={draft.presetName}
					presetNames={props.presetNames}
					onChange={set("presetName")}
				/>
			</FieldRow>
			{INPUT_FIELDS.map((input) => (
				<FieldRow
					key={input.field}
					label={input.label}
					issues={issuesOf(issues, input.field)}
				>
					<input
						aria-label={input.label}
						value={draft[input.field]}
						onChange={(event) => set(input.field)(event.target.value)}
						className={CONTROL}
					/>
				</FieldRow>
			))}
			<FieldRow
				label={HUMAN_CHECK_LABEL}
				issues={issuesOf(issues, "humanCheck")}
			>
				<HumanCheckField
					value={draft.humanCheck}
					onChange={set("humanCheck")}
				/>
			</FieldRow>
			<FieldRow
				label="Verify commands (one name=run per line)"
				issues={issuesOf(issues, "verify")}
			>
				<VerifyField
					value={draft.verify}
					locked={props.verifyLocked}
					onChange={set("verify")}
				/>
			</FieldRow>
			<FieldRow label="Runbook" issues={issuesOf(issues, "runbook")}>
				<RunbookField value={draft.runbook} onChange={set("runbook")} />
			</FieldRow>
		</div>
	);
};
