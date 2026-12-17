import { useEffect } from 'react';

const DIALOG_IDS = ['por-que-dialog', 'reglas-dialog'];

/** Wires each opener button (aria-controls) to its <dialog>. Renders nothing itself. */
export default function DialogManager() {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    for (const id of DIALOG_IDS) {
      const btn = document.querySelector<HTMLElement>(`[aria-controls="${id}"]`);
      const dlg = document.getElementById(id) as HTMLDialogElement | null;
      if (!btn || !dlg) continue;
      const open = () => {
        dlg.showModal();
        document.documentElement.classList.add('modal-open');
      };
      const outside = (e: MouseEvent) => {
        if (e.target === dlg) dlg.close();
      };
      const closed = () => document.documentElement.classList.remove('modal-open');
      btn.addEventListener('click', open);
      dlg.addEventListener('click', outside);
      dlg.addEventListener('close', closed);
      cleanups.push(() => {
        btn.removeEventListener('click', open);
        dlg.removeEventListener('click', outside);
        dlg.removeEventListener('close', closed);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, []);

  return null;
}
