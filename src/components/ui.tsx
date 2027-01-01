'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react';
import { play } from '@/lib/sound';
import { muted, useStore } from '@/lib/store';

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

export function Title({ children, as: Tag = 'h1', className = 'text-[clamp(34px,9vw,52px)]' }: { children: string; as?: 'h1' | 'h2' | 'p'; className?: string }) {
  return (
    <Tag className={cx('font-pixel leading-[1.08] font-bold tracking-wide break-words uppercase', className)}>
      <span className="lettering" data-text={children}>{children}</span>
    </Tag>
  );
}

const TONES = {
  stone: 'bg-stone [--hi:var(--color-stone-lit)] [--lo:var(--color-stone-low)]',
  red: 'bg-red [--hi:var(--color-red-lit)] [--lo:var(--color-red-low)]',
  orange: 'bg-orange [--hi:var(--color-orange-lit)] [--lo:var(--color-orange-low)]',
};
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof TONES };
export const buttonClass = (tone: keyof typeof TONES = 'stone', className?: string) =>
  cx('bevel font-pixel ink-shadow inline-flex min-h-12 flex-none items-center justify-center border-2 border-edge px-4 pt-2 pb-3 text-lg/5 font-semibold text-white enabled:hover:brightness-110 enabled:active:translate-y-0.5 disabled:bg-[#3a3937] disabled:text-[#a8a39d] disabled:shadow-none disabled:text-shadow-none', TONES[tone], className);
export function Button({ tone, className, onClick, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(tone, className)} onClick={(e) => { play('click'); onClick?.(e); }} {...rest} />;
}
/** Smaller button for the top bar. */
export const BarButton = (props: ButtonProps) => <Button className="min-h-11! px-3! text-base/4!" {...props} />;
/** Asks for a second tap before doing something you can't undo. */
export function ConfirmButton({ children, sure, onConfirm, className, tone }: { children: ReactNode; sure: string; onConfirm: () => void; className?: string; tone?: keyof typeof TONES }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return <Button tone={armed ? 'red' : tone} className={className} onClick={() => { if (armed) onConfirm(); setArmed(!armed); }}><span aria-live="polite">{armed ? sure : children}</span></Button>;
}
export const TextButton = ({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" className={cx('min-h-11 justify-self-center px-3 text-dim underline underline-offset-4 hover:text-white', className)} {...rest} />
);
export const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className="grid size-11 flex-none place-items-center text-dim hover:text-white">
    <svg viewBox="0 0 7 7" className="size-3.5" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="M0 0h1v1H0zM1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM6 0h1v1H6zM5 1h1v1H5zM4 2h1v1H4zM2 4h1v1H2zM1 5h1v1H1zM0 6h1v1H0z" /></svg>
  </button>
);

export const Input = ({ className, ...rest }: ComponentProps<'input'>) => (
  <input className={cx('min-h-12 w-full min-w-0 border-2 border-edge bg-well px-3 text-[17px] shadow-[0_2px_var(--color-lit)]', className)} {...rest} />
);

export function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx('border-2 border-edge bg-coal shadow-[inset_0_2px_var(--color-lit)] outline-2 outline-[#2b3c68]', className)}>
      <h2 className="font-pixel border-b-2 border-edge bg-[#2e2f33] px-4 pt-3.5 pb-3 text-[21px]/none font-bold uppercase shadow-[inset_0_2px_var(--color-lit)]">{title}</h2>
      {children}
    </section>
  );
}
export const Plaque = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cx('notch bevel bg-blue [--hi:var(--color-blue-lit)] [--lo:var(--color-blue-low)]', className)}>{children}</div>
);
export const Sub = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={cx('font-pixel ink-shadow text-xl/6 font-semibold text-white uppercase', className)}>{children}</p>
);
export const Hint = ({ children }: { children: ReactNode }) => <span className="block text-sm/5 text-dim">{children}</span>;
export const Name = ({ children, className }: { children: ReactNode; className?: string }) => <b className={cx('font-pixel text-lg/6 font-semibold', className)}>{children}</b>;

