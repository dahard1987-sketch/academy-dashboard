"use client";
import { today } from "@core";
import { LoadError, Skeleton } from "@ui";
import { useListeningShelf } from "./api";
import { Disc, hueOf } from "./Disc";

/** 모은 레코드판. 아직 없으면 아무것도 그리지 않는다 */
export function ListeningShelf({ student, frame }: { student: string; frame: (x: React.ReactNode) => React.ReactNode }) {
  const q = useListeningShelf(student), t = today();
  if (q.isPending) return null;
  if (q.isError) return frame(<LoadError onRetry={() => void q.refetch()} />);
  if (!q.data) return frame(<Skeleton />);
  if (!q.data.length) return null;
  const books = [...new Set(q.data.map((d) => d.book))];
  return frame(books.map((book) => (
    <div key={book} className="[&+&]:border-t">
    {books.length > 1 && <p className="px-5 pt-4 text-xs font-semibold text-foreground-lighter">{book}</p>}
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-5 p-5">
      {q.data.filter((d) => d.book === book).map((d) => {
        const at = Object.entries(d.words), pick = (f: (day: string) => boolean) => new Set(at.filter(([, day]) => f(day)).map(([i]) => Number(i)));
        return (
          <li key={`${d.key}/${d.version}`} className="flex min-w-0 flex-col items-center gap-2 text-center">
            <Disc shape={d.shape} had={pick((x) => x < t)} fresh={pick((x) => x >= t)} hue={hueOf(d.sort)} label={d.title.match(/\d+/)?.[0] ?? ""} className="w-full drop-shadow-md" />
            <span className="w-full truncate text-xs text-foreground-light">{d.title}</span>
          </li>
        );
      })}
    </ul>
    </div>
  )));
}
