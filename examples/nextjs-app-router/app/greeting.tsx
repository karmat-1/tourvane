'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

/** Rendered inside the tour card through a portal; Next.js hooks and state work as usual. */
export function Greeting() {
  const pathname = usePathname();
  const [likes, setLikes] = useState(0);
  return (
    <p className="custom-note">
      Rendered by React on {pathname}.{' '}
      <button type="button" onClick={() => setLikes((n) => n + 1)}>
        Helpful ({likes})
      </button>
    </p>
  );
}
