import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/atsforge/SiteHeader";
import type { FreeResult, Profile, Tone } from "@/lib/atsforge";
import { runGeneration } from "@/lib/generate-client";
import { getOrCreateSessionId, saveSession } from "@/lib/session";

export const Route = createFileRoute("/builder")({
  head: () => ({
    meta: [
      { title: "Build your ATS resume — ATSForge" },
      {
        name: "description",
        content: "Paste your resume and target job to get an ATS score and an optimized rewrite.",
      },
      { property: "og:title", content: "Build your ATS resume — ATSForge" },
      {
        property: "og:description",
        content: "Paste your resume and target job to get an ATS score and an optimized rewrite.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Builder,
});

const EMPTY: Profile = {
  resumeText: "",
  fullName: "",
  role: "",
  contact: "",
  experience: "",
  skills: "",
  education: "",
};
const field =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-hidden focus:ring-3 focus:ring-ring/20";

function Builder() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [mode, setMode] = useState<"paste" | "fields">("paste");
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [jobDescription, setJob] = useState("");
  const [tone, setTone] = useState<Tone>("Technical");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof Profile) => (e: { target: { value: string } }) =>
    setProfile((p) => ({ ...p, [k]: e.target.value }));
  const step1Ok =
    mode === "paste"
      ? profile.resumeText.trim().length > 40
      : profile.fullName.trim() !== "" && profile.experience.trim() !== "";

  async function generate() {
    setBusy(true);
    setError(null);
    setProgress(0);
    const sessionId = getOrCreateSessionId();
    const p =
      mode === "paste"
        ? { ...EMPTY, resumeText: profile.resumeText }
        : { ...profile, resumeText: "" };
    const input = { part: "free" as const, profile: p, jobDescription, tone, sessionId };
    try {
      const free = await runGeneration<FreeResult>(input, setProgress);
      saveSession({ sessionId, input, free });
      void navigate({ to: "/results" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <ol className="mb-8 flex gap-3 text-sm">
          {["Your background", "Target job"].map((l, i) => (
            <li
              key={l}
              className={`flex items-center gap-2 ${step === i + 1 ? "font-semibold text-foreground" : "text-muted-foreground"}`}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-xs ${step >= i + 1 ? "bg-primary text-primary-foreground" : "border"}`}
              >
                {i + 1}
              </span>
              {l}
            </li>
          ))}
        </ol>
        <div className="rounded-xl border bg-card p-6 shadow-card md:p-8">
          {step === 1 ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Tell us about you
              </h1>
              <div className="mt-5 inline-flex rounded-lg border p-1 text-sm">
                {(["paste", "fields"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md px-3 py-1.5 ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                  >
                    {m === "paste" ? "Paste resume" : "Fill in fields"}
                  </button>
                ))}
              </div>
              {mode === "paste" ? (
                <label className="mt-5 block text-sm font-medium text-foreground">
                  Current resume
                  <textarea
                    rows={14}
                    className={`${field} mt-1.5`}
                    value={profile.resumeText}
                    onChange={set("resumeText")}
                    placeholder="Paste the full text of your resume…"
                  />
                </label>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-foreground">
                    Full name
                    <input
                      className={`${field} mt-1.5`}
                      value={profile.fullName}
                      onChange={set("fullName")}
                    />
                  </label>
                  <label className="text-sm font-medium text-foreground">
                    Role
                    <input
                      className={`${field} mt-1.5`}
                      value={profile.role}
                      onChange={set("role")}
                      placeholder="Senior Product Manager"
                    />
                  </label>
                  <label className="text-sm font-medium text-foreground sm:col-span-2">
                    Contact info
                    <input
                      className={`${field} mt-1.5`}
                      value={profile.contact}
                      onChange={set("contact")}
                      placeholder="Email, phone, city, LinkedIn"
                    />
                  </label>
                  <label className="text-sm font-medium text-foreground sm:col-span-2">
                    Experience
                    <textarea
                      rows={6}
                      className={`${field} mt-1.5`}
                      value={profile.experience}
                      onChange={set("experience")}
                      placeholder="Company, title, dates, what you did…"
                    />
                  </label>
                  <label className="text-sm font-medium text-foreground sm:col-span-2">
                    Skills
                    <input
                      className={`${field} mt-1.5`}
                      value={profile.skills}
                      onChange={set("skills")}
                    />
                  </label>
                  <label className="text-sm font-medium text-foreground sm:col-span-2">
                    Education
                    <input
                      className={`${field} mt-1.5`}
                      value={profile.education}
                      onChange={set("education")}
                    />
                  </label>
                </div>
              )}
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  disabled={!step1Ok}
                  onClick={() => setStep(2)}
                  className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  Continue
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">Target job</h1>
              <label className="mt-5 block text-sm font-medium text-foreground">
                Job description{" "}
                <span className="font-normal text-muted-foreground">(optional, recommended)</span>
                <textarea
                  rows={10}
                  className={`${field} mt-1.5`}
                  value={jobDescription}
                  onChange={(e) => setJob(e.target.value)}
                  placeholder="Paste the job posting for keyword matching…"
                />
              </label>
              <fieldset className="mt-5">
                <legend className="text-sm font-medium text-foreground">Tone</legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(["Executive", "Technical", "Creative"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={tone === t}
                      onClick={() => setTone(t)}
                      className={`rounded-md border px-3 py-2 text-sm ${tone === t ? "border-primary bg-primary-soft font-medium text-accent-foreground" : "text-muted-foreground"}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
              {error && (
                <p
                  role="alert"
                  className="mt-5 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <div className="mt-6 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep(1)}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={generate}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-70"
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  {busy
                    ? `Analyzing… ${progress > 0 ? `${Math.min(99, Math.round(progress / 40))}%` : ""}`
                    : "Analyze & Generate ATS Resume (Free)"}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
