// Linear GraphQL (https://api.linear.app/graphql), read only. The fields of one issue, shared by both queries.
const ISSUE = `id identifier title description url priority createdAt updatedAt
	state { name type } team { key } project { name } labels { nodes { name } }`;

export const PAGE_SIZE = 50;
// At most this many pages per sync (PAGE_SIZE each); the rest waits for the next one.
export const MAX_PAGES = 10;

// The viewer and the issues assigned to them that are not completed or canceled, newest change first.
export const OPEN_ISSUES = `query GafferOpenIssues($after: String) {
	viewer { id name }
	issues(first: ${PAGE_SIZE}, after: $after, orderBy: updatedAt,
		filter: { assignee: { isMe: { eq: true } }, state: { type: { nin: ["completed", "canceled"] } } }) {
		nodes { ${ISSUE} }
		pageInfo { hasNextPage endCursor }
	}
}`;

// Issues by Linear's own ids, whatever their state or assignee.
export const ISSUES_BY_ID = `query GafferIssuesById($ids: [ID!]) {
	issues(first: ${PAGE_SIZE}, filter: { id: { in: $ids } }) { nodes { ${ISSUE} } }
}`;
