import { ThreadChat } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import { AnswerBox } from "./answer-box.js";
import { QuestionCard } from "./question-card.js";
import type { IntakeState } from "./use-intake.js";

const WORKING = new Set(["active", "starting", "pending"]);

// The interview: the thread's transcript (no composer of its own), the pending question as a card, and the
// answer box under it. The answer goes through intakeAnswer, so a question that was answered disappears at once.
export const ChatColumn = (props: {
	intake: IntakeState;
	threadId: string;
	// The brief is being reviewed: the transcript stays, answering is "Ask more" in the brief card.
	readOnly: boolean;
}) => {
	const { view, busy } = props.intake;
	// The transcript starts with the interviewer's own instructions, so it is closed until asked for.
	const [showChat, setShowChat] = useState(false);

	if (view === null) {
		return null;
	}

	const working = view.threadStatus !== null && WORKING.has(view.threadStatus);
	const asking = !props.readOnly && view.question !== null && view.waiting;

	return (
		<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border">
			<button
				type="button"
				aria-expanded={showChat}
				onClick={() => setShowChat(!showChat)}
				className="flex items-center justify-between border-b border-border px-3 py-1.5 text-left text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span>{showChat ? "Hide conversation" : "Show full conversation"}</span>
				<span aria-hidden>{showChat ? "▴" : "▾"}</span>
			</button>
			{showChat ? (
				<ThreadChat
					key={props.threadId}
					threadId={props.threadId}
					variant="timeline"
					className="min-h-0 flex-1"
				/>
			) : (
				<div className="min-h-0 flex-1" />
			)}
			{working && !asking && !props.readOnly && (
				<p
					role="status"
					className="flex items-center gap-2 border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground"
				>
					<span
						aria-hidden
						className="size-1.5 animate-pulse rounded-full bg-emerald-500"
					/>
					The interviewer is reading and thinking…
				</p>
			)}
			{asking && view.question && (
				<QuestionCard
					question={view.question}
					asked={view.asked}
					disabled={busy !== null}
					onPick={(label) => void props.intake.answer(label)}
				/>
			)}
			{props.readOnly ? (
				<p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
					To change something, edit the brief or use Ask more.
				</p>
			) : (
				<AnswerBox
					disabled={false}
					busy={busy === "answer"}
					onSend={props.intake.answer}
				/>
			)}
		</div>
	);
};
