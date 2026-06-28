import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { RequireAuth } from "@/lib/guards";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { classifyWaste } from "@/lib/classify-waste.functions";
import { toast } from "sonner";
import { Camera, Loader2, MapPin, Sparkles, Upload } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";

const LocationPicker = lazy(() => import("@/components/map/LocationPicker"));

const WASTE_TYPES = [
  "plastic", "paper", "glass", "metal", "organic",
  "e-waste", "hazardous", "construction", "mixed", "bulky",
] as const;

const PRIORITIES = ["low", "medium", "high"] as const;

export const Route = createFileRoute("/report")({
  head: () => ({
    meta: [
      { title: "Report waste — CleanCity AI" },
      { name: "description", content: "Snap a photo, pin the location, and let AI classify the waste. CleanCity routes it to the right crew instantly." },
      { property: "og:title", content: "Report waste — CleanCity AI" },
      { property: "og:description", content: "Snap, pin, and dispatch — report waste in seconds." },
    ],
  }),
  component: () => (
    <RequireAuth role="citizen">
      <ReportPage />
    </RequireAuth>
  ),
});

function ReportPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [classifying, setClassifying] = useState(false);
  const [aiNotes, setAiNotes] = useState<string>("");
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);

  const [wasteType, setWasteType] = useState<string>("mixed");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>("medium");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const onPickPhoto = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be under 8 MB");
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoUrl(null);
    setAiNotes("");
    setAiConfidence(null);
  };

  const uploadAndClassify = async () => {
    if (!photoFile || !user) return;
    setUploading(true);
    try {
      const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("waste-photos")
        .upload(path, photoFile, { upsert: false, contentType: photoFile.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("waste-photos").getPublicUrl(path);
      const url = pub.publicUrl;
      setPhotoUrl(url);
      toast.success("Photo uploaded");

      setClassifying(true);
      try {
        const result = await classifyWaste({ data: { imageUrl: url } });
        if (result.error === "rate_limit") {
          toast.error("AI is busy, try again shortly");
        } else if (result.error === "payment_required") {
          toast.error("AI credits exhausted — contact admin");
        } else if (result.error) {
          toast.error("AI classification failed — set type manually");
        } else {
          setWasteType(result.waste_type);
          setAiNotes(result.notes);
          setAiConfidence(result.confidence);
          toast.success(`AI: ${result.waste_type} (${Math.round(result.confidence * 100)}%)`);
        }
      } finally {
        setClassifying(false);
      }
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const useGPS = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
        toast.success("Location captured");
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Could not get location");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onMapChange = useCallback((newLat: number, newLng: number) => {
    setLat(newLat);
    setLng(newLng);
  }, []);

  const submit = async () => {
    if (!user) return;
    if (!photoUrl) return toast.error("Upload a photo first");
    if (lat == null || lng == null) return toast.error("Pick a location on the map or use GPS");
    setSubmitting(true);
    try {
      const { error } = await supabase.from("waste_reports").insert({
        user_id: user.id,
        photo_url: photoUrl,
        waste_type: wasteType,
        priority,
        description: description || null,
        address: address || null,
        lat,
        lng,
        ai_notes: aiNotes || null,
        ai_confidence: aiConfidence,
      });
      if (error) throw error;
      toast.success("Report submitted!");
      navigate({ to: "/my-reports" });
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell role="citizen" title="Report waste" description="Snap a photo, classify the waste, and pin a location.">
      <div className="max-w-2xl space-y-5">
        {/* Step 1: Photo */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">1</div>
              <h2 className="font-semibold">Photo</h2>
            </div>

            {photoPreview ? (
              <div className="relative rounded-lg overflow-hidden border border-border">
                <img src={photoPreview} alt="Waste preview" className="w-full max-h-80 object-cover" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full aspect-video rounded-lg border-2 border-dashed border-border hover:border-primary/50 hover:bg-muted/40 transition-colors flex flex-col items-center justify-center gap-2 text-muted-foreground"
              >
                <Camera className="w-8 h-8" />
                <span className="text-sm">Tap to take or choose a photo</span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPickPhoto(f);
                e.target.value = "";
              }}
            />

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Camera className="w-4 h-4 mr-2" />{photoPreview ? "Change photo" : "Choose photo"}
              </Button>
              {photoFile && !photoUrl && (
                <Button size="sm" onClick={uploadAndClassify} disabled={uploading || classifying}>
                  {uploading || classifying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                  {uploading ? "Uploading..." : classifying ? "Classifying..." : "Upload & classify"}
                </Button>
              )}
              {photoUrl && (
                <Badge variant="secondary" className="self-center">Uploaded ✓</Badge>
              )}
            </div>

            {aiNotes && (
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 flex gap-2">
                <Sparkles className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <div className="text-sm">
                  <div className="font-medium">AI suggestion: {wasteType}{aiConfidence != null && ` (${Math.round(aiConfidence * 100)}%)`}</div>
                  <div className="text-muted-foreground">{aiNotes}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 2: Details */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">2</div>
              <h2 className="font-semibold">Details</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Waste type</Label>
                <Select value={wasteType} onValueChange={setWasteType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {WASTE_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Anything the crew should know?"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Step 3: Location */}
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">3</div>
              <h2 className="font-semibold">Location</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={useGPS} disabled={locating}>
                {locating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <MapPin className="w-4 h-4 mr-2" />}
                Use my location
              </Button>
              {lat != null && lng != null && (
                <Badge variant="secondary" className="self-center font-mono text-xs">
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                </Badge>
              )}
            </div>

            <p className="text-xs text-muted-foreground">Tap the map to drop a pin, or drag the marker to fine-tune.</p>

            <Suspense fallback={<div className="w-full h-72 rounded-lg bg-muted animate-pulse" />}>
              <LocationPicker lat={lat} lng={lng} onChange={onMapChange} />
            </Suspense>

            <div className="space-y-1.5">
              <Label>Address / landmark (optional)</Label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Behind Park Avenue, Block C"
              />
            </div>
          </CardContent>
        </Card>

        <Button
          size="lg"
          className="w-full"
          onClick={submit}
          disabled={submitting || !photoUrl || lat == null || lng == null}
        >
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Submit report
        </Button>
      </div>
    </AppShell>
  );
}