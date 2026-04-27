import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicHeader } from "@/components/site/PublicHeader";
import { PublicFooter } from "@/components/site/PublicFooter";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — CleanCity AI" },
      { name: "description", content: "How CleanCity AI connects citizens, admins, and crews to keep cities clean." },
      { property: "og:title", content: "About — CleanCity AI" },
      { property: "og:description", content: "How CleanCity AI connects citizens, admins, and crews." },
    ],
  }),
  component: About,
});

function About() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="font-display text-4xl font-bold">About CleanCity AI</h1>
        <p className="text-muted-foreground mt-4 text-lg">
          CleanCity AI is a mobile-first platform that turns every citizen into a sensor for their city.
          Snap a photo of waste, and our AI classifies it instantly. Pin the location, and the right crew
          is dispatched in real time.
        </p>
        <h2 className="font-display text-2xl font-semibold mt-10 mb-3">Our mission</h2>
        <p className="text-muted-foreground">
          Cleaner streets, faster response times, and rewarding the people who care.
        </p>
        <h2 className="font-display text-2xl font-semibold mt-8 mb-3">Built for three roles</h2>
        <ul className="text-muted-foreground space-y-2 list-disc pl-5">
          <li><strong>Citizens</strong> — report waste, track resolution, earn eco-points.</li>
          <li><strong>Admins</strong> — manage reports, crews, fleet, and analytics in one console.</li>
          <li><strong>Workers</strong> — see assigned jobs, navigate, and mark them resolved.</li>
        </ul>
        <div className="mt-10 flex gap-3">
          <Button asChild><Link to="/register">Get started</Link></Button>
          <Button asChild variant="outline"><Link to="/">Back home</Link></Button>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
