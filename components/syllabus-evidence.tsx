
import type { ConceptCoverage } from "@/lib/search/concepts";

export function SyllabusEvidence({ evidence, sample = false }: { evidence: ConceptCoverage; sample?: boolean }) {
  if (!evidence.covered.length && !evidence.missing.length) return null;
  return <dl className="syllabus-evidence">
    <dt>{sample ? "پوشش در سرفصل نمونه" : "پوشش سرفصل ثبت‌شده"}</dt>
    <dd>{evidence.covered.length
      ? (evidence.missing.length ? "جزئی · " : "کامل · ") + evidence.covered.join("، ")
      : "شاهدی ثبت نشده است"}</dd>
    {evidence.related.length > 0 && <><dt>موضوع‌های مرتبط</dt><dd>{evidence.related.join("، ")}</dd></>}
    {evidence.inferred.length > 0 && <><dt>ارتباط از عنوان یا توضیحات و پیش‌نیاز</dt><dd>{evidence.inferred.join("، ")}</dd></>}
    {evidence.missing.length > 0 && <><dt>پوشش تأیید نشده</dt><dd>{evidence.missing.join("، ")}</dd></>}
  </dl>;
}
