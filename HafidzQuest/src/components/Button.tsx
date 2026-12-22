import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type ButtonVariant = 'primary' | 'secondary' | 'highlight' | 'accent' | 'danger' | 'tertiary';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-mint-surface text-on-mint-surface',
  highlight: 'bg-highlight text-on-highlight',
  accent: 'bg-accent text-on-accent',
  danger: 'bg-pink-surface text-on-pink-surface',
  tertiary: 'bg-surface text-on-surface border-dashed',
};

/** Kelas tombol pil: tinggi minimal 48 px, garis tinta, bayangan tumpuk, turun 2 px saat ditekan. */
export function buttonClasses(variant: ButtonVariant = 'primary', className = ''): string {
  return [
    'press ink-border ink-stack-shadow min-h-12 w-full rounded-full px-6 py-3',
    'font-label text-label-lg inline-flex items-center justify-center gap-2 text-center',
    'disabled:opacity-40 disabled:shadow-none',
    VARIANT_CLASSES[variant],
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: string;
  children: ReactNode;
  fullWidth?: boolean;
}

export function Button({ variant = 'primary', icon, children, className = '', fullWidth = true, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, `${fullWidth ? 'w-full' : 'w-auto'} ${className}`)}
      {...rest}
    >
      {icon ? (
        <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}

interface LinkButtonProps {
  to: string;
  variant?: ButtonVariant;
  icon?: string;
  children: ReactNode;
  className?: string;
  fullWidth?: boolean;
  state?: unknown;
}

export function LinkButton({ to, variant = 'primary', icon, children, className = '', fullWidth = true, state }: LinkButtonProps) {
  return (
    <Link to={to} state={state} className={buttonClasses(variant, `${fullWidth ? 'w-full' : 'w-auto'} ${className}`)}>
      {icon ? (
        <span className="material-symbols-outlined text-[22px] leading-none" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </Link>
  );
}
