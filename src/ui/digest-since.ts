// «Сводка» (ADR 0074): the moment it counts from, in the owner's local time: «сегодня 08:05», «вчера 21:30»,
// else «19.11 21:30».
const DAY_MS = 24 * 60 * 60_000;

const pad = (value: number) => String(value).padStart(2, "0");

const dayStart = (at: number) => {
	const day = new Date(at);

	day.setHours(0, 0, 0, 0);

	return day.getTime();
};

export const sinceLabel = (since: number, now: number) => {
	const at = new Date(since);
	const time = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
	const days = Math.round((dayStart(now) - dayStart(since)) / DAY_MS);

	if (days === 0) {
		return `сегодня ${time}`;
	}

	return days === 1
		? `вчера ${time}`
		: `${pad(at.getDate())}.${pad(at.getMonth() + 1)} ${time}`;
};

export const DIGEST_BUTTON = "Сводка";
