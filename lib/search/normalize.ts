const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

export function normalizePersian(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[يى]/gu, "ی")
    .replace(/ك/gu, "ک")
    .replace(/[۰-۹٠-٩]/gu, (digit) => {
      const persianIndex = persianDigits.indexOf(digit);
      return String(persianIndex >= 0 ? persianIndex : arabicDigits.indexOf(digit));
    })
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7-\u06e8\u06ea-\u06edـ]/gu, "")
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "")
    .replace(/[\s\u200c]+/gu, " ")
    .trim();
}

const technicalAliases = {
  python: ["پایتون", "پایتان"],
  javascript: ["جاوا اسکریپت", "جاوااسکریپت", "جاواسکریپت", "java script", "js"],
  typescript: ["تایپ اسکریپت", "تایپاسکریپت", "type script", "ts"],
  react: ["ری اکت", "ریاکت", "رکت"],
  django: ["جنگو", "دجانگو"],
  programming: ["برنامه نویسی", "برنامهنویسی"],
  frontend: ["فرانت اند", "فرانتاند", "front end"],
  backend: ["بک اند", "بکاند", "back end"],
  "web-development": ["توسعه وب", "web development"],
  "machine-learning": ["یادگیری ماشین", "یادگیری ماشینی", "machine learning", "ml"],
  "deep-learning": ["یادگیری عمیق", "deep learning"],
  "artificial-intelligence": ["هوش مصنوعی", "artificial intelligence", "ai"],
  "data-science": ["علم داده", "علوم داده", "data science"],
  html: ["اچ تی ام ال"],
  css: ["سی اس اس"],
  sql: ["اس کیو ال"],
  git: ["گیت"],
  pytorch: ["پای تورچ", "پایتورچ", "py torch"],
  numpy: ["نامپای", "نام پای"],
  pandas: ["پانداس"],
  covariance: ["کوواریانس", "کواریانس"],
  "covariance-matrix": ["ماتریس کوواریانس", "ماتریس کواریانس", "covariance matrix"],
  correlation: ["همبستگی", "کورلیشن"],
  matrix: ["ماتریس", "ماتریس ها", "matrices"],
  "linear-algebra": ["جبر خطی", "linear algebra"],
  "matrix-algebra": ["جبر ماتریسی", "matrix algebra"],
  oop: ["برنامه نویسی شی گرا", "شی گرایی", "object oriented programming"],
} satisfies Record<string, string[]>;

const aliases = new Map(
  Object.entries(technicalAliases).flatMap(([term, variants]) =>
    variants.map((variant) => [variant, term] as const),
  ),
);

export function tokenize(text: string): string[] {
  const words = normalizePersian(text).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const tokens: string[] = [];

  for (let index = 0; index < words.length; index += 1) {
    // Prefer the longest matching technical phrase, including spellings with a ZWNJ.
    let token = words[index];
    let lastWord = index;
    for (let end = Math.min(index + 4, words.length); end > index; end -= 1) {
      const alias = aliases.get(words.slice(index, end).join(" "));
      if (alias !== undefined) {
        token = alias;
        lastWord = end - 1;
        break;
      }
    }
    tokens.push(token);
    index = lastWord;
  }

  return tokens;
}
