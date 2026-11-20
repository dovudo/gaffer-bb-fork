/** How much room the task panel takes: its dragged width, about two thirds, or the whole page. */
export type PanelSize = "normal" | "wide" | "full";

/** The narrowest panel a drag or a stored width can give. */
export const MIN_PANEL_WIDTH = 320;

/**
 * The panel's CSS width beside the board, or null for "full" (it fills the row).
 * "wide" is never narrower than the dragged width: two thirds of a narrow page is less than 420 px.
 * The page caps it with a max-width so the board keeps room, and below 640 px the panel is a sheet.
 */
export const panelWidth = (size: PanelSize, width: number): string | null => {
	if (size === "full") {
		return null;
	}

	const dragged = `${Math.max(MIN_PANEL_WIDTH, Math.round(Number.isFinite(width) ? width : MIN_PANEL_WIDTH))}px`;

	return size === "wide" ? `max(66%, ${dragged})` : dragged;
};
