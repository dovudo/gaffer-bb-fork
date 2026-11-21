// The card's options as a radio list, each with its consequence and the recommended one marked, then the
// person's own answer. Typing while a stage action is picked switches to the own answer; an agent's option keeps
// the text as an explanation.
import { type DecisionBrief, OptionRun } from "../../../src/ui/index.js";
import { ClampedText, SEND_BOX, sendOnEnter } from "../../shared/index.js";

export const OWN = "own";

const ROW =
	"flex cursor-pointer gap-2 rounded-md border bg-background/70 p-2 has-[:checked]:border-foreground";

export const DecisionChoices = (props: {
	brief: DecisionBrief;
	selected: string | null;
	onSelect: (id: string) => void;
	text: string;
	onText: (text: string) => void;
	onSend: () => void;
}) => {
	const { brief } = props;
	const type = (text: string) => {
		const picked = brief.options.find((item) => item.id === props.selected);

		props.onText(text);

		if (!picked || (picked.run === OptionRun.Effect && !picked.needsText)) {
			props.onSelect(OWN);
		}
	};

	return (
		<div className="space-y-1.5" role="radiogroup">
			{brief.options.map((option) => (
				<label key={option.id} className={ROW}>
					<input
						type="radio"
						name="decision"
						className="mt-0.5"
						checked={props.selected === option.id}
						onChange={() => props.onSelect(option.id)}
					/>
					<span className="space-y-0.5">
						<span className="flex flex-wrap items-center gap-1.5 font-medium">
							<ClampedText
								text={option.label}
								full={option.full?.label}
								clamp=""
							/>
							{brief.recommendedId === option.id && (
								<span className="rounded border border-dashed border-indigo-400 px-1 text-[10px] font-semibold text-emerald-600">
									рекомендую
								</span>
							)}
						</span>
						<ClampedText
							text={option.consequence}
							full={option.full?.consequence}
							clamp=""
							className="block text-xs text-muted-foreground"
						/>
						{brief.recommendedId === option.id && brief.why && (
							<span className="block text-xs text-emerald-700">
								Почему: {brief.why}
							</span>
						)}
					</span>
				</label>
			))}
			{brief.freeText && (
				<label className={ROW}>
					<input
						type="radio"
						name="decision"
						className="mt-0.5"
						checked={props.selected === OWN}
						onChange={() => props.onSelect(OWN)}
					/>
					<span className="flex-1 space-y-1">
						<span className="block font-medium">
							{brief.options.length > 0
								? "Свой ответ или пояснение"
								: "Ваш ответ"}
						</span>
						<textarea
							aria-label="Ваш ответ"
							rows={2}
							className={`${SEND_BOX} w-full`}
							placeholder="Напишите агенту… Enter отправляет, Shift+Enter — новая строка"
							value={props.text}
							onChange={(event) => type(event.target.value)}
							onKeyDown={sendOnEnter(props.onSend)}
						/>
					</span>
				</label>
			)}
		</div>
	);
};
