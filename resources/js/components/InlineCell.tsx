"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Loader2, Pencil } from "lucide-react";

export type InlineOption = { value: string; label: string };

/**
 * A table cell that turns into an input (or select) on click.
 *
 * - Enter or blur saves the value through `onSave`.
 * - Escape cancels and restores the previous value.
 * - A small spinner shows while the request is in flight and a check mark
 *   confirms the save, without re-rendering the table.
 */
export function InlineCell({
  value,
  display,
  options,
  onSave,
  type = "text",
  disabled = false,
  ariaLabel,
  placeholder,
  maxLength = 160,
  className = "",
}: {
  value: string;
  display?: ReactNode;
  options?: InlineOption[];
  onSave: (value: string) => Promise<unknown>;
  type?: "text" | "tel" | "email";
  disabled?: boolean;
  ariaLabel: string;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(false);
  const finishedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);
  const flashTimeout = useRef<number | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (!editing) return;
    const node = inputRef.current;
    if (!node) return;
    node.focus();
    if (node instanceof HTMLInputElement) node.select();
  }, [editing]);

  useEffect(() => () => {
    if (flashTimeout.current) window.clearTimeout(flashTimeout.current);
  }, []);

  const begin = () => {
    if (disabled || saving) return;
    finishedRef.current = false;
    setDraft(value);
    setEditing(true);
  };

  const cancel = () => {
    finishedRef.current = true;
    setEditing(false);
    setDraft(value);
  };

  const commit = async (next?: string) => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    const proposed = (next ?? draft).trim();
    setEditing(false);
    setDraft(value);

    if (!proposed || proposed === value) return;

    setSaving(true);
    try {
      await onSave(proposed);
      setFlash(true);
      if (flashTimeout.current) window.clearTimeout(flashTimeout.current);
      flashTimeout.current = window.setTimeout(() => setFlash(false), 1600);
    } catch {
      // The parent surfaces an error toast; just fall back to the saved value.
      setDraft(value);
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      void commit();
    }
  };

  const hint = disabled ? "You do not have permission to edit this value" : `Click to edit ${ariaLabel}`;

  return (
    <div className={`inline-cell ${className}`.trim()}>
      {editing ? (
        options ? (
          <select
            ref={(node) => { inputRef.current = node; }}
            className="inline-cell-input"
            value={draft}
            aria-label={`Edit ${ariaLabel}`}
            onKeyDown={onKeyDown}
            onChange={(event) => { setDraft(event.target.value); void commit(event.target.value); }}
            onBlur={() => void commit()}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : (
          <input
            ref={(node) => { inputRef.current = node; }}
            className="inline-cell-input"
            type={type}
            value={draft}
            maxLength={maxLength}
            placeholder={placeholder}
            aria-label={`Edit ${ariaLabel}`}
            onKeyDown={onKeyDown}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => void commit()}
          />
        )
      ) : (
        <button
          type="button"
          className={`inline-cell-display ${saving ? "is-saving" : ""} ${flash ? "is-flash" : ""} ${disabled ? "is-readonly" : ""}`}
          onClick={begin}
          disabled={disabled || saving}
          title={hint}
          aria-label={hint}
        >
          <span className="inline-cell-value">{display ?? value}</span>
          {saving ? (
            <Loader2 size={11} className="inline-cell-spinner" />
          ) : flash ? (
            <Check size={11} className="inline-cell-check" />
          ) : !disabled ? (
            <Pencil size={10} className="inline-cell-pencil" />
          ) : null}
        </button>
      )}
    </div>
  );
}
