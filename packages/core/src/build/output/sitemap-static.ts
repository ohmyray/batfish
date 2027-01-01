import { createRequire } from 'node:module';
// from https://github.com/tmcw/sitemap-static

import findit from 'findit';
import path from 'path';
import { slash } from '../../shared/utils/normalize-path';

const require = createRequire(import.meta.url);

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const SITEMAP_HEADER = `<?xml version="1.0" encoding="UTF-8"?>`;
const URLSET_OPEN = `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`;

function indent(level: any) {
  let space = '    ';
  let str = '';
  for (let i = 0; i < level; i++) {
    str += space;
  }
  return str;
}

export default function (stream: any, o: any = {}) {
  // accepts
  //
  // write - stream writer
  // {
  //   findRoot - string
  //   ignoreFile - string
  //   prefix - string
  //   pretty - boolean
  //   alternates - (pathname: string) => Array<{ hreflang, href }>
  // }

  const finder = findit(o.findRoot || '.');
  const prefix = o.prefix || '';
  const ignore_file = o.ignoreFile || '';
  const pretty = o.pretty || false;
  const alternates = o.alternates;
  let ignore_folders = [];
  let ignore = [];

  stream.write(
    `${SITEMAP_HEADER}\n${URLSET_OPEN}${
      typeof alternates === 'function'
        ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"'
        : ''
    }>`
  );

  if (ignore_file) {
    ignore = require(process.cwd() + '/' + ignore_file);
    ignore_folders = ignore
      .filter((name: any) => path.extname(name) !== '.html')
      .map((name: any) => new RegExp('^' + name));
  }

  finder.on('file', function (file: any /*, stat */) {
    if (file.indexOf('.html') === -1 || ignore.indexOf(file) !== -1) {
      return;
    }

    if (ignore_folders.find((folder: any) => file.match(folder))) return;
    let filepath = slash(path.relative(o.findRoot, file));
    // 404 pages are error responses, not indexable site routes.
    if (filepath === '404.html') return;

    if (pretty) {
      if (path.basename(filepath) === 'index.html') {
        var dir = path.dirname(filepath);
        filepath = dir === '.' ? '' : dir + '/';
      } else {
        const dir = path.dirname(filepath);
        filepath =
          (dir === '.' ? '' : dir + '/') +
          path.basename(filepath, '.html') +
          '/';
      }
    }

    const alternateEntries =
      typeof alternates === 'function' ? alternates(filepath) || [] : [];
    const alternateLines = alternateEntries
      .filter(
        (entry: any) =>
          entry &&
          typeof entry.hreflang === 'string' &&
          typeof entry.href === 'string'
      )
      .map(
        (entry: any) =>
          `\n${indent(2)}<xhtml:link rel="alternate" hreflang="${escapeXml(
            entry.hreflang
          )}" href="${escapeXml(entry.href)}"/>`
      )
      .join('');

    stream.write(`
${indent(1)}<url>
${indent(2)}<loc>${escapeXml(prefix + filepath)}</loc>${alternateLines}
${indent(1)}</url>`);
  });

  finder.on('error', function (error: Error) {
    stream.emit('error', error);
  });

  finder.on('end', function () {
    stream.write('\n</urlset>\n');
    if (stream !== process.stdout) {
      stream.end();
    }
  });
}
