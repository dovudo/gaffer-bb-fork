import {
	createContext,
	type ReactNode,
	useContext,
	useMemo,
	useState,
} from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { pageLayout } from "../../src/ui/index.js";
import type { BoardStore } from "../shared/index.js";
import { ErrorBoundary } from "../shared/index.js";
import { AcceptDialog } from "./accept-dialog.js";

const AcceptAllContext = createContext<(() => void) | null>(null);

/** Opens «Принять все рекомендации» from the Needs you header of the list or the board (ADR 0074, 0090). */
export const AcceptAllProvider = (props: {
	rows: readonly BoardRow[] | null;
	board: BoardStore;
	layout: { layout: BoardLayout | null; error: string | null };
	children: ReactNode;
}) => {
	const [open, setOpen] = useState(false);
	const { rows } = props;
	const { layout, error } = props.layout;
	// The layout the board shows (as PageBody's), for which lane a task's stage is in.
	const shown = useMemo(
		() => pageLayout(layout, error, rows ?? []),
		[layout, error, rows],
	);

	return (
		<AcceptAllContext.Provider value={() => setOpen(true)}>
			{props.children}
			{open && (
				<ErrorBoundary label="accept all" resetKey="accept-all">
					<AcceptDialog
						rows={props.rows ?? []}
						board={props.board}
						layout={shown}
						onClose={() => setOpen(false)}
					/>
				</ErrorBoundary>
			)}
		</AcceptAllContext.Provider>
	);
};

/** Opens the dialog; null outside the provider (the button is not shown then). */
export const useAcceptAll = () => useContext(AcceptAllContext);
