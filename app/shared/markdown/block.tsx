import type { ReactNode } from "react";
import type { Inline, parseMarkdown } from "../../../src/ui/index.js";
import { InlineView } from "./inline.js";

type Block = ReturnType<typeof parseMarkdown>[number];

const renderItem = (item: Inline[], at: number) => (
	<li key={at}>
		<InlineView tokens={item} />
	</li>
);

export const renderBlock = (block: Block, index: number): ReactNode => {
	switch (block.kind) {
		case "paragraph":
			return (
				<p key={index} className="whitespace-pre-wrap">
					<InlineView tokens={block.inline} />
				</p>
			);
		case "heading":
			return (
				<p key={index} className="font-semibold text-foreground">
					<InlineView tokens={block.inline} />
				</p>
			);
		case "list": {
			const List = block.ordered ? "ol" : "ul";

			return (
				<List
					key={index}
					className={`space-y-0.5 pl-4 ${block.ordered ? "list-decimal" : "list-disc"}`}
				>
					{block.items.map(renderItem)}
				</List>
			);
		}
		case "code":
			return (
				<pre
					key={index}
					className="overflow-x-auto rounded bg-muted p-2 font-mono text-[11px] leading-4"
				>
					{block.text}
				</pre>
			);
		default:
			return null;
	}
};
