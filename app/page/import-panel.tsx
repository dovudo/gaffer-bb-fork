import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import {
	applyItems,
	type ImportRow,
	importRows,
	realTrackers,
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
	models: "выбор моделей",
	triage: "отбор (дешёвая модель)",
	proposals: "анализ (сильная модель)",
	done: "готово",
	failed: "остановлено",
};

const message = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

// "Разобрать незавершённое": scan (no model), analyse on an explicit press, create in backlog, start on confirm.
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
	const trackers = realTrackers(props.trackers);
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
			aria-label="Разобрать незавершённое"
			className="fixed right-4 top-24 z-50 flex max-h-[calc(100vh-7rem)] w-[44rem] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold">Разобрать незавершённое</h2>
				<Button tone="ghost" onClick={props.close}>
					Закрыть
				</Button>
			</header>
			{error && <p className="text-destructive">{error}</p>}
			<div className="flex flex-col gap-1">
				<p>
					{scan
						? `Кандидатов за ${scan.days} дн.: ${scan.candidates.length}. Работает сейчас, не трогаем: ${scan.running.length}.`
						: "Сканирую треды…"}
				</p>
				{scan && scan.candidates.length > 0 && (
					<details>
						<summary className="cursor-pointer">Кандидаты</summary>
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
							Работает сейчас (не трогаем)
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
					label={`Разобрать моделью (${scan?.candidates.length ?? 0})`}
					loading={busy === "analyse" || working}
					disabled={!scan || scan.candidates.length === 0}
					title="Запускает два треда-аналитика: дешёвый отбор и сильный анализ"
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
						{run.stale ? "прервано перезапуском" : PHASE[run.analysis.phase]}
					</span>
				)}
			</div>
			{run?.analysis && (
				<dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
					<dt>Отбор</dt>
					<dd>{stageLine(run.analysis.cheap)}</dd>
					<dt>Анализ</dt>
					<dd>{stageLine(run.analysis.strong)}</dd>
					<dt>Отсеяно на отборе</dt>
					<dd>{run.analysis.dropped}</dd>
					{run.analysis.error && (
						<>
							<dt>Ошибка</dt>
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
									aria-label={`Взять «${row.title}»`}
									checked={row.checked}
									onChange={(event) =>
										edit(row.threadId, { checked: event.target.checked })
									}
								/>
								<input
									aria-label="Заголовок"
									value={row.title}
									onChange={(event) =>
										edit(row.threadId, { title: event.target.value })
									}
									className={`${CONTROL} flex-1`}
								/>
								<select
									aria-label="Проект"
									value={row.tracker}
									onChange={(event) =>
										edit(row.threadId, { tracker: event.target.value })
									}
									className={CONTROL}
								>
									<option value="">Проект…</option>
									{trackers.map((item) => (
										<option key={item.id} value={item.id}>
											{item.prefix}
										</option>
									))}
								</select>
							</div>
							<p className="text-muted-foreground">
								{row.decision} · поток: {row.flow} ·{" "}
								<ThreadLink threadId={row.threadId}>исходный тред</ThreadLink>
							</p>
							<details>
								<summary className="cursor-pointer">Описание</summary>
								<textarea
									aria-label="Описание"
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
						title="Создаёт задачи в бэклоге; ничего не запускает"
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
						Создать в бэклоге
					</Button>
				</div>
			)}
			{created.length > 0 && (
				<div className="flex flex-wrap items-center justify-end gap-2">
					<span>Создано: {created.join(", ")}</span>
					<ConfirmButton
						confirm
						tone="primary"
						label={startLabel(created.length)}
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
				Разобрать незавершённое
			</Button>
			{open && (
				<ImportPanel trackers={props.trackers} close={() => setOpen(false)} />
			)}
		</div>
	);
};
