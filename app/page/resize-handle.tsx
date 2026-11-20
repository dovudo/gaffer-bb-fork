import type { PointerEvent } from "react";

const MIN_PANEL = 320;
// Room the board keeps when the panel is dragged wider.
const MIN_BOARD = 240;

// The panel's left edge: drag it to resize. The panel's parent holds the panel and the board.
export const ResizeHandle = (props: { onWidth: (width: number) => void }) => {
	const startDrag = (event: PointerEvent<HTMLDivElement>) => {
		const area =
			event.currentTarget.parentElement?.parentElement?.getBoundingClientRect();

		if (!area) {
			return;
		}

		event.preventDefault();

		const handle = event.currentTarget;

		handle.setPointerCapture(event.pointerId);

		const onMove = (move: globalThis.PointerEvent) =>
			props.onWidth(
				Math.round(
					Math.min(
						area.width - MIN_BOARD,
						Math.max(MIN_PANEL, area.right - move.clientX),
					),
				),
			);
		const onUp = () => {
			handle.removeEventListener("pointermove", onMove);
			handle.removeEventListener("pointerup", onUp);
		};

		handle.addEventListener("pointermove", onMove);
		handle.addEventListener("pointerup", onUp);
	};

	return (
		// biome-ignore lint/a11y/useSemanticElements: a draggable splitter is a separator; <hr> cannot take the pointer handler
		<div
			role="separator"
			aria-orientation="vertical"
			aria-label="Resize panel"
			title="Drag to resize"
			onPointerDown={startDrag}
			className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize @max-[640px]:hidden hover:bg-primary/40 active:bg-primary/60"
		/>
	);
};
