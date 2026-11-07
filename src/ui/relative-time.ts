const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const relativeTime = (at: number, now: number) => {
	const age = Math.max(0, now - at);

	if (age < MINUTE) {
		return "just now";
	}
	if (age < HOUR) {
		return `${Math.floor(age / MINUTE)}m ago`;
	}
	if (age < DAY) {
		return `${Math.floor(age / HOUR)}h ago`;
	}
	if (age < 7 * DAY) {
		return `${Math.floor(age / DAY)}d ago`;
	}

	const date = new Date(at);
	const sameYear = date.getFullYear() === new Date(now).getFullYear();

	return date.toLocaleDateString(
		undefined,
		sameYear
			? { month: "short", day: "numeric" }
			: { year: "numeric", month: "short", day: "numeric" },
	);
};
