import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useContext } from "react";
import { PANEL_PATH, taskSubPath } from "../links.js";
import { GafferNavContext, LINK_CLASS } from "./context.js";

// Opens a task's detail inside the Gaffer panel. The label defaults to the key.
export const TaskLink = (props: { taskKey: string; children?: ReactNode }) => {
	const navigate = useBbNavigate();
	const nav = useContext(GafferNavContext);

	return (
		<button
			type="button"
			className={LINK_CLASS}
			onClick={(event) => {
				event.stopPropagation();

				if (nav) {
					nav.openTask(props.taskKey);
				} else {
					navigate.toPluginPanel(PANEL_PATH, {
						subPath: taskSubPath(props.taskKey),
					});
				}
			}}
		>
			{props.children ?? props.taskKey}
		</button>
	);
};
