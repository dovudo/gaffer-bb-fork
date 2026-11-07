import { useContext } from "react";
import { parseMarkdown } from "../../../src/ui/index.js";
import { renderBlock } from "./block.js";
import { TaskPrefixesContext } from "./inline.js";

export { TaskPrefixesContext };

// Renders the tokens of parseMarkdown: thread links open beside the board, task keys open the task.
export const MarkdownBody = (props: { source: string }) => {
	const taskPrefixes = useContext(TaskPrefixesContext);
	const blocks = parseMarkdown(props.source, taskPrefixes);

	return (
		<div className="space-y-2 break-words text-xs leading-5">
			{blocks.map(renderBlock)}
		</div>
	);
};
