import type { Child } from 'hono/jsx';

interface FieldProps {
  label: string;
  name: string;
  error?: string;
  value?: string;
  type?: string;
  required?: boolean;
  maxlength?: number;
  min?: string;
  readonly?: boolean;
  id?: string;
  autocomplete?: string;
  /** The kinds of files, for a file field. */
  accept?: string;
  /** Options, for a select field. */
  children?: Child;
}

/** A label, its control and its error, tied together for screen readers. */
export const Field = ({ label, error, children, value, ...control }: FieldProps) => {
  const errorId = `${control.name}-error`;
  const shared = {
    ...control,
    class: 'input',
    ...(error ? { 'aria-invalid': 'true' as const, 'aria-describedby': errorId } : {}),
  };
  return (
    <div class="field">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the control is one of the two below. */}
      <label>
        <span>{label}</span>
        {children ? <select {...shared}>{children}</select> : <input {...shared} value={value} />}
      </label>
      {error && (
        <p id={errorId} class="error">
          {error}
        </p>
      )}
    </div>
  );
};
