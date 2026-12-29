declare module '@israyyo/batfish/data/*' {
  /**
   * Build-time data generated from a `dataSelectors` entry.
   * Use a type assertion or a local declaration to narrow the value.
   */
  const data: any;
  export default data;
}

declare module '*.css' {
  import type { ComponentType } from 'react';

  /** Page-specific stylesheet component rendered by Batfish. */
  const Styles: ComponentType<Record<string, never>>;
  export default Styles;
}
