import type { MachineWait } from "../flow/index.js";

const MINUTE = 60_000;

// "12 мин", "2 ч", "2 ч 5 мин": a wait as the owner reads it.
export const durationText = (ms: number) => {
	const minutes = Math.max(1, Math.round(ms / MINUTE));
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;

	if (hours === 0) {
		return `${minutes} мин`;
	}

	return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
};

// The card's one line while a task waits for its machine (ADR 0087).
export const machineWaitLine = (name: string, wait: MachineWait, now: number) =>
	`ждёт сервер ${name}, ${durationText(now - wait.since)}`;

// The one comment that opens an outage.
export const machineLostText = (
	name: string,
	wait: MachineWait,
	limitMs: number,
) =>
	`Gaffer: пропала связь с сервером ${name} (${wait.why.split("\n")[0]?.slice(0, 200)}). Задача ждёт сервер и продолжит сама, когда он вернётся; это не попытка и не ошибка задачи. Если сервер не вернётся за ${durationText(limitMs)}, задача придёт к вам.`;

// The stop reason after a long outage: plain words, and nothing the outage retry (src/ui/needs-you-ask.ts) reads
// as an outage, so the task waits for a person and is not retried again.
export const machineGoneReason = (
	name: string,
	wait: MachineWait,
	now: number,
) =>
	`Сервер ${name} недоступен уже ${durationText(now - wait.since)}: Gaffer ждал его и ничего не менял в задаче. Проверьте, что машина включена и подключена к bb, затем запустите шаг снова.`;
