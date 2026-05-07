import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cx("ui-textarea", className)} {...props} />
  ),
);

Textarea.displayName = "Textarea";
