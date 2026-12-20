import { useMemo } from 'react';
import { renderMathToHtml } from '../utils/math';

interface MathTextProps {
  text: string;
  className?: string;
}

export function MathText({ text, className }: MathTextProps) {
  const html = useMemo(() => renderMathToHtml(text), [text]);
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
