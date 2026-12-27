import { useEffect, useState } from "preact/hooks";

// The page arrives before its code. On a slow connection, somebody could type a
// number that the tool then does not know. So the tool is "inert" until it is ready.
export function useReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
