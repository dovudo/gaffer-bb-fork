import type { ReactNode } from "react";
import { Choose } from "./choose.js";
import { Describe } from "./describe.js";
import { Preview } from "./preview.js";
import { SetupStatus } from "./setup-status.js";
import type { SetupViewProps } from "./types.js";
import { usePreview } from "./use-preview.js";

export { useSetupState } from "./use-setup.js";

// The status, then Choose and Describe, or Preview once one is shown (ADR 0026). Choose and Describe stay
// mounted, hidden, while Preview shows, so back() returns to the started thread and its draft (ADR 0027).
export const SetupView = (props: SetupViewProps): ReactNode => {
	const preview = usePreview(props.trackerId);
	const state = props.setup.value;
	const shown = preview.preview;

	if (state === null) {
		return (
			<p className="p-6 text-sm text-muted-foreground">
				{props.setup.error ?? "Loading…"}
			</p>
		);
	}

	return (
		<section className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto p-6 text-sm">
			<SetupStatus
				state={state}
				openSettings={props.openSettings}
				close={props.close}
			/>
			<div className={shown === null ? "flex flex-col gap-5" : "hidden"}>
				<Choose
					kanban={state.templates.kanban}
					pending={preview.pending}
					pick={preview.pick}
				/>
				<Describe
					trackerId={props.trackerId}
					blocked={state.describeBlocked}
					openSettings={props.openSettings}
					show={preview.show}
				/>
			</div>
			{preview.error && (
				<p className="text-xs text-destructive">{preview.error}</p>
			)}
			{shown !== null && (
				<Preview
					trackerId={props.trackerId}
					preview={shown}
					close={props.close}
					back={preview.back}
					again={() => shown.ok && preview.pick(shown.spec)}
				/>
			)}
		</section>
	);
};
