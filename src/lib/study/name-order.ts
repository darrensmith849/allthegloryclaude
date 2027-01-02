"use client";

// Saved Bible names in the order the Bible first mentions them (Adam, Eve,
// Cain, Abel...), from public/study/library/v1/order.json. Until that's here,
// or for a name it doesn't have, they stay as they were added.

import { useEffect, useMemo, useState } from "react";
import { libraryFile } from "./library";

export type NamesOrder = "bible" | "added";
const KEY = "atg:names:order";

export function useNamesOrder(): [NamesOrder, (v: NamesOrder) => void] {
  const [by, setBy] = useState<NamesOrder>("bible");
  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === "added") setBy("added");
    } catch {
      // no storage - Bible order
    }
  }, []);
  return [
    by,
    (v) => {
      setBy(v);
      try {
        window.localStorage.setItem(KEY, v);
      } catch {
        // not remembered
      }
    },
  ];
}

export function useInBibleOrder<T extends { name: string }>(names: T[], on = true): T[] {
  const [order, setOrder] = useState<Record<string, number> | null>(null);
  const need = on && names.length > 1;
  useEffect(() => {
    if (!need || order) return;
    let live = true;
    libraryFile<Record<string, number>>("order")
      .then((o) => live && setOrder(o))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [need, order]);
  return useMemo(() => {
    if (!on || !order) return names;
    const at = (n: T) => order[n.name] ?? Number.MAX_SAFE_INTEGER;
    return [...names].sort((a, b) => at(a) - at(b)); // names it doesn't have keep their order, last
  }, [names, on, order]);
}
