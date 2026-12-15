export interface ModalEntry {
  id: string;
  close: () => void;
  restoreFocusTo?: HTMLElement | null;
}

/**
 * Stack-managed modal controller: enforces a single visible modal at a time,
 * handles Escape key dismissal, and restores previous focus cleanly.
 */
export class ModalStack {
  private stack: ModalEntry[] = [];
  private keyListenerBound = false;

  constructor() {
    this.bindEscape();
  }

  private bindEscape(): void {
    if (this.keyListenerBound || typeof window === 'undefined') return;
    this.keyListenerBound = true;
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && this.stack.length > 0) {
        ev.preventDefault();
        this.pop();
      }
    });
  }

  getActiveId(): string | null {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1].id : null;
  }

  hasOpenModal(): boolean {
    return this.stack.length > 0;
  }

  /**
   * Opens a modal exclusively (closes any previously active modal so only
   * one modal is visible at a time, avoiding stacked clutter on mobile).
   */
  openExclusive(id: string, closeFn: () => void): void {
    const previousFocus =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    this.closeAll();
    this.stack.push({ id, close: closeFn, restoreFocusTo: previousFocus });
  }

  pop(id?: string): void {
    if (this.stack.length === 0) return;
    if (id && this.getActiveId() !== id) {
      const idx = this.stack.findIndex((m) => m.id === id);
      if (idx === -1) return;
      const [removed] = this.stack.splice(idx, 1);
      removed.close();
      return;
    }
    const top = this.stack.pop();
    if (!top) return;
    top.close();
    if (top.restoreFocusTo && top.restoreFocusTo.isConnected) {
      top.restoreFocusTo.focus();
    }
  }

  closeAll(): void {
    while (this.stack.length > 0) {
      const top = this.stack.pop();
      if (top) {
        top.close();
      }
    }
  }
}
