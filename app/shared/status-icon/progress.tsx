import { Column } from "../../../src/board/ui.js";

const PROGRESS: Partial<Record<Column, number>> = {
	[Column.Claiming]: 0.1,
	[Column.Building]: 0.25,
	[Column.Verifying]: 0.5,
	[Column.Review]: 0.75,
	[Column.Merging]: 0.9,
};

export const CIRCLE = <circle cx="7" cy="7" r="5.5" />;

export const shareOf = (column: Column) => PROGRESS[column];

export const progressGlyph = (share: number) => (
	<>
		{CIRCLE}
		<circle
			cx="7"
			cy="7"
			r="1.5"
			stroke="currentColor"
			strokeWidth="3"
			strokeDasharray={`${share * 9.42} 9.42`}
			transform="rotate(-90 7 7)"
		/>
	</>
);
