import { useId } from "react";
import { cx } from "../../lib/classNames";

interface TabOption<TValue extends string> {
  label: string;
  value: TValue;
}

interface TabsProps<TValue extends string> {
  label: string;
  name?: string;
  options: readonly TabOption<TValue>[];
  value: TValue;
  onChange: (value: TValue) => void;
}

export function Tabs<TValue extends string>({
  label,
  name,
  options,
  value,
  onChange,
}: TabsProps<TValue>) {
  const fallbackName = useId();
  const groupName = name ?? fallbackName;

  return (
    <div className="ui-tabs" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label className={cx("ui-tab", value === option.value && "active")} key={option.value}>
          <input
            type="radio"
            name={groupName}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
