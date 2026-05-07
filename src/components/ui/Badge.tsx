import { type HTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

type BadgeVariant = "default" | "success" | "warning" | "destructive" | "muted";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return <span className={cx("ui-badge", `ui-badge-${variant}`, className)} {...props} />;
}
