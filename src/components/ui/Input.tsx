import { forwardRef, type InputHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cx("ui-input", className)} {...props} />
  ),
);

Input.displayName = "Input";
