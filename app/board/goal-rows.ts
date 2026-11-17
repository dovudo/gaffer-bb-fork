import { createContext, useContext } from "react";
import type { BoardRow } from "../../src/board/ui.js";

// Every row of the board, not only the ones the filters leave: a goal card lists its tasks even while a
// filter hides their own cards.
export const GoalRows = createContext<readonly BoardRow[]>([]);

export const useGoalRows = () => useContext(GoalRows);
