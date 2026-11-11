import { createContext, type ReactNode, useContext } from "react";
import type { FlowStats } from "../../src/board/ui.js";

// The flow numbers of the shown tracker (ADR 0061), or null while they load or when they could not be read:
// everything that shows them then shows nothing.
const FlowContext = createContext<FlowStats | null>(null);

export const FlowProvider = (props: {
	stats: FlowStats | null;
	children: ReactNode;
}) => (
	<FlowContext.Provider value={props.stats}>
		{props.children}
	</FlowContext.Provider>
);

export const useFlowStats = (): FlowStats | null => useContext(FlowContext);
