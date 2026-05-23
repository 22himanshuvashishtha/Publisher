/**
 * BuzzStromeMedia Free Content Engine
 *
 * Fetches news from NewsData.io, rewrites with AI, saves to data/articles.json.
 *
 * Recommended: Groq (free, no credit card) — set AI_PROVIDER=groq
 *
 * Setup:
 *   npm install axios @google/generative-ai
 *
 * .env.local keys (use ONE provider):
 *   AI_PROVIDER=groq
 *   GROQ_API_KEY=your_groq_key          ← recommended (free at console.groq.com)
 *   NEXT_PUBLIC_NEWSDATA_API_KEY=...
 *
 * Alternatives:
 *   AI_PROVIDER=gemini  + GEMINI_API_KEY
 *   AI_PROVIDER=openai  + OPENAI_API_KEY
 *   AI_PROVIDER=anthropic  + ANTHROPIC_API_KEY
 *
 * Run:
 *   npm run content-engine              # quick run (~30 articles)
 *   npm run content-engine:bulk         # target ~500 articles (last 20 days)
 *   npm run content-engine:append       # add more without deleting existing
 *
 * Custom:
 *   node free-content-engine.js --days=15 --per-category=84 --max-total=500 --append
 *   node free-content-engine.js --max-rewrite=100 --append   # rewrite 100 then stop (resume later)
 */

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const LATEST_API_URL = "https://newsdata.io/api/1/latest";
const ARCHIVE_API_URL = "https://newsdata.io/api/1/archive";
const PAGE_SIZE = 10;
const NEWS_FETCH_DELAY_MS = 1500;
const MAX_RETRIES = 8;
const DEFAULT_QUOTA_WAIT_MS = 60000;
const OUTPUT_PATH = path.join(__dirname, "data", "articles.json");
const APP_MIRROR_PATH = path.join(__dirname, "src", "data", "articles.json");

const PROVIDERS = {
  groq: {
    name: "Groq",
    model: "llama-3.1-8b-instant",
    rateLimitMs: 2500,
    envKey: "GROQ_API_KEY",
  },
  gemini: {
    name: "Google Gemini",
    model: "gemini-2.0-flash",
    rateLimitMs: 5000,
    envKey: "GEMINI_API_KEY",
  },
  openai: {
    name: "OpenAI",
    model: "gpt-4o-mini",
    rateLimitMs: 1000,
    envKey: "OPENAI_API_KEY",
  },
  anthropic: {
    name: "Anthropic Claude",
    model: "claude-3-5-haiku-latest",
    rateLimitMs: 2000,
    envKey: "ANTHROPIC_API_KEY",
  },
};

const CATEGORY_MAP = [
  { siteCategory: "Sports", apiCategory: "sports" },
  { siteCategory: "Politics", apiCategory: "politics" },
  { siteCategory: "Entertainment", apiCategory: "entertainment" },
  { siteCategory: "Science", apiCategory: "science" },
  { siteCategory: "Jobs", apiCategory: "business" },
  { siteCategory: "Other", apiCategory: "top" },
];

const JOURNALIST_PROMPT = `You are a professional journalist for BuzzStromeMedia. Rewrite the following news summary into a unique, engaging, and original long-form article of 600-800 words. Create a new, catchy title. Do not copy the original text directly.

Structure requirements:
- Write 6 to 8 paragraphs total
- Include 2 or 3 <h2> subheadings to break up sections
- Include 1 <blockquote> with a compelling quote or key insight (can be paraphrased)
- Open with a strong hook paragraph and end with a forward-looking conclusion
- Use vivid, specific details to make the story feel full and professional

Return ONLY valid JSON (no markdown fences) with this exact shape:
{
  "title": "Your new catchy title",
  "content": "<p>Opening hook...</p><h2>First Section</h2><p>...</p><blockquote>...</blockquote><h2>Second Section</h2><p>...</p><h2>What's Next</h2><p>Conclusion...</p>"
}

Use HTML tags: <p>, <h2>, and <blockquote> only. Keep the entire JSON on valid single lines — escape all quotes and do not put raw line breaks inside JSON strings.`;

