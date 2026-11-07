import type { ReactNode } from "react";
import { Column } from "../../../src/board/ui.js";
import { CIRCLE, progressGlyph, shareOf } from "./progress.js";

const FILLED = <circle cx="7" cy="7" r="5.5" fill="currentColor" />;

export const glyph = (column: Column): ReactNode => {
	const share = shareOf(column);

	if (share !== undefined) {
		return progressGlyph(share);
	}

	switch (column) {
		case Column.Backlog:
			return <circle cx="7" cy="7" r="5.5" strokeDasharray="2 2" />;
		case Column.NeedsHuman:
			return (
				<>
					{CIRCLE}
					<path d="M7 4.2v3.3" />
					<path d="M7 9.8v.01" />
				</>
			);
		case Column.Done:
			return (
				<>
					{FILLED}
					<path d="M4.6 7.1 6.3 8.8 9.4 5.4" className="stroke-background" />
				</>
			);
		case Column.Canceled:
			return (
				<>
					{FILLED}
					<path d="m5 5 4 4M9 5 5 9" className="stroke-background" />
				</>
			);
		default:
			return CIRCLE;
	}
};
