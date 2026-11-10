export const STARTS_NEXT = "starts on the next pass";
export const ARCHIVED = "project archived";
export const NOT_SET_UP = "project not set up";
export const BB_MISSING = "bb project missing";
export const MANUAL = "auto-start is off (max running 0)";
export const HELD = "stopped by you: press Start to run it";

export const failedText = (message: string) =>
	`could not start (${message}): press Start to try again`;

export const blockedText = (keys: readonly string[]) =>
	`waits for ${keys.join(", ")}`;

export const projectFullText = (running: number, max: number, prefix: string) =>
	`waits for a free slot (${running} of ${max} running in ${prefix})`;

export const totalFullText = (running: number, max: number) =>
	`waits for a free slot (${running} of ${max} running in total)`;
