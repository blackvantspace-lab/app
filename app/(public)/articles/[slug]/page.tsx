import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { findArticle } from "@/lib/articles";
import {
  DEFAULT_TITLE,
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  breadcrumbJsonLd,
} from "@/lib/seo";

interface ArticlePageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) {
    return {
      title: "Article not found — BlackVant",
      description: "The article you requested is not available.",
      alternates: { canonical: "/articles" },
    };
  }

  const url = `${SITE_URL}${article.canonicalPath}`;
  return {
    title: { absolute: `${article.title} — ${SITE_NAME}` },
    description: article.description,
    keywords: [SITE_NAME, "market analysis", article.category, ...article.tags],
    alternates: { canonical: article.canonicalPath },
    openGraph: {
      type: "article",
      url,
      siteName: SITE_NAME,
      title: article.title,
      description: article.description,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.author.name],
      tags: article.tags,
      images: article.coverImage
        ? [{ url: `${SITE_URL}${article.coverImage}`, width: 1200, height: 630, alt: article.title }]
        : [{ url: `${SITE_URL}/opengraph-image.png`, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: article.coverImage
        ? [`${SITE_URL}${article.coverImage}`]
        : [`${SITE_URL}/opengraph-image.png`],
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) notFound();

  const canonicalUrl = `${SITE_URL}${article.canonicalPath}`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${canonicalUrl}#article`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    author: {
      "@type": "Person",
      name: article.author.name,
      jobTitle: article.author.role,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/brand/blackvant-mark.svg`,
      },
    },
    headline: article.title,
    description: article.description,
    articleSection: article.category,
    keywords: article.tags.join(", "),
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    ...(article.coverImage
      ? {
          image: {
            "@type": "ImageObject",
            url: `${SITE_URL}${article.coverImage}`,
            width: 1200,
            height: 630,
          },
        }
      : {}),
  };

  const publishDate = new Date(article.publishedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const updateDate = new Date(article.updatedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[440px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-violet/[0.11] blur-[130px]" aria-hidden="true" />

      <article className="mx-auto w-full max-w-3xl min-w-0 px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <Breadcrumbs items={[
          { name: "Home", href: "/" },
          { name: "Articles", href: "/articles" },
          { name: article.title, href: article.canonicalPath },
        ]} />

        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
              {article.category}
            </span>
            <time dateTime={article.publishedAt} className="text-[11px] text-faint">
              {publishDate}
            </time>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] leading-[1.15]">
            {article.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted">{article.description}</p>
          <div className="mt-6 flex items-center gap-3 text-[11px] font-medium text-fg/90 border-t border-line pt-4">
            <span className="flex items-center gap-1">
              <span className="h-1 w-1 rounded-full bg-mint" aria-hidden="true" />
              {article.readingTime}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1 w-1 rounded-full bg-mint" aria-hidden="true" />
              by {article.author.name} ({article.author.role})
            </span>
            <span>
              Updated {updateDate}
            </span>
          </div>
        </header>

        {/* JSON-LD Article schema for search engines and AI crawlers */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              breadcrumbJsonLd([
                { name: "Home", path: "/" },
                { name: "Articles", path: "/articles" },
                { name: article.title, path: article.canonicalPath },
              ]),
            ),
          }}
        />

        <section aria-label={article.title} className="mt-10 text-sm leading-relaxed text-fg/90 max-w-none">
          {article.content.map((block, i) => {
            switch (block.type) {
              case "heading":
                return (
                  <h2 key={i} className={block.level === 3 ? "mt-8 text-lg" : "mt-10 text-xl"} id={block.text?.toLowerCase().replace(/\s+/g, "-")}>
                    {block.text}
                  </h2>
                );
              case "paragraph":
                return <p key={i} className="mt-6">{block.text}</p>;
              case "list": {
                const Tag = block.ordered ? "ol" : "ul";
                return (
                  <Tag key={i} className="mt-6 space-y-2 list-inside">
                    {block.items?.map((item, j) => (
                      <li key={j} className={block.ordered ? "list-decimal" : "list-disc"}>{item}</li>
                    ))}
                  </Tag>
                );
              }
              case "blockquote":
                return (
                  <blockquote key={i} className="mt-8 border-l border-mint/40 pl-6 italic text-muted">
                    {block.text}{" "}
                    {block.cite && (
                      <cite className="block mt-2 text-[11px] text-faint font-normal">— {block.cite}</cite>
                    )}
                  </blockquote>
                );
              case "image":
                return (
                  <figure key={i} className="mt-8 rounded-xl border border-line overflow-hidden">
                    <img
                      src={block.src ?? article.coverImage ?? "/opengraph-image.png"}
                      alt={block.alt ?? article.title}
                      className="w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    {block.caption && (
                      <figcaption className="mt-2 text-[11px] text-faint text-center">{block.caption}</figcaption>
                    )}
                  </figure>
                );
              default:
                return null;
            }
          })}
        </section>

        <footer className="mt-14 pt-8 border-t border-line text-[11px] text-muted">
          <p className="mb-2">
            {SITE_NAME} provides technical and algorithmic market analysis for information and educational purposes
            only. Nothing in this article constitutes investment, financial, tax or legal advice. Trading involves
            substantial risk of loss.
          </p>
          <Link
            href="/articles"
            className="inline-flex items-center gap-1 text-mint hover:text-mint/80 hover:underline"
          >
            <span>← Back to articles</span>
          </Link>
        </footer>
      </article>
    </div>
  );
}
