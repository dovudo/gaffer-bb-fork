import { Column, type TaskDetail } from "../../../src/board/ui.js";
import { kanbanColumnOf } from "../../../src/ui/index.js";
import {
	DangerMenu,
	StopActions,
	showsStopActions,
} from "../../actions/index.js";
import { RevertActions } from "../revert/index.js";
import { Section } from "../section/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { FlowActions } from "./flow-actions.js";

export const ActionSections = (props: { detail: TaskDetail }) => {
	const actions = useTaskActions();
	const { task, ledger, revert, stopping, actions: specActions } = props.detail;
	const { hiddenEffects } = props.detail;
	const column = kanbanColumnOf(props.detail);

	return (
		<>
			{column !== undefined &&
				showsStopActions(column, ledger?.phase, hiddenEffects) && (
					<Section title="Stop">
						<StopActions
							key={task.key}
							column={column}
							hiddenEffects={hiddenEffects}
							actions={specActions}
							phase={ledger?.phase}
							stopping={stopping}
							onStop={actions.stop}
						/>
					</Section>
				)}
			<Section title="Danger">
				<DangerMenu
					key={task.key}
					status={task.status}
					hiddenEffects={hiddenEffects}
					{...actions.danger}
				/>
			</Section>
			{column === Column.Done && revert.state !== "unavailable" && (
				<Section title="Revert">
					<RevertActions key={task.key} revert={revert} facts={props.detail} />
				</Section>
			)}
			<FlowActions key={task.key} detail={props.detail} />
		</>
	);
};
