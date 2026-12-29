import React from 'react';

export default function ApplicationWrapper({
  children
}: {
  children?: React.ReactNode;
}) {
  return <div className="app-root">{children}</div>;
}
