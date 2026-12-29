import { useQuery } from "@tanstack/react-query";
import { must, supabase, type Tables } from "@core";

/** 교재 표지: 유인물에 작게 넣는다. 교재 제목으로 찾고, 이 표에만 둔다(공개 저장소에 두지 않음) */
export const coversOf = async (titles: string[]) => new Map(titles.length
  ? must<{ title: string; image: string }[]>(await supabase.from("textbook_covers").select("title,image").in("title", titles)).map((c) => [c.title, c.image]) : []);

/** 한 반이 그 기간에 쓰는 교재 */
export async function fetchClassBooks(classId: string, from: string, to: string) {
  return must<Tables<"textbook_uses">[]>(await supabase.from("textbook_uses").select("*").eq("class_id", classId).is("student_id", null)
    .lte("start_date", to).or(`end_date.is.null,end_date.gte.${from}`).order("start_date").order("id"));
}

export const useCover = (title: string) => useQuery({
  queryKey: ["textbooks", "cover", title], enabled: !!title, queryFn: async () => (await coversOf([title])).get(title) ?? null,
});

const HEIGHT = 160; // 5 x 7mm로 찍히니 이만하면 선명하다
/** 고른 사진을 작은 JPEG로 줄여 저장 */
export async function saveCover(title: string, file: File) {
  const img = await createImageBitmap(file), w = Math.max(1, Math.round((img.width / img.height) * HEIGHT));
  const c = document.createElement("canvas"); c.width = Math.min(w, 240); c.height = HEIGHT;
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, HEIGHT); g.drawImage(img, 0, 0, c.width, HEIGHT);
  const { error } = await supabase.from("textbook_covers").upsert({ title, image: c.toDataURL("image/jpeg", 0.85), updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}
