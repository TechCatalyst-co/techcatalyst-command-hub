import { createFileRoute } from "@tanstack/react-router";
import { Redirect } from "@/components/Redirect";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Index,
});

function Index() {
  const { session } = useStore();
  if (session === "loading") return null;
  return <Redirect to={session === "signed_out" ? "/login" : "/dashboard"} />;
}
