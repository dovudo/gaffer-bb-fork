import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useEffect, useState } from "react";
import type {
	TriagePreviewData,
	TriageRunData,
} from "../../src/board/contract-triage.js";
import type { rpcContract } from "../../src/board/index.js";
import {
	previewBlocked,
	previewText,
	TRIAGE_BUTTON,
	triageLine,
} from "../../src/ui/index.js";
import { ProjectsButton } from "../projects/index.js";
import { Button, messageOf, TaskLink, ThreadLink } from "../shared/index.js";
import { useTriageRun } from "./use-triage.js";

const PANEL =
	"fixed right-4 top-24 z-50 flex max-h-[calc(100vh-7rem)] w-[36rem] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg";

// What one click will run, and the Run button; nothing starts before it.
const Confirm = (props: { close: () => void; started: () => void }) => {
	const rpc = useRpc<typeof rpcContract>();
	const [preview, setPreview] = useState<TriagePreviewData | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let open = true;

		rpc
			.call("triagePreview", {})
			.then((next) => open && setPreview(next))
			.catch((cause) => open && setError(messageOf(cause)));

		return () => {
			open = false;
		};
	}, [rpc]);

	const run = () => {
		setBusy(true);
		rpc
			.call("triageStart", {})
			.then(props.started)
			.catch((cause) => {
				setError(messageOf(cause));
				setBusy(false);
			});
	};
	const blocked = previewBlocked(preview);

	return (
		<section
			aria-label={TRIAGE_BUTTON}
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			<h2 className="text-sm font-semibold">{TRIAGE_BUTTON}</h2>
			{error && <p className="text-destructive">{error}</p>}
			{preview === null && !error && (
				<p className="text-muted-foreground">Смотрю треды…</p>
			)}
			{preview && <p>{previewText(preview)}</p>}
			{preview?.problem && <p className="text-amber-400">{preview.problem}</p>}
			{preview && preview.total === 0 && !preview.problem && (
				<p className="text-muted-foreground">Новых тредов для проверки нет.</p>
			)}
			<p className="text-muted-foreground">
				Идёт в фоне. Предложения появятся в Needs you; сами треды не меняются.
			</p>
			<div className="flex justify-end gap-2">
				<Button tone="ghost" onClick={props.close}>
					Отмена
				</Button>
				<Button tone="primary" loading={busy} disabled={blocked} onClick={run}>
					Запустить
				</Button>
			</div>
		</section>
	);
};

const List = (props: { title: string; children: ReactNode }) => (
	<div className="flex flex-col gap-1">
		<h3 className="font-medium">{props.title}</h3>
		<ul className="flex flex-col gap-0.5">{props.children}</ul>
	</div>
);

// The Hermes half of the run (ADR 0071): what it mirrored, or why it did not.
const HermesLine = (props: {
	hermes: NonNullable<TriageRunData["hermes"]>;
}) => {
	const { hermes } = props;

	return hermes.note ? (
		<p className="text-amber-400">Hermes: {hermes.note}</p>
	) : (
		<p className="text-muted-foreground">
			Hermes: {hermes.waiting} waiting for you, {hermes.working} with Hermes at
			work ({hermes.created} new) in the Hermes project
		</p>
	);
};

// The Linear half of the run (ADR 0073): new suggestions in the Inbox, or why it did not run.
const LinearLine = (props: { linear: NonNullable<TriageRunData["linear"]> }) =>
	props.linear.note ? (
		<p className="text-amber-400">Linear: {props.linear.note}</p>
	) : (
		<p className="text-muted-foreground">
			Linear: {props.linear.created} новых, во «Входящих» ждут{" "}
			{props.linear.pending}
		</p>
	);

// The last run as a summary: counts, links to proposals, errors, and what has no project to go to.
const Summary = (props: {
	run: NonNullable<ReturnType<typeof useTriageRun>["run"]>;
	close: () => void;
}) => {
	const { run } = props;
	const { counts } = run;

	return (
		<section
			aria-label="Triage summary"
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold">Triage summary</h2>
				<Button tone="ghost" onClick={props.close}>
					Close
				</Button>
			</header>
			<p>{triageLine(run)}</p>
			<p className="text-muted-foreground">
				finished {counts.finished} · unfinished {counts.unfinished} · unclear{" "}
				{counts.unclear} · skipped {counts.skipped}
				{counts.errors > 0 ? ` · errors ${counts.errors}` : ""}
			</p>
			<p className="text-muted-foreground">
				cheap {run.cheap ?? "-"} · strong {run.strong ?? "-"}
			</p>
			{run.error && <p className="text-destructive">{run.error}</p>}
			{run.hermes && <HermesLine hermes={run.hermes} />}
			{run.linear && <LinearLine linear={run.linear} />}
			{counts.overCap > 0 && (
				<p className="text-muted-foreground">
					{counts.overCap} more unfinished left for the next run (at most 15
					proposals per run).
				</p>
			)}
			{run.proposals.length > 0 && (
				<List title="Proposals">
					{run.proposals.map((item) => (
						<li key={item.proposalId}>
							<TaskLink taskKey={item.taskKey} /> · {item.title} ·{" "}
							<span className="text-muted-foreground">{item.status}</span>
						</li>
					))}
				</List>
			)}
			{run.unclear.length > 0 && (
				<List title="Unclear (reported, not proposed)">
					{run.unclear.map((item) => (
						<li key={item.ref}>
							<ThreadLink threadId={item.ref}>{item.title}</ThreadLink> ·{" "}
							{item.state}
						</li>
					))}
				</List>
			)}
			{run.noProject.length > 0 && (
				<List title="No Gaffer project for the bb project">
					{run.noProject.map((item) => (
						<li key={item.threadId}>
							<ThreadLink threadId={item.threadId}>{item.title}</ThreadLink> ·{" "}
							{item.bbProjectName}
						</li>
					))}
					<li>
						<ProjectsButton label="Create project" />
					</li>
				</List>
			)}
			{run.errors.length > 0 && (
				<List title="Errors">
					{run.errors.map((item) => (
						<li key={item} className="text-destructive">
							{item}
						</li>
					))}
				</List>
			)}
		</section>
	);
};

// The board's button, its one-line progress in the header and the summary behind that line.
export const TriageButton = () => {
	const triage = useTriageRun();
	const [panel, setPanel] = useState<"confirm" | "summary" | null>(null);
	const line = triageLine(triage.run);

	return (
		<div className="relative flex items-center gap-2">
			<Button
				aria-expanded={panel === "confirm"}
				onClick={() => setPanel("confirm")}
			>
				{TRIAGE_BUTTON}
			</Button>
			{line && triage.run && (
				<button
					type="button"
					className="text-xs text-muted-foreground underline-offset-2 hover:underline"
					onClick={() => setPanel("summary")}
				>
					{line}
				</button>
			)}
			{panel === "confirm" && (
				<Confirm
					close={() => setPanel(null)}
					started={() => {
						setPanel(null);
						void triage.refresh();
					}}
				/>
			)}
			{panel === "summary" && triage.run && (
				<Summary run={triage.run} close={() => setPanel(null)} />
			)}
		</div>
	);
};
