import { createFileRoute, redirect } from "@tanstack/react-router";

// Editing a service now happens on the Services page. Kept so old links still work.
export const Route = createFileRoute("/_app/registry/$serviceId")({
  beforeLoad: () => {
    throw redirect({ to: "/services", replace: true });
  },
});
