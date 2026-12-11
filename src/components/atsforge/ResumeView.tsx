import type { ResumeData } from "@/lib/atsforge";

/** Single-column, plain-text resume. No tables, images or icons, so ATS parsers read it cleanly. */
export function ResumeView({ resume }: { resume: ResumeData }) {
  const h = resume.header;
  const contact = [h.email, h.phone, h.location, ...h.links].filter(Boolean).join("  |  ");
  return (
    <article
      id="resume-print"
      className="rounded-lg border bg-card p-8 text-[13px] leading-relaxed text-foreground"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <h1 className="text-2xl font-bold">{h.fullName}</h1>
      {h.title && <p className="font-medium">{h.title}</p>}
      {contact && <p className="mt-1">{contact}</p>}
      <h2 className="mt-5 border-b pb-1 text-sm font-bold uppercase tracking-wide">
        Professional Summary
      </h2>
      <p className="mt-2">{resume.summary}</p>
      <h2 className="mt-5 border-b pb-1 text-sm font-bold uppercase tracking-wide">Experience</h2>
      {resume.experience.map((x, i) => (
        <section key={i} className="mt-3">
          <p className="font-bold">
            {x.title}
            {x.company ? `, ${x.company}` : ""}
          </p>
          <p>{[x.location, x.dates].filter(Boolean).join(" | ")}</p>
          <ul className="mt-1 list-disc pl-5">
            {x.bullets.map((b, j) => (
              <li key={j}>{b}</li>
            ))}
          </ul>
        </section>
      ))}
      <h2 className="mt-5 border-b pb-1 text-sm font-bold uppercase tracking-wide">Skills</h2>
      <p className="mt-2">{resume.skills.join(", ")}</p>
      {resume.education.length > 0 && (
        <>
          <h2 className="mt-5 border-b pb-1 text-sm font-bold uppercase tracking-wide">
            Education
          </h2>
          {resume.education.map((e, i) => (
            <p key={i} className="mt-2">
              <span className="font-bold">{e.degree}</span>
              {e.school ? `, ${e.school}` : ""}
              {e.dates ? ` | ${e.dates}` : ""}
            </p>
          ))}
        </>
      )}
    </article>
  );
}
