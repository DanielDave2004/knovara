import { useId, useState, useEffect } from "react";
import { FieldError } from "./field-error";
export function PageNumber({
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value)),
    [error, setError] = useState("");
  const id = useId();
  useEffect(() => {
    setDraft(String(value));
    setError("");
  }, [value, max, disabled]);
  function commit() {
    const n = Number(draft);
    if (!/^\d+$/.test(draft) || !Number.isInteger(n) || n < 1 || n > max) {
      setError(`Enter a number from 1 to ${max}.`);
      return;
    }
    setError("");
    setDraft(String(n));
    onChange(n);
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <input
        aria-label={label}
        inputMode="numeric"
        type="text"
        value={disabled ? "" : draft}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? id : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          setError("");
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setDraft(String(value));
            setError("");
          }
        }}
        className="field w-16 text-center"
      />
      <FieldError id={id} message={error} />
    </span>
  );
}
