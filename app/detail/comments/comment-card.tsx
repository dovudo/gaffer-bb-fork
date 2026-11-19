import { useState } from "react";
import { isLongText } from "../../../src/ui/index.js";
import {
	Avatar,
	MarkdownBody,
	RelativeTime,
	ThreadLink,
} from "../../shared/index.js";
import type { Comment } from "./types.js";

// An agent comment is signed "Agent" with a link to its thread; the thread id is not a name.
const Author = (props: { comment: Comment }) => {
	const { comment } = props;

	if (comment.actor !== "agent") {
		return <span className="font-medium">{comment.authorName}</span>;
	}

	return (
		<>
			<span className="font-medium">Agent</span>
			{comment.threadId && <ThreadLink threadId={comment.threadId} />}
		</>
	);
};

// A long comment (an agent's report, a check's output) starts cut to a few lines; the whole text is one
// click away, and the agent's own thread a second one.
const Body = (props: { comment: Comment }) => {
	const { comment } = props;
	const long = isLongText(comment.body);
	const [open, setOpen] = useState(false);

	if (!long) {
		return <MarkdownBody source={comment.body} />;
	}

	return (
		<div>
			<div className={open ? "" : "relative max-h-40 overflow-hidden"}>
				<MarkdownBody source={comment.body} />
				{!open && (
					<div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent" />
				)}
			</div>
			<div className="mt-1 flex flex-wrap items-center gap-x-3 text-[11px]">
				<button
					type="button"
					className="rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					onClick={() => setOpen(!open)}
				>
					{open ? "Show less" : "Show all"}
				</button>
				{comment.actor === "agent" && comment.threadId && (
					<ThreadLink threadId={comment.threadId}>
						Read in the thread
					</ThreadLink>
				)}
			</div>
		</div>
	);
};

export const CommentCard = (props: { comment: Comment }) => {
	const { comment } = props;

	return (
		<div className="rounded-md border border-border bg-muted/30 p-2.5">
			<div className="mb-1.5 flex items-center gap-2 text-xs">
				<Avatar
					name={comment.actor === "agent" ? "Agent" : comment.authorName}
				/>
				<Author comment={comment} />
				<span className="text-muted-foreground">
					<RelativeTime at={comment.createdAt} />
				</span>
			</div>
			<Body comment={comment} />
		</div>
	);
};
