// The pause between «Да, применить» and the first task of «Принять все рекомендации» (ADR 0091): `seconds` are
// counted down once a second and `end` runs once they are out; the stop it returns cancels it, and after a stop
// nothing runs. The timer is passed in, so a test counts the seconds itself.
export const ACCEPT_DELAY_SECONDS = 5;

const SECOND_MS = 1000;

// Calls `tick` every `ms` until the returned stop.
export type Every = (tick: () => void, ms: number) => () => void;

export const everyInterval: Every = (tick, ms) => {
	const timer = setInterval(tick, ms);

	return () => clearInterval(timer);
};

export const countdown = (
	seconds: number,
	onLeft: (left: number) => void,
	end: () => void,
	every: Every = everyInterval,
) => {
	let left = seconds;
	let stopped = false;

	onLeft(left);

	const halt = every(() => {
		left -= 1;

		if (stopped) {
			return;
		}

		if (left > 0) {
			onLeft(left);

			return;
		}

		stop();
		end();
	}, SECOND_MS);

	const stop = () => {
		stopped = true;
		halt();
	};

	return stop;
};

export const countdownLine = (left: number) => `Применяю через ${left} с…`;
