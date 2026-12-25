import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { listArticles } from "@/lib/articles";
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL, breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: "Articles & Market Analysis — BlackVant" },
  description:
    "BlackVant market intelligence articles and education: how the 7-factor signal engine works, ATR trade plans, forex/crypto/stocks outlooks and how to use the screener.",
  keywords: [
    "BlackVant",
    "market analysis",
    "7-factor engine",
    "technical analysis",
    "ATR trade plan",
    "forex analysis",
    "crypto analysis",
    "stock analysis",
    "market screener",
    "financial education",
  ],
  alternates: { canonical: "/articles" },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/articles`,
    siteName: SITE_NAME,
    title: "Articles & Market Analysis — BlackVant",
    description:
      "BlackVant market intelligence articles and education: how the 7-factor signal engine works, ATR trade plans, forex/crypto/stocks outlooks and how to use the screener.",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant articles and market analysis" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Articles & Market Analysis — BlackVant",
    description: "Explainable market analysis and trading education from BlackVant.",
    images: ["/opengraph-image.png"],
  },
};

export default function ArticlesPage() {
  const articles = listArticles();
  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[440px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-violet/[0.11] blur-[130px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Articles" }]} />
        <div className="max-w-3xl">
          <span className="eyebrow">Articles & Market Analysis</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Market analysis &amp; trading education
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Explainable articles on how BlackVant's 7-factor engine works, ATR-based trade plans, forex/crypto/stocks
            outlooks and how to read the screener. All articles are public and written for search engines and AI
            readers alike.
          </p>
        </div>

        <section
          aria-label="Articles"
          className="mt-12 grid w-full min-w-0 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {articles.map((article) => (
            <article
              key={article.slug}
              className="card overflow-hidden !rounded-2xl flex flex-col h-full border border-line"
            >
              {article.coverImage ? (
                <figure className="m-0 p-0">
                  <img
                    src={article.coverImage}
                    alt={article.title}
                    className="w-full h-48 object-cover bg-white/[0.02]"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              ) : null}
              <div className="p-5 sm:p-6 flex flex-col">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
                    {article.category}
                  </span>
                  <time
                    dateTime={article.updatedAt}
                    className="ml-auto text-[11px] text-faint"
                  >
                    {new Date(article.updatedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </time>
                </div>
                <h2 className="mt-1 mb-3 font-display text-xl font-semibold text-white leading-[1.2] sm:text-lg">
                  <Link href={`/articles/${article.slug}`} className="text-white hover:text-mint transition-colors">
                    {article.title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted line-clamp-3">{article.description}</p>
                <div className="mt-auto pt-4 flex flex-wrap gap-1.5 text-xs text-muted">
                  {article.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-line bg-white/[0.02] px-2 py-0.5 hover:border-mint/30 hover:text-mint transition-colors"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-fg/90">
                  <span className="flex items-center gap-1">
                    <span className="h-1 w-1 rounded-full bg-mint" aria-hidden="true" />
                    {article.readingTime}
                  </span>
                  <span>by {article.author.name}</span>
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Articles", path: "/articles" },
            ]),
          ),
        }}
      />
    </div>
  );
}
