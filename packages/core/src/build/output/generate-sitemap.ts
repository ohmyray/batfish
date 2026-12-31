import type { BatfishConfig } from '@israyyo/batfish-types';

import fs from 'fs';
import path from 'path';
import sitemapStatic from './sitemap-static';
import joinUrlParts from '../../shared/utils/join-url-parts';

// Build a sitemap cataloging the HTML files in the outDir.
function generateSitemap(batfishConfig: BatfishConfig) {
  const sitemapWriter = fs.createWriteStream(
    path.join(batfishConfig.outDir, 'sitemap.xml')
  );
  return new Promise<void>((resolve: any, reject: (reason?: any) => void) => {
    sitemapWriter.on('error', reject);
    sitemapWriter.on('finish', () => resolve());

    sitemapStatic(sitemapWriter, {
      findRoot: batfishConfig.outDir,
      prefix: joinUrlParts(
        String(batfishConfig.origin),
        String(batfishConfig.base),
        ''
      ),
      pretty: true,
      ignoreFile:
        typeof batfishConfig.sitemap === 'object'
          ? batfishConfig.sitemap.ignoreFile || ''
          : '',
      alternates:
        typeof batfishConfig.sitemap === 'object'
          ? batfishConfig.sitemap.alternates
          : undefined
    });
  });
}

export default generateSitemap;
