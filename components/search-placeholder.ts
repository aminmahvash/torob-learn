
"use client";

import { useEffect, type RefObject } from "react";

const examples = [
  "آموزش جامع پایتون",
  "جادی",
  "آموزش حسابداری",
  "جبر خطی",
  "یادگیری ماشین",
  "آموزش زبان انگلیسی",
  "دوره‌های رایگان برنامه‌نویسی",
  "فیزیک ۲ دانشگاهی",
].map((example) => Array.from(example));

export const homeSearchPlaceholder = "نام مهارت، درس یا دوره";

export function useSearchPlaceholder(inputRef: RefObject<HTMLInputElement | null>, enabled: boolean) {
  useEffect(() => {
    const input = inputRef.current;
    if (!enabled || !input) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let example = 0;
    let letters = 0;
    let clearing = false;
    const canAnimate = () => !motion.matches && !input.matches(":focus") && input.value === "";

    function tick() {
      if (!input || !canAnimate()) return;
      if (clearing) {
        clearing = false;
        example = (example + 1) % examples.length;
        letters = 0;
        input.placeholder = "";
      } else {
        letters += 1;
        input.placeholder = examples[example].slice(0, letters).join("");
        clearing = letters === examples[example].length;
      }
      timer = window.setTimeout(tick, clearing ? 1550 : letters === 0 ? 300 : 80);
    }

    function restart() {
      window.clearTimeout(timer);
      if (!input) return;
      letters = 0;
      clearing = false;
      input.placeholder = homeSearchPlaceholder;
      if (canAnimate()) timer = window.setTimeout(tick, 550);
    }

    input.addEventListener("focus", restart);
    input.addEventListener("blur", restart);
    input.addEventListener("input", restart);
    motion.addEventListener("change", restart);
    restart();
    return () => {
      window.clearTimeout(timer);
      input.removeEventListener("focus", restart);
      input.removeEventListener("blur", restart);
      input.removeEventListener("input", restart);
      motion.removeEventListener("change", restart);
      input.placeholder = homeSearchPlaceholder;
    };
  }, [enabled, inputRef]);
}
