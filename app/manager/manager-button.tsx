import { Button } from "../shared/index.js";

// «Менеджер» at the right of the toolbar: opens the manager's panel, pressed while it is open.
export const ManagerButton = (props: {
	open: boolean;
	onToggle: () => void;
}) => (
	<Button
		aria-pressed={props.open}
		title="Менеджер Gaffer: видит все задачи, может менять плагин"
		onClick={props.onToggle}
		className={`whitespace-nowrap ${props.open ? "bg-accent text-foreground" : ""}`}
	>
		Менеджер
	</Button>
);