const rowClass = 'flex items-center justify-between gap-x-4 gap-y-2.5 border-b-2 border-black/30 px-4 py-3 last:border-0';
export function Row({ label, hint, children, stack }: { label: string; hint?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={cx(rowClass, stack ? 'flex-col !items-stretch' : 'max-[480px]:flex-col max-[480px]:items-stretch')}>
      <div className="flex-1"><Name>{label}</Name>{hint && <Hint>{hint}</Hint>}</div>
      {children}
    </div>
  );
}
export function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={rowClass}>
      <span className="flex-1"><Name>{label}</Name>{hint && <Hint>{hint}</Hint>}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={value} onChange={(e) => { play('click'); onChange(e.target.checked); }} />
      <span aria-hidden="true" className="flex h-8 w-16 flex-none border-2 border-edge bg-well p-0 peer-checked:justify-end peer-checked:bg-[#dd8848] peer-focus-visible:outline-3 peer-focus-visible:outline-gold">
        <i className="bevel w-1/2 bg-[#d5d1cc] [--hi:#fff] [--lo:#98938d]" />
      </span>
    </label>
  );
}
type Options<T> = readonly (readonly [T, string])[];
export function Stepper<const T extends string | number>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T; options: Options<NoInfer<T>>; onChange: (v: T) => void }) {
  const at = options.findIndex(([v]) => v === value);
  const step = (d: number) => { play('click'); onChange(options[(at + d + options.length) % options.length]![0]); };
  const arrow = 'bevel grid size-11 flex-none place-items-center border-2 border-edge bg-stone [--hi:var(--color-stone-lit)] [--lo:var(--color-stone-low)] active:brightness-90';
  return (
    <Row label={label} hint={hint}>
      <div role="group" aria-label={label} className="flex flex-none min-[481px]:w-[220px]">
        <button type="button" aria-label="Previous" className={arrow} onClick={() => step(-1)}><i className="h-4 w-2.5 bg-white [clip-path:polygon(100%_0,100%_100%,0_50%)]" /></button>
        <output className="font-pixel grid flex-1 place-items-center border-y-2 border-edge bg-well text-center text-[17px]/5 font-semibold">{options[at]![1]}</output>
        <button type="button" aria-label="Next" className={arrow} onClick={() => step(1)}><i className="h-4 w-2.5 bg-white [clip-path:polygon(0_0,100%_50%,0_100%)]" /></button>
      </div>
    </Row>
  );
}
export function Segments<T extends string | number>({ label, value, options, onChange, tint }: { label: string; value: T; options: Options<T>; onChange: (v: T) => void; tint?: (v: T) => string }) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => { play('click'); onChange(v); }}
          className={cx('font-pixel -ml-0.5 min-h-12 flex-auto border-2 border-edge px-2 pb-1 text-[17px]/5 font-semibold first:ml-0',
            v === value ? cx('bevel ink-shadow text-white [--hi:rgb(255_255_255/.35)] [--lo:rgb(0_0_0/.35)]', tint?.(v) ?? 'bg-orange') : 'bg-well text-dim hover:text-white')}>{text}</button>
      ))}
    </div>
  );
}

/** Pixel head in the player's colour. */
export const Face = ({ color, off }: { color: string; off?: boolean }) => (
  <svg viewBox="0 0 10 10" className={cx('size-8 flex-none', off && 'brightness-60 grayscale')} shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#08080a" d="M0 0h10v10H0z" /><path fill={color} d="M1 1h8v8H1z" /><path fill="#0003" d="M1 8h8v1H1z" /><path fill="#fff5" d="M1 1h8v1H1z" />
    <path fill="#131325" d="M3 3h1v2H3zM6 3h1v2H6zM2 6h1v1H2zM7 6h1v1H7zM3 7h4v1H3z" />
  </svg>
);

