
import type { Course } from "@/lib/courses/validate";
import { artworkFor } from "@/lib/courses/artwork";

export function TopicArtwork({ course, topicId }: { course?: Course; topicId?: string }) {
  const artwork = artworkFor(course, topicId);
  return <svg className="topic-artwork" data-artwork={artwork} width="44" height="44" viewBox="0 0 48 48"
    aria-hidden="true" focusable="false">
    <use href={"/topic-artwork.svg#" + artwork} />
  </svg>;
}
