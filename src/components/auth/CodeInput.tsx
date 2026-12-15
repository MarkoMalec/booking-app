"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type Ref,
} from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "~/components/ui/input-otp";

/**
 * The six-digit code field: numeric keypad, one-time-code autofill (iOS and
 * Android offer the code from Messages/Mail), paste with spaces or dashes, and
 * it submits by itself on the sixth digit.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
  inputRef,
  label = "Šesteroznamenkasti kod",
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  /** Only where the person just asked for this step, never on page load. */
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  label?: string;
}) {
  return (
    <InputOTP
      ref={inputRef}
      maxLength={6}
      value={value}
      onChange={onChange}
      onComplete={onComplete}
      disabled={disabled}
      autoFocus={autoFocus}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern={REGEXP_ONLY_DIGITS}
      pasteTransformer={(pasted) => pasted.replace(/\D/g, "")}
      aria-label={label}
      aria-invalid={invalid}
      containerClassName="justify-center"
    >
      {[0, 3].map((start, group) => (
        <div key={start} className="contents">
          {group > 0 && <InputOTPSeparator />}
          <InputOTPGroup>
            {[start, start + 1, start + 2].map((index) => (
              <InputOTPSlot key={index} index={index} aria-invalid={invalid} />
            ))}
          </InputOTPGroup>
        </div>
      ))}
    </InputOTP>
  );
}

/**
 * State for one code field: submits on the sixth digit; a failure clears the
 * field and puts the cursor back, so the next attempt is just typing again.
 * `submit` resolves to an error message, or nothing on success.
 */
export function useCodeEntry(
  submit: (code: string) => Promise<string | undefined>,
) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // The field is disabled while checking, so focus can only return after.
  useEffect(() => {
    if (!pending && error) inputRef.current?.focus();
  }, [pending, error]);

  const onComplete = (code: string) => {
    setError(undefined);
    startTransition(async () => {
      const failure = await submit(code);
      if (failure) {
        setError(failure);
        setValue("");
      }
    });
  };

  return {
    field: {
      value,
      onChange: setValue,
      onComplete,
      disabled: pending,
      invalid: !!error,
      inputRef,
    },
    pending,
    error,
    setError,
  };
}

/** Seconds left before a new e-mail code may be asked for. */
export function useCooldown(initial = 0) {
  const [seconds, setSeconds] = useState(initial);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((left) => left - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds] as const;
}
