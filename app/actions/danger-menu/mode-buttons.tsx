import { ButtonId } from "../../../src/board/ui.js";
import { shows } from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";
import type { Mode } from "./types.js";

// Release renders only when shows(hiddenEffects, ButtonId.Release) holds (ADR 0024).
export const ModeButtons = (props: {
	hiddenEffects: readonly string[];
	setStatus: boolean;
	mode: Mode | null;
	busy: boolean;
	onPick: (mode: Mode) => void;
}) => {
	const { mode, busy, onPick } = props;

	return (
		<div className="flex flex-wrap gap-2">
			{shows(props.hiddenEffects, ButtonId.Release) && (
				<Button
					aria-pressed={mode === "release"}
					disabled={busy}
					onClick={() => onPick("release")}
				>
					Release task
				</Button>
			)}
			{props.setStatus && (
				<Button
					aria-pressed={mode === "status"}
					disabled={busy}
					onClick={() => onPick("status")}
				>
					Set status…
				</Button>
			)}
			<Button
				tone="danger"
				aria-pressed={mode === "delete"}
				disabled={busy}
				onClick={() => onPick("delete")}
			>
				Delete task
			</Button>
		</div>
	);
};
