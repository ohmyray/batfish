import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default function config() {
  return {
    framework: 'vue',
    styles: [path.join(rootDir, 'src/styles.css')],
    // Allow importing SVG logos and illustrations from Vue SFCs.
    assetsInclude: (defaults) => [...defaults, 'svg'],
    markdown: {
      wrapper: path.join(rootDir, 'src/components/docs-layout.vue')
    }
  };
}
