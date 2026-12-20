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

export function renderMathToHtml(input: string): string {
  const segments = splitMathSegments(input);
  let boldOpen = false;
  const html = segments
    .map((seg) => {
      if (seg.kind === 'text') {
        return escapeHtml(seg.content)
          .replace(/\*\*/g, () => {
            boldOpen = !boldOpen;
            return boldOpen ? '<strong>' : '</strong>';
          })
          .replace(/\n/g, '<br />');
      }
      try {
        return katex.renderToString(seg.content, {
          displayMode: seg.kind === 'display',
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return `<span class="katex-fallback">${escapeHtml(seg.content)}</span>`;
      }
    })
    .join('');
  return boldOpen ? `${html}</strong>` : html;
}
