// Why «Принять все рекомендации» leaves a task to the owner, in plain Russian (ADR 0090).
import { AcceptLook } from "./accept-look.js";

export const LOOK_REASON: Readonly<Record<AcceptLook, string>> = {
	[AcceptLook.Confirm]:
		"Сливает, закрывает или отменяет работу: проверьте сами.",
	[AcceptLook.Budget]: "Задачу остановил бюджет токенов: решение за вами.",
	[AcceptLook.Goal]: "Это цель с задачами внутри: решение за вами.",
	[AcceptLook.Open]: "Это действие запускается только из панели задачи.",
	[AcceptLook.Merge]: "Рекомендация сливает ветку: это не отменить.",
	[AcceptLook.Close]: "Рекомендация закрывает или отменяет задачу.",
	[AcceptLook.Stop]: "Рекомендация останавливает агента.",
	[AcceptLook.Outward]:
		"Рекомендация отправляет что-то наружу (пуш, выкладка, релиз).",
	[AcceptLook.Destroy]: "Рекомендация удаляет или откатывает работу.",
	[AcceptLook.Text]: "Агенту нужен ваш текст: в разборе его нет.",
	[AcceptLook.Stale]: "Разбор считает задачу устаревшей",
	[AcceptLook.None]: "Готовой рекомендации для этой остановки нет.",
	[AcceptLook.Unread]: "Не удалось прочитать карточку задачи.",
};

// The reason, with the brief's own words when it says the task is stale.
export const lookLine = (look: AcceptLook, stale: string | null) =>
	look === AcceptLook.Stale
		? `${LOOK_REASON[look]}${stale ? `: ${stale}` : "."}`
		: LOOK_REASON[look];