export function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-auto w-[min(460px,calc(100%-32px))] bg-transparent text-text backdrop:bg-black/75">
      <div className="grid gap-4 border-3 border-blue bg-coal p-5 pt-6">{children}</div>
    </dialog>
  );
}
export function AdultGate({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <Dialog label="Age check" onClose={onNo}>
      <Title as="h2" className="text-4xl">18 or older?</Title>
      <p>Spicy cards talk about dating, kissing and sex. Only turn them on if <b>everyone playing is an adult</b> and wants them.</p>
      <p>Skipping a spicy card is always free. Anyone named on a card can veto it, no reason needed.</p>
      <div className="flex flex-wrap gap-2.5 *:flex-[1_1_160px]"><Button onClick={onNo}>Keep it clean</Button><Button tone="orange" onClick={onYes}>We&apos;re all 18+</Button></div>
    </Dialog>
  );
}

export function useToast() {
  const [note, setNote] = useState<{ text: string; id: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(timer);
  }, [note]);
  const view = (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-10 grid justify-items-center">
      {note && <span key={note.id} className="max-w-md border-2 border-[#ffb02e] bg-[#131325] px-4 py-2.5">{note.text}</span>}
    </div>
  );
  return [view, (text: string) => { if (text) setNote({ text, id: Date.now() }); }] as const;
}

export function Bar({ code, lost, children }: { code?: string; lost?: boolean; children?: ReactNode }) {
  const quiet = useStore(muted);
  return (
    <header className="flex items-center gap-2.5 pt-[calc(10px+env(safe-area-inset-top))]">
      <Link href="/" className="font-pixel flex min-h-11 items-center gap-2.5 text-xl/none font-bold whitespace-nowrap">
        <svg viewBox="0 2 16 12" className="h-7 w-9" shapeRendering="crispEdges" aria-hidden="true"><path fill="#3b62b8" d="M1 3h7v10H1z" /><path fill="#7fa0e6" d="M1 3h7v1H1z" /><path fill="#b92d33" d="M9 3h6v10H9z" /><path fill="#f07a6c" d="M9 3h6v1H9z" /><path fill="#ffd95e" d="M3 5h3v1H3zM5 6h1v2H5zM4 8h1v1H4zM4 10h1v1H4zM11 5h2v4h-2zM11 10h2v1h-2z" /></svg>
        <span className={code ? 'max-sm:sr-only' : ''}>Party Cards</span>
      </Link>
      {code && <span className="font-pixel bg-blue px-2.5 pt-1.5 pb-2 text-xl/none font-bold tracking-widest">{code}</span>}
      {lost && <span role="status" className="text-sm/4 text-[#ffb02e]">Reconnecting...</span>}
      <span className="flex-1" />
      {children}
      <Button className="size-11 min-h-11! p-0! pb-1!" aria-label="Sound" aria-pressed={!quiet} onClick={() => muted.set(!quiet)}>
        <svg viewBox="0 0 12 10" className="w-6" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
          <path d="M0 3h2v4H0zM2 2h1v6H2zM3 1h1v8H3zM4 0h1v10H4z" />
          {quiet ? <path d="M7 3h1v1H7zM8 4h1v1H8zM9 5h1v1H9zM10 6h1v1h-1zM10 3h1v1h-1zM9 4h1v1H9zM8 5h1v1H8zM7 6h1v1H7z" /> : <path d="M7 3h1v4H7zM9 1h1v1H9zM10 2h1v6h-1zM9 8h1v1H9z" />}
        </svg>
      </Button>
    </header>
  );
}
export const Page = ({ children, narrow }: { children: ReactNode; narrow?: boolean }) => (
  <main className={cx('mx-auto grid grid-cols-[minmax(0,1fr)] px-4 pb-[calc(32px+env(safe-area-inset-bottom))]', narrow ? 'max-w-[720px] gap-4' : 'max-w-[1080px] gap-5')}>{children}</main>
);
export const Footer = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-0 z-5 flex items-center gap-3 border-t-2 border-edge bg-[#2e2f33] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[inset_0_2px_var(--color-lit)] max-lg:-mx-4">{children}</div>
);
