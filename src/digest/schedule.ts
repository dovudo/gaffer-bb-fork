// The daily digest's time (ADR 0074): "HH:MM" in the bb server's local time, or "off".
export const DIGEST_OFF = "off";
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

// The minutes after midnight of the setting, or null for off or a value that is not a time.
export const digestMinutes = (value: string | null | undefined) => {
	const match = (value ?? "").trim().match(TIME);

	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

// When today's digest is due, local time of the server.
export const dueToday = (now: number, minutes: number) => {
	const due = new Date(now);

	due.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);

	return due.getTime();
};

// Today's digest is due and was not sent (or decided against) since it fell due.
export const digestDue = (now: number, minutes: number, lastAt: number) => {
	const due = dueToday(now, minutes);

	return now >= due && lastAt < due;
};
