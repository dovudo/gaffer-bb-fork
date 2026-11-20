import type { ReactNode } from "react";
import { panelWidth } from "../../src/ui/index.js";
import type { PanelSize } from "../detail/index.js";
import { ResizeHandle } from "./resize-handle.js";

declare module "react" {
	interface CSSProperties {
		"--panel-width"?: string;
	}
}

// Below 640 px of page (the page root is the container) the panel is a sheet over the whole page, the
// board kept underneath with its scroll. Wider, it sits beside the board: its width comes through a
// variable so the sheet can drop it, capped so the board keeps 240 px (resize-handle's MIN_BOARD).
const SHEET =
	"@max-[640px]:absolute @max-[640px]:inset-0 @max-[640px]:z-30 @max-[640px]:border-l-0";
const BESIDE =
	"@min-[640px]:w-[var(--panel-width)] @min-[640px]:max-w-[calc(100%_-_240px)]";

// The right panel: drag its left edge to resize; "wide" takes two thirds, "full" the whole page.
export const SidePanel = (props: {
	size: PanelSize;
	width: number;
	onWidth: (width: number) => void;
	children: ReactNode;
}) => {
	const width = panelWidth(props.size, props.width);

	return (
		<aside
			style={width === null ? undefined : { "--panel-width": width }}
			className={`relative flex h-full min-h-0 min-w-0 shrink-0 flex-col border-l border-border bg-background ${SHEET} ${width === null ? "flex-1" : BESIDE}`}
		>
			{props.size !== "full" && <ResizeHandle onWidth={props.onWidth} />}
			{props.children}
		</aside>
	);
};