function parseCliArgs() {
  const args = {
    days: 20,
    perCategory: 84,
    maxTotal: 500,
    maxRewrite: 500,
    append: true,
    useArchive: false,
  };

  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--days=")) args.days = Number(arg.split("=")[1]);
    if (arg.startsWith("--per-category=")) args.perCategory = Number(arg.split("=")[1]);
    if (arg.startsWith("--max-total=")) args.maxTotal = Number(arg.split("=")[1]);
    if (arg.startsWith("--max-rewrite=")) args.maxRewrite = Number(arg.split("=")[1]);
    if (arg === "--append") args.append = true;
    if (arg === "--overwrite") args.append = false;
    if (arg === "--archive") args.useArchive = true;
    if (arg === "--no-archive") args.useArchive = false;
    if (arg === "--quick") {
      args.days = 2;
      args.perCategory = 5;
      args.maxTotal = 30;
      args.maxRewrite = 30;
      args.useArchive = false;
    }
  }

  return args;
}

function getDateRange(daysBack) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - daysBack);
  return {
    fromDate: from.toISOString().slice(0, 10),
    toDate: to.toISOString().slice(0, 10),
  };
}

function isWithinDays(pubDate, daysBack) {
  const parsed = new Date(pubDate);
  if (Number.isNaN(parsed.getTime())) return true;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysBack);
  return parsed >= cutoff;
}

function loadExistingArticles() {
  if (!fs.existsSync(OUTPUT_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf8"));
  } catch {
    return [];
  }
}

function articleFingerprint(title, category) {
  return `${category}|${title}`.toLowerCase().trim();
}

function loadEnvLocal() {
  const envPath = path.join(__dirname, ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error("Missing .env.local — add your API keys (see .env.local.example)");
  }

  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function detectProvider() {
  const explicit = process.env.AI_PROVIDER?.toLowerCase();
  if (explicit && PROVIDERS[explicit]) return explicit;

  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";

  throw new Error(
    "No AI provider configured. Add GROQ_API_KEY (free at console.groq.com) or set AI_PROVIDER in .env.local"
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slugify(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function uniqueSlug(title, usedSlugs) {
  let slug = slugify(title) || "article";
  let candidate = slug;
  let counter = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${slug}-${counter}`;
    counter += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function formatDate(pubDate) {
  const parsed = new Date(pubDate);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function buildExcerpt(htmlContent, maxLength = 160) {
  const plain = stripHtml(htmlContent);
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trim()}...`;
}

function parseAiJson(text) {
  let cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  const blockMatch = cleaned.match(/\{[\s\S]*\}/);
  if (blockMatch) cleaned = blockMatch[0];

  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed.title || !parsed.content) {
      throw new Error("AI response missing title or content");
    }
    return parsed;
  } catch (firstError) {
    const fixed = cleaned.replace(/"((?:[^"\\]|\\.)*)"/g, (match, inner) => {
      if (!/[\r\n\t]/.test(inner)) return match;
      const escaped = inner
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/\r\n/g, "\\n")
        .replace(/\n/g, "\\n")
        .replace(/\r/g, "\\n")
        .replace(/\t/g, "\\t");
      return `"${escaped}"`;
    });

    try {
      const parsed = JSON.parse(fixed);
      if (!parsed.title || !parsed.content) {
        throw new Error("AI response missing title or content");
      }
      return parsed;
    } catch {
      const titleMatch = cleaned.match(/"title"\s*:\s*"([\s\S]*?)"\s*,/i);
      const contentMatch = cleaned.match(/"content"\s*:\s*"([\s\S]*?)"\s*\}?$/i);

      if (titleMatch && contentMatch) {
        return {
          title: titleMatch[1].replace(/[\r\n\t]+/g, " ").replace(/\\"/g, '"').trim(),
          content: contentMatch[1]
            .replace(/\\n/g, " ")
            .replace(/\\"/g, '"')
            .replace(/[\r\n\t]+/g, " ")
            .trim(),
        };
      }

      throw new Error(`Invalid AI JSON: ${firstError.message}`);
    }
  }
}

function isQuotaError(error) {
  const msg = (error.message || String(error)).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("too many requests") ||
    msg.includes("rate limit")
  );
}

