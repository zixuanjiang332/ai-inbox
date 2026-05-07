import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Tabs } from "../components/ui";

const options = [
  { label: "First", value: "first" },
  { label: "Second", value: "second" },
] as const;

function SameLabelTabs() {
  const [firstValue, setFirstValue] = useState<(typeof options)[number]["value"]>("first");
  const [secondValue, setSecondValue] = useState<(typeof options)[number]["value"]>("second");

  return (
    <>
      <Tabs
        label="Mode"
        options={options}
        value={firstValue}
        onChange={setFirstValue}
      />
      <Tabs
        label="Mode"
        options={options}
        value={secondValue}
        onChange={setSecondValue}
      />
    </>
  );
}

describe("Tabs", () => {
  it("keeps same-label tab groups independent", async () => {
    render(<SameLabelTabs />);

    const [firstGroup, secondGroup] = screen.getAllByRole("radiogroup", { name: "Mode" });

    await userEvent.click(within(firstGroup).getByRole("radio", { name: "Second" }));

    expect(within(firstGroup).getByRole("radio", { name: "Second" })).toBeChecked();
    expect(within(secondGroup).getByRole("radio", { name: "Second" })).toBeChecked();
  });
});
