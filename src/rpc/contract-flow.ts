import { z } from "zod";
import { ApplyMode } from "../versions/index.js";
import {
	ApplyFlowOutput,
	FlowVersionsOutput,
	MigrateFlowOutput,
} from "./contract-flow-output.js";

export {
	ApplyFlowOutput,
	FlowVersionsOutput,
	MigrateFlowOutput,
} from "./contract-flow-output.js";

const ProjectInput = z.object({ projectId: z.string() });

// Merged into rpcContract; `spec` is validated by applyFlowVersion, so its issues come back as data.
export const flowContract = {
	flowVersions: { input: ProjectInput, output: FlowVersionsOutput },
	applyFlow: {
		input: z.object({
			projectId: z.string(),
			spec: z.unknown(),
			mode: z.enum(ApplyMode),
		}),
		output: ApplyFlowOutput,
	},
	migrateFlow: { input: ProjectInput, output: MigrateFlowOutput },
};
