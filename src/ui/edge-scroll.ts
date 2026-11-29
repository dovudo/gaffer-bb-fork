// How near the board's left or right edge (px) a dragged card starts scrolling it, and the most it
// scrolls per frame, at the very edge.
export const EDGE_ZONE = 80;
export const EDGE_MAX_SPEED = 24;

export interface ScrollBox {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export interface Pointer {
	x: number;
	y: number;
}

// Grows from 1 px at the zone's inner border to EDGE_MAX_SPEED at the edge.
const ramp = (distance: number) =>
	Math.max(1, Math.round(EDGE_MAX_SPEED * (1 - distance / EDGE_ZONE)));

// Pixels per frame to scroll the board sideways for a pointer during a drag: negative near the left edge,
// positive near the right one, faster the nearer the edge; 0 between the zones and outside the box.
export const edgeScrollSpeed = (pointer: Pointer, box: ScrollBox): number => {
	const inside =
		pointer.x >= box.left &&
		pointer.x <= box.right &&
		pointer.y >= box.top &&
		pointer.y <= box.bottom;

	if (!inside) {
		return 0;
	}

	const fromLeft = pointer.x - box.left;
	const fromRight = box.right - pointer.x;

	if (fromLeft < EDGE_ZONE && fromLeft <= fromRight) {
		return -ramp(fromLeft);
	}

	return fromRight < EDGE_ZONE ? ramp(fromRight) : 0;
};
