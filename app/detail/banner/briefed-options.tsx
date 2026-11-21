// The briefer's options as a radio list: each with what it leads to, the recommended one marked with its reason
// in muted text, then the owner's own answer when today's card takes one.
import type { OwnerBrief } from "../../../src/ui/index.js";
import { ClampedText, SEND_BOX, sendOnEnter } from "../../shared/index.js";

export const OWN = "own";

export type Picked = number | typeof OWN;

const ROW =
	"flex cursor-pointer gap-2 rounded-md border bg-background/70 p-2 has-[:checked]:border-foreground";

export const BriefedOptions = (props: {
	owner: OwnerBrief;
	ownAnswer: boolean;
	picked: Picked;
	onPick: (picked: Picked) => void;
	text: string;
	onText: (text: string) => void;
	onSend: () => void;
	// The labels and outcomes uncut when the card cut them (a Hermes card); hover shows them whole.
	full?: { labels: readonly string[]; outcomes: readonly string[] };
}) => (
	<div className="space-y-1.5" role="radiogroup">
		{props.owner.options.map((option, index) => (
			<label key={option.label} className={ROW}>
				<input
					type="radio"
					name="briefed"
					className="mt-0.5"
					checked={props.picked === index}
					onChange={() => props.onPick(index)}
				/>
				<span className="flex-1 space-y-0.5">
					<span className="flex flex-wrap items-center justify-between gap-1.5 font-medium">
						<ClampedText
							text={option.label}
							full={props.full?.labels[index]}
							clamp=""
						/>
						{props.owner.recommended === index && (
							<span className="text-[10px] font-semibold text-emerald-600">
								рекомендую
							</span>
						)}
					</span>
					<ClampedText
						text={option.outcome}
						full={props.full?.outcomes[index] || undefined}
						clamp=""
						className="block text-xs text-muted-foreground"
					/>
					{props.owner.recommended === index && props.owner.why && (
						<span className="block text-xs text-muted-foreground/80">
							<span className="font-medium">Почему:</span> {props.owner.why}
						</span>
					)}
				</span>
			</label>
		))}
		{props.ownAnswer && (
			<label className={ROW}>
				<input
					type="radio"
					name="briefed"
					className="mt-0.5"
					checked={props.picked === OWN}
					onChange={() => props.onPick(OWN)}
				/>
				<span className="flex-1 space-y-1">
					<span className="block font-medium">Свой ответ…</span>
					{props.picked === OWN && (
						<textarea
							aria-label="Ваш ответ"
							rows={2}
							className={`${SEND_BOX} w-full`}
							placeholder="Напишите агенту… Enter отправляет, Shift+Enter — новая строка"
							value={props.text}
							onChange={(event) => props.onText(event.target.value)}
							onKeyDown={sendOnEnter(props.onSend)}
						/>
					)}
				</span>
			</label>
		)}
	</div>
);
