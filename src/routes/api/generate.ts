import { createFileRoute } from "@tanstack/react-router";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { generateInputSchema, type GenerateInput } from "@/lib/atsforge";
import { freeSchema, premiumSchema } from "@/lib/atsforge-schemas.server";

function profileText(i: GenerateInput): string {
  const p = i.profile;
  return [
    p.resumeText && `CURRENT RESUME:\n${p.resumeText}`,
    p.fullName && `Full name: ${p.fullName}`,
    p.role && `Target role: ${p.role}`,
    p.contact && `Contact: ${p.contact}`,
    p.experience && `Experience:\n${p.experience}`,
    p.skills && `Skills: ${p.skills}`,
    p.education && `Education: ${p.education}`,
    `TARGET JOB DESCRIPTION:\n${i.jobDescription || "(none provided — optimize for the target role in general)"}`,
    `Tone: ${i.tone}`,
  ].filter(Boolean).join("\n\n");
}

const FREE_INSTRUCTIONS = `You are an expert resume writer and ATS (Greenhouse, Lever, Workday, Taleo) specialist.
Rewrite the candidate's resume to be ATS-optimized: strong action verbs, quantified impact (estimate plausible metrics only from facts given, never invent employers or degrees), keywords from the job description, concise bullets.
atsScore: 0-100 compatibility of the ORIGINAL material with the job description. missingKeywords: exactly 3 important keywords missing from the original. Use empty strings for unknown contact fields. Write in English.`;

const PREMIUM_INSTRUCTIONS = `You are an expert career coach. From the candidate's material produce:
- coverLetter: tailored, 250-350 words, plain text with paragraphs separated by blank lines.
- linkedin: headline (max 220 chars) and about (3 short paragraphs).
- portfolioHtml: a complete, valid single-file HTML5 page using <script src="https://cdn.tailwindcss.com"></script>, modern, responsive, with hero, about, experience, skills and contact sections. No external images.
- interviewPrep: exactly 15 tailored questions each with a STAR-method answer (Situation, Task, Action, Result), and exactly 3 short recruiter cold-outreach messages.
Write in English.`;

export const Route = createFileRoute("/api/generate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = generateInputSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid input", { status: 400 });
        const input = parsed.data;
        const p = input.profile;
        if (!p.resumeText.trim() && !p.experience.trim() && !p.fullName.trim()) {
          return new Response("Please add your resume or basic details.", { status: 400 });
        }
        const isFree = input.part === "free";
        try {
          const stream = await streamResponse({
            model: "openai/gpt-6.1-sol",
            instructions: isFree ? FREE_INSTRUCTIONS : PREMIUM_INSTRUCTIONS,
            input: [{ role: "user", content: profileText(input) }],
            text: {
              format: {
                type: "json_schema",
                name: isFree ? "ats_resume" : "career_kit",
                schema: isFree ? freeSchema : premiumSchema,
                strict: true,
              },
            },
          });
          const encoder = new TextEncoder();
          const body = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const event of stream) {
                  if (event.type === "response.output_text.delta") controller.enqueue(encoder.encode(event.delta));
                }
              } catch (err) {
                console.error("AI stream failed", err);
                controller.enqueue(encoder.encode("\u0000ERROR"));
              }
              controller.close();
            },
          });
          return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        } catch (err) {
          console.error("AI request failed", err);
          if (err instanceof GatewayError && err.httpStatus === 429) return new Response("We're busy right now. Please try again in a minute.", { status: 429 });
          if (err instanceof GatewayError && err.httpStatus === 402) return new Response("AI credits are exhausted. Please try again later.", { status: 402 });
          return new Response("Generation failed. Please try again.", { status: 500 });
        }
      },
    },
  },
});
