// The task description: Markdown, collapsible when long, with an inline editor and the attachments.
import { useState } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import { Thumbs } from "../../shared/index.js";
import { splitAttachments } from "./attachments.js";
import { DescriptionEditor } from "./editor.js";
import { ExternalLinks } from "./external-links.js";
import { DescriptionReader } from "./reader.js";

export const Description = (props: {
	description: string;
	/** Gaffer is working on the task, so the edit RPC would refuse. */
	locked: boolean;
	attachments: TaskDetail["attachments"];
	/** Starts folded behind a "Description" line: the decision card above says what matters now. */
	folded?: boolean;
}) => {
	const [editing, setEditing] = useState(false);
	// Not verified: in a client whose page origin is not bb's http origin, bb-hosted images show as links too.
	const { inline, external } = splitAttachments(
		props.attachments,
		window.location.origin,
	);

	const content = (
		<>
			{editing ? (
				<DescriptionEditor
					initial={props.description}
					onDone={() => setEditing(false)}
				/>
			) : (
				<DescriptionReader
					description={props.description}
					locked={props.locked}
					onEdit={() => setEditing(true)}
				/>
			)}
			<Thumbs attachments={inline} />
			<ExternalLinks attachments={external} />
		</>
	);

	return props.folded ? (
		<details className="px-4 pb-3">
			<summary className="cursor-pointer select-none text-xs text-muted-foreground">
				Description
			</summary>
			<div className="mt-2 space-y-2">{content}</div>
		</details>
	) : (
		<div className="space-y-2 px-4 pb-3">{content}</div>
	);
};
