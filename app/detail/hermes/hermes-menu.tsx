// "⋯" of a Hermes card: open the session, have Hermes re-check, close it as Hermes' own buttons do.
import type { ReactNode } from "react";
import { HERMES_MENU } from "../../../src/ui/index.js";
import { Button, ConfirmButton } from "../../shared/index.js";
import type { HermesCalls } from "./use-hermes.js";

export const HermesMenu = (props: {
	calls: HermesCalls;
	// The message editor, when the card has a message to send.
	children?: ReactNode;
}) => (
	<div className="space-y-2 rounded border border-border bg-background/60 p-2 text-xs">
		{props.children}
		<div className="flex flex-wrap items-center gap-2">
			{HERMES_MENU.map((item) =>
				item.confirm ? (
					<ConfirmButton
						key={item.act}
						confirm
						label={item.label}
						consequence={item.consequence}
						loading={props.calls.busy === item.act}
						disabled={props.calls.busy !== null}
						onClick={() => void props.calls.act(item.act)}
					/>
				) : (
					<Button
						key={item.act}
						loading={props.calls.busy === item.act}
						disabled={props.calls.busy !== null}
						title={item.consequence}
						onClick={() => void props.calls.act(item.act)}
					>
						{item.label}
					</Button>
				),
			)}
		</div>
	</div>
);
