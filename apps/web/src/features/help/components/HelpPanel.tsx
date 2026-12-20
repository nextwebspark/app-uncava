import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { Drawer, Input } from "../../../components/ui";
import { PanelCloseButton } from "../../../components/ui/PanelCloseButton";
import { formatDate } from "../../../lib/format";
import { SUPPORT_EMAIL } from "../../../lib/links";
import { APP_VERSION } from "../../../lib/version";
import { useAuth } from "../../auth/AuthProvider";
import { GuideMarkdown } from "../../docs/components/GuideMarkdown";
import { articlesForPage, HELP_ARTICLES, searchArticles, type HelpArticle } from "../lib/articles";
import type { HelpSection } from "../lib/helpSection";
import { markWhatsNewSeen, WHATS_NEW } from "../lib/whatsNew";
import { helpWording } from "../wording";

/** How many further articles show before "Show more" opens the rest, so the panel scans at a glance. */
const ARTICLES_SHOWN = 4;

const SHORTCUTS: { keys: string; does: string }[] = [
  { keys: "?", get does() { return helpWording.text("helpPanel.openHelp"); } },
  {
    get keys() { return helpWording.text("helpPanel.esc"); },
    get does() { return helpWording.text("helpPanel.closeAMenuDialogOr"); },
  },
  { get keys() { return helpWording.text("helpPanel.cmdEnterCtrlEnter"); }, get does() { return helpWording.text("helpPanel.saveOrSendInMost"); } },
  { keys: "↑ ↓", get does() { return helpWording.text("helpPanel.moveThroughTheWorkspaceAnd"); } },
];

