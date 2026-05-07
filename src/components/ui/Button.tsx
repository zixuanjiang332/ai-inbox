import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../lib/classNames";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "sm" | "md" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", icon, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cx("ui-button", `ui-button-${variant}`, `ui-button-${size}`, className)}
      {...props}
    >
      {icon ? <span className="ui-button-icon">{icon}</span> : null}
      {children ? <span>{children}</span> : null}
    </button>
  ),
);

Button.displayName = "Button";
