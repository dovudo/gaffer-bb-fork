import type { ReturnNotice } from "../board/ui.js";

// The card's line for a task the check before Review sent back (ADR 0083).
export const returnLine = (notice: ReturnNotice) =>
	`Не прошла проверку перед Review: ${notice.reason}. Возвращена в работу, круг ${notice.round}/${notice.maxRounds}`;