/** Help for the page you're on, the articles, what's new, shortcuts and a way to reach us — in one panel. */
export default function HelpPanel({
  initialSection,
  onClose,
  onNewsSeen,
}: {
  initialSection: HelpSection;
  onClose: () => void;
  onNewsSeen: () => void;
}) {
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  const [article, setArticle] = useState<HelpArticle | null>(null);
  const [allArticles, setAllArticles] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const articleTitleRef = useRef<HTMLHeadingElement>(null);
  const lastOpenedSlug = useRef<string | null>(null);
  const forThisPage = useMemo(() => articlesForPage(pathname), [pathname]);
  const others = useMemo(() => HELP_ARTICLES.filter((candidate) => !forThisPage.includes(candidate)), [forThisPage]);
  const results = useMemo(() => searchArticles(query), [query]);

  // Help is search-first. This runs after the drawer's own focus placement, so it wins.
  useEffect(() => {
    if (initialSection === "whatsNew") {
      document.getElementById("help-whats-new")?.scrollIntoView?.();
      return;
    }
    searchRef.current?.focus();
  }, [initialSection]);

  useEffect(() => {
    if (article) {
      articleTitleRef.current?.focus();
      return;
    }
    if (lastOpenedSlug.current) {
      document.querySelector<HTMLElement>(`[data-help-article="${lastOpenedSlug.current}"]`)?.focus();
    }
  }, [article]);

  const showAllArticles = () => {
    setAllArticles(true);
    // The button goes with the list it opened; the first article it brought in takes the focus.
    const firstNew = others[ARTICLES_SHOWN];
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-help-article="${firstNew?.slug}"]`)?.focus());
  };

  const showWhatsNew = () => {
    setArticle(null);
    setQuery("");
    requestAnimationFrame(() => document.getElementById("help-whats-new")?.scrollIntoView?.());
  };

  const openArticle = (next: HelpArticle) => {
    lastOpenedSlug.current = next.slug;
    setArticle(next);
  };

  return (
    <Drawer open onClose={onClose} label={helpWording.text("helpPanel.help")}>
      <PanelCloseButton onClose={onClose} />
      <div className="border-b border-u-border px-5 pb-4 pt-5">
        {article ? (
          <>
            <button
              type="button"
              onClick={() => setArticle(null)}
              className="mb-1 inline-flex items-center gap-1 rounded text-note text-u-accent hover:underline"
            >
              <Icon d={ICONS.arrowLeft} size={13} />
              {helpWording.text("helpPanel.help")}
            </button>
            <h2 ref={articleTitleRef} tabIndex={-1} className="pr-8 text-subhead font-semibold outline-none">
              {article.title}
            </h2>
          </>
        ) : (
          <>
            <h2 className="text-subhead font-semibold">{helpWording.text("helpPanel.help")}</h2>
            <div className="mt-3">
              <Input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={helpWording.text("helpPanel.searchHelp")}
                aria-label={helpWording.text("helpPanel.searchHelp")}
              />
            </div>
          </>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-body">
        {article ? (
          <div className="[&_h2]:mt-6 [&_h2]:border-0 [&_h2]:pt-0 [&_h2]:text-lead">
            <GuideMarkdown markdown={article.body ?? ""} onNavigate={onClose} />
          </div>
        ) : query.trim() ? (
          <Section title={results.length ? helpWording.text("helpPanel.results") : helpWording.text("helpPanel.nothingFound")}>
            {results.length === 0 ? (
              <p className="text-note text-u-text3">
                {helpWording.rich("helpPanel.tryOtherWordsOrLink", {}, {
                  link: (chunks) => <SupportLink className="text-u-accent hover:underline">{chunks}</SupportLink>,
                })}
              </p>
            ) : (
              <ArticleList articles={results} onOpen={openArticle} />
            )}
          </Section>
        ) : (
          <>
            {forThisPage.length > 0 && (
              <Section title={helpWording.text("helpPanel.helpForThisPage")}>
                <ArticleList articles={forThisPage} onOpen={openArticle} />
              </Section>
            )}
            <Section title={forThisPage.length > 0 ? helpWording.text("helpPanel.moreArticles") : helpWording.text("helpPanel.articles")}>
              <ArticleList articles={allArticles ? others : others.slice(0, ARTICLES_SHOWN)} onOpen={openArticle} />
              {!allArticles && others.length > ARTICLES_SHOWN && (
                <button
                  type="button"
                  onClick={showAllArticles}
                  className="mt-1 rounded text-note font-medium text-u-accent hover:underline"
                >
                  {helpWording.text("helpPanel.showMore", { count: others.length - ARTICLES_SHOWN })}
                </button>
              )}
            </Section>
            <WhatsNew onSeen={onNewsSeen} seenOnArrival={initialSection === "whatsNew"} />
            <Section title={helpWording.text("helpPanel.keyboardShortcuts")}>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                {SHORTCUTS.map((shortcut) => (
                  <div key={shortcut.keys} className="contents">
                    <dt>
                      <kbd className="rounded border border-u-border bg-u-raised px-1.5 py-0.5 font-mono text-meta text-u-text">
                        {shortcut.keys}
                      </kbd>
                    </dt>
                    <dd className="text-note text-u-text2">{shortcut.does}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-u-border px-5 py-3">
        <SupportLink className="inline-flex items-center gap-1.5 text-note font-medium text-u-accent hover:underline">
          <Icon d={ICONS.mail} size={14} />
          {helpWording.text("helpPanel.contactSupport")}
        </SupportLink>
        <button
          type="button"
          onClick={showWhatsNew}
          className="rounded font-mono text-meta text-u-text3 underline decoration-dotted underline-offset-2 hover:text-u-text2"
        >
          {helpWording.text("helpPanel.versionAppVersion", { appVersion: APP_VERSION })}
        </button>
      </div>
    </Drawer>
  );
}

/** Read once it has actually been in view — or the panel was opened at it — so the dot means what it says. */
function WhatsNew({ onSeen, seenOnArrival }: { onSeen: () => void; seenOnArrival: boolean }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const markSeen = () => {
      markWhatsNewSeen();
      onSeen();
    };
    if (seenOnArrival || typeof IntersectionObserver === "undefined") {
      if (seenOnArrival) markSeen();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        markSeen();
        observer.disconnect();
      }
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [onSeen, seenOnArrival]);

  return (
    <Section title={helpWording.text("helpPanel.whatsNew")} id="help-whats-new" sectionRef={ref}>
      <div className="space-y-5">
        {WHATS_NEW.map((release) => (
          <div key={release.version} data-whats-new-release={release.version}>
            <div className="mb-2 flex items-baseline gap-2">
              <span className="font-mono text-note font-medium text-u-text">{release.version}</span>
              <span className="text-meta text-u-text3">{formatDate(release.date)}</span>
            </div>
            <ul className="list-disc space-y-2 pl-4 marker:text-u-text3">
              {release.highlights.map((item) => (
                <li key={item.title}>
                  <div className="text-note font-medium text-u-text">{item.title}</div>
                  <div className="text-note text-u-text3">{item.body}</div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Section({
  title,
  id,
  sectionRef,
  children,
}: {
  title: string;
  id?: string;
  sectionRef?: React.Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <section ref={sectionRef} id={id} className="mb-6 last:mb-0">
      <h3 className="type-micro-label mb-2 font-mono text-u-text3">{title}</h3>
      {children}
    </section>
  );
}

function ArticleList({ articles, onOpen }: { articles: HelpArticle[]; onOpen: (article: HelpArticle) => void }) {
  const rowClass =
    "flex w-full items-start gap-2.5 rounded-u-chip px-2 py-2 text-left hover:bg-u-raised focus-visible:bg-u-raised focus-visible:outline-none";
  return (
    <ul className="-mx-2">
      {articles.map((article) => (
        <li key={article.slug}>
          {article.href ? (
            <Link to={article.href} target="_blank" rel="noopener noreferrer" className={rowClass}>
              <ArticleRow article={article} external />
            </Link>
          ) : (
            <button type="button" data-help-article={article.slug} onClick={() => onOpen(article)} className={rowClass}>
              <ArticleRow article={article} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function ArticleRow({ article, external = false }: { article: HelpArticle; external?: boolean }) {
  return (
    <>
      <Icon d={ICONS.fileText} size={15} className="mt-0.5 flex-none text-u-text3" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-note font-medium text-u-text">
          {article.title}
          {external && (
            <>
              <Icon d={ICONS.externalLink} size={12} className="flex-none text-u-text3" />
              <span className="sr-only">
                {" "}
                {helpWording.text("helpPanel.opensInANewTab")}
              </span>
            </>
          )}
        </span>
        <span className="block text-meta text-u-text3">{article.summary}</span>
      </span>
    </>
  );
}

/** A mailto that names the workspace and the version, so a reply can start from the right place. */
function SupportLink({ className, children }: { className?: string; children: ReactNode }) {
  const { user } = useAuth();
  /** @untranslated Read by Uncava support, in English, whatever the sender reads in. */
  const body = [
    "",
    "",
    "—",
    `Workspace: ${user?.workspace?.name ?? "none"} (${user?.workspace?.id ?? "no id"})`,
    `Version: ${APP_VERSION}`,
  ].join("\n");
  const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Help with Uncava")}&body=${encodeURIComponent(body)}`;
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
