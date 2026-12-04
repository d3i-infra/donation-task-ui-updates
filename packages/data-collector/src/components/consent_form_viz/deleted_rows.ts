/**
 * The participant's deletions, as the list of row sets deleted one action at a time: Undo takes
 * back the last set, and a view can restore single rows from any set (the ChatGPT explorer's
 * removed-message placeholders). Rows are restored where they were: the table is always rebuilt
 * from originalBody without the rows still deleted.
 */
export function restoreRows (deletedRows: string[][], rowIds: readonly string[]): string[][] {
  const restore = new Set(rowIds)
  return deletedRows
    .map((set) => set.filter((rowId) => !restore.has(rowId)))
    .filter((set) => set.length > 0)
}
