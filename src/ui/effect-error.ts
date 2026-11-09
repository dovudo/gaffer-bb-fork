// The red line of a card or a detail whose effect threw: "Effect <name> failed: <message>", the message cut to
// one short line (the full text is in the task's comments and the plugin log).
const SHORT = 160;

export const effectErrorLine = (error: { effect: string; message: string }) => {
	const line = error.message.replace(/\s+/g, " ").trim();
	const shown = line.length > SHORT ? `${line.slice(0, SHORT - 1)}…` : line;

	return `Effect ${error.effect} failed: ${shown}`;
};
