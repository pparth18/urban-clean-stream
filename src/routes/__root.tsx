import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "CleanCity AI — Smart Waste Management for Greener Cities" },
      { name: "description", content: "Report waste, track pickups, and earn eco-points. CleanCity AI connects citizens, admins, and crews in real time." },
      { name: "author", content: "CleanCity AI" },
      { property: "og:title", content: "CleanCity AI — Smart Waste Management for Greener Cities" },
      { property: "og:description", content: "Report waste, track pickups, and earn eco-points. CleanCity AI connects citizens, admins, and crews in real time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "CleanCity AI — Smart Waste Management for Greener Cities" },
      { name: "twitter:description", content: "Report waste, track pickups, and earn eco-points. CleanCity AI connects citizens, admins, and crews in real time." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/24ee55c5-718f-47a9-98b6-bc0ca75fc507/id-preview-13fdaeb0--a7bf5314-76ce-4c64-a86f-be6fb91bbd37.lovable.app-1777534346371.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/24ee55c5-718f-47a9-98b6-bc0ca75fc507/id-preview-13fdaeb0--a7bf5314-76ce-4c64-a86f-be6fb91bbd37.lovable.app-1777534346371.png" },
      { name: "theme-color", content: "#2E7D4F" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "CleanCity" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/app-icon.png" },
      { rel: "icon", type: "image/png", href: "/app-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700;800&display=swap",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "CleanCity AI",
              url: "https://urban-clean-stream.lovable.app",
              logo: "https://urban-clean-stream.lovable.app/app-icon.png",
            },
            {
              "@type": "WebSite",
              name: "CleanCity AI",
              url: "https://urban-clean-stream.lovable.app",
            },
            {
              "@type": "Service",
              name: "CleanCity AI Smart Waste Management",
              serviceType: "Waste reporting and dispatch",
              provider: { "@type": "Organization", name: "CleanCity AI" },
              areaServed: "Worldwide",
              description: "AI-powered waste reporting, classification, and crew dispatch for cleaner cities.",
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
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
    <AuthProvider>
      <Outlet />
      <Toaster richColors position="top-center" />
    </AuthProvider>
  );
}
