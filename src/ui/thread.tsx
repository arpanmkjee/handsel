const LOOP = 'M0 72C92 72 88 14 60 14S28 72 120 72';

/** The thread of Handsel, with a loop for each step. It is only a picture. */
export const Thread = ({ knots }: { knots: number }) => (
  <svg class="thread" viewBox={`0 0 ${knots * 120} 90`} aria-hidden="true">
    {Array.from({ length: knots }, (_, index) => (
      <g transform={`translate(${index * 120} 0)`} fill="none">
        <path d={LOOP} stroke="#a87a1f" stroke-width="9" />
        <path d={LOOP} stroke="#e3b855" stroke-width="5.5" />
        <path d={LOOP} stroke="#fbe6ae" stroke-width="1.8" stroke-dasharray="5 8" />
      </g>
    ))}
  </svg>
);
