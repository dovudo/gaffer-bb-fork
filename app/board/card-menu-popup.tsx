import type { BoardRow } from "../../src/board/ui.js";
import { kanbanColumnOf, stopToast } from "../../src/ui/index.js";
import {
	closingDanger,
	type DangerHandlers,
	DangerMenu,
	StopActions,
	showsStopActions,
	toastingDanger,
} from "../actions/index.js";
import { notifyDone } from "../shared/index.js";
import type { StopHandler } from "./types.js";

// The menu body: stop actions, then the danger menu. A successful action closes the menu and toasts once;
// a refusal (a message) keeps it open to show the reason.
export const CardMenuPopup = (props: {
	row: BoardRow;
	onStop: StopHandler;
	danger: DangerHandlers;
	close: () => void;
}) => {
	const { row } = props;
	const column = kanbanColumnOf(row);
	// A mirrored Hermes task is moved only by its Hermes card (ADR 0071).
	const hermes = row.hermes !== undefined;
	const stops =
		!hermes &&
		column !== undefined &&
		showsStopActions(column, row.ledger?.phase, row.hiddenEffects);

	return (
		<fieldset
			aria-label={`Actions for ${row.key}`}
			className="absolute right-0 z-10 mt-1 w-64 space-y-2 rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-lg"
		>
			{stops && (
				<StopActions
					column={column}
					hiddenEffects={row.hiddenEffects}
					actions={row.actions}
					phase={row.ledger?.phase}
					stopping={row.stopping}
					onStop={async (to) => {
						const message = await props.onStop(row.key, to);

						if (message === null) {
							notifyDone(row.key, stopToast(to, row.key));
							props.close();
						}

						return message;
					}}
				/>
			)}
			<div className={stops ? "border-t border-border pt-2" : ""}>
				<DangerMenu
					status={row.status}
					hiddenEffects={row.hiddenEffects}
					setStatus={!hermes}
					{...closingDanger(toastingDanger(row.key, props.danger), props.close)}
				/>
			</div>
		</fieldset>
	);
};