function parseRetryDelayMs(error) {
  const msg = error.message || String(error);
  const retryInMatch = msg.match(/retry in (\d+(?:\.\d+)?)\s*s/i);
  if (retryInMatch) return Math.ceil(parseFloat(retryInMatch[1]) * 1000) + 3000;
  const retryDelayMatch = msg.match(/retryDelay["'\s:]*"?(\d+(?:\.\d+)?)s/i);
  if (retryDelayMatch) return Math.ceil(parseFloat(retryDelayMatch[1]) * 1000) + 3000;
  return DEFAULT_QUOTA_WAIT_MS;
}

function saveArticles(articles) {
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(APP_MIRROR_PATH), { recursive: true });
  const json = `${JSON.stringify(articles, null, 2)}\n`;
  fs.writeFileSync(OUTPUT_PATH, json, "utf8");
  fs.writeFileSync(APP_MIRROR_PATH, json, "utf8");
}

function buildUserPrompt(originalTitle, originalContent) {
  return `${JOURNALIST_PROMPT}

ORIGINAL TITLE:
${originalTitle}

ORIGINAL SUMMARY:
${originalContent}`;
}

async function rewriteWithGroq(apiKey, model, originalTitle, originalContent) {
  const response = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model,
      messages: [{ role: "user", content: buildUserPrompt(originalTitle, originalContent) }],
      temperature: 0.7,
      max_tokens: 4096,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 120000,
    }
  );

  const text = response.data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Groq returned empty response");
  return parseAiJson(text);
}

async function rewriteWithOpenAI(apiKey, model, originalTitle, originalContent) {
  const response = await axios.post(
    "https://api.openai.com/v1/chat/completions",
    {
      model,
      messages: [{ role: "user", content: buildUserPrompt(originalTitle, originalContent) }],
      temperature: 0.7,
      max_tokens: 4096,
    },
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 120000,
    }
  );

  const text = response.data?.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned empty response");
  return parseAiJson(text);
}

async function rewriteWithAnthropic(apiKey, model, originalTitle, originalContent) {
  const response = await axios.post(
    "https://api.anthropic.com/v1/messages",
    {
      model,
      max_tokens: 4096,
      messages: [{ role: "user", content: buildUserPrompt(originalTitle, originalContent) }],
    },
    {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      timeout: 120000,
    }
  );

  const text = response.data?.content?.[0]?.text;
  if (!text) throw new Error("Anthropic returned empty response");
  return parseAiJson(text);
}

async function rewriteWithGemini(apiKey, model, originalTitle, originalContent) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const geminiModel = genAI.getGenerativeModel({ model });
  const result = await geminiModel.generateContent(
    buildUserPrompt(originalTitle, originalContent)
  );
  return parseAiJson(result.response.text());
}

async function rewriteArticle(provider, config, originalTitle, originalContent) {
  const apiKey = process.env[config.envKey];

  switch (provider) {
    case "groq":
      return rewriteWithGroq(apiKey, config.model, originalTitle, originalContent);
    case "openai":
      return rewriteWithOpenAI(apiKey, config.model, originalTitle, originalContent);
    case "anthropic":
      return rewriteWithAnthropic(apiKey, config.model, originalTitle, originalContent);
    case "gemini":
      return rewriteWithGemini(apiKey, config.model, originalTitle, originalContent);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

async function rewriteWithRetry(provider, config, originalTitle, originalContent) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await rewriteArticle(provider, config, originalTitle, originalContent);
    } catch (error) {
      lastError = error;
      const message =
        error.response?.data?.error?.message || error.message || "Unknown error";
      lastError = new Error(message);

      if (isQuotaError(lastError) && attempt < MAX_RETRIES) {
        const waitMs = parseRetryDelayMs(lastError);
        console.log(
          `  -> Rate limit (429). Waiting ${(waitMs / 1000).toFixed(1)}s, retry ${attempt}/${MAX_RETRIES - 1}...`
        );
        await sleep(waitMs);
        continue;
      }

      const isJsonError = lastError.message.includes("JSON") || lastError.message.includes("parse");
      if (isJsonError && attempt < MAX_RETRIES) {
        console.log(`  -> Bad JSON from AI, retrying ${attempt}/${MAX_RETRIES - 1}...`);
        await sleep(1500);
        continue;
      }

      throw lastError;
    }
  }

  throw lastError;
}

