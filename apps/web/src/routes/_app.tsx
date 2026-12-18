import { Outlet, createFileRoute, useLocation } from "@tanstack/react-router";
import { Redirect } from "@/components/Redirect";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppHeader } from "@/components/layout/AppHeader";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_app")({
  // The session cookie belongs to the API's domain, so auth is resolved in the
  // browser. The API enforces every permission regardless of what renders here.
  ssr: false,
  component: AppLayout,
});

function AppLayout() {
  const { session } = useStore();
  const { pathname } = useLocation();

  if (session === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-xs font-mono uppercase tracking-[0.3em] text-muted-foreground">
          Verifying session…
        </p>
      </div>
    );
  }
  if (session === "signed_out") return <Redirect to="/login" />;
  if (session === "mfa_enrolment_required" && pathname !== "/account") {
    return <Redirect to="/account" />;
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <AppSidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <AppHeader />
        <main className="flex-1 px-8 py-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
