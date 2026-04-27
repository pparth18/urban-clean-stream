import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Camera, MapPin, Trophy, Bot, Recycle, Zap, ShieldCheck } from "lucide-react";
import { PublicHeader } from "@/components/site/PublicHeader";
import { PublicFooter } from "@/components/site/PublicFooter";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CleanCity AI — Smart Waste Management for Cleaner Cities" },
      { name: "description", content: "Snap, pin, and report waste in seconds. AI classifies it, crews respond fast, and you earn eco-points for a cleaner city." },
      { property: "og:title", content: "CleanCity AI — Smart Waste Management" },
      { property: "og:description", content: "Snap, pin, and report waste in seconds. Earn eco-points for a cleaner city." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-[image:var(--gradient-soft)]" />
          <div className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute -bottom-32 -left-20 w-[400px] h-[400px] rounded-full bg-accent/20 blur-3xl" />
          <div className="container relative mx-auto px-4 py-16 md:py-28 grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/5 text-primary text-xs font-medium mb-6">
                <Recycle className="w-3.5 h-3.5" /> Powered by AI · Built for cities
              </div>
              <h1 className="font-display text-4xl md:text-6xl font-bold leading-tight tracking-tight">
                Cleaner cities,<br />one snap at a time.
              </h1>
              <p className="mt-5 text-lg text-muted-foreground max-w-lg">
                Spot uncollected waste? Snap a photo and let CleanCity AI route it to the right crew in real time. Earn eco-points and climb your city's leaderboard.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link to="/register">Start reporting</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/about">How it works</Link>
                </Button>
              </div>
              <div className="mt-10 flex items-center gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> Secure by design</div>
                <div className="flex items-center gap-2"><Zap className="w-4 h-4 text-primary" /> Realtime updates</div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="relative"
            >
              <div className="aspect-square max-w-md mx-auto rounded-3xl bg-[image:var(--gradient-hero)] p-8 shadow-[var(--shadow-soft)] relative overflow-hidden">
                <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 30% 30%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
                <div className="relative h-full flex flex-col justify-between text-primary-foreground">
                  <div>
                    <div className="text-xs uppercase tracking-widest opacity-80">Live Report</div>
                    <div className="font-display text-2xl font-bold mt-2">Plastic — Pine Street</div>
                    <div className="text-sm opacity-90 mt-1">AI confidence 94%</div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    {[
                      { v: "1.2k", l: "Reports" },
                      { v: "94%", l: "Resolved" },
                      { v: "3h", l: "Avg ETA" },
                    ].map((s) => (
                      <div key={s.l} className="bg-white/15 backdrop-blur rounded-lg p-3">
                        <div className="font-display text-2xl font-bold">{s.v}</div>
                        <div className="text-[10px] uppercase tracking-wider opacity-80">{s.l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* How it works */}
        <section className="container mx-auto px-4 py-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display text-3xl md:text-4xl font-bold">Three steps to a cleaner street</h2>
            <p className="text-muted-foreground mt-3">From photo to pickup in minutes — not days.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Camera, title: "Snap", desc: "Take a photo of the waste. Our AI auto-classifies the type." },
              { icon: MapPin, title: "Pin", desc: "Use GPS or tap the map to mark the exact location." },
              { icon: Trophy, title: "Earn", desc: "Track resolution in real time and collect eco-points." },
            ].map((s, i) => (
              <motion.div
                key={s.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-card rounded-xl p-6 border border-border shadow-[var(--shadow-card)]"
              >
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <s.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="font-display text-xl font-semibold mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Stats */}
        <section className="bg-muted/40 border-y border-border">
          <div className="container mx-auto px-4 py-16 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { v: "10×", l: "Faster response" },
              { v: "94%", l: "Resolution rate" },
              { v: "AI-powered", l: "Classification" },
              { v: "Realtime", l: "Crew tracking" },
            ].map((s) => (
              <div key={s.l}>
                <div className="font-display text-3xl md:text-4xl font-bold text-primary">{s.v}</div>
                <div className="text-sm text-muted-foreground mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="container mx-auto px-4 py-20 text-center">
          <div className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-10 shadow-[var(--shadow-card)]">
            <Bot className="w-10 h-10 text-primary mx-auto mb-4" />
            <h2 className="font-display text-2xl md:text-3xl font-bold">Ready to clean up your block?</h2>
            <p className="text-muted-foreground mt-3">Join thousands of citizens helping their cities run cleaner.</p>
            <div className="mt-6 flex flex-wrap gap-3 justify-center">
              <Button asChild size="lg"><Link to="/register">Create account</Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/admin-login">Admin sign in</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
