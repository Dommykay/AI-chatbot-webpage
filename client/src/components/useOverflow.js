import { useCallback, useEffect, useState } from 'react';

/**
 * Tracks whether a scrolling area holds more than fits, so its page can show the edge fades
 * (the `--overflowing` classes in components.css). Used by the chat list and the Settings groups.
 * Re-checks when the area or any of its first children change size; call the returned function
 * from `onScroll` too, to catch content that grows by other means (new chat messages).
 * @param {import('react').RefObject<HTMLElement>} ref The scrolling element.
 * @returns {[boolean, () => void]} Whether it overflows, and a function that checks again.
 */
export default function useOverflow(ref) {
  const [overflows, setOverflows] = useState(false);

  const checkOverflow = useCallback(() => {
    const area = ref.current;
    if (area) setOverflows(area.scrollHeight > area.clientHeight + 1);
  }, [ref]);

  useEffect(() => {
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(ref.current);
    for (const child of ref.current.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ref, checkOverflow]);

  return [overflows, checkOverflow];
}
