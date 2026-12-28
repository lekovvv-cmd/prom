import { useState, useEffect } from "react";
export function useDelayedSearch(value: string) {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDelayed(value), value ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [value]);
  return delayed;
}
