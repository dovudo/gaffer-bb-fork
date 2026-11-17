// An outage on the decision card: Gaffer retries by itself, at a known time when the engine planned it.
import type { AutoRetry } from "./needs-you-ask.js";

const pad = (value: number) => String(value).padStart(2, "0");

// HH:MM in the reader's time zone.
export const clockTime = (at: number) => {
	const date = new Date(at);

	return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Retries used up (`at` null): the person decides.
export const retriesUsedUp = (retry: AutoRetry | null) => retry?.at === null;

// "AI-ревью: сбой связи … Gaffer повторит сам в 19:24, попытка 2 из 3 — решать ничего не нужно."
export const outageQuestion = (step: string, retry: AutoRetry | null) => {
	const failed = `${step}: сбой связи с моделью или сервером.`;

	if (retry === null) {
		return `${failed} Gaffer повторит сам — решать ничего не нужно.`;
	}

	return retry.at === null
		? `${failed} Gaffer повторил сам ${retry.of} из ${retry.of} раз и больше не будет. Повторить сейчас?`
		: `${failed} Gaffer повторит сам в ${clockTime(retry.at)}, попытка ${retry.attempt} из ${retry.of} — решать ничего не нужно.`;
};
