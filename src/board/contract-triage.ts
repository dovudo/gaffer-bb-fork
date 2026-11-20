import { z } from "zod";
import { HermesPhase } from "../hermes/index.js";
import { type Brief, brief, validateBrief } from "../intake/index.js";
import { ProposalKind, ProposalStatus } from "../store/index.js";
import { SyncPhase } from "../sync/index.js";
import { Phase, SourceKind } from "../triage/index.js";
import { identifier } from "./inputs.js";

const storedBrief = z.custom<Brief>((value) => validateBrief(value).ok);
const key = z.object({ key: identifier }).strict();

export const triageRunView = z
	.object({
		runId: z.string(),
		startedAt: z.number(),
		finishedAt: z.number().nullable(),
		phase: z.enum(Phase),
		error: z.string().nullable(),
		days: z.number(),
		cheap: z.string().nullable(),
		strong: z.string().nullable(),
		total: z.number(),
		checked: z.number(),
		counts: z.object({
			finished: z.number(),
			unfinished: z.number(),
			unclear: z.number(),
			skipped: z.number(),
			errors: z.number(),
			overCap: z.number(),
		}),
		proposals: z.array(
			z.object({
				proposalId: z.string(),
				taskKey: z.string(),
				title: z.string(),
				summary: z.string(),
				kind: z.enum(SourceKind),
				// Read now from the proposals table, not from when the run wrote it.
				status: z.enum(ProposalStatus),
			}),
		),
		unclear: z.array(
			z.object({
				ref: z.string(),
				title: z.string(),
				kind: z.enum(SourceKind),
				state: z.string(),
				link: z.string(),
			}),
		),
		noProject: z.array(
			z.object({
				threadId: z.string(),
				title: z.string(),
				bbProjectId: z.string(),
				bbProjectName: z.string(),
			}),
		),
		errors: z.array(z.string()),
		stale: z.boolean(),
		// The Hermes half (ADR 0071); null without it.
		hermes: z
			.object({
				phase: z.enum(HermesPhase),
				note: z.string().nullable(),
				waiting: z.number(),
				working: z.number(),
				created: z.number(),
			})
			.nullable(),
		// The Linear half (ADR 0073); null without it.
		linear: z
			.object({
				phase: z.enum(SyncPhase),
				note: z.string().nullable(),
				created: z.number(),
				pending: z.number(),
			})
			.nullable(),
	})
	.nullable();

export const triagePreviewView = z.object({
	days: z.number(),
	total: z.number(),
	inGaffer: z.number(),
	outside: z.number(),
	unchanged: z.number(),
	running: z.number(),
	cheap: z.string().nullable(),
	strong: z.string().nullable(),
	maxProposals: z.number(),
	problem: z.string().nullable(),
	busy: z.boolean(),
	hermes: z.boolean(),
	linear: z.boolean(),
});

export const proposalSchema = z.object({
	id: z.string(),
	kind: z.enum(ProposalKind),
	taskKey: z.string(),
	summary: z.string(),
	stoppedAt: z.string(),
	evidence: z.string(),
	plan: z.array(z.string()),
	brief: storedBrief,
	sourceLink: z.string(),
});

// One-click triage (ADR 0063). Only triageStart spawns threads (the analysts); a proposal is decided by its task.
export const triageContract = {
	triagePreview: { input: z.object({}).strict(), output: triagePreviewView },
	triageStart: {
		input: z.object({}).strict(),
		output: z.object({ runId: z.string() }),
	},
	triageRun: { input: z.object({}).strict(), output: triageRunView },
	proposalGet: { input: key, output: proposalSchema.nullable() },
	// `brief`: the edited brief (Edit then Approve); absent accepts the proposal as it is.
	proposalAccept: {
		input: z.object({ key: identifier, brief: brief.optional() }).strict(),
		output: z.object({ key: z.string(), did: z.string() }),
	},
	proposalDismiss: {
		input: key,
		output: z.object({ key: z.string(), did: z.string() }),
	},
};

export type TriageRunData = NonNullable<z.infer<typeof triageRunView>>;
export type TriagePreviewData = z.infer<typeof triagePreviewView>;
export type ProposalViewData = z.infer<typeof proposalSchema>;
