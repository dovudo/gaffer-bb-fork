// The panel `path` from app.tsx; a task's detail lives at `task/<key>` under it.
export const PANEL_PATH = "gaffer-bb";

export const taskSubPath = (key: string) => `task/${encodeURIComponent(key)}`;
