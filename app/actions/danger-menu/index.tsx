// Recovery actions: Release, Set status… and Delete for a task gaffer is stuck on.
// Each action says what it loses before it runs; a refused delete offers "Delete anyway".
import { ButtonId } from "../../../src/board/ui.js";
import { shows } from "../../../src/ui/index.js";
import { ErrorLine } from "../../shared/index.js";
import { ClickShield } from "../click-shield.js";
import { DeletePanel, ReleasePanel } from "./confirm-panels.js";
import { ModeButtons } from "./mode-buttons.js";
import { SetStatusPanel } from "./set-status-panel.js";
import type { DangerHandlers, DangerMenuProps } from "./types.js";
import { useDanger } from "./use-danger.js";

export { closingDanger, toastingDanger } from "./handlers.js";
export type { DangerHandlers };

export const DangerMenu = (props: DangerMenuProps) => {
	const danger = useDanger(props, props.status);
	const { mode, busy, status } = danger;
	const close = () => danger.setMode(null);

	return (
		<ClickShield>
			<ModeButtons
				hiddenEffects={props.hiddenEffects}
				setStatus={props.setStatus !== false}
				mode={mode}
				busy={busy}
				onPick={danger.pick}
			/>
			{mode === "release" && shows(props.hiddenEffects, ButtonId.Release) && (
				<ReleasePanel
					busy={busy}
					onConfirm={() => void danger.run(props.onRelease)}
					onCancel={close}
				/>
			)}
			{mode === "status" && (
				<SetStatusPanel
					current={props.status}
					status={status}
					busy={busy}
					onChange={danger.setStatus}
					onConfirm={() => void danger.run(() => props.onSetStatus(status))}
					onCancel={close}
				/>
			)}
			{mode === "delete" && (
				<DeletePanel
					refused={danger.refused}
					busy={busy}
					onConfirm={() => void danger.remove(danger.refused)}
					onCancel={close}
				/>
			)}
			<ErrorLine message={danger.error} />
		</ClickShield>
	);
};
