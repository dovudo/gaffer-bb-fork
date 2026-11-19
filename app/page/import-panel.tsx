import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import {
	applyItems,
	type ImportRow,
	importRows,
	PICKER_MISSING,
	pickable,
	pickerOption,
	stageLine,
	startLabel,
} from "../../src/ui/index.js";
import { Button, CONTROL, ConfirmButton, ThreadLink } from "../shared/index.js";

type Scan = {
	days: number;
	candidates: {
		id: string;
		title: string;
		status: string;
		bbProjectName: string;
		column: string | null;
		note: string | null;
	}[];
	running: { id: string; title: string; bbProjectName: string }[];
};
type Run = {
	runId: string;
	stale: boolean;
	scan: Scan;
	analysis: {
		phase: string;
		error: string | null;
		cheap: Parameters<typeof stageLine>[0];
		strong: Parameters<typeof stageLine>[0];
		dropped: number;
		proposals: Parameters<typeof importRows>[0];
	} | null;
	applied: { created: { key: string; threadId: string }[] } | null;
} | null;

const POLL_MS = 3000;
const PHASE: Record<string, string> = {
	models: "choosing models",
	triage: "triage (cheap model)",
	proposals: "analysis (strong model)",
	done: "done",
	failed: "stopped",
};

const message = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

