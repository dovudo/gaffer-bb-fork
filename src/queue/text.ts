export const STARTS_NEXT = "starts on the next pass";
export const ARCHIVED = "project archived";
export const NOT_SET_UP = "project not set up";
export const BB_MISSING = "bb project missing";
export const MANUAL = "auto-start is off (max running 0)";
export const HELD = "stopped by you: press Start to run it";
// Its goal used up the goal token budget; the owner is asked (ADR 0076).
export const GOAL_OVER =
	"цель израсходовала бюджет токенов: ждёт вашего ответа";

export const failedText = (message: string) =>
	`could not start (${message}): press Start to try again`;

export const blockedText = (keys: readonly string[]) =>
	`waits for ${keys.join(", ")}`;

// The start of both full-queue reasons: the task waits for a slot, not for a blocker or a person.
export const WAITS_FOR_SLOT = "waits for a free slot";

export const projectFullText = (running: number, max: number, prefix: string) =>
	`${WAITS_FOR_SLOT} (${running} of ${max} running in ${prefix})`;

export const totalFullText = (running: number, max: number) =>
	`${WAITS_FOR_SLOT} (${running} of ${max} running in total)`;

// Another task of the goal changes the same files; running both would end in merge conflicts (ADR 0078).
export const sameFilesText = (key: string) =>
	`ждёт ${key}: меняют одни и те же файлы`;
