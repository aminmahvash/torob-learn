import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { categoryById, providerById, topicById } from "../discovery/registry.ts";
import schema from "../../data/schema.json" with { type: "json" };

export interface Course {
  id: string;
  title: string;
  provider: string;
  source_url: string;
  content_type: "course" | "playlist" | "bootcamp" | "workshop";
  price_toman: number | null;
  collected_at: string;
  description: string | null;
  instructor: string | null;
  image_url: string | null;
  original_price_toman: number | null;
  duration_minutes: number | null;
  level: "beginner" | "intermediate" | "advanced" | "all_levels" | null;
  category: string | null;
  category_id: string | null;
  topic_ids: string[] | null;
  provider_id: string | null;
  online_format: "recorded" | "live" | "mixed" | null;
  province: string | null;
  city: string | null;
  topics: string[] | null;
  syllabus: string[] | null;
  prerequisites: string[] | null;
  has_certificate: boolean | null;
  project_based: boolean | null;
  delivery_mode: "online" | "onsite" | "hybrid" | null;
  language: string | null;
  rating: number | null;
  rating_scale: number | null;
  rating_count: number | null;
  student_count: number | null;
  content_updated_at: string | null;
  collection_method: "manual" | "api" | "permitted_scraping" | "provider_feed" | null;
}

type RequiredCourseFields =
  "id" | "title" | "provider" | "source_url" | "content_type" | "price_toman" | "collected_at";

type OptionalCourseFields = Omit<Course, RequiredCourseFields>;
type CourseRecord = Pick<Course, RequiredCourseFields> & Partial<OptionalCourseFields>;

const optionalDefaults: OptionalCourseFields = {
  description: null,
  instructor: null,
  image_url: null,
  original_price_toman: null,
  duration_minutes: null,
  level: null,
  category: null,
  category_id: null,
  topic_ids: null,
  provider_id: null,
  online_format: null,
  province: null,
  city: null,
  topics: null,
  syllabus: null,
  prerequisites: null,
  has_certificate: null,
  project_based: null,
  delivery_mode: null,
  language: null,
  rating: null,
  rating_scale: null,
  rating_count: null,
  student_count: null,
  content_updated_at: null,
  collection_method: null,
};

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const matchesSchema = ajv.compile<CourseRecord[]>(schema);

export function validateCourses(data: unknown): Course[] {
  if (!matchesSchema(data)) {
    throw new Error(
      `Invalid course dataset: ${ajv.errorsText(matchesSchema.errors, { dataVar: "courses" })}`,
    );
  }

  const ids = new Set<string>();
  return data.map((record, index) => {
    if (ids.has(record.id)) {
      throw new Error(`Duplicate course ID at courses/${index}/id: ${JSON.stringify(record.id)}`);
    }
    ids.add(record.id);

    for (const field of ["id", "title", "provider"] as const) {
      if (!record[field].trim()) {
        throw new Error(`courses/${index}/${field} must contain text`);
      }
    }

    for (const field of ["source_url", "image_url"] as const) {
      const value = record[field];
      if (value == null) continue;
      const url = URL.parse(value);
      if (!url?.hostname || url.username || url.password || !/^https?:\/\/[^/?#\\]/u.test(value)) {
        throw new Error(`courses/${index}/${field} must be an absolute HTTP(S) URL without credentials`);
      }
    }

    if (!Number.isFinite(Date.parse(record.collected_at))) {
      throw new Error(`courses/${index}/collected_at must be a supported date-time`);
    }

    if (record.provider_id && !providerById.has(record.provider_id)) {
      throw new Error("Unknown provider ID at courses/" + index + "/provider_id");
    }
    if (record.category_id && !categoryById.has(record.category_id)) {
      throw new Error("Unknown category ID at courses/" + index + "/category_id");
    }
    if (record.topic_ids?.some((id) => !topicById.has(id))) {
      throw new Error("Unknown topic ID at courses/" + index + "/topic_ids");
    }
    if ((record.province != null || record.city != null) &&
        (record.delivery_mode !== "onsite" && record.delivery_mode !== "hybrid")) {
      throw new Error("Location requires onsite or hybrid delivery at courses/" + index);
    }
    if (record.city != null && (record.province == null || !record.city.trim() || !record.province.trim())) {
      throw new Error("City requires a verified province at courses/" + index + "/city");
    }
    if (record.province != null && !record.province.trim()) {
      throw new Error("Province must contain text at courses/" + index + "/province");
    }
    if (record.online_format != null && record.delivery_mode !== "online" && record.delivery_mode !== "hybrid") {
      throw new Error("Online format requires online or hybrid delivery at courses/" + index + "/online_format");
    }

    return { ...optionalDefaults, ...record };
  });
}
