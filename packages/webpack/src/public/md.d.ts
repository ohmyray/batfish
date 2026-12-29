import type { ReactNode } from 'react';

/**
 * Template literal tag that compiles jsxtreme-markdown at build time.
 *
 * The tag is provided by Batfish's Babel/SWC loader pipeline; importing this
 * module in TypeScript only needs the compile-time signature.
 */
declare const md: (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => ReactNode;

export default md;
