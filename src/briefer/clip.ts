// The head of a long text, marked as cut.
export const clip = (text: string, max: number) =>
	text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

// The end of a long text (a thread's last words matter most), marked as cut.
export const tail = (text: string, max: number) =>
	text.length <= max
		? text
		: `…${text.slice(text.length - max + 1).trimStart()}`;
