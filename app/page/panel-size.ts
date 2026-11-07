import type { PanelSize } from "../detail/index.js";

export const isPanelSize = (value: unknown): value is PanelSize =>
	value === "normal" || value === "wide" || value === "full";

export const isWidth = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value);
