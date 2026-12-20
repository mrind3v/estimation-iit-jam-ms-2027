import katex from 'katex';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface Segment {
  kind: 'text' | 'inline' | 'display';
  content: string;
}

function splitMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  let buf = '';

  const flushText = () => {
    if (buf) {
      segments.push({ kind: 'text', content: buf });
      buf = '';
    }
  };

  while (i < input.length) {
    if (input[i] === '\\' && input[i + 1] === '$') {
      buf += '$';
      i += 2;
      continue;
    }

    if (input[i] === '$' && input[i + 1] === '$') {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'display', content: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (input[i] === '$') {
      let end = i + 1;
      while (end < input.length) {
        if (input[end] === '\\' && input[end + 1] === '$') {
          end += 2;
          continue;
        }
        if (input[end] === '$') break;
        end += 1;
      }
      if (end < input.length) {
        flushText();
        segments.push({ kind: 'inline', content: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    buf += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

export interface RenderMathOptions {
  breakLongEquations?: boolean;
}

const LONG_EQ_RELATION_RE =
  /(=|\\implies\b|\\Rightarrow\b|\\iff\b|\\le\b|\\leq\b|\\ge\b|\\geq\b|\\neq\b|\\ne\b|\\to\b|\\xrightarrow\b)/;

function shouldPromoteEquation(tex: string): boolean {
  return tex.includes('\\begin{') || (tex.length >= 34 && LONG_EQ_RELATION_RE.test(tex));
}

export function renderMathToHtml(input: string, options?: RenderMathOptions): string {
  const segments = splitMathSegments(input);
  const breakLong = Boolean(options?.breakLongEquations);
  let boldOpen = false;
  const parts: string[] = [];

  for (let idx = 0; idx < segments.length; idx += 1) {
    const seg = segments[idx];
    if (seg.kind === 'text') {
      parts.push(
        escapeHtml(seg.content)
          .replace(/\*\*/g, () => {
            boldOpen = !boldOpen;
            return boldOpen ? '<strong>' : '</strong>';
          })
          .replace(/\n/g, '<br />'),
      );
      continue;
    }

    const promote =
      breakLong && (seg.kind === 'display' || shouldPromoteEquation(seg.content));
    let punct = '';
    if (promote && idx + 1 < segments.length && segments[idx + 1].kind === 'text') {
      const next = segments[idx + 1];
      const match = next.content.match(/^([.,:;]+)([\t ]*)/);
      if (match) {
        punct = match[1];
        next.content = next.content.slice(match[0].length);
      }
    }

    let katexHtml: string;
    try {
      katexHtml = katex.renderToString(seg.content, {
        displayMode: seg.kind === 'display',
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      katexHtml = `<span class="katex-fallback">${escapeHtml(seg.content)}</span>`;
    }

    if (promote) {
      parts.push(
        `<span class="math-block-line">${katexHtml}${
          punct ? `<span class="math-block-punct">${escapeHtml(punct)}</span>` : ''
        }</span>`,
      );
    } else {
      parts.push(katexHtml);
    }
  }

  const html = parts.join('');
  return boldOpen ? `${html}</strong>` : html;
}
