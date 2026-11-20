import { DESCRIPTION_LIMIT, type LinearIssue } from "../types.js";
import type { IssueNode } from "./schema.js";

const trimmed = (text: string | null) => {
	const value = (text ?? "").trim();

	return value.length > DESCRIPTION_LIMIT
		? `${value.slice(0, DESCRIPTION_LIMIT).trimEnd()}…`
		: value;
};

export const issueOf = (node: IssueNode): LinearIssue => ({
	id: node.id,
	identifier: node.identifier,
	title: node.title,
	description: trimmed(node.description),
	url: node.url,
	priority: node.priority,
	stateName: node.state.name,
	stateType: node.state.type,
	teamKey: node.team.key,
	projectName: node.project?.name ?? null,
	labels: node.labels.nodes.map((label) => label.name),
	createdAt: Date.parse(node.createdAt),
	updatedAt: Date.parse(node.updatedAt),
});
