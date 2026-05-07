import { type HTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

type AlertVariant = "info" | "success" | "warning" | "error";

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export function Alert({ className, variant = "info", ...props }: AlertProps) {
  return (
    <div
      className={cx("ui-alert", `ui-alert-${variant}`, className)}
      role={variant === "error" ? "alert" : "status"}
      {...props}
    />
  );
}
