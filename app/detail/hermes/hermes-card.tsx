// A mirrored Hermes card (ADR 0071): the briefer's decision card fed from Hermes' review. [Ответить] sends into
// the Hermes session; "⋯" opens it, re-checks, puts off or closes the card. Hermes' refusals show in plain words.
import { useState } from "react";
import type { HermesCardData } from "../../../src/board/contract-hermes.js";
import {
	choiceAnswer,
	defaultPicks,
	HermesMode,
	hermesMode,
	hermesOwner,
	hermesTitle,
	renderMessage,
} from "../../../src/ui/index.js";
import { BriefedFolds } from "../banner/briefed-folds.js";
import { BriefedHead } from "../banner/briefed-head.js";
import { BriefedOptions, OWN, type Picked } from "../banner/briefed-options.js";
import { HermesActions } from "./hermes-actions.js";
import { HermesMenu } from "./hermes-menu.js";
import { ExtraDecisions, HermesReply, UserActions } from "./hermes-parts.js";
import { useHermes } from "./use-hermes.js";

const QUESTION: Partial<Record<HermesMode, string>> = {
	[HermesMode.Write]: "Что ответить Hermes?",
	[HermesMode.Wait]: "Ждём ответа Hermes; карточка обновится сама.",
	[HermesMode.Check]: "Проверьте ответ: закрыть или ответить ещё?",
	[HermesMode.Closed]: "Задача не ждёт вас.",
};

export const HermesCard = (props: {
	view: HermesCardData;
	taskKey: string;
}) => {
	const { view } = props;
	const calls = useHermes(props.taskKey);
	const mode = hermesMode(view);
	const base = hermesOwner(view);
	const owner = { ...base, question: QUESTION[mode] ?? base.question };
	const main = view.decisions[0];
	const [picked, setPicked] = useState<Picked>(owner.recommended);
	const [picks, setPicks] = useState(defaultPicks(view));
	const [text, setText] = useState("");
	const [edited, setEdited] = useState<string | null>(null);
	const [menu, setMenu] = useState(false);
	const current =
		main && picked !== OWN ? { ...picks, [main.id]: picked } : picks;
	const message = edited ?? renderMessage(view, current);
	const choosing = mode === HermesMode.Choose && picked !== OWN;
	const send = async () => {
		const answer = choosing
			? choiceAnswer(view, current, message)
			: { choices: {}, text: text.trim() };

		if (await calls.answer(answer.choices, answer.text)) {
			setText("");
			setEdited(null);
		}
	};

	return (
		<section className="mx-4 mb-3 space-y-3 rounded-md border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm">
			<BriefedHead
				owner={owner}
				since={view.followUp.finishedAt ?? view.lastActivityAt}
				title={hermesTitle(view)}
			/>
			{mode !== HermesMode.Choose && <HermesReply view={view} />}
			{mode === HermesMode.Choose && (
				<>
					<BriefedOptions
						owner={owner}
						ownAnswer
						picked={picked}
						onPick={setPicked}
						text={text}
						onText={setText}
						onSend={() => void send()}
					/>
					<ExtraDecisions
						view={view}
						picks={picks}
						onPick={(id, index) => setPicks({ ...picks, [id]: index })}
					/>
					<UserActions actions={view.userActions} />
				</>
			)}
			<HermesActions
				mode={mode}
				calls={calls}
				canSend={choosing ? message !== "" : text.trim() !== ""}
				text={text}
				onText={setText}
				onSend={() => void send()}
				menu={menu}
				onMenu={() => setMenu(!menu)}
			/>
			{calls.error && <p className="text-xs text-destructive">{calls.error}</p>}
			{!calls.error && view.error && (
				<p className="text-xs text-destructive">{view.error}</p>
			)}
			{calls.note && (
				<p className="text-xs text-muted-foreground">{calls.note}</p>
			)}
			{view.missing && (
				<p className="text-xs text-muted-foreground">
					Hermes больше не показывает эту карточку в разборе.
				</p>
			)}
			{menu && (
				<HermesMenu calls={calls}>
					{choosing && (
						<label className="block space-y-1">
							<span className="font-medium">Сообщение Hermes</span>
							<textarea
								aria-label="Сообщение Hermes"
								rows={5}
								className="w-full rounded-md border border-border bg-background p-2 text-xs"
								value={message}
								onChange={(event) => setEdited(event.target.value)}
							/>
						</label>
					)}
				</HermesMenu>
			)}
			<BriefedFolds owner={owner} />
		</section>
	);
};
