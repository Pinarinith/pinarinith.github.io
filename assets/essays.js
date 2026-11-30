(() => {
  "use strict";
  const repo = "Pinarinith/pinarinith.github.io";
  const api = "https://api.github.com/repos/" + repo + "/releases";
  const releasesPage = "https://github.com/" + repo + "/releases";
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const tagPattern = /^essay-([a-z0-9]+(?:-[a-z0-9]+)*)-(zh|en)$/;
  const zh = document.documentElement.lang.startsWith("zh");
  const lang = zh ? "zh" : "en";
  const other = zh ? "en" : "zh";
  const list = document.getElementById("essay-list");
  const article = document.getElementById("essay-content");

  function node(tag, content, className) {
    const el = document.createElement(tag);
    if (content) el.textContent = content;
    if (className) el.className = className;
    return el;
  }

  function date(stamp) {
    const label = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", {
      dateStyle: "long", timeZone: "Asia/Shanghai",
    }).format(new Date(stamp));
    const time = node("time", label);
    time.dateTime = stamp;
    return time;
  }

  async function request(url, allowMissing = false) {
    const response = await fetch(url, {
      credentials: "omit",
      headers: {Accept: "application/vnd.github+json"},
    });
    if (allowMissing && response.status === 404) return null;
    if (!response.ok) throw new Error("GitHub returned " + response.status);
    return response.json();
  }

  function isPublicEssay(item) {
    return item && item.draft === false && item.published_at && item.name &&
      typeof item.body === "string" && tagPattern.test(item.tag_name);
  }

  async function renderList() {
    const grouped = new Map();
    for (let page = 1; ; page++) {
      const batch = await request(api + "?per_page=100&page=" + page);
      for (const item of batch.filter(isPublicEssay)) {
        const [, slug, edition] = item.tag_name.match(tagPattern);
        if (!grouped.has(slug)) grouped.set(slug, {});
        grouped.get(slug)[edition] = item;
      }
      if (batch.length < 100) break;
    }
    if (!grouped.size) return;
    const rows = Array.from(grouped, ([slug, versions]) => ({
      slug, selected: versions[lang] || versions[other], translated: !!versions[lang],
      firstDate: Object.values(versions).map(v => v.published_at).sort()[0],
    })).sort((a, b) => b.firstDate.localeCompare(a.firstDate) || a.slug.localeCompare(b.slug));
    const contents = node("ul", "", "essay-list");
    for (const row of rows) {
      const li = node("li");
      const link = node("a", row.selected.name);
      link.href = "read/index.html?article=" + encodeURIComponent(row.slug);
      link.lang = row.translated ? lang : other;
      li.append(date(row.selected.published_at), link);
      if (!row.translated) li.append(node("span", zh ? "英文原文" : "In Chinese", "edition"));
      contents.append(li);
    }
    list.replaceChildren(contents);
  }

  async function renderArticle() {
    const slug = new URLSearchParams(location.search).get("article") || "";
    const missing = zh ? "未找到已发布的思考随笔。" : "This essay has not been published.";
    if (!slugPattern.test(slug)) { article.textContent = missing; return; }
    for (const switcher of document.querySelectorAll("[hreflang][href]")) {
      const url = new URL(switcher.href, document.baseURI);
      url.searchParams.set("article", slug);
      switcher.href = url.href;
    }
    const base = api + "/tags/essay-" + encodeURIComponent(slug) + "-";
    let edition = lang;
    let item = await request(base + lang, true);
    if (!isPublicEssay(item)) {
      edition = other;
      item = await request(base + other, true);
    }
    if (!isPublicEssay(item)) { article.textContent = missing; return; }
    document.title = item.name + " | Songlin Zhou";
    article.lang = edition;
    const heading = node("header");
    const byline = node("p", "", "byline");
    byline.append(edition === "zh" ? "周松霖 · " : "Songlin Zhou · ", date(item.published_at));
    heading.append(node("h1", item.name), byline);
    if (lang !== edition) {
      const note = node("p", zh ? "本文目前仅有英文版。" : "This essay is currently available in Chinese.", "edition");
      note.lang = lang;
      heading.append(note);
    }
    const body = node("div", "", "essay-body");
    // markdown-it escapes raw HTML and checks the URL scheme of links and images.
    body.innerHTML = window.markdownit({html: false, linkify: false}).render(item.body);
    article.replaceChildren(heading, body);
  }

  function showUnavailable(target) {
    const text = node("p", zh ? "暂时无法读取思考随笔。 " : "Essays are temporarily unavailable. ");
    const link = node("a", zh ? "在 GitHub 查看已发布的思考随笔" : "Read published essays on GitHub");
    link.href = releasesPage;
    text.append(link);
    target.replaceChildren(text);
  }

  if (list) renderList().catch(() => showUnavailable(list));
  if (article) renderArticle().catch(() => showUnavailable(article));
})();
