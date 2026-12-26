import { useId, useState } from 'react';
import { formatBRL, parseBRL } from '../domain/cash';

interface ChoiceProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Botões lado a lado em que só um fica escolhido. */
export function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="choice-option"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface MoneyFieldProps {
  label: string;
  cents: number;
  onChange: (cents: number) => void;
}

export function MoneyField({ label, cents, onChange }: MoneyFieldProps) {
  const id = useId();
  const [text, setText] = useState(cents === 0 ? '' : formatBRL(cents).replace(/[^\d.,]/g, ''));
  const invalid = parseBRL(text) === null;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="money">
        <span aria-hidden="true">R$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={text}
          aria-invalid={invalid}
          onChange={(event) => {
            setText(event.target.value);
            const next = parseBRL(event.target.value);
            if (next !== null) onChange(next);
          }}
        />
      </div>
      {invalid && <p className="field-error">Use um valor como 5 ou 5,50.</p>}
    </div>
  );
}

interface CountFieldProps {
  label: string;
  value: number;
  min?: number;
  onChange: (value: number) => void;
}

export function CountField({ label, value, min = 0, onChange }: CountFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button
          type="button"
          aria-label={`Diminuir ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value === 0 ? '' : value}
          placeholder="0"
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '').slice(0, 5);
            onChange(Math.max(min, Number(digits)));
          }}
        />
        <button
          type="button"
          aria-label={`Aumentar ${label.toLowerCase()}`}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}
