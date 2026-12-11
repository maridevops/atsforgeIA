import { z } from "zod";

export const generateInputSchema = z.object({
  part: z.enum(["free", "premium"]),
  profile: z.object({
    resumeText: z.string().max(20000),
    fullName: z.string().max(200),
    role: z.string().max(200),
    contact: z.string().max(500),
    experience: z.string().max(10000),
    skills: z.string().max(3000),
    education: z.string().max(3000),
  }),
  jobDescription: z.string().max(15000),
  tone: z.enum(["Executive", "Technical", "Creative"]),
});
export type GenerateInput = z.infer<typeof generateInputSchema>;
export type Profile = GenerateInput["profile"];
export type Tone = GenerateInput["tone"];

export interface ResumeExperience {
  title: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
}
export interface ResumeData {
  header: { fullName: string; title: string; email: string; phone: string; location: string; links: string[] };
  summary: string;
  experience: ResumeExperience[];
  skills: string[];
  education: { degree: string; school: string; dates: string }[];
}
export interface FreeResult {
  atsScore: number;
  missingKeywords: string[];
  resume: ResumeData;
}
export interface PremiumResult {
  coverLetter: string;
  linkedin: { headline: string; about: string };
  portfolioHtml: string;
  interviewPrep: { questions: { question: string; starAnswer: string }[]; coldEmails: string[] };
}

export type TierId = "free" | "job_hunter" | "pro_portfolio" | "interview_ready";
export const TIERS: { id: TierId; name: string; price: number; tagline: string; features: string[] }[] = [
  { id: "free", name: "Free", price: 0, tagline: "Your ATS-ready resume", features: ["ATS compatibility score", "Top keyword gaps", "Rewritten ATS resume", "Text-selectable PDF"] },
  { id: "job_hunter", name: "Job Hunter", price: 12, tagline: "Apply with confidence", features: ["Everything in Free", "Tailored cover letter", "LinkedIn headline & About"] },
  { id: "pro_portfolio", name: "Pro Portfolio", price: 24, tagline: "Stand out online", features: ["Everything in Job Hunter", "Personal portfolio website", "Deploy-ready index.html"] },
  { id: "interview_ready", name: "Interview Ready", price: 35, tagline: "Close the offer", features: ["Everything in Pro Portfolio", "15 STAR interview answers", "3 recruiter outreach messages"] },
];
const RANK: Record<TierId, number> = { free: 0, job_hunter: 1, pro_portfolio: 2, interview_ready: 3 };
export function hasAccess(owned: TierId, needed: TierId): boolean {
  return RANK[owned] >= RANK[needed];
}

/** Demo mode unlocks every paid feature. On unless VITE_DEMO_MODE is "false". */
export const DEMO_MODE = import.meta.env["VITE_DEMO_MODE"] !== "false";
