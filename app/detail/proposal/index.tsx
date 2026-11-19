// A triage proposal waiting for the owner (ADR 0063), at the top of the task panel: where the work stopped, what
// is left, the plan, the proposed criteria and gates, and the three decisions.
import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useState } from "react";
import type { ProposalViewData } from "../../../src/board/contract-triage.js";
import type { rpcContract } from "../../../src/board/index.js";
import type { Brief } from "../../../src/intake/types.js";
import {
	acceptsEnter,
	criteriaLines,
	gateLines,
} from "../../../src/ui/index.js";
import { BriefEditor, type EditorLabels } from "../../intake/brief-editor.js";
import {
	Button,
	createQueryStore,
	messageOf,
	type Rpc,
	useQuery,
} from "../../shared/index.js";

const proposalStore = createQueryStore<Rpc, ProposalViewData | null>({
	fetch: (rpc, key) => rpc.call("proposalGet", { key }),
});

const LABELS: EditorLabels = {
	approve: "Approve and start",
	approveHint: "Does the same as Accept and start, with your edits.",
	discard: "Cancel",
	discardConsequence: "",
	runbook: false,
	createIn: false,
	opensEditing: true,
};

const Part = (props: { title: string; children: ReactNode }) => (
	<div className="space-y-0.5">
		<p className="text-muted-foreground">{props.title}</p>
		{props.children}
	</div>
);

const Criteria = (props: { brief: Brief }) => {
	const { must, want } = criteriaLines(props.brief);
	const row = (
		tag: string,
		item: { id: string; text: string; how: string },
	) => (
		<li key={item.id}>
			<span className="font-mono text-[11px] text-muted-foreground">{tag}</span>{" "}
			{item.text}
			<span className="block text-muted-foreground">check: {item.how}</span>
		</li>
	);

	return (
		<ul className="space-y-1">
			{must.map((item) => row("MUST", item))}
			{want.map((item) => row("WANT", item))}
		</ul>
	);
};

const Body = (props: { proposal: ProposalViewData; taskKey: string }) => {
	const rpc = useRpc<typeof rpcContract>();
	const { proposal } = props;
	const [editing, setEditing] = useState(false);
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState<string | null>(null);
	const gates = gateLines(proposal.brief);

	const decide = async (name: string, work: () => Promise<{ did: string }>) => {
		setBusy(name);
		setError(null);

		try {
			setDone((await work()).did);
		} catch (cause) {
			setError(messageOf(cause));
		} finally {
			setBusy(null);
		}
	};
	const accept = (brief?: Brief) =>
		decide("accept", () =>
			rpc.call("proposalAccept", {
				key: props.taskKey,
				...(brief ? { brief } : {}),
			}),
		);

	return (
		<section
			aria-label="Proposal"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: Enter on the focused section accepts the proposal.
			tabIndex={0}
			onKeyDown={(event) => {
				if (acceptsEnter(event) && busy === null && !editing) {
					event.preventDefault();
					void accept();
				}
			}}
			className="mx-4 my-3 space-y-3 rounded-md border border-amber-400/60 bg-amber-400/5 p-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
		>
			<h3 className="text-[11px] font-medium uppercase tracking-wide text-amber-400">
				Proposal
			</h3>
			<Part title="Where it stopped">
				<p className="whitespace-pre-wrap">{proposal.stoppedAt}</p>
			</Part>
			<Part title="What is left">
				<p className="whitespace-pre-wrap">{proposal.summary}</p>
			</Part>
			<Part title="Plan">
				<ol className="list-decimal space-y-0.5 pl-4">
					{proposal.plan.map((step) => (
						<li key={step}>{step}</li>
					))}
				</ol>
			</Part>
			<Part title="Proposed criteria">
				<Criteria brief={proposal.brief} />
			</Part>
			{gates.length > 0 && (
				<Part title="Gates (a person does these)">
					<ul className="list-disc pl-4">
						{gates.map((gate) => (
							<li key={gate}>{gate}</li>
						))}
					</ul>
				</Part>
			)}
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			{done && <p className="text-emerald-500">{done}</p>}
			{editing ? (
				<div className="max-h-[70vh] overflow-y-auto rounded border border-border bg-background">
					<BriefEditor
						brief={proposal.brief}
						labels={LABELS}
						intake={{
							busy: busy === "accept" ? "approve" : busy,
							approve: (brief) => void accept(brief),
							discard: () => setEditing(false),
						}}
					/>
				</div>
			) : (
				<div className="flex flex-wrap items-center gap-2">
					<Button
						tone="primary"
						loading={busy === "accept"}
						disabled={busy !== null}
						onClick={() => void accept()}
					>
						Accept and start
					</Button>
					<Button disabled={busy !== null} onClick={() => setEditing(true)}>
						Edit
					</Button>
					<Button
						tone="ghost"
						loading={busy === "dismiss"}
						disabled={busy !== null}
						onClick={() =>
							void decide("dismiss", () =>
								rpc.call("proposalDismiss", { key: props.taskKey }),
							)
						}
					>
						Not needed
					</Button>
				</div>
			)}
		</section>
	);
};

export const ProposalSection = (props: { taskKey: string }) => {
	const { value } = useQuery(proposalStore, props.taskKey);

	return value ? (
		<Body key={value.id} proposal={value} taskKey={props.taskKey} />
	) : null;
};