async function fetchNewsPage(apiKey, apiCategory, options) {
  const { endpoint, page, fromDate, toDate } = options;
  const isArchive = endpoint === ARCHIVE_API_URL;

  const params = {
    apikey: apiKey,
    category: apiCategory,
    size: PAGE_SIZE,
    language: "en",
  };

  if (isArchive && fromDate && toDate) {
    params.from_date = fromDate;
    params.to_date = toDate;
  }

  if (page) params.page = page;

  const response = await axios.get(endpoint, { params, timeout: 30000 });

  if (response.data?.status === "error") {
    throw new Error(response.data.message || "NewsData.io returned an error");
  }

  return {
    results: response.data?.results || [],
    nextPage: response.data?.nextPage || null,
  };
}

async function fetchCategoryArticlesBulk(apiKey, apiCategory, settings) {
  const { targetCount, fromDate, toDate, days, useArchive } = settings;
  const collected = [];
  const seenLinks = new Set();
  let page = null;
  let endpoint = useArchive ? ARCHIVE_API_URL : LATEST_API_URL;
  let archiveBlocked = !useArchive;
  let pageNum = 0;
  const maxPages = Math.ceil(targetCount / PAGE_SIZE) + 2;

  while (collected.length < targetCount && pageNum < maxPages) {
    pageNum += 1;

    try {
      const { results, nextPage } = await fetchNewsPage(apiKey, apiCategory, {
        endpoint,
        page,
        fromDate,
        toDate,
      });

      if (results.length === 0) break;

      for (const item of results) {
        if (collected.length >= targetCount) break;

        const pubDate = item.pubDate || new Date().toISOString();
        if (!isWithinDays(pubDate, days)) continue;

        const link = item.link || item.article_id || item.title;
        if (seenLinks.has(link)) continue;
        seenLinks.add(link);

        collected.push({
          title: item.title || "Untitled",
          content:
            item.content || item.description || item.excerpt || "No description available.",
          image: item.image_url || "",
          date: pubDate,
          link,
        });
      }

      console.log(
        `  -> Page ${pageNum}: ${results.length} fetched, ${collected.length}/${targetCount} kept`
      );

      if (!nextPage) break;
      page = nextPage;
      await sleep(NEWS_FETCH_DELAY_MS);
    } catch (error) {
      const message = error.response?.data?.message || error.message;

      if (useArchive && !archiveBlocked) {
        console.log(`  -> Archive unavailable (${message}). Using free /latest endpoint instead...`);
        archiveBlocked = true;
        endpoint = LATEST_API_URL;
        page = null;
        pageNum = 0;
        continue;
      }

      throw error;
    }
  }

  return collected;
}

