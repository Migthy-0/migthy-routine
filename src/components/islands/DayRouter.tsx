import { useEffect } from 'react';
import { applyDay, blockDays, markToday, scrollToTop } from '../../lib/dom';
import { resolveDay, todayId } from '../../lib/routine-state';

/** Day router over the server-rendered nav + sections. Renders nothing itself. */
export default function DayRouter() {
  useEffect(() => {
    const dow = new Date().getDay();
    const days = blockDays();
    const show = (id: string) => {
      applyDay(resolveDay(id, dow, days));
      scrollToTop();
    };
    markToday(todayId(dow));

    const cleanups: Array<() => void> = [];
    document.querySelectorAll<HTMLAnchorElement>('nav.days a').forEach((a) => {
      const target = (a.getAttribute('href') ?? '').slice(1);
      const onClick = (e: MouseEvent) => {
        e.preventDefault();
        history.replaceState(null, '', `#${target}`);
        show(target);
      };
      a.addEventListener('click', onClick);
      cleanups.push(() => a.removeEventListener('click', onClick));
    });

    const onHash = () => show(location.hash.slice(1));
    window.addEventListener('hashchange', onHash);
    cleanups.push(() => window.removeEventListener('hashchange', onHash));

    show(location.hash.slice(1));
    return () => cleanups.forEach((fn) => fn());
  }, []);

  return null;
}
