import { describe, expect, it } from "vitest";
import { renderMarkdown, safeUrl, markdownToPlainText } from "@/lib/markdown";

describe("markdown renderer – formatting", () => {
  it("renders headings, emphasis, lists, code, quotes", () => {
    const html = renderMarkdown("# Title\n\nSome **bold** and *it* and `x<y`\n\n- a\n- b\n\n1. one\n\n> quote\n\n---");
    expect(html).toContain("<h2>Title</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>it</em>");
    expect(html).toContain("<code>x&lt;y</code>");
    expect(html).toContain("<ul><li>a</li><li>b</li></ul>");
    expect(html).toContain("<ol><li>one</li></ol>");
    expect(html).toContain("<blockquote><p>quote</p></blockquote>");
    expect(html).toContain("<hr />");
  });

  it("external links get noopener; relative links don't open new tab", () => {
    expect(renderMarkdown("[a](https://x.com)")).toContain('<a href="https://x.com" target="_blank" rel="noopener noreferrer">a</a>');
    expect(renderMarkdown("[a](/plans)")).toContain('<a href="/plans">a</a>');
  });
});

describe("markdown renderer – escaping / XSS", () => {
  const payloads = [
    "<script>alert(1)</script>",
    '<img src=x onerror="alert(1)">',
    "<iframe src=//evil.com></iframe>",
    "```\n<script>alert(1)</script>\n```",
    "- <svg onload=alert(1)>",
    "> <b onmouseover=alert(1)>hi</b>",
    "# <script>x</script>",
  ];
  it.each(payloads)("escapes raw HTML: %s", (p) => {
    const html = renderMarkdown(p);
    expect(html).not.toMatch(/<script|<iframe|<svg|<img src=x|<b /i);
    expect(html).toContain("&lt;");
  });

  it("drops javascript:/data:/protocol-relative URLs in links and images", () => {
    for (const u of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html;base64,PHNjcmlwdD4=", "//evil.com", "vbscript:x"]) {
      const html = renderMarkdown(`[click](${u}) ![pic](${u})`);
      expect(html).not.toContain("href=");
      expect(html).not.toContain("src=");
      expect(safeUrl(u)).toBeNull();
    }
  });

  it("cannot break out of attributes via quotes in URL or alt text", () => {
    const html = renderMarkdown('[x](https://a.com/"onmouseover="alert(1)) ![a" onerror="alert(1)](https://a.com/i.png)');
    expect(html).not.toMatch(/"\s*onmouseover=/);
    expect(html).not.toMatch(/"\s*onerror=/);
  });

  it("escapes ampersands and keeps entities inert", () => {
    expect(renderMarkdown("Tom & Jerry &lt;b&gt;")).toBe("<p>Tom &amp; Jerry &amp;lt;b&amp;gt;</p>");
  });

  it("plain-text excerpt strips markup and truncates", () => {
    expect(markdownToPlainText("# Hi\n\n**bold** [link](https://x.com)")).toBe("Hi bold link");
    expect(markdownToPlainText("a".repeat(300), 20)).toHaveLength(20);
  });
});
