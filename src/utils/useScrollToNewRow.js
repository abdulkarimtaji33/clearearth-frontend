import { useEffect, useRef } from 'react';

/**
 * When a form gets one more line (user pressed "Add item"), scroll to the new line and put the cursor in it,
 * so the user does not have to scroll down to find it. Rows must carry the attribute data-line-item.
 * The first render and removed lines do nothing.
 */
const useScrollToNewRow = (count) => {
  const prev = useRef(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = count;
    if (before === null || count <= before) return undefined;
    const timer = setTimeout(() => {
      const rows = document.querySelectorAll('[data-line-item]');
      const row = rows[rows.length - 1];
      if (!row) return;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const field = row.querySelector('input:not([type=hidden]):not([disabled]), textarea');
      if (field) field.focus({ preventScroll: true });
    }, 150);
    return () => clearTimeout(timer);
  }, [count]);
};

export default useScrollToNewRow;
