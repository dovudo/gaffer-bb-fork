import type { Inline } from "./types.js";

const INLINE =
	/`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]*)\]\(([^)\s]+)\)|@thread:([A-Za-z0-9_-]+)|(?<![\w*])\*(?!\s)([^*]+?)\*(?!\w)|\b([A-Z][A-Z0-9]{0,9}-\d+)\b/g;

const isKnownTaskKey = (key: string, taskPrefixes: readonly string[]) =>
	taskPrefixes.includes(key.slice(0, key.indexOf("-")));

const linkInline = (label: string, href: string): Inline | null => {
	const thread = /^bbthread:\/\/([A-Za-z0-9_-]+)$/.exec(href)?.[1];

	if (thread !== undefined) {
		return { kind: "thread", label: label || thread, threadId: thread };
	}

	return /^https?:\/\//.test(href)
		? { kind: "link", label: label || href, href }
		: null;
};

export const parseInline = (
	text: string,
	taskPrefixes: readonly string[] = [],
) => {
	const out: Inline[] = [];
	let last = 0;

	const pushText = (value: string) => {
		const previous = out.at(-1);

		if (value === "") {
			return;
		}
		if (previous?.kind === "text") {
			previous.text += value;
		} else {
			out.push({ kind: "text", text: value });
		}
	};

	for (const match of text.matchAll(INLINE)) {
		const [whole, code, bold, label, href, mention, italic, taskKey] = match;

		pushText(text.slice(last, match.index));
		last = match.index + whole.length;

		if (code !== undefined) {
			out.push({ kind: "code", text: code });
		} else if (bold !== undefined) {
			out.push({ kind: "bold", children: parseInline(bold, taskPrefixes) });
		} else if (href !== undefined) {
			const link = linkInline(label ?? "", href);

			if (link) {
				out.push(link);
			} else {
				pushText(whole);
			}
		} else if (mention !== undefined) {
			out.push({ kind: "thread", label: mention, threadId: mention });
		} else if (italic !== undefined) {
			out.push({ kind: "italic", children: parseInline(italic, taskPrefixes) });
		} else if (taskKey !== undefined && isKnownTaskKey(taskKey, taskPrefixes)) {
			out.push({ kind: "task", key: taskKey });
		} else {
			pushText(whole);
		}
	}

	pushText(text.slice(last));

	return out;
};
