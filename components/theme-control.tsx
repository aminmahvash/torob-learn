
"use client";

import { Laptop, Moon, Sun } from "lucide-react";
import { useEffect, useRef } from "react";
import { setPreference, usePreference } from "@/lib/client/preferences";

const key = "torob-learn-theme";
const modes = [
  { value: "system", label: "همانند دستگاه", Icon: Laptop },
  { value: "light", label: "روشن", Icon: Sun },
  { value: "dark", label: "تیره", Icon: Moon },
] as const;

export function ThemeControl() {
  const value = usePreference(key, "localStorage");
  const panel = useRef<HTMLDetailsElement>(null);
  const mode = modes.find((item) => item.value === value) ?? modes[0];
  const Icon = mode.Icon;

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (panel.current && event.target instanceof Node && !panel.current.contains(event.target)) panel.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  function choose(next: string) {
    setPreference(key, "localStorage", next);
    if (panel.current) {
      panel.current.open = false;
      panel.current.querySelector("summary")?.focus();
    }
  }

  useEffect(() => {
    if (value === "dark" || value === "light") document.documentElement.dataset.theme = value;
    else if (value === "system") document.documentElement.removeAttribute("data-theme");
  }, [value]);

  return (
    <details ref={panel} className="theme-control" onKeyDown={(event) => {
      if (event.key === "Escape" && panel.current?.open) {
        panel.current.open = false;
        panel.current.querySelector("summary")?.focus();
      }
    }}>
      <summary className="icon-button" aria-label={"پوستهٔ نمایش، " + mode.label} title="پوستهٔ نمایش"><Icon size={19} aria-hidden="true" /></summary>
      <div className="theme-options" role="group" aria-label="پوستهٔ نمایش">
        {modes.map(({ value, label, Icon }) => (
          <button key={value} type="button" aria-pressed={mode.value === value} onClick={() => choose(value)}>
            <Icon size={16} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
    </details>
  );
}
