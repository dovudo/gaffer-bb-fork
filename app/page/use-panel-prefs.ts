import type { PanelSize } from "../detail/index.js";
import { usePersistentState } from "../shared/index.js";
import { isPanelSize, isWidth } from "./panel-size.js";

// The side panel's width and size, kept across reloads.
export const usePanelPrefs = () => {
	const [width, setWidth] = usePersistentState("panelWidth", 420, isWidth);
	const [size, setSize] = usePersistentState<PanelSize>(
		"panelSize",
		"normal",
		isPanelSize,
	);

	return { width, setWidth, size, setSize };
};
