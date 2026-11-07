import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { EMPTY_LAYOUT, pageLayout } from "../../src/ui/index.js";
import type { LayoutQuery } from "./types/index.js";

// pageLayout(query.layout, query.error, rows): null while the layout loads (ADR 0022).
export const LayoutContext = createContext<BoardLayout | null>(null);

// Provides pageLayout's result. `rows` null counts as no rows.
export const LayoutProvider = (props: {
	query: LayoutQuery;
	rows: readonly BoardRow[] | null;
	children: ReactNode;
}) => {
	const { layout, error } = props.query;
	const shown = useMemo(
		() => pageLayout(layout, error, props.rows ?? []),
		[layout, error, props.rows],
	);

	return (
		<LayoutContext.Provider value={shown}>
			{props.children}
		</LayoutContext.Provider>
	);
};

// False while pageLayout is null; MainContent then shows Loading… on the board and list views.
export const useLayoutReady = (): boolean => useContext(LayoutContext) !== null;

// The shown layout, or EMPTY_LAYOUT while loading (nothing renders over it then). Read only under
// app/page, app/board and app/list.
export const useBoardLayout = (): BoardLayout =>
	useContext(LayoutContext) ?? EMPTY_LAYOUT;