async function main() {
  const cli = parseCliArgs();
  const { fromDate, toDate } = getDateRange(cli.days);

  console.log("BuzzStromeMedia Free Content Engine");
  console.log("===================================\n");

  loadEnvLocal();

  const newsApiKey = process.env.NEXT_PUBLIC_NEWSDATA_API_KEY;
  if (!newsApiKey) {
    throw new Error("NEXT_PUBLIC_NEWSDATA_API_KEY is missing in .env.local");
  }

  const provider = detectProvider();
  const config = PROVIDERS[provider];

  if (!process.env[config.envKey]) {
    throw new Error(`${config.envKey} is missing in .env.local`);
  }

  console.log(`AI Provider: ${config.name}`);
  console.log(`Model: ${config.model}`);
  console.log(`Date range: ${fromDate} to ${toDate} (last ${cli.days} days)`);
  console.log(`Target: up to ${cli.perCategory} per category, ${cli.maxTotal} total`);
  console.log(`Rewrite limit this run: ${cli.maxRewrite}`);
  console.log(`Mode: ${cli.append ? "APPEND (keep existing)" : "OVERWRITE"}`);
  console.log(`Archive API: ${cli.useArchive ? "enabled (paid plan required)" : "disabled — using free /latest"}`);

  if (!cli.useArchive && cli.days > 2) {
    console.log(
      `Note: Free NewsData plan only covers ~last 48 hours. Articles older than that won't be available.\n`
    );
  }

  const existingArticles = cli.append ? loadExistingArticles() : [];
  const existingFingerprints = new Set(
    existingArticles.map((a) => articleFingerprint(a.title, a.category))
  );
  const usedSlugs = new Set(existingArticles.map((a) => a.slug));

  console.log(`Existing articles in database: ${existingArticles.length}\n`);

  const fetchedArticles = [];

  for (const { siteCategory, apiCategory } of CATEGORY_MAP) {
    if (fetchedArticles.length >= cli.maxTotal) break;

    const remaining = cli.maxTotal - fetchedArticles.length;
    const categoryTarget = Math.min(cli.perCategory, remaining);

    console.log(`Fetching ${siteCategory} (${apiCategory}), target ${categoryTarget}...`);

    try {
      const results = await fetchCategoryArticlesBulk(newsApiKey, apiCategory, {
        targetCount: categoryTarget,
        fromDate,
        toDate,
        days: cli.days,
        useArchive: cli.useArchive,
      });

      console.log(`  -> Collected ${results.length} articles for ${siteCategory}`);

      for (const item of results) {
        fetchedArticles.push({ ...item, siteCategory });
      }
    } catch (error) {
      console.error(
        `  -> Failed: ${error.response?.data?.message || error.message}`
      );
    }
  }

  if (fetchedArticles.length === 0) {
    throw new Error("No articles fetched. Check NewsData.io API key and quota.");
  }

  const newToRewrite = fetchedArticles.filter((article) => {
    const fp = articleFingerprint(article.title, article.siteCategory);
    return !existingFingerprints.has(fp);
  });

  console.log(`\nFetched ${fetchedArticles.length} articles from NewsData.io`);
  console.log(`New articles to rewrite: ${newToRewrite.length}`);
  console.log(`Skipping ${fetchedArticles.length - newToRewrite.length} duplicates\n`);

  if (newToRewrite.length === 0) {
    console.log("No new articles to rewrite. Run again tomorrow or increase --per-category.");
    return;
  }

  const rewriteBatch = newToRewrite.slice(0, cli.maxRewrite);
  const rewrittenArticles = [...existingArticles];
  let failedCount = 0;

  for (let index = 0; index < rewriteBatch.length; index += 1) {
    const article = rewriteBatch[index];
    const position = index + 1;

    if (index > 0) {
      console.log(`Waiting ${config.rateLimitMs / 1000}s for rate limit...`);
      await sleep(config.rateLimitMs);
    }

    console.log(
      `Rewriting ${position}/${rewriteBatch.length} [${article.siteCategory}]...`
    );

    try {
      const rewritten = await rewriteWithRetry(
        provider,
        config,
        article.title,
        article.content
      );

      const fp = articleFingerprint(rewritten.title.trim(), article.siteCategory);
      if (existingFingerprints.has(fp)) {
        console.log("  -> Skipped duplicate title");
        continue;
      }

      rewrittenArticles.push({
        slug: uniqueSlug(rewritten.title, usedSlugs),
        title: rewritten.title.trim(),
        category: article.siteCategory,
        date: formatDate(article.date),
        excerpt: buildExcerpt(rewritten.content),
        image:
          article.image ||
          "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=1200&h=675&fit=crop",
        content: rewritten.content.trim(),
      });

      existingFingerprints.add(fp);
      saveArticles(rewrittenArticles);
      console.log(`  -> Done: "${rewritten.title.trim()}"`);
      console.log(`  -> Total saved: ${rewrittenArticles.length} articles`);
    } catch (error) {
      failedCount += 1;
      console.error(`  -> Failed after retries: ${error.message}`);
    }
  }

  const remaining = newToRewrite.length - rewriteBatch.length;
  console.log(`\nFinished this run!`);
  console.log(`Total articles in database: ${rewrittenArticles.length}`);
  if (failedCount > 0) console.log(`Failed this run: ${failedCount}`);
  if (remaining > 0) {
    console.log(`\n${remaining} articles still queued. Run again to continue:`);
    console.log(`  npm run content-engine:bulk`);
  } else {
    console.log("\nSaved successfully!");
  }
}

main().catch((error) => {
  console.error("\nContent engine failed:", error.message);
  process.exit(1);
});
