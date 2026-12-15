import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'soft' | 'ghost' | 'dark';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  accent?: string;
  accentInk?: string;
  icon?: LucideIcon;
  full?: boolean;
  children: ReactNode;
}

const base =
  'relative inline-flex select-none items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold tracking-tight transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const sizes = 'min-h-[54px]';

export function Button({
  variant = 'primary',
  accent,
  accentInk,
  icon: Icon,
  full,
  className,
  children,
  style,
  ...rest
}: ButtonProps) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'text-white shadow-soft',
    soft: 'bg-white/70 text-[#4b2337] border border-[#5b2c45]/10',
    ghost: 'bg-transparent text-current hover:bg-black/5',
    dark: 'bg-[#3c2533] text-[#fff7ee]',
  };
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      className={cx(base, sizes, styles[variant], full && 'w-full', className)}
      style={
        {
          background:
            variant === 'primary'
              ? `linear-gradient(135deg, ${accent || '#c9506f'}, ${accent || '#c9506f'}dd)`
              : undefined,
          color: variant === 'primary' ? accentInk || '#fff' : undefined,
          ...style,
        } as any
      }
      {...(rest as HTMLMotionProps<'button'>)}
    >
      {Icon && <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />}
      {children}
    </motion.button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-11 w-11 items-center justify-center rounded-full border border-current/15 bg-white/40 backdrop-blur transition active:scale-95',
        className,
      )}
      {...rest}
    >
      <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

export function Card({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cx('rounded-[28px] border border-white/50 shadow-soft backdrop-blur-md', className)}
      style={style}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('text-[11px] font-semibold uppercase tracking-[0.18em] opacity-60', className)}>
      {children}
    </p>
  );
}

export function TextInput({
  label,
  hint,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-2 block text-sm font-semibold opacity-80">{label}</span>}
      <input
        className={cx(
          'w-full rounded-2xl border border-[#5b2c45]/15 bg-white/80 px-4 py-3.5 text-[16px] text-[#3c2533] shadow-inner outline-none transition placeholder:text-[#8d6a7a]/70 focus:border-[#a34566]/50 focus:ring-4 focus:ring-[#e7b3c4]/40',
          className,
        )}
        {...rest}
      />
      {hint && <span className="mt-1.5 block text-xs opacity-55">{hint}</span>}
    </label>
  );
}

export function TextArea({
  label,
  hint,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-2 block text-sm font-semibold opacity-80">{label}</span>}
      <textarea
        className={cx(
          'w-full resize-none rounded-2xl border border-[#5b2c45]/15 bg-white/80 px-4 py-3.5 text-[16px] leading-relaxed text-[#3c2533] shadow-inner outline-none transition placeholder:text-[#8d6a7a]/70 focus:border-[#a34566]/50 focus:ring-4 focus:ring-[#e7b3c4]/40',
          className,
        )}
        {...rest}
      />
      {hint && <span className="mt-1.5 block text-xs opacity-55">{hint}</span>}
    </label>
  );
}

export function Chip({
  active,
  onClick,
  children,
  accent = '#d94f74',
  className,
  ariaPressed,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  accent?: string;
  className?: string;
  ariaPressed?: boolean;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      aria-pressed={ariaPressed ?? active}
      className={cx(
        'min-h-[46px] rounded-full border px-4 text-sm font-semibold transition',
        active
          ? 'text-white shadow-soft'
          : 'border-[#5b2c45]/15 bg-white/60 text-[#5b2c45] hover:bg-white/80',
        className,
      )}
      style={active ? { background: accent, borderColor: accent } : undefined}
    >
      {children}
    </motion.button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  accent = '#c9506f',
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  accent?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-semibold leading-tight">{label}</p>
        {description && <p className="mt-1 text-sm leading-snug opacity-60">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative mt-0.5 h-8 w-[54px] shrink-0 rounded-full transition-colors"
        style={{ background: checked ? accent : 'rgba(91,44,69,0.18)' }}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="absolute top-1 h-6 w-6 rounded-full bg-white shadow"
          style={{ left: checked ? 26 : 4 }}
        />
      </button>
    </div>
  );
}

export function StepDots({
  count,
  index,
  onSelect,
  accent,
  labels,
  light,
}: {
  count: number;
  index: number;
  onSelect?: (i: number) => void;
  accent: string;
  labels: string[];
  light?: boolean;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5" role="tablist">
      {Array.from({ length: count }).map((_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={i === index}
          aria-label={labels[i]}
          onClick={() => onSelect?.(i)}
          className="flex h-9 min-w-[28px] items-center justify-center"
        >
          <motion.span
            animate={{ width: i === index ? 22 : 7 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            className="block h-[7px] rounded-full"
            style={{
              background: i === index ? accent : light ? 'rgba(255,255,255,0.35)' : 'rgba(91,44,69,0.22)',
            }}
          />
        </button>
      ))}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cx('h-px w-full bg-current opacity-10', className)} />;
}
