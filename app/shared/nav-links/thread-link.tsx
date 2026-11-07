import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useContext } from "react";
import { GafferNavContext, LINK_CLASS } from "./context.js";

// Opens a bb thread beside the board (outside the page: in bb). The label defaults to the thread id.
export const ThreadLink = (props: {
	threadId: string;
	children?: ReactNode;
}) => {
	const navigate = useBbNavigate();
	const nav = useContext(GafferNavContext);

	return (
		<button
			type="button"
			className={LINK_CLASS}
			title={props.threadId}
			onClick={(event) => {
				event.stopPropagation();

				if (nav) {
					nav.openThread(props.threadId);
				} else {
					navigate.toThread(props.threadId);
				}
			}}
		>
			{props.children ?? props.threadId}
		</button>
	);
};
