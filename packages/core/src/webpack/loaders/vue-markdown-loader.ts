import { createRequire } from 'node:module';
import loaderUtils from 'loader-utils';
import { slash } from '../../shared/utils/normalize-path';

const require = createRequire(import.meta.url);

export interface VueMarkdownLoaderOptions {
  wrapper?: string;
  headings?: boolean;
  markdownItPath?: string;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/<[^>]+>/g, '')
      .replace(/[^\w\u4e00-\u9fff\s-]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

function createSlugger() {
  const counts = new Map<string, number>();
  return (value: string) => {
    const base = slugify(value);
    const count = counts.get(base) || 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

/**
 * Compile a Markdown page into a Vue component, attaching front matter and
 * heading metadata so Vue layouts can render titles and a table of contents.
 */
function vueMarkdownLoader(this: any, source: string) {
  const options: VueMarkdownLoaderOptions = loaderUtils.getOptions(this) || {};
  const grayMatter = require('gray-matter');
  const parsed = grayMatter(source);
  const MarkdownIt = require(options.markdownItPath || 'markdown-it');
  const md = new MarkdownIt({
    html: true,
    linkify: false,
    typographer: false
  });
  const env = {};
  const tokens = md.parse(parsed.content || '', env);
  const headings: Array<{ text: string; slug: string; level: number }> = [];
  const slugger = createSlugger();

  if (options.headings !== false) {
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (token.type !== 'heading_open') continue;
      const inline = tokens[index + 1];
      if (!inline || inline.type !== 'inline') continue;
      const text = (inline.content || '').trim();
      const slug = slugger(text);
      token.attrSet('id', slug);
      headings.push({
        text,
        slug,
        level: Number(String(token.tag || 'h1').slice(1)) || 1
      });
    }
  }

  const html = md.renderer.render(tokens, md.options, env);
  const frontMatter = {
    ...(parsed.data || {}),
    ...(options.headings !== false ? { headings } : {})
  };
  const wrapper =
    typeof options.wrapper === 'string' ? slash(options.wrapper) : undefined;
  const wrapperImport = wrapper
    ? `import Wrapper from ${JSON.stringify(wrapper)};\n`
    : '';
  const renderWrapped = wrapper
    ? `return h(Wrapper, { ...props, frontMatter }, { default: () => content });`
    : `return content;`;

  return `
    import { defineComponent, h } from 'vue';
    ${wrapperImport}
    const frontMatter = ${JSON.stringify(frontMatter, null, 2)};
    const html = ${JSON.stringify(html)};

    export default defineComponent({
      name: 'BatfishVueMarkdownPage',
      inheritAttrs: false,
      props: {
        frontMatter: {
          type: Object,
          default: () => ({})
        },
        location: {
          type: Object,
          default: () => ({ pathname: '/' })
        }
      },
      setup(props) {
        return () => {
          const content = h('div', {
            class: 'batfish-markdown',
            innerHTML: html
          });
          ${renderWrapped}
        };
      }
    });
  `;
}

export default vueMarkdownLoader;
