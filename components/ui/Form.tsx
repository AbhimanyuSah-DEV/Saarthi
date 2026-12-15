"use client";
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const CONTROL = "w-full min-h-[var(--tap)] rounded-xl border border-[#cfc9c0] bg-white px-4 text-base text-ink placeholder:text-[#8a948e] focus:border-brand disabled:bg-[#f6f3ee] aria-[invalid=true]:border-danger";

interface FieldProps { label: ReactNode; help?: ReactNode; error?: string | null; required?: boolean; optionalText?: string; children: (a: { id: string; describedBy?: string; invalid: boolean }) => ReactNode; className?: string }
/** Label + help + error wiring (aria-describedby / aria-invalid). Errors say the fix and keep the data. */
export function Field({ label, help, error, required, optionalText, children, className }: FieldProps) {
  const id = useId();
  const helpId = help ? `${id}-help` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [helpId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}{required && <span className="text-danger" aria-hidden> *</span>}
        {!required && optionalText && <span className="ml-1 font-normal text-muted">({optionalText})</span>}
      </label>
      {children({ id, describedBy, invalid: !!error })}
      {help && <p id={helpId} className="text-sm text-muted">{help}</p>}
      {error && <p id={errId} className="text-sm font-medium text-danger" role="alert">{error}</p>}
    </div>
  );
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cn(CONTROL, className)} />; }
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...p} className={cn(CONTROL, "min-h-28 py-3", className)} />; }
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...p} className={cn(CONTROL, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2359665F%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10", className)}>{children}</select>; }

export function Checkbox({ label, checked, onChange, disabled, id: idProp, className }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; id?: string; className?: string }) {
  const gen = useId(); const id = idProp ?? gen;
  return (
    <label htmlFor={id} className={cn("flex min-h-[var(--tap)] cursor-pointer items-start gap-3 py-1.5", disabled && "opacity-60", className)}>
      <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 border-[#9aa39d] bg-white peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-info">
        {checked && <Check className="size-4 text-white" strokeWidth={3} />}
      </span>
      <span className="text-base leading-snug">{label}</span>
    </label>
  );
}

export interface ChoiceOption<T extends string> { value: T; label: ReactNode; hint?: ReactNode; icon?: ReactNode }
/** Large selectable cards (Reference A: Yes / No / Self-employed). Radio semantics, one tap. */
export function RadioCards<T extends string>({ name, value, onChange, options, columns = 3, legend }: { name: string; value: T | null | undefined; onChange: (v: T) => void; options: ChoiceOption<T>[]; columns?: 1 | 2 | 3 | 4; legend: string }) {
  const cols = { 1: "grid-cols-1", 2: "grid-cols-1 xs:grid-cols-2", 3: "grid-cols-1 sm:grid-cols-3", 4: "grid-cols-2 md:grid-cols-4" }[columns];
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className={cn("grid gap-3", cols)} role="radiogroup" aria-label={legend}>
        {options.map((o) => {
          const sel = value === o.value;
          return (
            <label key={o.value} className={cn("relative flex min-h-[var(--tap)] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 bg-white px-4 py-4 text-center transition-colors", sel ? "border-brand bg-peach" : "border-line hover:border-[#d9c7b8]", "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info")}>
              <input type="radio" name={name} value={o.value} checked={sel} onChange={() => onChange(o.value)} className="sr-only" />
              {o.icon && <span className={cn("text-brand", sel && "text-brand-strong")} aria-hidden>{o.icon}</span>}
              <span className="font-semibold">{o.label}</span>
              {o.hint && <span className="text-sm text-muted">{o.hint}</span>}
              {sel && <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-brand text-white" aria-hidden><Check className="size-3.5" strokeWidth={3} /></span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