// "Triage unfinished": scan (no model), analyse on an explicit press, create in backlog, start on confirm.
export const ImportPanel = (props: {
	trackers: readonly Tracker[];
	close: () => void;
}) => {
	const rpc = useRpc<typeof rpcContract>();
	const [scan, setScan] = useState<Scan | null>(null);
	const [run, setRun] = useState<Run>(null);
	const [rows, setRows] = useState<ImportRow[]>([]);
	const [created, setCreated] = useState<string[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const trackers = pickable(props.trackers);
	const phase = run?.analysis?.phase;
	const working =
		run !== null && !run.stale && phase !== "done" && phase !== "failed";

	const guard = (name: string, work: () => Promise<void>) => {
		setBusy(name);
		setError(null);
		work()
			.catch((cause) => setError(message(cause)))
			.finally(() => setBusy(null));
	};

	const loadRun = useCallback(async () => {
		const next = (await rpc.call("importRun", {})) as Run;

		setRun(next);

		return next;
	}, [rpc]);

	useEffect(() => {
		let open = true;

		Promise.all([rpc.call("importScan", {}), loadRun()])
			.then(([next]) => open && setScan(next as Scan))
			.catch((cause) => open && setError(message(cause)));

		return () => {
			open = false;
		};
	}, [rpc, loadRun]);

	useEffect(() => {
		if (!working) {
			return;
		}

		const timer = setInterval(() => {
			loadRun().catch((cause) => setError(message(cause)));
		}, POLL_MS);

		return () => clearInterval(timer);
	}, [working, loadRun]);

	useEffect(() => {
		if (phase === "done" && run?.analysis) {
			setRows(importRows(run.analysis.proposals, props.trackers));
		}
	}, [phase, run?.analysis, props.trackers]);

	const edit = (threadId: string, change: Partial<ImportRow>) =>
		setRows((all) =>
			all.map((row) =>
				row.threadId === threadId ? { ...row, ...change } : row,
			),
		);
	const chosen = applyItems(rows);
	const items = "items" in chosen ? chosen.items : null;

	return (
		<section
			aria-label="Triage unfinished"
			className="fixed right-4 top-24 z-50 flex max-h-[calc(100vh-7rem)] w-[44rem] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold">Triage unfinished</h2>
				<Button tone="ghost" onClick={props.close}>
					Close
				</Button>
			</header>
			{error && <p className="text-destructive">{error}</p>}
			<div className="flex flex-col gap-1">
				<p>
					{scan
						? `Candidates in ${scan.days} d: ${scan.candidates.length}. Running now, left alone: ${scan.running.length}.`
						: "Scanning threads…"}
				</p>
				{scan && scan.candidates.length > 0 && (
					<details>
						<summary className="cursor-pointer">Candidates</summary>
						<ul className="mt-1 flex flex-col gap-0.5">
							{scan.candidates.map((item) => (
								<li key={item.id} className="truncate">
									<ThreadLink threadId={item.id}>{item.title}</ThreadLink> ·{" "}
									{item.bbProjectName} · {item.status}
									{item.column ? ` · ${item.column}` : ""}
									{item.note ? ` · ${item.note}` : ""}
								</li>
							))}
						</ul>
					</details>
				)}
				{scan && scan.running.length > 0 && (
					<details>
						<summary className="cursor-pointer">
							Running now (left alone)
						</summary>
						<ul className="mt-1 flex flex-col gap-0.5">
							{scan.running.map((item) => (
								<li key={item.id} className="truncate">
									<ThreadLink threadId={item.id}>{item.title}</ThreadLink> ·{" "}
									{item.bbProjectName}
								</li>
							))}
						</ul>
					</details>
				)}
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<ConfirmButton
					confirm
					tone="primary"
					label={`Analyse with a model (${scan?.candidates.length ?? 0})`}
					loading={busy === "analyse" || working}
					disabled={!scan || scan.candidates.length === 0}
					title="Starts two analyst threads: cheap triage and strong analysis"
					consequence="Two analyst threads start: a cheap triage and a strong analysis. They use model tokens; the last analysis is replaced."
					onClick={() =>
						guard("analyse", async () => {
							setRows([]);
							setCreated([]);
							await rpc.call("importAnalyze", {});
							await loadRun();
						})
					}
				/>
				{run?.analysis && (
					<span>
						{run.stale ? "interrupted by a restart" : PHASE[run.analysis.phase]}
					</span>
				)}
			</div>
			{run?.analysis && (
				<dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
					<dt>Triage</dt>
					<dd>{stageLine(run.analysis.cheap)}</dd>
					<dt>Analysis</dt>
					<dd>{stageLine(run.analysis.strong)}</dd>
					<dt>Dropped in triage</dt>
					<dd>{run.analysis.dropped}</dd>
					{run.analysis.error && (
						<>
							<dt>Error</dt>
							<dd className="text-destructive">{run.analysis.error}</dd>
						</>
					)}
				</dl>
			)}
			{rows.length > 0 && (
				<ul className="flex flex-col gap-2">
					{rows.map((row) => (
						<li
							key={row.threadId}
							className="flex flex-col gap-1 rounded border border-border p-2"
						>
							<div className="flex items-center gap-2">
								<input
									type="checkbox"
									aria-label={`Take "${row.title}"`}
									checked={row.checked}
									onChange={(event) =>
										edit(row.threadId, { checked: event.target.checked })
									}
								/>
								<input
									aria-label="Title"
									value={row.title}
									onChange={(event) =>
										edit(row.threadId, { title: event.target.value })
									}
									className={`${CONTROL} flex-1`}
								/>
								<select
									aria-label="Project"
									value={row.tracker}
									onChange={(event) =>
										edit(row.threadId, { tracker: event.target.value })
									}
									className={CONTROL}
								>
									<option value="">Project…</option>
									{trackers.map((item) => {
										const option = pickerOption(item);

										return (
											<option
												key={item.id}
												value={item.id}
												disabled={option.disabled}
											>
												{item.prefix}
												{option.disabled ? ` ${PICKER_MISSING}` : ""}
											</option>
										);
									})}
								</select>
							</div>
							<p className="text-muted-foreground">
								{row.decision} · flow: {row.flow} ·{" "}
								<ThreadLink threadId={row.threadId}>source thread</ThreadLink>
							</p>
							<details>
								<summary className="cursor-pointer">Description</summary>
								<textarea
									aria-label="Description"
									rows={5}
									value={row.description}
									onChange={(event) =>
										edit(row.threadId, { description: event.target.value })
									}
									className={`${CONTROL} mt-1 h-auto w-full py-1`}
								/>
							</details>
						</li>
					))}
				</ul>
			)}
			{rows.length > 0 && (
				<div className="flex flex-wrap items-center justify-end gap-2">
					{"error" in chosen && (
						<span className="text-muted-foreground">{chosen.error}</span>
					)}
					<Button
						loading={busy === "apply"}
						disabled={"error" in chosen}
						title="Creates tasks in the backlog; starts nothing"
						onClick={() =>
							items &&
							guard("apply", async () => {
								const applied = await rpc.call("importApply", {
									items: [...items],
								});

								setCreated((before) => [
									...before,
									...applied.created.map((item) => item.key),
								]);
								setRows((all) =>
									all.filter(
										(row) =>
											!applied.created.some(
												(item) => item.threadId === row.threadId,
											),
									),
								);
							})
						}
					>
						Create in backlog
					</Button>
				</div>
			)}
			{created.length > 0 && (
				<div className="flex flex-wrap items-center justify-end gap-2">
					<span>Created: {created.join(", ")}</span>
					<ConfirmButton
						confirm
						tone="primary"
						label={startLabel(created.length)}
						consequence="The created tasks start now: agents take them in turn and use model tokens."
						loading={busy === "start"}
						onClick={() =>
							guard("start", async () => {
								const result = await rpc.call("importStart", { keys: created });

								setCreated([]);

								if (result.failed.length > 0) {
									setError(
										result.failed
											.map((item) => `${item.key}: ${item.error}`)
											.join("; "),
									);
								}
							})
						}
					/>
				</div>
			)}
		</section>
	);
};

// The board's button for it.
export const ImportButton = (props: { trackers: readonly Tracker[] }) => {
	const [open, setOpen] = useState(false);

	return (
		<div className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				Triage unfinished
			</Button>
			{open && (
				<ImportPanel trackers={props.trackers} close={() => setOpen(false)} />
			)}
		</div>
	);
};
