import { Column } from "../board/ui.js";

// Each KANBAN_SPEC column's icon name and the kanban column whose glyph draws it.
const ICON_COLUMNS: Readonly<Record<string, Column>> = {
	"circle-dashed": Column.Backlog,
	circle: Column.Todo,
	package: Column.Claiming,
	hammer: Column.Building,
	"flask-conical": Column.Verifying,
	eye: Column.Review,
	"git-merge": Column.Merging,
	"git-pull-request": Column.Review,
	"alert-triangle": Column.NeedsHuman,
	"check-circle": Column.Done,
	"x-circle": Column.Canceled,
};

// The kanban column whose glyph an icon name draws; undefined draws a muted ring (ADR 0022). Own keys
// only, so `constructor` is unknown.
export const iconColumn = (icon: string): Column | undefined =>
	Object.hasOwn(ICON_COLUMNS, icon) ? ICON_COLUMNS[icon] : undefined;
