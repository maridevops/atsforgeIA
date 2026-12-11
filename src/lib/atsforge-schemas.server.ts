import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import type { GeneratePart } from "./atsforge";

const str: Schema = { type: Type.STRING };
const strArr: Schema = { type: Type.ARRAY, items: str };

function obj(properties: Record<string, Schema>): Schema {
  return {
    type: Type.OBJECT,
    properties,
    required: Object.keys(properties),
  };
}

export const freeSchema: Schema = obj({
  atsScore: { type: Type.INTEGER },
  missingKeywords: strArr,
  resume: obj({
    header: obj({
      fullName: str,
      title: str,
      email: str,
      phone: str,
      location: str,
      links: strArr,
    }),
    summary: str,
    experience: {
      type: Type.ARRAY,
      items: obj({ title: str, company: str, location: str, dates: str, bullets: strArr }),
    },
    skills: strArr,
    education: {
      type: Type.ARRAY,
      items: obj({ degree: str, school: str, dates: str }),
    },
  }),
});

export const jobHunterSchema: Schema = obj({
  coverLetter: str,
  linkedin: obj({ headline: str, about: str }),
});

export const proPortfolioSchema: Schema = obj({
  portfolioHtml: str,
});

export const interviewReadySchema: Schema = obj({
  interviewPrep: obj({
    questions: { type: Type.ARRAY, items: obj({ question: str, starAnswer: str }) },
    coldEmails: strArr,
  }),
});

export const premiumSchema: Schema = obj({
  coverLetter: str,
  linkedin: obj({ headline: str, about: str }),
  portfolioHtml: str,
  interviewPrep: obj({
    questions: { type: Type.ARRAY, items: obj({ question: str, starAnswer: str }) },
    coldEmails: strArr,
  }),
});

export const freeResultZod = z.object({
  atsScore: z.number(),
  missingKeywords: z.array(z.string()),
  resume: z.object({
    header: z.object({
      fullName: z.string(),
      title: z.string(),
      email: z.string(),
      phone: z.string(),
      location: z.string(),
      links: z.array(z.string()),
    }),
    summary: z.string(),
    experience: z.array(
      z.object({
        title: z.string(),
        company: z.string(),
        location: z.string(),
        dates: z.string(),
        bullets: z.array(z.string()),
      }),
    ),
    skills: z.array(z.string()),
    education: z.array(
      z.object({
        degree: z.string(),
        school: z.string(),
        dates: z.string(),
      }),
    ),
  }),
});

export const jobHunterResultZod = z.object({
  coverLetter: z.string(),
  linkedin: z.object({
    headline: z.string(),
    about: z.string(),
  }),
});

export const proPortfolioResultZod = z.object({
  portfolioHtml: z.string(),
});

export const interviewReadyResultZod = z.object({
  interviewPrep: z.object({
    questions: z.array(
      z.object({
        question: z.string(),
        starAnswer: z.string(),
      }),
    ),
    coldEmails: z.array(z.string()),
  }),
});

export const premiumResultZod = jobHunterResultZod
  .merge(proPortfolioResultZod)
  .merge(interviewReadyResultZod);

export function getSchemaConfigForPart(part: GeneratePart): {
  name: string;
  responseSchema: Schema;
  validator: z.ZodType;
} {
  switch (part) {
    case "free":
      return { name: "ats_resume", responseSchema: freeSchema, validator: freeResultZod };
    case "job_hunter":
      return {
        name: "job_hunter_kit",
        responseSchema: jobHunterSchema,
        validator: jobHunterResultZod,
      };
    case "pro_portfolio":
      return {
        name: "pro_portfolio_kit",
        responseSchema: proPortfolioSchema,
        validator: proPortfolioResultZod,
      };
    case "interview_ready":
      return {
        name: "interview_ready_kit",
        responseSchema: interviewReadySchema,
        validator: interviewReadyResultZod,
      };
    case "premium":
      return { name: "career_kit", responseSchema: premiumSchema, validator: premiumResultZod };
  }
}
