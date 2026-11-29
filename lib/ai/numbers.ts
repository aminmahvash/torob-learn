const smallNumbers = {
  صفر: 0, یک: 1, یه: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9,
  ده: 10, یازده: 11, دوازده: 12, سیزده: 13, چهارده: 14, پانزده: 15, شانزده: 16, هفده: 17,
  هجده: 18, نوزده: 19, بیست: 20, سی: 30, چهل: 40, پنجاه: 50, شصت: 60, هفتاد: 70,
  هشتاد: 80, نود: 90, صد: 100, یکصد: 100, دویست: 200, سیصد: 300, چهارصد: 400, پانصد: 500,
  ششصد: 600, هفتصد: 700, هشتصد: 800, نهصد: 900, نیم: 0.5,
};
const scales = { هزار: 1000, میلیون: 1000000, میلیارد: 1000000000 };
const small = new Map(Object.entries(smallNumbers));
const scale = new Map(Object.entries(scales));
const digits = "(?:\\d{1,3}(?:[٬,]\\d{3})+|\\d+)(?:[٫.]\\d+)?";
const atom = [digits, ...small.keys(), ...scale.keys()].join("|");
export const quantity = "(?:" + atom + ")(?: (?:و )?(?:" + atom + ")){0,8}";

export function readQuantity(value: string): number | null {
  let total = 0;
  let group = 0;
  let previousSmall = Infinity;
  let previousScale = Infinity;
  let hasGroup = false;
  for (const word of value.split(" ")) {
    if (word === "و") continue;
    const factor = scale.get(word);
    if (factor !== undefined) {
      if (factor >= previousScale) return null;
      total += (hasGroup ? group : 1) * factor;
      previousScale = factor;
      group = 0;
      hasGroup = false;
      previousSmall = Infinity;
      continue;
    }
    const number = small.get(word) ?? Number(word.replace(/[٬,]/gu, "").replace("٫", "."));
    if (!Number.isFinite(number) || number >= previousSmall) return null;
    group += number;
    hasGroup = true;
    previousSmall = number;
  }
  const parsed = total + group;
  return parsed <= Number.MAX_SAFE_INTEGER ? parsed : null;
}

export const lower = "بیشتر از|بیش از|بالای|بالاتر از|حداقل|دست کم|از|more than|over|at least";
export const upper = "کمتر از|کم تر از|زیر|پایین تر از|حداکثر|نهایتا|تا|under|less than|at most|up to";
export const strictLower = /^(?:بیشتر از|بیش از|بالای|بالاتر از|more than|over)$/u;
export const strictUpper = /^(?:کمتر از|کم تر از|زیر|پایین تر از|under|less than)$/u;
