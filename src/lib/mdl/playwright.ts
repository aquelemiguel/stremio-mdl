const defaultHeaders: Record<string, string> = {
  "User-Agent":
    process.env.MDL_USER_AGENT ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://mydramalist.com/",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
};

// Fetch page HTML through Playwright to solve Cloudflare challenge.
// 200 on success, 503 on fetch failure/timeouts.
export async function fetchViaPlaywright(
  url: string,
  headers?: HeadersInit
): Promise<Response> {
  try {
    const { chromium } = await import("playwright");

    const headerObj: Record<string, string> = { ...defaultHeaders };
    if (headers) {
      new Headers(headers).forEach((value, key) => {
        headerObj[key] = value;
      });
    }

    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      userAgent:
        headerObj["User-Agent"] ||
        headerObj["user-agent"] ||
        defaultHeaders["User-Agent"],
      extraHTTPHeaders: headerObj,
    });

    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });

    // Wait for either content or CF challenge to finish.
    try {
      await page.waitForSelector(
        "header h1, .list-bars, .mdl-style-list, form#challenge-form",
        { timeout: 15000 }
      );
    } catch {
      // ignore; we'll still grab whatever is there
    }

    // Give Cloudflare a moment in case JS challenge is in progress.
    await page.waitForTimeout(3000);

    const html = await page.content();
    await browser.close();

    return new Response(html, {
      status: 200,
      headers: { "content-type": "text/html" },
    });
  } catch (err) {
    console.error("Playwright fetch failed", err);
    return new Response("playwright error", { status: 503 });
  }
}
