import { createFileRoute, redirect } from "@tanstack/react-router";

// The registry was merged into the Services page. Kept so old links still work.
export const Route = createFileRoute("/_app/registry/")({
  beforeLoad: () => {
    throw redirect({ to: "/services", replace: true });
  },
});
