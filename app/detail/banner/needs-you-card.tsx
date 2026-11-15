// The one thing a task under "Needs you" asks: a question in plain words, the button or answer box that settles
// it, and everything else (other actions, the raw reason) folded away.
import { useState } from "react";
import type { LayoutAction } from "../../../src/board/ui.js";
import {
	AskKind,
	flowNeedsConfirm,
	needsYouAsk,
	reasonParts,
	SPEC_BUTTON_TONE,
} from "../../../src/ui/index.js";
import {
	Button,
	ConfirmButton,
	MarkdownBody,
	SEND_BOX,
	SEND_ROW,
	sendOnEnter,
} from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { ConflictButtons } from "./conflict-buttons.js";
import type { BannerFacts, Busy } from "./types.js";
import { useRun } from "./use-run.js";

const labelOf = (actions: readonly LayoutAction[], effect: string) =>
	actions.find((action) => action.effect === effect);

export const NeedsYouCard = (
	props: BannerFacts & {
		reason: string | null;
	},
) => {
	const actions = useTaskActions();
	const banner = useRun();
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [answer, setAnswer] = useState("");
	const effects = props.actions.map((action) => action.effect);
	const ask = needsYouAsk({
		reason: props.reason,
		actions: effects,
		conflict: props.conflictStop,
	});

	const run = async (effect: string, comment?: string) => {
		setBusy(effect);
		setError(null);

		try {
			const refused = await actions.runAction(effect, comment);

			setError(refused);

			if (!refused) {
				setAnswer("");
			}
		} finally {
			setBusy(null);
		}
	};

	const sendAnswer = () => {
		if (answer.trim() !== "" && busy === null) {
			void run("answer", answer.trim());
		}
	};

	const primary = ask.primary
		.map((effect) => labelOf(props.actions, effect))
		.filter((action): action is LayoutAction => action !== undefined);
	const others = props.actions.filter(
		(action) =>
			!ask.primary.includes(action.effect) &&
			!(ask.answer && action.effect === "answer"),
	);

	return (
		<section className="mx-4 mb-3 space-y-3 rounded-md border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm">
			<div className="text-[11px] font-medium uppercase tracking-wide text-amber-600">
				{ask.kind === AskKind.Outage
					? "Gaffer is retrying"
					: "Gaffer needs you"}
			</div>
			<p className="whitespace-pre-wrap font-medium">{ask.ask}</p>
			<p className="whitespace-pre-wrap text-xs text-muted-foreground">
				{ask.why}
			</p>
			{ask.answer && (
				<form
					className={SEND_ROW}
					onSubmit={(event) => {
						event.preventDefault();
						sendAnswer();
					}}
				>
					<textarea
						aria-label="Your answer"
						rows={2}
						className={SEND_BOX}
						placeholder="Your answer; the agent continues with it. Enter sends, Shift+Enter adds a line"
						value={answer}
						onChange={(event) => setAnswer(event.target.value)}
						onKeyDown={sendOnEnter(sendAnswer)}
					/>
					<Button
						tone="primary"
						type="submit"
						loading={busy === "answer"}
						disabled={busy !== null || answer.trim() === ""}
					>
						Send answer
					</Button>
				</form>
			)}
			{(primary.length > 0 || ask.kind === AskKind.Conflict) && (
				<div className="flex flex-wrap gap-2">
					{ask.kind === AskKind.Conflict && (
						<ConflictButtons
							facts={props}
							busy={banner.busy}
							run={(which: Busy, action) => banner.run(which, action)}
						/>
					)}
					{primary.map((action, index) => (
						<Button
							key={action.effect}
							tone={index === 0 ? "primary" : "default"}
							loading={busy === action.effect}
							disabled={busy !== null}
							onClick={() => void run(action.effect)}
						>
							{action.label}
						</Button>
					))}
				</div>
			)}
			{(error || banner.error) && (
				<p className="text-xs text-destructive">{error ?? banner.error}</p>
			)}
			{others.length > 0 && (
				<details className="text-xs">
					<summary className="cursor-pointer select-none text-muted-foreground">
						Other options
					</summary>
					<div className="mt-2 flex flex-wrap gap-2">
						{others.map((action) => (
							<ConfirmButton
								key={action.effect}
								confirm={action.needsComment || flowNeedsConfirm(action)}
								label={action.label}
								tone={SPEC_BUTTON_TONE[action.tone]}
								loading={busy === action.effect}
								disabled={busy !== null || action.needsComment}
								title={
									action.needsComment
										? "Needs a written request: use the answer box or the comment form"
										: undefined
								}
								onClick={() => void run(action.effect)}
							/>
						))}
					</div>
				</details>
			)}
			{props.reason && (
				<details className="text-xs">
					<summary className="cursor-pointer select-none text-muted-foreground">
						Details
					</summary>
					<div className="mt-2 space-y-1 rounded border border-border bg-background/60 p-2">
						{reasonParts(props.reason).map((line) => (
							<MarkdownBody key={line} source={line} />
						))}
					</div>
				</details>
			)}
		</section>
	);
};
