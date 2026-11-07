import { useCallback, useEffect, useState } from "react";
import { humanMoveIn } from "../../src/ui/index.js";
import { useBoardLayout } from "../shared/index.js";
import type { Drag } from "./types.js";

// How long the reason for a drop that did not move its card stays on screen.
const DROP_NOTICE_MS = 4_000;

// The drag in flight, the column under it, why a hovered column refuses it, and why the
// last drop did not move its card.
export const useDrag = () => {
	const layout = useBoardLayout();
	const [drag, setDrag] = useState<Drag | null>(null);
	const [over, setOver] = useState<string | null>(null);
	const [refused, setRefused] = useState<string | null>(null);
	const [dropNotice, setDropNotice] = useState<string | null>(null);

	useEffect(() => {
		if (dropNotice === null) {
			return;
		}

		const timer = setTimeout(() => setDropNotice(null), DROP_NOTICE_MS);

		return () => clearTimeout(timer);
	}, [dropNotice]);

	const endDrag = useCallback(() => {
		setDrag(null);
		setOver(null);
		setRefused(null);
	}, []);

	// humanMoveIn(layout, drag.from, target, drag) over useBoardLayout (ADR 0022).
	const allowed = (target: string): boolean =>
		drag !== null && humanMoveIn(layout, drag.from, target, drag) !== null;

	return {
		drag,
		over,
		refused,
		dropNotice,
		setDrag,
		setOver,
		setRefused,
		setDropNotice,
		endDrag,
		allowed,
	};
};

export type DragState = ReturnType<typeof useDrag>;
