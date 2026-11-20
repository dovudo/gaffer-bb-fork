// «Не спрашивать о таком?» (ADR 0077): the general rule proposed from the owner's answer, editable, for all projects
// or this one. Nothing is saved until «Сохранить правило».
import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import {
	ALL_PROJECTS,
	RULE_OFFER,
	ruleNumber,
	scopeLabel,
} from "../../src/ui/index.js";
import { Button, CONTROL, messageOf, SEND_BOX } from "../shared/index.js";
import { dropOffer, useOffer } from "./offers.js";

export const RuleOfferLine = (props: { taskKey: string }) => {
	const rpc = useRpc<typeof rpcContract>();
	const offer = useOffer(props.taskKey);
	const [text, setText] = useState<string | null>(null);
	const [scope, setScope] = useState<"all" | "project">("all");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState<number | null>(null);

	if (saved !== null) {
		return (
			<p className="text-xs text-muted-foreground">
				Правило {ruleNumber(saved)} сохранено; его видно в «Правила».
			</p>
		);
	}

	if (!offer) {
		return null;
	}

	const wording = text ?? offer.text;
	const save = async () => {
		setBusy(true);
		setError(null);

		try {
			const rule = await rpc.call("ruleAdd", {
				text: wording,
				projectId: scope === "all" ? null : offer.projectId,
				prefer: offer.prefer,
				sourceTask: offer.taskKey,
			});

			setSaved(rule.id);
			dropOffer(offer.taskKey);
		} catch (cause) {
			setError(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-2 rounded border border-border bg-background/60 p-2 text-xs">
			<p className="font-medium">{RULE_OFFER}</p>
			<textarea
				aria-label="Текст правила"
				rows={2}
				// biome-ignore lint/a11y/noAutofocus: the owner asked for the rule («Всегда так»)
				autoFocus={offer.asked}
				className={`${SEND_BOX} w-full`}
				value={wording}
				onChange={(event) => setText(event.target.value)}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<select
					aria-label="Для каких проектов"
					className={CONTROL}
					value={scope}
					onChange={(event) =>
						setScope(event.target.value === "project" ? "project" : "all")
					}
				>
					<option value="all">{ALL_PROJECTS}</option>
					<option value="project">
						{scopeLabel(offer.projectName ?? "этот проект")}
					</option>
				</select>
				<Button
					tone="primary"
					loading={busy}
					disabled={busy || wording.trim() === ""}
					onClick={() => void save()}
				>
					Сохранить правило
				</Button>
				<Button
					tone="ghost"
					disabled={busy}
					onClick={() => dropOffer(offer.taskKey)}
				>
					Нет
				</Button>
			</div>
			<p className="text-muted-foreground">
				Gaffer применит правило, только когда остановка явно под него подходит;
				слияние, публикацию, бюджет, отмену и смену задачи он всё равно спросит.
			</p>
			{error && <p className="text-destructive">{error}</p>}
		</div>
	);
};
