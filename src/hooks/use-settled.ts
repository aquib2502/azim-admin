import { useEffect, useState } from "react";

/** The value once it has stopped changing, so a search waits for typing to pause. */
export function useSettled<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
