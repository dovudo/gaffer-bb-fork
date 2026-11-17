// The owner's questions of the task (ADR 0057): who asked, how long ago, an answer box and Send. Answered ones
// are folded. Sending stores the answer and tells where it went; the list refreshes on every change.
import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { QuestionViewData } from "../../../src/board/contract-questions.js";
import type { rpcContract } from "../../../src/board/index.js";
import {
	askedBy,
	canSendAnswer,
	deliveryNote,
	questionsTitle,
	splitQuestions,
} from "../../../src/ui/index.js";
import {
	Button,
	RelativeTime,
	SEND_BOX,
	SEND_ROW,
	sendOnEnter,
	useQuery,
} from "../../shared/index.js";
import { Section } from "../section/index.js";
import { questionStore } from "./store.js";

export { questionStore } from "./store.js";

const message = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

const Meta = (props: { item: QuestionViewData }) => (
	<p className="mb-1 flex flex-wrap items-center gap-x-2 text-muted-foreground">
		<span className="font-medium text-foreground">{askedBy(props.item)}</span>
		{props.item.blocking && (
			<span className="rounded bg-amber-400/20 px-1 text-[10px] font-medium uppercase text-amber-500">
				Blocks the task
			</span>
		)}
		<RelativeTime at={props.item.askedAt} />
	</p>
);

const OpenQuestion = (props: {
	item: QuestionViewData;
	onSent: (note: string) => void;
}) => {
	const rpc = useRpc<typeof rpcContract>();
	const [text, setText] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const send = async () => {
		setBusy(true);
		setError(null);

		try {
			const sent = await rpc.call("questionAnswer", {
				id: props.item.id,
				answer: text,
			});

			setText("");
			props.onSent(deliveryNote(sent.delivery, sent.note));
		} catch (cause) {
			// The text stays, so nothing typed is lost.
			setError(message(cause));
		} finally {
			setBusy(false);
		}
	};

	const sendIfReady = () => {
		if (canSendAnswer(text, busy)) {
			void send();
		}
	};

	return (
		<li className="rounded-md border border-border bg-muted/30 p-2.5">
			<Meta item={props.item} />
			<p className="whitespace-pre-wrap">{props.item.question}</p>
			<form
				className="mt-2 space-y-2"
				onSubmit={(event) => {
					event.preventDefault();
					sendIfReady();
				}}
			>
				<div className={SEND_ROW}>
					<textarea
						value={text}
						rows={2}
						onChange={(event) => setText(event.target.value)}
						onKeyDown={sendOnEnter(sendIfReady)}
						aria-label={`Answer to question ${props.item.id}`}
						placeholder="Your answer… Enter sends, Shift+Enter adds a line"
						className={SEND_BOX}
					/>
					<Button
						type="submit"
						loading={busy}
						disabled={!canSendAnswer(text, busy)}
					>
						Send
					</Button>
				</div>
				{error && <p className="text-destructive">{error}</p>}
			</form>
		</li>
	);
};

const Answered = (props: { items: readonly QuestionViewData[] }) =>
	props.items.length === 0 ? null : (
		<details>
			<summary className="cursor-pointer select-none text-muted-foreground">
				Answered ({props.items.length})
			</summary>
			<ul className="mt-2 space-y-2">
				{props.items.map((item) => (
					<li key={item.id} className="rounded-md border border-border p-2.5">
						<Meta item={item} />
						<p className="whitespace-pre-wrap">{item.question}</p>
						<p className="mt-1 whitespace-pre-wrap text-muted-foreground">
							Answer: {item.answer}
						</p>
					</li>
				))}
			</ul>
		</details>
	);

export const QuestionsSection = (props: {
	taskKey: string;
	/** The open question the decision card asks; the section leaves it out. */
	except?: number | null;
}) => {
	const { value: all, error } = useQuery(questionStore, props.taskKey);
	const items =
		all?.filter((item) => item.answer !== null || item.id !== props.except) ??
		null;
	const [sent, setSent] = useState<string | null>(null);

	if (error !== null) {
		return (
			<Section title="Questions">
				<p className="text-xs text-destructive">{error}</p>
			</Section>
		);
	}

	if (items === null || items.length === 0) {
		return null;
	}

	const { open, answered } = splitQuestions(items);

	return (
		<Section title={questionsTitle(items)}>
			<div className="space-y-2 text-xs">
				{open.length > 0 && (
					<ul className="space-y-2">
						{open.map((item) => (
							<OpenQuestion key={item.id} item={item} onSent={setSent} />
						))}
					</ul>
				)}
				{sent && <p className="text-muted-foreground">{sent}</p>}
				<Answered items={answered} />
			</div>
		</Section>
	);
};
