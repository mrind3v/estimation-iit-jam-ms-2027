import { useMemo } from 'react';
import { renderMathToHtml } from '../utils/math';

interface MathTextProps {
  text: string;
  className?: string;
  breakLongEquations?: boolean;
}

export function MathText({ text, className, breakLongEquations }: MathTextProps) {
  const html = useMemo(
    () => renderMathToHtml(text, { breakLongEquations }),
    [text, breakLongEquations],
  );
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
