import { useRouter } from 'next/router';
import { useState } from 'react';

/** Rendered inside the tour card through a portal; the Next.js router hook works as usual. */
export function Greeting() {
  const { pathname } = useRouter();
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
