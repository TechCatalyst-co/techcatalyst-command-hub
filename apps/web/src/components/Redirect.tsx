import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/**
 * Navigates once on mount. Used instead of <Navigate> for auth redirects,
 * which can re-fire on every render while a layout re-renders mid-transition.
 */
export function Redirect({ to }: { to: "/login" | "/dashboard" | "/account" }) {
  const navigate = useNavigate();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void navigate({ to, replace: true });
  }, [navigate, to]);
  return null;
}
