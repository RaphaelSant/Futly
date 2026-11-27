import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

// ---------------------------------------------------------------------------
// Marca
// ---------------------------------------------------------------------------
export function Logo({ withTagline = false }: { withTagline?: boolean }) {
  return (
    <span className="inline-flex flex-col leading-none">
      <span className="font-display text-2xl font-black tracking-tight italic">
        FUT<span className="text-primary">LY</span>
      </span>
      {withTagline && (
        <span className="mt-1 text-[10px] font-medium tracking-[0.2em] text-text-secondary uppercase">
          by Techsolv
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Botão
// ---------------------------------------------------------------------------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  fullWidth?: boolean;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-text-primary hover:bg-surface-raised',
  ghost: 'text-text-secondary hover:bg-surface hover:text-text-primary',
  danger: 'bg-danger text-white hover:bg-danger/85',
};

export function Button({
  variant = 'primary',
  isLoading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        buttonVariants[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {isLoading && <Spinner size="sm" />}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Campos de formulário
// ---------------------------------------------------------------------------
interface FieldProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-text-primary">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <p id={hintId} className="text-xs text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const controlClass =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-primary placeholder:text-text-secondary/60 transition-colors focus:border-primary focus:outline-none aria-[invalid=true]:border-danger';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cx(controlClass, 'min-h-11', className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select ref={ref} className={cx(controlClass, 'min-h-11', className)} {...props}>
        {children}
      </select>
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cx(controlClass, 'min-h-24', className)} {...props} />;
});

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
type AlertTone = 'error' | 'success' | 'info' | 'warning';

const alertTones: Record<AlertTone, { box: string; icon: string; label: string }> = {
  error: { box: 'border-danger/40 bg-danger/10 text-red-200', icon: '✕', label: 'Erro' },
  success: { box: 'border-primary/40 bg-primary/10 text-green-200', icon: '✓', label: 'Sucesso' },
  info: { box: 'border-border bg-surface text-text-secondary', icon: 'i', label: 'Informação' },
  warning: { box: 'border-warning/40 bg-warning/10 text-amber-200', icon: '!', label: 'Atenção' },
};

export function Alert({ tone, children }: { tone: AlertTone; children: ReactNode }) {
  const t = alertTones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm', t.box)}
    >
      <span aria-hidden className="mt-px font-black">
        {t.icon}
      </span>
      <span className="sr-only">{t.label}: </span>
      <div>{children}</div>
    </div>
  );
}

export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        size === 'sm' ? 'size-4' : 'size-8',
      )}
    />
  );
}

export function FullPageSpinner() {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center text-primary">
      <Spinner />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cx('rounded-2xl border border-border bg-surface p-5 sm:p-6', className)}>
      {children}
    </section>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx('animate-pulse rounded-lg bg-surface-raised', className)} />
  );
}
