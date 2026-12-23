import { useEffect } from 'react';
import { noImage } from '../../lib/card-image';

const CARD_IMAGE = '.img-btn img';

/**
 * Card pictures: tapping one opens it big in #img-dialog, and one that fails to load (the CDN answers 403
 * for some) becomes "Sin imagen". Renders nothing itself.
 */
export default function DialogManager() {
  useEffect(() => {
    const dialog = document.getElementById('img-dialog') as HTMLDialogElement | null;
    if (!dialog) return;
    let opener: HTMLElement | null = null;

    const broken = (img: Element) => {
      const button = img.closest<HTMLElement>('.img-btn');
      button?.replaceWith(noImage(button.dataset.name ?? ''));
    };
    // `error` does not bubble, so listen in the capture phase; then sweep what failed before hydration.
    const onError = (e: Event) => {
      if (e.target instanceof Element && e.target.matches(CARD_IMAGE)) broken(e.target);
    };
    const open = (e: MouseEvent) => {
      const button = (e.target as Element).closest?.<HTMLElement>('.img-btn');
      const card = button?.closest('article.ex');
      if (!button || !card) return;
      opener = button;
      const name = button.dataset.name ?? '';
      const source = button.querySelector('img')!;
      dialog.querySelector('h2')!.textContent = card.querySelector('h3')!.textContent;
      dialog.querySelector('code')!.textContent = name;
      const big = dialog.querySelector('img')!;
      big.src = source.src;
      big.alt = source.alt;
      dialog.showModal();
      document.documentElement.classList.add('modal-open');
    };
    const dismiss = (e: MouseEvent) => {
      if (e.target === dialog || (e.target as Element).closest('.dialog-close')) dialog.close();
    };
    const closed = () => {
      document.documentElement.classList.remove('modal-open');
      opener?.focus({ preventScroll: true });
    };

    document.addEventListener('error', onError, true);
    document.addEventListener('click', open);
    dialog.addEventListener('click', dismiss);
    dialog.addEventListener('close', closed);
    document.querySelectorAll<HTMLImageElement>(CARD_IMAGE).forEach((img) => {
      if (img.complete && !img.naturalWidth) broken(img);
    });
    return () => {
      document.removeEventListener('error', onError, true);
      document.removeEventListener('click', open);
      dialog.removeEventListener('click', dismiss);
      dialog.removeEventListener('close', closed);
    };
  }, []);

  return null;
}
