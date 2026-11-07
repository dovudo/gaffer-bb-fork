import { ButtonId } from "../../../src/board/ui.js";
import { FaceTone, shows } from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { EffectButton } from "./effect-button.js";
import type { BannerRun, ButtonFacts } from "./types.js";

// Resolve conflicts renders only when shows(facts.hiddenEffects, ButtonId.ResolveConflicts) holds and keeps
// its literal face: it is a context label for rebuild. Rebuild with context is an EffectButton for
// ButtonId.Rebuild with the literal { label: "Rebuild with context", tone: FaceTone.Default } (ADR 0024).
export const ConflictButtons = (props: BannerRun & { facts: ButtonFacts }) => {
	const actions = useTaskActions();
	const { busy, run } = props;

	return (
		<>
			{shows(props.facts.hiddenEffects, ButtonId.ResolveConflicts) && (
				<Button
					tone="primary"
					loading={busy === "resolve"}
					disabled={busy !== null}
					onClick={() => void run("resolve", actions.resolveConflicts)}
				>
					Resolve conflicts
				</Button>
			)}
			<EffectButton
				{...props}
				buttonId={ButtonId.Rebuild}
				literal={{ label: "Rebuild with context", tone: FaceTone.Default }}
				which="rebuild"
				action={actions.rebuild}
			/>
		</>
	);
};
