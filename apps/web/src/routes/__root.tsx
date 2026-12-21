import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { StoreProvider } from "@/lib/store";
import { Toaster } from "@/components/ui/sonner";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "TechCatalyst Command Hub" },
      {
        name: "description",
        content:
          "Secure centralized admin portal for TechCatalyst staff to manage SaaS platforms, services, users, and operations.",
      },
      { name: "author", content: "TechCatalyst" },
      { property: "og:title", content: "TechCatalyst Command Hub" },
      {
        property: "og:description",
        content: "The internal operating system for TechCatalyst's SaaS ecosystem.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", sizes: "32x32" },
      { rel: "icon", href: "/icon-512.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <StoreProvider>
      <Outlet />
      <Toaster theme="dark" position="top-right" />
    </StoreProvider>
  );
}

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-background">
      <div className="max-w-md text-center">
        <p className="text-[10px] font-mono text-glow uppercase tracking-[0.3em] mb-4">
          404 — Off Course
        </p>
        <h1 className="text-5xl font-semibold tracking-tighter text-foreground">Signal lost.</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          The route you requested does not exist on this cluster.
        </p>
        <a
          href="/"
          className="inline-flex mt-6 px-5 py-2.5 rounded-full bg-foreground text-background text-sm font-semibold hover:bg-glow transition-colors"
        >
          Return to Hub
        </a>
      </div>
    </div>
  );
}
