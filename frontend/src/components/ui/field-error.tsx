import { AlertCircle } from "lucide-react";
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <span
      id={id}
      role="alert"
      className="flex items-start gap-1 text-xs font-normal text-destructive"
    >
      <AlertCircle size={14} className="mt-px shrink-0" />
      {message}
    </span>
  ) : null;
}
export function focusInvalid(form: HTMLFormElement, name: string) {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLElement) field.focus();
}
