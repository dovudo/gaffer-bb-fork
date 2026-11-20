// What the owner does with a rule whose decision was wrong (ADR 0077). Its own file: the RPC contract, which the
// browser bundle reads, imports it alone.
export enum WrongChoice {
	Narrow = "narrow",
	Disable = "disable",
	Mark = "mark",
}
