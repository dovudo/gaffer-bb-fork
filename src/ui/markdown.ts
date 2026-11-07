import { parseInline } from "./markdown-inline.js";
import type { Block, Inline } from "./types.js";

const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^#{1,6}\s+(.*)$/;

const isFence = (line: string | undefined) =>
	line?.trimStart().startsWith("```") ?? false;

export const parseMarkdown = (
	source: string,
	taskPrefixes: readonly string[] = [],
) => {
	const blocks: Block[] = [];
	const lines = source.replace(/\r\n?/g, "\n").split("\n");
	let paragraph: string[] = [];

	const flush = () => {
		if (paragraph.length > 0) {
			blocks.push({
				kind: "paragraph",
				inline: parseInline(paragraph.join("\n"), taskPrefixes),
			});
		}
		paragraph = [];
	};

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index] ?? "";
		const heading = HEADING.exec(line)?.[1];
		const ordered = NUMBERED.test(line);

		if (isFence(line)) {
			flush();

			const body: string[] = [];

			for (
				index += 1;
				index < lines.length && !isFence(lines[index]);
				index += 1
			) {
				body.push(lines[index] ?? "");
			}
			blocks.push({ kind: "code", text: body.join("\n") });
		} else if (line.trim() === "") {
			flush();
		} else if (heading !== undefined) {
			flush();
			blocks.push({
				kind: "heading",
				inline: parseInline(heading, taskPrefixes),
			});
		} else if (ordered || BULLET.test(line)) {
			flush();

			const pattern = ordered ? NUMBERED : BULLET;
			const items: Inline[][] = [];

			for (
				;
				index < lines.length && pattern.test(lines[index] ?? "");
				index += 1
			) {
				const item = pattern.exec(lines[index] ?? "")?.[1] ?? "";

				items.push(parseInline(item, taskPrefixes));
			}
			index -= 1;
			blocks.push({ kind: "list", ordered, items });
		} else {
			paragraph.push(line);
		}
	}

	flush();

	return blocks;
};

export { parseInline };
