import type { BoardRow } from "../../src/board/ui.js";
import { kanbanColumnOf } from "../../src/ui/index.js";
import {
	type DangerHandlers,
	DangerMenu,
	StopActions,
	showsStopActions,
} from "../actions/index.js";
import type { StopHandler } from "./types.js";

// The menu body: stop actions, then the danger menu. A successful action closes the menu;
// a refusal (a message) keeps it open to show the reason.
export const CardMenuPopup = (props: {
	row: BoardRow;
	onStop: StopHandler;
	danger: DangerHandlers;
	close: () => void;
}) => {
	const { row } = props;
	const column = kanbanColumnOf(row);
	const closeOnSuccess = (message: string | null) => {
		if (message === null) {
			props.close();
		}

		return message;
	};

	return (
		<div className="absolute right-0 z-10 mt-1 w-60 rounded-md border border-border bg-popover text-popover-foreground p-2 shadow-lg">
			{column !== undefined &&
				showsStopActions(column, row.ledger?.phase, row.hiddenEffects) && (
					<StopActions
						column={column}
						hiddenEffects={row.hiddenEffects}
						actions={row.actions}
						phase={row.ledger?.phase}
						stopping={row.stopping}
						onStop={async (to) =>
							closeOnSuccess(await props.onStop(row.key, to))
						}
					/>
				)}
			<div className="mt-2 border-t border-border pt-2">
				<DangerMenu
					status={row.status}
					hiddenEffects={row.hiddenEffects}
					onRelease={async () => closeOnSuccess(await props.danger.onRelease())}
					onSetStatus={async (status) =>
						closeOnSuccess(await props.danger.onSetStatus(status))
					}
					onDelete={async (force) =>
						closeOnSuccess(await props.danger.onDelete(force))
					}
				/>
			</div>
		</div>
	);
};
