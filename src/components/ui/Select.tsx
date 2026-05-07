import { forwardRef, type SelectHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cx("ui-select", className)} {...props} />
  ),
);

Select.displayName = "Select";
