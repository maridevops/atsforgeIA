import { z } from "zod";

export const PAID_TIER_IDS = ["job_hunter", "pro_portfolio", "interview_ready"] as const;
export type PaidTierId = (typeof PAID_TIER_IDS)[number];
export type TierId = "free" | PaidTierId;

export const GENERATE_PARTS = [
  "free",
  "job_hunter",
  "pro_portfolio",
  "interview_ready",
  "premium",
] as const;
export type GeneratePart = (typeof GENERATE_PARTS)[number];

export const sessionIdSchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid sessionId format");

export const paidTierSchema = z.enum(PAID_TIER_IDS);

export const generateInputSchema = z.object({
  part: z.enum(GENERATE_PARTS),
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
  sessionId: sessionIdSchema.optional(),
  demo: z.boolean().optional(),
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
  header: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    links: string[];
  };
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
export interface JobHunterResult {
  coverLetter: string;
  linkedin: { headline: string; about: string };
}
export interface ProPortfolioResult {
  portfolioHtml: string;
}
export interface InterviewReadyResult {
  interviewPrep: {
    questions: { question: string; starAnswer: string }[];
    coldEmails: string[];
  };
}
export interface PremiumResult extends JobHunterResult, ProPortfolioResult, InterviewReadyResult {}
export type PartialPremiumResult = Partial<PremiumResult>;

export const TIERS: {
  id: TierId;
  name: string;
  price: number;
  tagline: string;
  features: string[];
}[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    tagline: "Your ATS-ready resume",
    features: [
      "ATS compatibility score",
      "Top keyword gaps",
      "Rewritten ATS resume",
      "Text-selectable PDF",
    ],
  },
  {
    id: "job_hunter",
    name: "Job Hunter",
    price: 12,
    tagline: "Apply with confidence",
    features: ["Everything in Free", "Tailored cover letter", "LinkedIn headline & About"],
  },
  {
    id: "pro_portfolio",
    name: "Pro Portfolio",
    price: 24,
    tagline: "Stand out online",
    features: ["Everything in Job Hunter", "Personal portfolio website", "Deploy-ready index.html"],
  },
  {
    id: "interview_ready",
    name: "Interview Ready",
    price: 35,
    tagline: "Close the offer",
    features: [
      "Everything in Pro Portfolio",
      "15 STAR interview answers",
      "3 recruiter outreach messages",
    ],
  },
];

const RANK: Record<TierId, number> = {
  free: 0,
  job_hunter: 1,
  pro_portfolio: 2,
  interview_ready: 3,
};

export const ALL_TIERS_ORDERED: readonly TierId[] = [
  "free",
  "job_hunter",
  "pro_portfolio",
  "interview_ready",
];

export function hasAccess(owned: TierId, needed: TierId): boolean {
  return RANK[owned] >= RANK[needed];
}

export function maxTier(a: TierId, b: TierId): TierId {
  return RANK[a] >= RANK[b] ? a : b;
}

export function getUnlockedTiers(highest: TierId): TierId[] {
  return ALL_TIERS_ORDERED.filter((t) => hasAccess(highest, t));
}

export function isPaidTier(tier: string): tier is PaidTierId {
  return (PAID_TIER_IDS as readonly string[]).includes(tier);
}

export function isTierId(tier: string): tier is TierId {
  return tier === "free" || isPaidTier(tier);
}

export function requiredTierForPart(part: GeneratePart): TierId {
  switch (part) {
    case "free":
      return "free";
    case "job_hunter":
      return "job_hunter";
    case "pro_portfolio":
      return "pro_portfolio";
    case "interview_ready":
    case "premium":
      return "interview_ready";
  }
}

/** Demo mode toggle is shown ONLY when VITE_DEMO_MODE is explicitly set to "true". */
export const DEMO_MODE = import.meta.env["VITE_DEMO_MODE"] === "true";
