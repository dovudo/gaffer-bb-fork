import { DigestPanel } from "../digest/index.js";
import { ProjectsPanel } from "../projects/index.js";
import { RulesPanel } from "../rules/index.js";
import { TriageConfirm, TriageSummary } from "./triage-panel.js";
import type { useTriageRun } from "./use-triage.js";

export enum Tool {
	Triage = "triage",
	Summary = "summary",
	Rules = "rules",
	Projects = "projects",
	Digest = "digest",
}

// The floating panel of the tool picked in the toolbar's «⋯».
export const ToolPanels = (props: {
	tool: Tool | null;
	triage: ReturnType<typeof useTriageRun>;
	close: () => void;
}) => {
	const { tool, triage, close } = props;

	return (
		<>
			{tool === Tool.Triage && (
				<TriageConfirm
					close={close}
					started={() => {
						close();
						void triage.refresh();
					}}
				/>
			)}
			{tool === Tool.Summary && triage.run && (
				<TriageSummary run={triage.run} close={close} />
			)}
			{tool === Tool.Rules && <RulesPanel onClose={close} />}
			{tool === Tool.Projects && <ProjectsPanel close={close} />}
			{tool === Tool.Digest && <DigestPanel onClose={close} />}
		</>
	);
};
