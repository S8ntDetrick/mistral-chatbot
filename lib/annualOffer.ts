export const ANNUAL_OFFER = {
  id: "s8nt_annual_90",
  title: "S8NT AI Pro Annual Access",
  cents: 9000,
  standardCents: 23999,
  currency: "usd",
  price: "$90",
  standardPrice: "$239.99",
  savings: "$149.99",
  terms: "$90 today for one year of Pro access starting at launch. Automatically renews for $90 annually starting one year after launch until canceled.",
} as const;

export const ANNUAL_FEATURES = [
  { name: "AI chat", detail: "Ask questions, brainstorm, study Scripture, work through difficult concepts, and get practical help from a Christian AI assistant." },
  { name: "Research", detail: "Investigate biblical and world history, explore historical context, compare sources, and organize your findings for deeper study." },
  { name: "Document creation", detail: "Turn ideas into study guides, lesson plans, reports, outlines, business drafts, and other useful documents." },
  { name: "Image creation", detail: "Bring your imagination to life with original artwork, visual storytelling, illustrations, and creative assets for your projects." },
  { name: "Customizable goal tracker", detail: "Build a tracker around the goals that matter to you. Break them into milestones, customize your habits, and follow your progress over time." },
] as const;
