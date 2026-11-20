// The task's last decision by an owner rule (ADR 0077), muted, with «Это было неверно»: narrow the rule, turn it
// off, or only mark it. The task waits again, or the stage can be stopped, and the line says how.
import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { RuleUseView } from "../../src/board/schema-brief.js";
import type { LayoutAction } from "../../src/board/ui.js";
import { WrongChoice } from "../../src/rules/wrong-choice.js";
import { ruleNumber, ruleUseLine } from "../../src/ui/index.js";
import { useTaskActions } from "../detail/task-actions/index.js";
import { Button, messageOf, SEND_BOX } from "../shared/index.js";

const doneText = (choice: WrongChoice, autoDisabled: boolean, id: number) =>
	autoDisabled
		? `Правило ${ruleNumber(id)} отключено: оно ошиблось дважды.`
		: choice === WrongChoice.Narrow
			? `Правило ${ruleNumber(id)} сужено.`
			: choice === WrongChoice.Disable
				? `Правило ${ruleNumber(id)} отключено.`
				: "Отмечено.";

export const RuleUseLine = (props: {
	use: RuleUseView;
	// The task waits for the owner again: the card above answers it.
	waits: boolean;
	actions: readonly LayoutAction[];
}) => {
	const { use } = props;
	const rpc = useRpc<typeof rpcContract>();
	const actions = useTaskActions();
	const [open, setOpen] = useState(false);
	const [narrow, setNarrow] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState<string | null>(null);
	const canStop = props.actions.some((item) => item.effect === "stop");

	const mark = async (choice: WrongChoice, text?: string) => {
		setBusy(true);
		setError(null);

		try {
			const result = await rpc.call("ruleWrong", {
				useId: use.id,
				choice,
				...(text === undefined ? {} : { text }),
			});

			setDone(doneText(choice, result.autoDisabled, use.ruleId));
			setOpen(false);
		} catch (cause) {
			setError(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="mx-4 mb-3 space-y-1 text-xs text-muted-foreground">
			<p className="[overflow-wrap:anywhere]">
				{ruleUseLine(use)}
				{!use.wrong && done === null && (
					<button
						type="button"
						className="ml-2 underline hover:text-foreground"
						onClick={() => setOpen(!open)}
					>
						Это было неверно
					</button>
				)}
			</p>
			{open && (
				<div className="space-y-2 rounded border border-border bg-background/60 p-2">
					{narrow === null ? (
						<div className="flex flex-wrap gap-2">
							<Button
								disabled={busy || use.ruleText === null}
								onClick={() => setNarrow(use.ruleText ?? "")}
							>
								Сузить правило
							</Button>
							<Button
								disabled={busy || use.ruleEnabled === false}
								onClick={() => void mark(WrongChoice.Disable)}
							>
								Отключить правило
							</Button>
							<Button
								tone="ghost"
								loading={busy}
								onClick={() => void mark(WrongChoice.Mark)}
							>
								Только отметить
							</Button>
						</div>
					) : (
						<div className="space-y-2">
							<textarea
								aria-label="Новый текст правила"
								rows={2}
								className={`${SEND_BOX} w-full`}
								value={narrow}
								onChange={(event) => setNarrow(event.target.value)}
							/>
							<Button
								tone="primary"
								loading={busy}
								disabled={busy || narrow.trim() === ""}
								onClick={() => void mark(WrongChoice.Narrow, narrow)}
							>
								Сохранить и отметить
							</Button>
						</div>
					)}
				</div>
			)}
			{done && (
				<p>
					{done}{" "}
					{props.waits
						? "Задача снова ждёт вас: ответьте на карточке выше."
						: canStop && (
								<Button tone="ghost" onClick={() => void actions.stop("todo")}>
									Остановить задачу
								</Button>
							)}
				</p>
			)}
			{error && <p className="text-destructive">{error}</p>}
		</div>
	);
};
