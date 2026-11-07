import type { ButtonId } from "../../../src/board/ui.js";
import type { Face } from "../../../src/ui/index.js";
import { FacedButton } from "../faced-button/index.js";
import type { BannerRun, Busy, ButtonFacts } from "./types.js";

// One single-effect banner control: a FacedButton for `buttonId` (ADR 0024) that runs `action` through
// the banner's runner; `which` names its busy state.
export const EffectButton = (
	props: BannerRun & {
		facts: ButtonFacts;
		buttonId: ButtonId;
		literal: Face;
		which: Busy;
		title?: string;
		action: () => Promise<string | null>;
	},
) => (
	<FacedButton
		{...props.facts}
		buttonId={props.buttonId}
		literal={props.literal}
		loading={props.busy === props.which}
		disabled={props.busy !== null}
		title={props.title}
		onClick={() => void props.run(props.which, props.action)}
	/>
);
