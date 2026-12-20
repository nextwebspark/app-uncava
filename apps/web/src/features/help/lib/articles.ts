import { MCP_GUIDE_PATH } from "../../docs/lib/paths";
import { SHORTLIST_OFFERED } from "../../triage/lib/triageStages";
import { helpWording } from "../wording";

const bodies = import.meta.glob<string>("../../../../../../docs/help/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export interface HelpArticle {
  slug: string;
  title: string;
  summary: string;
  /** Pages it is the help for, matched against the path. */
  pages: RegExp[];
  /** Markdown drawn in the panel; null for a guide that is its own page. */
  body: string | null;
  href?: string;
}

const CATALOG: Omit<HelpArticle, "body">[] = [
  {
    slug: "words",
    get title() { return helpWording.text("articles.theWordsUncavaUses"); },
    get summary() { return helpWording.text("articles.positionUniverseExecutiveCandidateAnd"); },
    pages: [],
  },
  {
    slug: "filter-the-market",
    get title() { return helpWording.text("articles.filterTheMarket"); },
    get summary() { return helpWording.text("articles.findTargetCompaniesOnStrategy"); },
    pages: [/^\/projects\/[^/]+\/strategy/],
  },
  {
    slug: "companies-pages",
    get title() { return helpWording.text("articles.inUniverseShortlistedAndDeclined"); },
    get summary() { return helpWording.text("articles.decideAboutCompaniesAndKeep"); },
    pages: [/^\/projects\/[^/]+\/companies/],
  },
  {
    slug: "find-executives",
    get title() { return helpWording.text("articles.findExecutives"); },
    get summary() { return helpWording.text("articles.letUncavaMapThePeople"); },
    pages: [/^\/projects\/[^/]+\/companies\/universe/],
  },
  {
    slug: "import-spreadsheet",
    get title() { return helpWording.text("articles.importASpreadsheet"); },
    get summary() { return helpWording.text("articles.bringALongListYou"); },
    pages: [/^\/projects\/[^/]+\/companies/],
  },
  {
    slug: "chrome-extension",
    get title() { return helpWording.text("articles.uncavaCaptureForChrome"); },
    get summary() { return helpWording.text("articles.addCompaniesAndExecutivesStraight"); },
    pages: [/^\/projects\/[^/]+\/companies/, /^\/candidates/],
  },
  {
    slug: "outreach-conversations",
    get title() { return helpWording.text("articles.workYourConversations"); },
    get summary() { return helpWording.text("articles.everyoneInConversationOneExecutives"); },
    pages: [/^\/projects\/[^/]+\/outreach\/?$/],
  },
  {
    slug: "outreach-mailbox",
    get title() { return helpWording.text("articles.outreachAndYourMailbox"); },
    get summary() { return helpWording.text("articles.connectYourMailboxAndSend"); },
    pages: [/^\/projects\/[^/]+\/outreach/],
  },
  {
    slug: "ai-apps",
    get title() { return helpWording.text("articles.connectClaudeChatGPTOrCursor"); },
    get summary() { return helpWording.text("articles.askAnAiAppAbout"); },
    pages: [/^\/settings\/ai-apps/],
    href: MCP_GUIDE_PATH,
  },
];

export const HELP_ARTICLES: HelpArticle[] = CATALOG.filter(
  (article) => SHORTLIST_OFFERED || article.slug !== "companies-pages",
).map((article) =>
  Object.defineProperties({} as HelpArticle, {
    ...Object.getOwnPropertyDescriptors(article),
    body: { value: article.href ? null : (bodies[`../../../../../../docs/help/${article.slug}.md`] ?? ""), enumerable: true },
  }),
);

export function articlesForPage(pathname: string): HelpArticle[] {
  return HELP_ARTICLES.filter((article) => article.pages.some((page) => page.test(pathname))).slice(0, 3);
}

/** Every word of the query somewhere in the article; a title match ranks above a summary match, above the text. */
export function searchArticles(query: string): HelpArticle[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const rankOf = (article: HelpArticle) => {
    const title = article.title.toLowerCase();
    const summary = article.summary.toLowerCase();
    const body = (article.body ?? "").toLowerCase();
    if (!words.every((word) => `${title} ${summary} ${body}`.includes(word))) return null;
    if (words.every((word) => title.includes(word))) return 0;
    if (words.every((word) => `${title} ${summary}`.includes(word))) return 1;
    return 2;
  };
  return HELP_ARTICLES.map((article) => ({ article, rank: rankOf(article) }))
    .filter((hit): hit is { article: HelpArticle; rank: number } => hit.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.article);
}
