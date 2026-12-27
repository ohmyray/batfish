'use strict';

import fs from 'fs';
import path from 'path';
import sitemapStatic from './sitemap-static';
import joinUrlParts from './join-url-parts';

// Build a sitemap cataloging the HTML files in the outputDirectory.
function generateSitemap(batfishConfig: BatfishConfig) {
  console.log('hello foo');
  const sitemapWriter = fs.createWriteStream(
    path.join(batfishConfig.outputDirectory, 'sitemap.xml')
  );
  return new Promise<void>((resolve: any, reject: (reason?: any) => void) => {
    sitemapWriter.on('error', reject);
    sitemapWriter.on('finish', () => resolve());

    sitemapStatic(sitemapWriter, {
      findRoot: batfishConfig.outputDirectory,
      prefix: joinUrlParts(
        String(batfishConfig.siteOrigin),
        String(batfishConfig.siteBasePath),
        ''
      ),
      pretty: true,
      ignoreFile: batfishConfig.sitemap.ignoreFile || ''
    });
  });
}

export default generateSitemap;
