import { Input, type InputProps } from "@nextui-org/react";
import { parseMoneyInput, sanitizeMoneyInput } from "../../lib/money";

interface MoneyInputProps
  extends Omit<
    InputProps,
    "value" | "onChange" | "onValueChange" | "type" | "inputMode"
  > {
  /** Formatted display value, e.g. "15.000". */
  value: string;
  /** Receives the formatted value and the parsed integer rupiah amount. */
  onValueChange: (formatted: string, amount: number) => void;
}

/**
 * Rupiah input with Indonesian dot thousand separators while typing.
 * Keeps the caret anchored to the same digit so inserting separators
 * does not make editing jump around.
 */
export function MoneyInput({
  value,
  onValueChange,
  ...props
}: MoneyInputProps) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(e) => {
        const input = e.target;
        const caret = input.selectionStart ?? input.value.length;
        const digitsBeforeCaret = input.value
          .slice(0, caret)
          .replace(/\D/g, "").length;
        const formatted = sanitizeMoneyInput(input.value);
        onValueChange(formatted, parseMoneyInput(formatted));

        requestAnimationFrame(() => {
          if (document.activeElement !== input) return;
          let seen = 0;
          let pos = formatted.length;
          for (let i = 0; i < formatted.length; i++) {
            if (/\d/.test(formatted[i])) {
              seen++;
              if (seen === digitsBeforeCaret) {
                pos = i + 1;
                break;
              }
            }
          }
          if (digitsBeforeCaret === 0) pos = 0;
          try {
            input.setSelectionRange(pos, pos);
          } catch {
            // Some mobile browsers reject selection APIs on certain inputs.
          }
        });
      }}
    />
  );
}
