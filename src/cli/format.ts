import type { PluginCliResult } from "@get-bb/plugin-sdk";

export const oneLine = (value: unknown): string =>
	String(value ?? "")
		.replace(/\s+/gu, " ")
		.trim();

export const table = (
	headers: string[],
	rows: unknown[][],
	empty: string,
): string => {
	if (rows.length === 0) {
		return empty;
	}

	const cells = rows.map((row) => row.map(oneLine));
	const widths = headers.map((header, index) =>
		Math.max(header.length, ...cells.map((row) => (row[index] ?? "").length)),
	);
	const render = (row: string[]) =>
		row
			.map((cell, index) =>
				index === row.length - 1 ? cell : cell.padEnd(widths[index] ?? 0),
			)
			.join("  ")
			.trimEnd();

	return [render(headers), ...cells.map(render)].join("\n");
};

export const detail = (fields: [string, unknown][]): string => {
	const width = Math.max(...fields.map(([label]) => label.length));

	return fields
		.map(([label, value]) => `${label.padEnd(width)}  ${oneLine(value)}`)
		.join("\n");
};

export const reply = (
	json: boolean,
	data: unknown,
	text: string,
): PluginCliResult => ({
	exitCode: 0,
	stdout: json ? JSON.stringify(data) : text,
});
