/**
 * Guards whole-row click navigation against interactive child elements,
 * modifier-key clicks, and text selection inside table cells.
 */
export function handleRowClick(event: MouseEvent, onNavigate: () => void): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = event.target as HTMLElement | null;
  if (target?.closest("a, button, input, select, textarea, [role='button']")) {
    return;
  }

  const selection = typeof window !== "undefined" ? window.getSelection()?.toString() : "";
  if (selection && selection.trim().length > 0) return;

  onNavigate();
}
