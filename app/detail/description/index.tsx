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
}) => {
	const [editing, setEditing] = useState(false);
	// Not verified: in a client whose page origin is not bb's http origin, bb-hosted images show as links too.
	const { inline, external } = splitAttachments(
		props.attachments,
		window.location.origin,
	);

	return (
		<div className="space-y-2 px-4 pb-3">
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
		</div>
	);
};
