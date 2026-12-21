import { createFileRoute, redirect } from "@tanstack/react-router";

// Adding a service now happens on the Services page. Kept so old links still work.
export const Route = createFileRoute("/_app/registry/new")({
  beforeLoad: () => {
    throw redirect({ to: "/services", search: { add: true }, replace: true });
  },
});
