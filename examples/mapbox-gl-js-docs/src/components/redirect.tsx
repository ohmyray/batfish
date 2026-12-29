import React, { useEffect } from 'react';

interface RedirectProps {
  to: string | (() => string);
  fallbackHref?: string;
}

export default function Redirect({ to, fallbackHref }: RedirectProps) {
  const target = typeof to === 'function' ? to() : to;

  useEffect(() => {
    window.location.replace(target);
  }, [target]);

  return (
    <div className="redirect-page">
      <p>
        Redirecting to <a href={fallbackHref || target}>{target}</a>…
      </p>
    </div>
  );
}
