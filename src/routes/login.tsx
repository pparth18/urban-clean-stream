import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthCard } from "@/components/site/AuthCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — CleanCity AI" },
      { name: "description", content: "Sign in to your CleanCity AI account to report waste, track pickups, and earn eco-points." },
      { property: "og:title", content: "Sign in — CleanCity AI" },
      { property: "og:description", content: "Access your CleanCity AI citizen dashboard." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    // Look up role to redirect
    const uid = data.user?.id;
    if (uid) {
      const { data: roleRows, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", uid);
      if (roleError) {
        toast.error("You’re signed in, but your access could not be checked. Try again shortly.");
        navigate({ to: "/dashboard" });
        return;
      }
      const roles = (roleRows ?? []).map((row) => row.role);
      const role = ["admin", "worker", "citizen"].find((candidate) => roles.includes(candidate as typeof roleRows[number]["role"]));
      const dest =
        role === "admin"
          ? "/admin/dashboard"
          : role === "worker"
            ? "/worker/dashboard"
            : "/dashboard";
      toast.success("Welcome back!");
      navigate({ to: dest });
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to report waste and track your impact."
      footer={
        <>
          Don't have an account?{" "}
          <Link to="/register" className="text-primary font-medium">
            Sign up
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs text-primary">
              Forgot?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5"
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthCard>
  );
}
