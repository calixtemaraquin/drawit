import { useEffect, useEffectEvent, useState } from "react";
import { version } from "../package.json";
import type { LibraryEntry } from "./storage";
import { localRead, localWrite } from "./useAppearance";

const newsKey = "drawit.version";
// Small fixes, 0.5.1 after 0.5.0, are not announced.
const current = version.replace(/\.\d+$/, "");

export function useNews(library: LibraryEntry[]) {
  const [unread, setUnread] = useState(false);
  const read = () => {
    localWrite(newsKey, current);
    setUnread(false);
  };
  const check = useEffectEvent(() => {
    // Before 0.5 no version was noted: a book already changed tells a person
    // who updates from one who starts.
    const seen =
      localRead(newsKey) ?? (library.some((book) => book.revision) || current);
    if (seen === current) read();
    else setUnread(true);
  });
  const ready = library.length > 0;
  useEffect(() => {
    if (ready) check();
  }, [ready]);
  return { unread, read };
}
