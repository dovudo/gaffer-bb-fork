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
			<MarkdownBody source={comment.body} />
		</div>
	);
};
