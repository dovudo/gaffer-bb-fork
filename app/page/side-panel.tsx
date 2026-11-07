import type { ReactNode } from "react";
import type { PanelSize } from "../detail/index.js";
import { ResizeHandle } from "./resize-handle.js";

// The right panel: drag its left edge to resize; "wide" takes two thirds, "full" the whole page.
export const SidePanel = (props: {
	size: PanelSize;
	width: number;
	onWidth: (width: number) => void;
	children: ReactNode;
}) => {
	const style =
		props.size === "full"
			? undefined
			: { width: props.size === "wide" ? "66%" : props.width };

	return (
		<aside
			style={style}
			className={`relative flex h-full min-h-0 shrink-0 flex-col border-l border-border bg-background ${props.size === "full" ? "flex-1" : ""}`}
		>
			{props.size !== "full" && <ResizeHandle onWidth={props.onWidth} />}
			{props.children}
		</aside>
	);
};
