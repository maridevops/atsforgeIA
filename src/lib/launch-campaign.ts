export interface CampaignPost {
  id: string;
  channel: string;
  title: string;
  body: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export interface VideoScript {
  id: string;
  platform: string;
  title: string;
  hook: string;
  visuals: string;
  voiceover: string;
  cta: string;
  utmSource: string;
}

export interface SeoArticle {
  id: string;
  slug: string;
  targetKeyword: string;
  title: string;
  metaDescription: string;
  outline: string[];
  body: string;
}

export interface PartnerTemplate {
  id: string;
  audience: string;
  subject: string;
  message: string;
}

export interface FreeChannelGuide {
  channel: string;
  audience: string;
  rules: string;
  bestFormat: string;
}

export interface CalendarDay {
  day: number;
  focus: string;
  channels: string[];
  postIds: string[];
  goal: string;
}

export function buildUtmUrl(
  baseUrl: string,
  source: string,
  medium: string,
  campaign: string,
  path = "/builder",
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const params = new URLSearchParams({
    utm_source: source,
    utm_medium: medium,
    utm_campaign: campaign,
  });
  return `${cleanBase}${path}?${params.toString()}`;
}

export const COMMERCIAL_POSTS: CampaignPost[] = [
  {
    id: "comm-1",
    channel: "LinkedIn",
    title: "Stop Paying $30/Month Just to Fix Your Resume",
    body: "Most resume tools lock a basic ATS score behind a recurring subscription. We built ATSForge differently: paste your resume + target job description to get your 0-100 ATS score, top 3 missing keywords, and a rewritten single-column PDF resume for free. Optional career kits (Cover Letter, Portfolio HTML, 15 STAR Answers) are one-time USD packs starting at $12.",
    utmSource: "linkedin",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_commercial",
  },
  {
    id: "comm-2",
    channel: "X",
    title: "Free ATS Score in 90 Seconds",
    body: "Applying to 30 jobs and hearing silence? Paste your resume + job posting into ATSForge: get your ATS match score, the exact 3 missing keywords, and a clean single-column PDF rewrite — $0, no sign-up, no card.",
    utmSource: "x",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_commercial",
  },
  {
    id: "comm-3",
    channel: "Reddit (r/SideProject)",
    title: "I built a no-subscription ATS resume checker & career kit generator",
    body: "Job hunting is expensive enough without recurring SaaS subscriptions. ATSForge gives anyone a free ATS compatibility score, 3 missing role keywords, and a single-column rewritten PDF without creating an account. If you also want a tailored cover letter, deployable index.html portfolio, or 15 STAR interview answers, they're one-time packs ($12/$24/$35). Would love honest feedback on the free analyzer.",
    utmSource: "reddit",
    utmMedium: "community",
    utmCampaign: "launch_week_sideproject",
  },
  {
    id: "comm-4",
    channel: "LinkedIn",
    title: "Why Your Multi-Column Resume Breaks Workday & Greenhouse",
    body: "Two-column designs, icons, and text boxes often scramble when parsed by Greenhouse, Lever, or Workday. ATSForge converts your existing resume into a clean single-column, text-selectable PDF aligned to the job description — completely free to run.",
    utmSource: "linkedin",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_ats_format",
  },
  {
    id: "comm-5",
    channel: "X",
    title: "Resume + Portfolio Website + 15 STAR Answers from One Input",
    body: "Built for international job seekers who want speed without subscriptions:\n• Free: ATS Score + 3 missing keywords + PDF resume\n• $12: Cover Letter + LinkedIn rewrite\n• $24: Deploy-ready index.html portfolio\n• $35: 15 STAR answers + 3 recruiter cold emails\nTry the free ATS check first:",
    utmSource: "x",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_tiers",
  },
  {
    id: "comm-6",
    channel: "Indie Hackers",
    title: "Launched ATSForge: One-Time USD Career Kit SaaS (Free ATS Analyzer Funnel)",
    body: "Instead of charging a monthly fee to job seekers, we made the core ATS score + keyword diagnosis + single-column PDF rewrite 100% free with zero signup friction, and monetized optional one-time add-on packs via Stripe ($12/$24/$35). Test the free analyzer and tell me where the UX can be sharper:",
    utmSource: "indiehackers",
    utmMedium: "community",
    utmCampaign: "launch_week_ih",
  },
  {
    id: "comm-7",
    channel: "Pinterest",
    title: "Free ATS Resume Score & Keyword Gap Checklist",
    body: "Before hitting Apply, check how applicant tracking systems score your resume against the job description. Get your free 0-100 ATS score, top 3 missing keywords, and clean PDF rewrite in under 2 minutes.",
    utmSource: "pinterest",
    utmMedium: "organic_pin",
    utmCampaign: "launch_week_pin",
  },
  {
    id: "comm-8",
    channel: "LinkedIn",
    title: "Truthful AI Rewriting: Zero Made-Up Jobs or Degrees",
    body: "One big flaw with generic AI resume prompts is hallucinated job titles and fake numbers. ATSForge strictly rewrites only the real facts you provide — sharpening action verbs and keyword alignment while keeping every claim 100% honest. Run a free check on your resume:",
    utmSource: "linkedin",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_truthful",
  },
  {
    id: "comm-9",
    channel: "X",
    title: "Need a Personal Portfolio Site Before Tomorrow's Application?",
    body: "Paste your resume once in ATSForge. Get your free ATS resume first, then optionally unlock a responsive single-file index.html portfolio ($24 one-time) you can drag straight into Netlify Drop or Vercel.",
    utmSource: "x",
    utmMedium: "organic_social",
    utmCampaign: "launch_week_portfolio",
  },
  {
    id: "comm-10",
    channel: "Hacker News (Show HN)",
    title: "Show HN: ATSForge – Free ATS resume parser check + single-column rewrite, no signup",
    body: "I built ATSForge so job seekers can paste a resume + job description and get an instant ATS compatibility score, 3 missing keywords, and a clean single-column printable PDF without creating an account. Paid add-ons (cover letter, single-file Tailwind portfolio HTML, STAR interview prep) are one-time USD purchases rather than subscriptions. Curious for technical and UX critique:",
    utmSource: "hackernews",
    utmMedium: "community",
    utmCampaign: "launch_week_showhn",
  },
];

export const EDUCATIONAL_POSTS: CampaignPost[] = [
  {
    id: "edu-1",
    channel: "LinkedIn",
    title: "How Greenhouse, Lever & Workday Actually Read Your PDF",
    body: "ATS parsers read top-to-bottom, left-to-right plain text. Tables, sidebars, skill progress bars, and image-based PDFs break text extraction. Stick to standard headings (Summary, Experience, Skills, Education), plain text-selectable PDFs, and role-specific keywords from the posting. Test how your current resume scores for free:",
    utmSource: "linkedin",
    utmMedium: "educational",
    utmCampaign: "ats_education",
  },
  {
    id: "edu-2",
    channel: "Reddit (r/resumes)",
    title: "3 Quick Fixes That Improve ATS Keyword Match Without Stuffing",
    body: "1) Mirror exact terminology from the job posting where you genuinely have the skill (e.g., 'CI/CD' vs 'build scripts'). 2) Move your top technical/domain skills into both a dedicated Skills section and the first bullet of relevant roles. 3) Keep formatting single-column so parsers don't split dates from employers. If you want to check your keyword gaps against a posting, you can run a free scan here:",
    utmSource: "reddit",
    utmMedium: "educational",
    utmCampaign: "ats_education",
  },
  {
    id: "edu-3",
    channel: "X",
    title: "The 4-Part STAR Formula Recruiters Actually Grade On",
    body: "Most candidates spend 80% of an interview answer on Situation and 10% on Result. Flip it:\n• Situation: 1 sentence\n• Task: 1 sentence\n• Action: 60% of your answer (what YOU did)\n• Result: clear outcome or metric\nStart by aligning your resume to the role first (free):",
    utmSource: "x",
    utmMedium: "educational",
    utmCampaign: "ats_education",
  },
  {
    id: "edu-4",
    channel: "Dev.to",
    title: "Why Engineering Resumes Get Auto-Rejected Before a Human Sees Them",
    body: "Even strong engineers get filtered out when their resume lists generic duties ('worked on backend services') instead of stack-specific impact matching the job description. Check your top 3 missing keywords and get a clean single-column rewrite free:",
    utmSource: "devto",
    utmMedium: "educational",
    utmCampaign: "ats_education",
  },
  {
    id: "edu-5",
    channel: "LinkedIn",
    title: "Before vs. After: Turning Passive Resume Bullets Into High-Signal Impact",
    body: "Passive: 'Responsible for managing client onboarding and answering tickets.'\nHigh-Signal: 'Owned onboarding workflows for B2B accounts, resolving technical support escalations and standardizing setup documentation.'\nNo invented metrics — just clear ownership and verbs. Try a free rewrite on your own bullets:",
    utmSource: "linkedin",
    utmMedium: "educational",
    utmCampaign: "ats_education",
  },
];

export const VIDEO_SCRIPTS: VideoScript[] = [
  {
    id: "vid-1",
    platform: "TikTok / YouTube Shorts",
    title: "Why Your Resume Gets Rejected in 6 Seconds (Screen Recording)",
    hook: "Stop sending two-column resumes to Workday and Greenhouse.",
    visuals:
      "Screen recording of a flashy 2-column resume turning into scrambled plain text, then pasting text into ATSForge /builder and revealing the 0-100 ATS score + 3 missing keywords.",
    voiceover:
      "Fancy resume templates look great to humans, but ATS parsers scramble columns and icons. Paste your resume and the job posting into ATSForge. In under a minute you get your ATS score, the exact 3 missing keywords, and a clean single-column PDF rewrite — completely free, no sign-up.",
    cta: "Link in bio — run your free ATS resume check before your next application.",
    utmSource: "shorts",
  },
  {
    id: "vid-2",
    platform: "YouTube Shorts / Reels",
    title: "Before vs. After Resume Bullet Rewrite (Kinetic Text)",
    hook: "Here is why 'Responsible for...' is killing your interview rate.",
    visuals:
      "Clean bold typography on light background showing a weak red bullet morphing into an ATS-optimized green bullet, followed by ATSForge PDF download click.",
    voiceover:
      "Recruiters scan for action and alignment, not job descriptions copied from HR. ATSForge keeps every fact 100% truthful to your real career, sharpens your action verbs, and exports a clean ATS-safe PDF for free.",
    cta: "Try the free ATS checker at the link in bio.",
    utmSource: "reels",
  },
  {
    id: "vid-3",
    platform: "TikTok / YouTube Shorts",
    title: "Turn Your Resume Into a Personal Portfolio Website in 60 Seconds",
    hook: "Still applying with only a PDF when you could attach a live portfolio link?",
    visuals:
      "Screen capture of ATSForge Web Portfolio tab previewing the generated responsive Tailwind portfolio, clicking Download index.html, and dragging it into Netlify Drop.",
    voiceover:
      "After getting your free ATS resume on ATSForge, you can generate a single-file responsive portfolio site from the exact same experience — download index.html and drop it online in seconds. One-time payment, zero subscriptions.",
    cta: "Start with your free ATS resume check — link in bio.",
    utmSource: "tiktok",
  },
  {
    id: "vid-4",
    platform: "YouTube Shorts",
    title: "No More $29/Month Resume Subscriptions",
    hook: "Why are job seekers paying monthly subscriptions for tools they only need for one job search?",
    visuals:
      "Side-by-side comparison graphic: '$29/mo recurring subscription' crossed out vs. ATSForge '$0 Free ATS Resume + One-time packs'.",
    voiceover:
      "Job hunting shouldn't lock you into another monthly bill. ATSForge gives you the ATS score, missing keywords, and rewritten PDF completely free — and optional career kits are strictly one-time USD payments.",
    cta: "Check your ATS score free — link in bio.",
    utmSource: "youtube_shorts",
  },
  {
    id: "vid-5",
    platform: "TikTok / Reels",
    title: "15 STAR Interview Questions Generated From Your Own Resume",
    hook: "Got an interview next week and don't know what they'll ask?",
    visuals:
      "Screen capture scrolling through ATSForge Interview Prep tab showing tailored behavioral questions, STAR answers, and 3 recruiter outreach messages.",
    voiceover:
      "Most interview prep guides give generic questions that don't match your background. ATSForge maps your actual resume against the target job description to build 15 STAR-method answers and 3 recruiter outreach messages.",
    cta: "Start free with your ATS score — link in bio.",
    utmSource: "tiktok",
  },
];

export const SEO_ARTICLES: SeoArticle[] = [
  {
    id: "seo-1",
    slug: "how-to-beat-ats-resume-filters-2026",
    targetKeyword: "free ats resume checker and rewrite",
    title: "How Applicant Tracking Systems (ATS) Score Your Resume — And How to Fix Gaps Fast",
    metaDescription:
      "Learn how Greenhouse, Lever, Workday, and Taleo parse resumes, why formatting breaks extraction, and how to run a free ATS keyword gap check.",
    outline: [
      "What an ATS actually does when you click Apply",
      "The 5 formatting mistakes that hide your experience from parsers",
      "How to align keywords truthfully with a job description",
      "Single-column PDF checklist (text-selectable vs. image-exported)",
      "Run a free 90-second ATS check with ATSForge",
    ],
    body: "Applicant Tracking Systems (ATS) like Greenhouse, Lever, Workday, and Taleo extract plain text from uploaded resumes so recruiters can search and filter candidates by role skills. Multi-column layouts, text boxes, graphics, and non-standard section headers frequently scramble dates and skills during parsing. To maximize readability: use a single-column layout, export a text-selectable PDF, keep section headings standard (Summary, Experience, Skills, Education), and mirror exact job-description terminology wherever it truthfully reflects your background. You can benchmark your resume against any job description for free on ATSForge to see your 0-100 match score, top 3 missing keywords, and an ATS-ready single-column rewrite.",
  },
  {
    id: "seo-2",
    slug: "star-method-interview-answers-guide",
    targetKeyword: "star method interview answers tailored to resume",
    title: "How to Turn Your Resume Bullets Into High-Scoring STAR Interview Answers",
    metaDescription:
      "Step-by-step framework for converting real resume experience into concise Situation, Task, Action, and Result interview stories.",
    outline: [
      "Why interviewers use behavioral STAR rubrics",
      "Allocating speaking time: 15% Context, 65% Action, 20% Result",
      "Mapping 5 core projects from your resume to 15 common questions",
      "How to follow up with hiring managers without sounding pushy",
    ],
    body: "Behavioral interviews evaluate past execution as a predictor of future performance. The mistake most candidates make is describing team context for two minutes and rushing past their individual contribution. Instead, pull 4 to 6 real accomplishments from your resume and structure each into Situation (1 sentence), Task (1 sentence), Action (specific steps and decisions you owned), and Result (measurable or observable outcome). ATSForge helps you start with a clean ATS resume for free, and its Interview Ready pack generates 15 role-tailored STAR answers grounded strictly in your actual career history.",
  },
  {
    id: "seo-3",
    slug: "single-file-developer-and-career-portfolio-guide",
    targetKeyword: "personal portfolio website from resume html",
    title: "Why Adding a Clean Personal Portfolio Link Makes Your Application Stand Out",
    metaDescription:
      "How a fast, responsive single-file HTML portfolio complements your ATS PDF resume and can be deployed for free in under two minutes.",
    outline: [
      "When a recruiter clicks your header link after ATS screening",
      "What belongs on a 1-page career portfolio (Hero, About, Experience, Skills, Contact)",
      "Zero-cost hosting with Netlify Drop or Vercel",
      "Generating a responsive index.html directly from your resume",
    ],
    body: "Passing the ATS filter gets your resume in front of a recruiter; giving them a crisp personal portfolio link helps you stand out during the 30-second human review. A strong single-page portfolio needs zero bloat: a clear role headline, concise bio, structured experience timeline, core skills, and direct contact links. With ATSForge, you can start with your free ATS resume and optionally generate a clean, deploy-ready single-file index.html portfolio tailored to your background — ready to publish for free on Netlify Drop or Vercel.",
  },
];

export const PARTNER_TEMPLATES: PartnerTemplate[] = [
  {
    id: "part-1",
    audience: "Career & Job Search Newsletter Curators",
    subject: "Free no-signup ATS resume checker for your readers",
    message:
      "Hi [Name],\n\nI follow [Newsletter Name] and appreciate your practical job-search tips. I built ATSForge, a free ATS resume score + keyword gap analyzer that outputs a single-column PDF rewrite with zero signup or card required.\n\nWould you like to test it for an upcoming 'Free Tools' section? Happy to share a custom tracking link or a 100% free Interview Ready pack for you to review first.\n\nBest,\nATSForge Founder",
  },
  {
    id: "part-2",
    audience: "Coding Bootcamp & Tech Career Advisors",
    subject: "Free ATS resume check tool for your graduating cohort",
    message:
      "Hi [Name],\n\nPreparing graduates to pass Greenhouse and Lever filters takes huge advisor time. ATSForge gives students a free 0-100 ATS score, top 3 missing keywords against any posting, and a truthful single-column PDF rewrite (no invented experience, no signup wall).\n\nHappy to share access so your career team can evaluate it for your student resource list.\n\nBest,\nATSForge Founder",
  },
  {
    id: "part-3",
    audience: "YouTube & TikTok Career Educators",
    subject: "Quick tool demo idea: free ATS checker (no subscription trap)",
    message:
      "Hi [Name],\n\nLoved your recent video on [Topic]. Many viewers complain that resume checkers force a monthly subscription just to see their score. ATSForge makes the ATS score, keyword gaps, and rewritten PDF 100% free — with optional one-time packs ($12-$35) instead of subscriptions.\n\nIf you ever cover free job-search tools, I'd love to send you a free full-access link to test it.\n\nBest,\nATSForge Founder",
  },
  {
    id: "part-4",
    audience: "University Career Centers",
    subject: "Free single-column ATS resume formatting check for students",
    message:
      "Hi [Name],\n\nI wanted to share a lightweight free tool for students preparing resumes for internship and full-time applications: ATSForge checks resume compatibility against a target job description, highlights 3 missing keywords, and formats a clean single-column PDF with no account creation required.\n\nFeel free to test it and include it in your student career portal if helpful.\n\nBest,\nATSForge Founder",
  },
  {
    id: "part-5",
    audience: "LinkedIn Career Coaches & Resume Writers",
    subject: "Fast ATS baseline checker for your coaching clients",
    message:
      "Hi [Name],\n\nSaw your post about ATS keyword alignment. We built ATSForge so candidates can run a free baseline ATS score and clean single-column rewrite before coaching sessions — without getting locked into a recurring SaaS fee.\n\nIf you'd like to test the full kit (including STAR interview prep and portfolio HTML), happy to unlock a complimentary review session for you.\n\nBest,\nATSForge Founder",
  },
];

export const FREE_CHANNELS: FreeChannelGuide[] = [
  {
    channel: "Reddit (r/SideProject, r/InternetIsBeautiful, r/resumes)",
    audience: "Global job seekers, builders, and tech workers",
    rules:
      "Never spam links. In r/resumes, give genuine line-by-line advice first and only mention tools when explicitly permitted by sub rules. Use r/SideProject for honest founder launch posts asking for feedback.",
    bestFormat: "Problem-first founder story + free no-signup analyzer link",
  },
  {
    channel: "Product Hunt & AlternativeTo",
    audience: "Early adopters, tech professionals, international SaaS buyers",
    rules:
      "Prepare clean screenshots (no fake testimonials), transparent pricing ($0 free + one-time USD packs), and respond authentically to comments.",
    bestFormat: "Launch listing emphasizing 'No Subscriptions, One-Time USD Packs'",
  },
  {
    channel: "Hacker News (Show HN)",
    audience: "Engineers, PMs, and tech leaders worldwide",
    rules:
      "Strict non-marketing tone. Explain the architecture, why no-signup free ATS parsing matters, and welcome technical criticism.",
    bestFormat: "Concise Show HN post + direct link to /builder",
  },
  {
    channel: "LinkedIn (Organic Posts & Comments)",
    audience: "Active international job seekers and recruiters",
    rules:
      "Share educational before/after bullet rewrites and ATS parsing tips; place the link in the first comment or clear single CTA without spam tagging.",
    bestFormat: "Educational carousel or short text breakdown with honest sample output",
  },
  {
    channel: "X (Twitter) & Indie Hackers",
    audience: "Tech workers, remote job seekers, indie community",
    rules: "Lead with concrete utility and build-in-public updates; avoid automated reply spam.",
    bestFormat: "Short thread showing free ATS score -> single-column PDF workflow",
  },
  {
    channel: "YouTube Shorts, TikTok & Pinterest",
    audience: "High-intent broad job-search audience (US, UK, CA, EU, AU)",
    rules:
      "Screen-recording and kinetic-text videos require zero personal camera exposure. Link directly to the free ATS analyzer with UTM parameters.",
    bestFormat: "20-35s screen demo of ATS score + missing keyword fix",
  },
  {
    channel: "Dev.to, Hashnode & Medium",
    audience: "Developers and knowledge workers searching Google for ATS tips",
    rules:
      "Publish complete, genuinely useful educational guides with canonical SEO titles and a natural callout to the free ATS analyzer.",
    bestFormat: "Long-form SEO articles (use the 3 articles in this kit)",
  },
];

export const SEVEN_DAY_CALENDAR: CalendarDay[] = [
  {
    day: 1,
    focus: "Soft Launch & Feedback Loop",
    channels: ["Reddit (r/SideProject)", "Indie Hackers", "X"],
    postIds: ["comm-3", "comm-6", "comm-2"],
    goal: "Drive first 50+ free ATS analyses and verify real-world conversion flow",
  },
  {
    day: 2,
    focus: "ATS Parsing Education + Short Video #1",
    channels: ["LinkedIn", "TikTok / YouTube Shorts"],
    postIds: ["edu-1", "vid-1"],
    goal: "Capture high-intent job seekers frustrated by auto-rejections",
  },
  {
    day: 3,
    focus: "Developer & Tech Audience Push",
    channels: ["Hacker News (Show HN)", "Dev.to"],
    postIds: ["comm-10", "edu-4"],
    goal: "Acquire high-LTV engineering candidates likely to buy Pro Portfolio ($24)",
  },
  {
    day: 4,
    focus: "SEO Article #1 + Partner Outreach Wave 1",
    channels: ["Medium / Hashnode", "Email (5 newsletters & bootcamps)"],
    postIds: ["seo-1", "part-1", "part-2"],
    goal: "Seed evergreen organic search traffic and recurring free referral partners",
  },
  {
    day: 5,
    focus: "Portfolio & No-Subscription Angle",
    channels: ["X", "Pinterest", "YouTube Shorts"],
    postIds: ["comm-9", "comm-7", "vid-3"],
    goal: "Highlight $24 Pro Portfolio single-file website differentiator",
  },
  {
    day: 6,
    focus: "STAR Interview Prep & Educational Value",
    channels: ["LinkedIn", "TikTok / Reels", "SEO Article #2"],
    postIds: ["edu-3", "vid-5", "seo-2"],
    goal: "Convert active interviewees into the $35 Interview Ready pack",
  },
  {
    day: 7,
    focus: "Funnel Review & High-Performer Double-Down",
    channels: ["LinkedIn", "X", "Admin Analytics Review"],
    postIds: ["comm-1", "comm-8", "edu-5"],
    goal: "Inspect real UTM conversion data in /admin and double down on top source",
  },
];

export const FIRST_TEN_CUSTOMERS_STRATEGY: string[] = [
  "1. Lead exclusively with the Free ATS Check (/builder) — zero signup friction drives 5–10x higher top-of-funnel volume than linking directly to a pricing page.",
  "2. Focus Days 1–3 on English-speaking tech and white-collar communities (r/SideProject, Show HN, Indie Hackers, Dev.to, LinkedIn) where $12–$35 USD one-time purchases are impulse-friendly.",
  "3. Publish 2 faceless 30-second screen-recording demos (TikTok / YouTube Shorts / Reels) showing the real free ATS score -> missing keywords -> PDF flow.",
  "4. Send 10 personalized, non-spam partner emails (using Templates 1–5) to job-search newsletter curators and coding bootcamp career advisors — a single newsletter feature can deliver your first 5–10 paying customers.",
  "5. Review real UTM traffic & checkout conversion daily in /admin; check where users drop off (builder vs. results paywall) and promote the highest-converting angle (typically Pro Portfolio $24 or Interview Ready $35).",
];
