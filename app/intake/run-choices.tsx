import type { NewTaskOptions } from "../../src/board/ui.js";
import { CONTROL } from "../shared/index.js";

const DEFAULT = "";

// «Модель» and «Где запускать» of the New task window (ADR 0092). The model: the project's preset or any other
// one. The machine: only the project's for now; the others are listed, disabled, each with its reason.
export const RunChoices = (props: {
	options: NewTaskOptions | null;
	error: string | null;
	preset: string | null;
	onPreset: (preset: string | null) => void;
}) => {
	const { options } = props;

	if (!options) {
		return props.error ? (
			<p className="text-xs text-muted-foreground">
				Модель и машина: по умолчанию проекта ({props.error})
			</p>
		) : null;
	}

	return (
		<div className="grid gap-3 sm:grid-cols-2">
			<label className="flex flex-col gap-1 text-xs">
				Model
				<select
					value={props.preset ?? DEFAULT}
					onChange={(event) =>
						props.onPreset(
							event.target.value === DEFAULT ? null : event.target.value,
						)
					}
					className={CONTROL}
				>
					<option value={DEFAULT}>
						По умолчанию проекта ({options.projectPreset?.label ?? "не задан"})
					</option>
					{options.presets.map((preset) => (
						<option key={preset.name} value={preset.name}>
							{preset.label}
						</option>
					))}
				</select>
			</label>
			<label className="flex flex-col gap-1 text-xs">
				Где запускать
				<select defaultValue={DEFAULT} className={CONTROL}>
					{options.machines.map((machine) => (
						<option
							key={machine.id ?? DEFAULT}
							value={machine.project ? DEFAULT : (machine.id ?? DEFAULT)}
							disabled={machine.disabled !== null}
							title={machine.disabled ?? undefined}
						>
							{machine.project
								? `${machine.name} (машина проекта)`
								: `${machine.name} — ${machine.disabled ?? ""}`}
						</option>
					))}
				</select>
			</label>
		</div>
	);
};
