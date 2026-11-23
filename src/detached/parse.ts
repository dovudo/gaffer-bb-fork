import { type Reply, ReplyKind } from "./types.js";

// The script's answer (src/detached/script.ts); null for anything else (the script itself failed).
export const parseReply = (stdout: string): Reply | null => {
	const end = stdout.indexOf("\n");
	const head = (end < 0 ? stdout : stdout.slice(0, end)).trim();
	const rest = end < 0 ? "" : stdout.slice(end + 1);
	const [word, value = ""] = head.split(" ");
	const number = Number.parseInt(value, 10);

	switch (word) {
		case ReplyKind.Exit:
			return Number.isInteger(number)
				? { kind: ReplyKind.Exit, code: number, output: rest }
				: null;
		case ReplyKind.Running:
			return Number.isInteger(number)
				? { kind: ReplyKind.Running, seconds: number }
				: null;
		case ReplyKind.Started:
			return { kind: ReplyKind.Started };
		case ReplyKind.Gone:
			return { kind: ReplyKind.Gone };
		case ReplyKind.Busy:
			return { kind: ReplyKind.Busy, holder: value };
		case ReplyKind.Killed:
			return { kind: ReplyKind.Killed, output: rest };
		default:
			return null;
	}
};
