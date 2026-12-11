const str = { type: "string" } as const;
const strArr = { type: "array", items: str } as const;
function obj(props: Record<string, unknown>) {
  return { type: "object", properties: props, required: Object.keys(props), additionalProperties: false };
}
export const freeSchema = obj({
  atsScore: { type: "integer" },
  missingKeywords: strArr,
  resume: obj({
    header: obj({ fullName: str, title: str, email: str, phone: str, location: str, links: strArr }),
    summary: str,
    experience: { type: "array", items: obj({ title: str, company: str, location: str, dates: str, bullets: strArr }) },
    skills: strArr,
    education: { type: "array", items: obj({ degree: str, school: str, dates: str }) },
  }),
});
export const premiumSchema = obj({
  coverLetter: str,
  linkedin: obj({ headline: str, about: str }),
  portfolioHtml: str,
  interviewPrep: obj({
    questions: { type: "array", items: obj({ question: str, starAnswer: str }) },
    coldEmails: strArr,
  }),
});
