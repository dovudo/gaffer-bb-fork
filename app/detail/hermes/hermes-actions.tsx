// The button row of a Hermes card by what it asks: [Ответить] while the owner chooses or writes, nothing to
// send while Hermes works, [Сделано] and [Ответить ещё] once Hermes replied; "⋯" always.
import { useState } from "react";
import { HermesAct } from "../../../src/hermes/act-types.js";
import { HermesMode } from "../../../src/ui/index.js";
import { Button, ConfirmButton } from "../../shared/index.js";
import { AnswerBox } from "./hermes-parts.js";
import type { HermesCalls } from "./use-hermes.js";

export const HermesActions = (props: {
	mode: HermesMode;
	calls: HermesCalls;
	canSend: boolean;
	text: string;
	onText: (text: string) => void;
	onSend: () => void;
	menu: boolean;
	onMenu: () => void;
}) => {
	const { mode, calls } = props;
	const [more, setMore] = useState(false);
	const writes =
		mode === HermesMode.Write || (mode === HermesMode.Check && more);
	const idle = calls.busy === null;

	return (
		<div className="space-y-2">
			{writes && (
				<AnswerBox
					text={props.text}
					onText={props.onText}
					onSend={props.onSend}
				/>
			)}
			<div className="flex flex-wrap items-center gap-2">
				{(mode === HermesMode.Choose || writes) && (
					<Button
						tone="primary"
						loading={calls.busy === "answer"}
						disabled={!idle || !props.canSend}
						onClick={props.onSend}
					>
						Ответить
					</Button>
				)}
				{mode === HermesMode.Check && (
					<>
						<ConfirmButton
							confirm
							label="Сделано"
							consequence="Задача закроется в Hermes и в Gaffer как сделанная."
							tone="primary"
							loading={calls.busy === HermesAct.Done}
							disabled={!idle}
							onClick={() => void calls.act(HermesAct.Done)}
						/>
						{!more && (
							<Button disabled={!idle} onClick={() => setMore(true)}>
								Ответить ещё
							</Button>
						)}
					</>
				)}
				<Button
					tone="ghost"
					className="ml-auto"
					aria-label="Ещё действия"
					aria-expanded={props.menu}
					onClick={props.onMenu}
				>
					⋯
				</Button>
			</div>
		</div>
	);
};
