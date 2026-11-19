// When the person last acted on each task in this page, so StatusToasts can skip the status notice that
// only repeats the action's own toast (isOwnEcho).
const actedAt = new Map<string, number>();

export const markOwnAction = (key: string, now = Date.now()) => {
	actedAt.set(key, now);
};

export const ownActionAt = (key: string): number | undefined =>
	actedAt.get(key);
