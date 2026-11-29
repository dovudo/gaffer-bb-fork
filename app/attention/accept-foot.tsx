import type { RefObject } from "react";
import { Button } from "../shared/index.js";
import { Phase } from "./types.js";
import type { useAccept } from "./use-accept.js";

// The dialog's buttons: «Да, применить» and «Отмена» (focused, so a stray Enter runs nothing); «Отменить» while it
// counts down; none while it applies; «Закрыть» when there is nothing to run or the run is over.
export const AcceptFoot = (props: {
	accept: ReturnType<typeof useAccept>;
	count: number;
	safe: RefObject<HTMLButtonElement | null>;
	onClose: () => void;
}) => {
	const { accept } = props;

	if (accept.phase === Phase.Run) {
		return null;
	}

	if (accept.phase === Phase.Wait) {
		return (
			<footer className="flex justify-end">
				<Button ref={props.safe} onClick={accept.cancel}>
					Отменить
				</Button>
			</footer>
		);
	}

	const items = accept.items;
	const asks =
		accept.phase === Phase.Ask && (items === null || props.count > 0);

	return (
		<footer className="flex justify-end gap-1.5">
			{asks && (
				<Button
					tone="primary"
					loading={items === null}
					onClick={() => items && accept.confirm(items)}
				>
					Да, применить
				</Button>
			)}
			<Button
				ref={props.safe}
				tone={asks ? "ghost" : "default"}
				onClick={props.onClose}
			>
				{asks ? "Отмена" : "Закрыть"}
			</Button>
		</footer>
	);
};
