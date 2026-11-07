import type { Actor, FeedItem } from "../../../src/ui/index.js";
import { RelativeTime, TONE_DOT } from "../../shared/index.js";
import { CommentCard } from "./comment-card.js";
import { Fold } from "./fold.js";
import type { Comment } from "./types.js";

// The person's own actions carry a "You" mark; Gaffer's and the agent's only a tone dot.
const ActorMark = (props: { actor: Actor }) =>
	props.actor === "you" ? (
		<span className="rounded bg-muted px-1 text-[10px] font-medium uppercase text-muted-foreground">
			You
		</span>
	) : null;

/** Comments as cards and events as small dotted rows, oldest first. */
export const ActivityFeed = (props: {
	items: readonly FeedItem<Comment>[];
}) => {
	if (props.items.length === 0) {
		return <p className="text-xs text-muted-foreground">No activity yet.</p>;
	}

	return (
		<ol className="space-y-2 border-l border-border pl-3 text-xs">
			{props.items.map((item) =>
				item.kind === "comment" ? (
					<li key={item.comment.id}>
						<CommentCard comment={item.comment} />
					</li>
				) : (
					<li key={`${item.at}-${item.text}`} className="relative">
						<span
							className={`absolute -left-[15.5px] top-1.5 size-1.5 rounded-full ${TONE_DOT[item.tone]}`}
						/>
						<div className="flex flex-wrap items-baseline gap-x-1.5">
							<ActorMark actor={item.actor} />
							<span>{item.text}</span>
							<span className="text-muted-foreground">
								<RelativeTime at={item.at} />
							</span>
						</div>
						{item.detail && <Fold text={item.detail} />}
					</li>
				),
			)}
		</ol>
	);
};
