import { describe, it, expect } from "vitest";
import { htmlShell } from "../node/html.shared";

const MINIMAL_OPTS = {
  title: "Test",
  description: "A test page",
  body: "<p>hello</p>",
  favicon: "/favicon.ico",
  css: "client-abc123.css",
  js: "client-xyz789.js",
};

describe("htmlShell", () => {
  describe("depth and relative paths", () => {
    it("uses 'assets/' prefix at root (depth=0 default)", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).toContain('href="assets/client-abc123.css"');
      expect(html).toContain('src="assets/client-xyz789.js"');
    });

    it("uses '../assets/' prefix at depth=1", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, depth: 1 });
      expect(html).toContain('href="../assets/client-abc123.css"');
      expect(html).toContain('src="../assets/client-xyz789.js"');
    });

    it("uses '../../assets/' prefix at depth=2", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, depth: 2 });
      expect(html).toContain('href="../../assets/client-abc123.css"');
      expect(html).toContain('src="../../assets/client-xyz789.js"');
    });

    it("uses '../../../assets/' prefix at depth=3", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, depth: 3 });
      expect(html).toContain('href="../../../assets/client-abc123.css"');
      expect(html).toContain('src="../../../assets/client-xyz789.js"');
    });
  });

  describe("absoluteAssets (404 fallback)", () => {
    it("uses root-absolute /assets/ URLs when absoluteAssets is set", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, absoluteAssets: true });
      expect(html).toContain('href="/assets/client-abc123.css"');
      expect(html).toContain('src="/assets/client-xyz789.js"');
    });

    it("absoluteAssets ignores depth — served at arbitrary paths", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, absoluteAssets: true, depth: 3 });
      expect(html).toContain('href="/assets/client-abc123.css"');
      expect(html).toContain('src="/assets/client-xyz789.js"');
    });

    it("absoluteAssets keeps the favicon root-absolute too", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        absoluteAssets: true,
        favicon: "/docs/assets/images/favicon.ico",
      });
      expect(html).toContain('href="/docs/assets/images/favicon.ico"');
    });
  });

  describe("resolvePath for favicon", () => {
    it("resolves absolute favicon path at root (depth=0)", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        favicon: "/docs/assets/images/favicon.ico",
      });
      expect(html).toContain('href="docs/assets/images/favicon.ico"');
    });

    it("resolves absolute favicon path at depth=1", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        favicon: "/docs/assets/images/favicon.ico",
        depth: 1,
      });
      expect(html).toContain('href="../docs/assets/images/favicon.ico"');
    });

    it("resolves absolute favicon path at depth=2", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        favicon: "/docs/assets/images/favicon.ico",
        depth: 2,
      });
      expect(html).toContain('href="../../docs/assets/images/favicon.ico"');
    });

    it("leaves relative favicon path unchanged", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        favicon: "favicon.ico",
      });
      expect(html).toContain('href="favicon.ico"');
    });

    it("omits favicon link when favicon is empty string", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        favicon: "",
      });
      expect(html).not.toContain('rel="icon"');
    });
  });

  describe("basic structure", () => {
    it("renders DOCTYPE and html tag", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).toMatch(/^<!DOCTYPE html>\n<html/);
    });

    it("includes title and description", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).toContain("<title>Test</title>");
      expect(html).toContain('content="A test page"');
    });

    it("renders body content", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).toContain('<div id="root"><p>hello</p></div>');
    });

    it("omits module assets when page has no client JavaScript", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, js: undefined });
      expect(html).not.toContain('rel="modulepreload"');
      expect(html).not.toContain('<script type="module"');
    });
  });

  describe("nonce", () => {
    it("adds nonce attribute to script tags when provided", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, nonce: "abc123" });
      expect(html).toContain('nonce="abc123"');
    });

    it("does not include nonce attribute when omitted", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).not.toContain("nonce=");
    });
  });

  describe("CSP", () => {
    it("injects CSP meta tag when provided", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, csp: "default-src 'self'" });
      expect(html).toContain('<meta http-equiv="Content-Security-Policy"');
      expect(html).toContain("default-src");
      expect(html).toMatch(/&#(?:39|x27);self&#(?:39|x27);/);
    });

    it("strips frame-ancestors from meta CSP (header-only directive)", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        csp: "default-src 'self'; script-src 'self' 'nonce-x'; frame-ancestors 'none'",
      });
      expect(html).toContain('<meta http-equiv="Content-Security-Policy"');
      expect(html).not.toContain("frame-ancestors");
      expect(html).toContain("script-src");
    });

    it("omits CSP meta tag when not provided", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).not.toContain("Content-Security-Policy");
    });
  });

  describe("theme CSS", () => {
    it("injects theme style tag when provided", () => {
      const html = htmlShell({ ...MINIMAL_OPTS, themeCss: "body{color:red}" });
      expect(html).toContain("<style");
      expect(html).toContain("body{color:red}");
    });

    it("omits theme style when not provided", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).not.toContain("<style");
    });
  });

  describe("plugin injections", () => {
    it("injects headExtra before closing head", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        headExtra: ['<meta name="foo" content="bar">'],
      });
      expect(html).toContain('<meta name="foo" content="bar">');
    });

    it("injects bodyExtra before closing body", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        bodyExtra: ['<div id="custom">extra</div>'],
      });
      expect(html).toContain('<div id="custom">extra</div>');
    });

    it("injects multiple headExtra items", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        headExtra: ['<meta name="a">', '<meta name="b">'],
      });
      expect(html).toContain('<meta name="a">');
      expect(html).toContain('<meta name="b">');
    });

    it("injects plugin scripts unchanged, without adding the page nonce", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        nonce: "n0nce",
        headExtra: ['<meta content="x"><script>smuggled()</script>">'],
        bodyExtra: ['<script nonce="n0nce">intended()</script>'],
      });
      expect(html).toContain("<script>smuggled()</script>");
      expect(html).toContain('<script nonce="n0nce">intended()</script>');
    });
  });

  describe("extraScripts", () => {
    it("injects extraScripts when provided", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        extraScripts: '<script>console.log("extra")</script>',
      });
      expect(html).toContain('console.log("extra")');
    });
  });

  describe("XSS safety (Bun.escapeHTML)", () => {
    it("escapes title/description with special chars", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        title: 'Test & "Hello" <World>',
        description: "Foo & Bar",
      });
      expect(html).toContain("Test &amp; &quot;Hello&quot; &lt;World&gt;");
      expect(html).toContain("Foo &amp; Bar");
    });
  });

  describe("site verification", () => {
    it("writes one <meta> per meta.verification entry after the description", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        verification: {
          "algolia-site-verification": "ADCCB4B3D3A8BDCE",
          "google-site-verification": " g-token ",
        },
      });
      expect(html).toContain(
        '<meta name="description" content="A test page">\n  <meta name="algolia-site-verification" content="ADCCB4B3D3A8BDCE">\n  <meta name="google-site-verification" content="g-token">'
      );
    });

    it("escapes names and tokens", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        verification: { 'x"><script>a()</script>': '"><script>b()</script>' },
      });
      expect(html).not.toContain("<script>a()</script>");
      expect(html).not.toContain("<script>b()</script>");
      expect(html).toContain('content="&quot;&gt;&lt;script&gt;b()&lt;/script&gt;"');
    });

    it("skips entries that are not a non-empty string pair", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        verification: { empty: "", blank: "  ", number: 42, "": "token", ok: "yes" },
      });
      expect(html.match(/<meta name="(empty|blank|number)"|<meta name=""/g)).toBeNull();
      expect(html).toContain('<meta name="ok" content="yes">');
    });

    it("writes nothing without meta.verification", () => {
      expect(htmlShell(MINIMAL_OPTS)).not.toContain("verification");
    });
  });

  describe("SEO meta tags", () => {
    const SEO_OPTS = {
      ...MINIMAL_OPTS,
      seo: {
        url: "https://docubook.wildan.dev/docs/test",
        siteName: "Flame Docs",
        image: "https://docubook.wildan.dev/og.png",
      },
    };

    it("renders og:title from page title", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:title"');
      expect(html).toContain('content="Test"');
    });

    it("renders og:description from page description", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:description"');
      expect(html).toContain('content="A test page"');
    });

    it("renders og:url from seo.url", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:url"');
      expect(html).toContain('content="https://docubook.wildan.dev/docs/test"');
    });

    it("renders og:type as website", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:type"');
      expect(html).toContain('content="website"');
    });

    it("renders og:site_name from seo.siteName", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:site_name"');
      expect(html).toContain('content="Flame Docs"');
    });

    it("renders og:image when seo.image is set", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('property="og:image"');
      expect(html).toContain('content="https://docubook.wildan.dev/og.png"');
    });

    it("renders twitter:card as summary_large_image", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('name="twitter:card"');
      expect(html).toContain('content="summary_large_image"');
    });

    it("renders canonical link", () => {
      const html = htmlShell(SEO_OPTS);
      expect(html).toContain('<link rel="canonical"');
      expect(html).toContain('href="https://docubook.wildan.dev/docs/test"');
    });

    it("omits og:image when seo has no image", () => {
      const html = htmlShell({
        ...MINIMAL_OPTS,
        seo: {
          url: "https://docubook.wildan.dev/docs/test",
          siteName: "Flame Docs",
        },
      });
      expect(html).not.toContain('property="og:image"');
    });

    it("omits all seo tags when seo is not provided", () => {
      const html = htmlShell(MINIMAL_OPTS);
      expect(html).not.toContain('property="og:title"');
      expect(html).not.toContain('property="og:url"');
      expect(html).not.toContain('name="twitter:card"');
      expect(html).not.toContain('rel="canonical"');
    });
  });
});
