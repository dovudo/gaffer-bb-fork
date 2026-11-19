// How long after a person's own action on a task its status notice is the echo of that action: the action's
// toast already said it, so the status toast stays quiet (one toast per action).
export const OWN_ECHO_MS = 10_000;

export const isOwnEcho = (actedAt: number | undefined, now: number) =>
	actedAt !== undefined && now >= actedAt && now - actedAt < OWN_ECHO_MS;
