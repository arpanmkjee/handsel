const LOOP = 'M0 72C92 72 88 14 60 14S28 72 120 72';
const LOOP_DOWN = 'M26 0C26 72 74 70 74 46S26 20 26 92';

const Strand = ({ d }: { d: string }) => (
  <g fill="none">
    <path d={d} stroke="#a87a1f" stroke-width="9" />
    <path d={d} stroke="#e3b855" stroke-width="5.5" />
    <path d={d} stroke="#fbe6ae" stroke-width="1.8" stroke-dasharray="5 8" />
  </g>
);

/** The thread of Handsel, with a loop for each step. It is only a picture. */
export const Thread = ({ knots }: { knots: number }) => (
  <svg class="thread" viewBox={`0 0 ${knots * 120} 90`} aria-hidden="true">
    {Array.from({ length: knots }, (_, index) => (
      <g transform={`translate(${index * 120} 0)`}>
        <Strand d={LOOP} />
      </g>
    ))}
  </svg>
);

const Needle = () => (
  <>
    <path d="M-10-8C10-11 50-6 122 0C50 6 10 11-10 8C-18 5-18-5-10-8Z" fill="#e9efe9" />
    <ellipse cx="4" cy="0" rx="10" ry="3.4" class="needle-eye" />
  </>
);

/** One step on the thread: a loop when it is done, and the needle where somebody must act. */
export const Knot = ({ isDone }: { isDone: boolean }) => (
  <>
    <svg class="knot-wide" viewBox="0 0 120 90" aria-hidden="true">
      {isDone ? (
        <Strand d={LOOP} />
      ) : (
        <>
          <Strand d="M0 72C30 72 30 44 46 46" />
          <g transform="translate(46 46) rotate(16) scale(.62)">
            <Needle />
          </g>
        </>
      )}
    </svg>
    <svg class="knot-tall" viewBox="0 0 92 92" aria-hidden="true">
      {isDone ? (
        <Strand d={LOOP_DOWN} />
      ) : (
        <>
          <Strand d="M26 0V22" />
          <g transform="translate(26 22) rotate(78) scale(.55)">
            <Needle />
          </g>
        </>
      )}
    </svg>
  </>
);

export interface Step {
  name: string;
  when: string;
  isDone: boolean;
}

export const Steps = ({ steps, label }: { steps: Step[]; label: string }) => (
  <ol class="steps" aria-label={label}>
    {steps.map(({ name, when, isDone }) => (
      <li class={isDone ? 'step' : 'step step-next'}>
        <Knot isDone={isDone} />
        <span class="step-words">
          <strong>{name}</strong>
          <span>{when}</span>
        </span>
      </li>
    ))}
  </ol>
);
