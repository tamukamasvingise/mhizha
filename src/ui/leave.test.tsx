// The guard the shell asks before it takes the User away from the screen on
// top: the phone's back button, and a tapped reminder, which opens somewhere
// else instead of going back.
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { TextField } from "./fields";
import { LeaveGuard, useAskBeforeLeaving, type BackGuard } from "./leave";

function Form({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState("Tendai");
  const leave = useAskBeforeLeaving(name, onBack);
  return (
    <>
      <TextField label="Name" value={name} onChange={setName} />
      {leave.view}
    </>
  );
}

async function draw() {
  const guard: BackGuard = { current: null };
  const went: string[] = [];
  await render(
    <LeaveGuard.Provider value={guard}>
      <Form onBack={() => went.push("back")} />
    </LeaveGuard.Provider>,
  );
  return { guard, went };
}

describe("leaving for a tapped reminder", () => {
  it("goes at once from an unchanged form", async () => {
    const { guard, went } = await draw();
    await act(() => void guard.current!(() => went.push("reminder")));
    expect(went).toEqual(["reminder"]);
  });

  it("asks first on a changed form; Discard changes goes to the reminder, not back", async () => {
    const { guard, went } = await draw();
    await fireEvent.changeText(screen.getByLabelText("Name"), "Tendai Moyo");
    await act(() => void guard.current!(() => went.push("reminder")));
    expect(went).toEqual([]);
    expect(screen.getByText("Discard your changes?")).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Discard changes" }),
    );
    expect(went).toEqual(["reminder"]);
  });

  it("Keep editing stays on the form", async () => {
    const { guard, went } = await draw();
    await fireEvent.changeText(screen.getByLabelText("Name"), "Tendai Moyo");
    await act(() => void guard.current!(() => went.push("reminder")));
    await fireEvent.press(screen.getByRole("button", { name: "Keep editing" }));
    expect(went).toEqual([]);
    expect(screen.getByLabelText("Name").props.value).toBe("Tendai Moyo");
  });
});
