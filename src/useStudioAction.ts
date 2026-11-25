import { useCallback, useLayoutEffect, useRef } from "react";

export function useStudioAction<Args extends unknown[], Result>(
  action: (...args: Args) => Result,
) {
  const committed = useRef(action);
  useLayoutEffect(() => {
    committed.current = action;
  }, [action]);
  return useCallback((...args: Args) => committed.current(...args), []);
}
