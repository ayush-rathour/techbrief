// Footer year, on every page
for (const y of document.querySelectorAll(".year"))
  y.textContent = new Date().getFullYear();

// Everything below is for the news page only
if (document.getElementById("list")) {
  const feeds = {
    BBC: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    "The Verge": "https://www.theverge.com/rss/index.xml",
    TechCrunch: "https://techcrunch.com/feed/",
    "Ars Technica": "https://feeds.arstechnica.com/arstechnica/index",
    Wired: "https://www.wired.com/feed/rss",
    "Tom's Hardware": "https://www.tomshardware.com/feeds/all",
    BleepingComputer: "https://www.bleepingcomputer.com/feed/",
    "The Register": "https://www.theregister.com/headlines.atom",
    "9to5Mac": "https://9to5mac.com/feed/",
    "Android Authority": "https://www.androidauthority.com/feed/",
  };
  const $ = (id) => document.getElementById(id);
  let news = [];
  let source = "";
  function stored(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "[]").map((n) => ({
        ...n,
        date: new Date(n.date),
      }));
    } catch {
      return [];
    }
  }
  function store(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
  }
  let saved = stored("techbrief-saved");
  const parse = (h) => new DOMParser().parseFromString(h || "", "text/html");
  const clean = (t) => (t || "").replace(/\s+/g, " ").trim();
  function plain(html) {
    const t = clean(parse(html).body.textContent);
    return t.length > 160 ? t.slice(0, t.lastIndexOf(" ", 160)) + "…" : t;
  }
  // A short brief made of whole sentences from the publisher's feed text
  function brief(html, max) {
    // keep a space between paragraphs, and leave out captions and code
    const body = parse(
      (html || "").replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "$& "),
    ).body;
    for (const x of body.querySelectorAll("figure, figcaption, script, style"))
      x.remove();
    const t = clean(
      clean(body.textContent)
        .replace(/(?<=[.!?])\s*\[(\.{3}|…)\]$/, "")
        .replace(/\s*\[(\.{3}|…)\]$/, "…")
        .replace(
          /(The post .* appeared first on .*|(?<=[.!?…\]]\s)(Read (the )?(full|more)\b|Continue reading\b)[^.!?]{0,80}[.!…→»]?|(Read (the )?(full (story|article)|more)|Continue reading)\s*[.…→»]*)$/i,
          "",
        ),
    );
    let out = "";
    for (const { segment } of new Intl.Segmenter("en", {
      granularity: "sentence",
    }).segment(t)) {
      const end = segment.trim();
      // stop at a sentence the feed itself cut off, or when long enough
      if (!/[.!?]["'”’)]?$/.test(end) || /(\.\.\.|…)\]?$/.test(end)) break;
      if ((out + segment).trim().length > max) break;
      out += segment;
    }
    if (out) return out.trim();
    // no complete sentence fits: cut between words
    return t.length > max ? t.slice(0, t.lastIndexOf(" ", max)) + "…" : t;
  }
  // A longer preview in paragraphs: part of the feed text, never more than 2000 characters
  function preview(html) {
    const body = parse(html).body;
    for (const x of body.querySelectorAll("figure, figcaption, script, style"))
      x.remove();
    let left = Math.min(
      2000,
      Math.max(700, clean(body.textContent).length * 0.5),
    );
    const out = [];
    for (const p of body.querySelectorAll("p")) {
      const full = clean(p.textContent);
      const t = brief(p.innerHTML, left);
      if (!t) continue;
      if (/(…|\.\.\.)$/.test(t)) break;
      out.push(t);
      left -= t.length;
      if (t.length < full.length || left < 80) break;
    }
    return out;
  }
  // rss2json gives dates in UTC without a zone mark
  const when = (s) => new Date(s.replace(" ", "T") + "Z");
  function el(tag, text = "", cls = "") {
    const e = document.createElement(tag);
    e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  const hasImage = (n) => /^https:/.test(n.image || "");
  // Stories without a usable photo get a cover in the publisher's own colour
  function cover(n) {
    const c = el("div", "", "media cover");
    c.style.setProperty(
      "--hue",
      (Object.keys(feeds).indexOf(n.source) * 67 + 200) % 360,
    );
    c.setAttribute("aria-hidden", "true");
    c.append(el("span", n.source));
    return c;
  }
  function picture(n) {
    if (!hasImage(n)) return cover(n);
    const i = el("img");
    i.src = n.image;
    i.alt = "";
    i.loading = "lazy";
    i.className = "media";
    i.onerror = () => i.replaceWith(cover(n));
    return i;
  }
  function ago(date) {
    const m = Math.max(0, Math.round((Date.now() - date) / 60000));
    if (Number.isNaN(m)) return "";
    if (m < 60) return m < 1 ? "just now" : m + "m ago";
    if (m < 1440) return Math.floor(m / 60) + "h ago";
    if (m < 10080) return Math.floor(m / 1440) + "d ago";
    return date.toLocaleDateString([], { day: "numeric", month: "short" });
  }
  const meta = (n) =>
    el("p", [n.source, ago(n.date)].filter(Boolean).join(", "), "soft");

  // Icons and motion are extras: the page still works if a CDN is blocked
  const icons = () => window.lucide?.createIcons();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  function enter(targets) {
    if (calm.matches) return;
    [...targets].forEach((t, i) =>
      t?.animate?.(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 500, delay: i * 50, easing: "ease-out", fill: "backwards" },
      ),
    );
  }

  // One address per story, so the browser's Back button works
  const id = (n) => "story-" + encodeURIComponent(n.link);
  let scrollPos = 0,
    onStory = false,
    current = null,
    loaded = false;
  // back: history steps to the story list, or null if it is not in this tab's history
  let back = history.state
    ? history.state.back
    : location.hash.startsWith("#story-")
      ? null
      : 0;
  history.replaceState({ back }, "");
  const homeUrl = () => location.pathname + location.search;
  function storyLink(a, n) {
    a.href = "#" + id(n);
    return a;
  }

  // Tags come from words in the headline and summary
  const topics = {
    AI: /\b(AI|artificial intelligence|OpenAI|ChatGPT|Anthropic|Claude|Gemini|chatbots?|LLMs?)\b/i,
    Apple: /\b(Apple|iPhone|iPad|iOS|MacBook|macOS)\b/i,
    Google: /\b(Google|Android|Pixel|YouTube|Chrome)\b/i,
    Microsoft: /\b(Microsoft|Windows|Xbox|Copilot)\b/i,
    Security:
      /\b(security|hack(s|ed|ers?|ing)?|breach(es)?|malware|ransomware|privacy|scams?)\b/i,
    Phones: /\b(smartphones?|phones?|iPhone|Galaxy|Pixel|foldables?)\b/i,
    Gaming:
      /\b(video ?games?|gaming|gamers?|game consoles?|PlayStation|Xbox|Nintendo|Steam (Deck|Machine)|on Steam)\b/i,
    Chips: /\b(chips?|semiconductors?|Nvidia|Intel|AMD|TSMC|GPUs?)\b/i,
    "Cars & EVs":
      /\b(EVs?|electric (cars?|vehicles?)|Tesla|robotaxis?|Waymo)\b/i,
    Space: /\b(NASA|SpaceX|satellites?|rockets?|Starlink)\b/i,
    "Social media":
      /\b(social media|TikTok|Instagram|Facebook|WhatsApp|Reddit)\b/i,
    Business:
      /\b(funding|raises(?= [$€£])|acquisition|acquires|IPO|layoffs?|startups?|lawsuit)\b/i,
  };
  const tagsOf = (n) =>
    Object.keys(topics).filter((t) =>
      topics[t].test(n.title + " " + n.text + " " + n.summary),
    );
  let tag = "";
  function tagRow(n) {
    const row = el("div", "", "tags");
    row.append(
      ...tagsOf(n)
        .slice(0, 3)
        .map((t) => {
          const b = el("button", t, "tag");
          b.onclick = (e) => {
            e.stopPropagation();
            pickTag(t);
          };
          return b;
        }),
    );
    return row;
  }

  // Related: shared tags count most, then shared headline words
  const words = (n) =>
    new Set(
      n.title
        .toLowerCase()
        .match(/[a-z0-9]{4,}/g)
        ?.filter(
          (w) =>
            !/^(this|that|with|from|your|will|have|what|about|after|just|more|than|they|their|could|says|here|best|first)$/.test(
              w,
            ),
        ),
    );
  function related(n) {
    const t = tagsOf(n),
      w = words(n);
    return news
      .filter((x) => x.link !== n.link)
      .map((x) => ({
        x,
        score:
          tagsOf(x).filter((k) => t.includes(k)).length * 2 +
          [...words(x)].filter((k) => w.has(k)).length,
      }))
      .filter((r) => r.score > 1)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((r) => r.x);
  }

  function goHome() {
    if (!onStory) return;
    back = 0;
    history.pushState({ back }, "", homeUrl());
    route();
  }
  function setSource(name) {
    source = name;
    for (const c of $("chips").children)
      c.setAttribute("aria-pressed", c.textContent === (name || "All"));
  }
  function clearFilters() {
    setSource("");
    tag = "";
    $("q").value = "";
    limit = 12;
  }
  // A topic starts from all stories, so its count matches what you see
  function pickTag(t) {
    clearFilters();
    tag = t;
    show();
    go("latest");
  }
  // The open story has left the feeds, or the feeds could not be loaded
  function missing() {
    const box = el("div", "", "origin story-head");
    const h = el(
      "h1",
      news.length
        ? "This story is no longer in the feeds"
        : "This story could not be loaded",
    );
    h.tabIndex = -1;
    box.append(h);
    let url = "";
    try {
      url = decodeURIComponent(location.hash.slice(7));
    } catch {}
    if (/^https?:/.test(url)) {
      const a = el("a", "Open it on the publisher’s site", "source");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      box.append(a);
    }
    $("story").replaceChildren(box);
    h.focus({ preventScroll: true });
  }

  // Drawn inline, so the buttons still work if the icon CDN is blocked
  const paths = {
    bookmark: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    share:
      '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
  };
  const svg = (name) =>
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[name] +
    "</svg>";
  function iconButton(icon, label) {
    const b = el("button", "", "copy icon");
    b.innerHTML = svg(icon);
    b.title = label;
    b.setAttribute("aria-label", label);
    return b;
  }

  function route(refresh = false) {
    const open = location.hash.startsWith("#story-");
    if (open && !loaded) return;
    const found = [...news, ...saved].find(
      (x) => "#" + id(x) === location.hash,
    );
    const n =
      found ||
      (current && "#" + id(current) === location.hash ? current : null);
    const wasStory = onStory;
    const previous = current;
    const y = scrollY;
    const refocus =
      $("reader").contains(document.activeElement) ||
      document.activeElement === document.body;
    if (!onStory) scrollPos = scrollY;
    onStory = open;
    current = n;
    $("home").hidden = onStory;
    $("reader").hidden = !onStory;
    if (!open) {
      document.title = "TechBrief";
      if (refresh) return;
      scrollTo(0, scrollPos);
      if (wasStory && refocus && previous)
        document
          .querySelector('#home a[href="#' + id(previous) + '"]')
          ?.focus({ preventScroll: true });
      return;
    }
    if (!n) return missing();
    // a refresh leaves the story you are reading alone
    if (refresh && previous && previous.link === n.link && wasStory)
      return scrollTo(0, y);
    const head = el("div", "", "story-head");
    head.append(meta(n), el("h1", n.title), tagRow(n), picture(n));
    // A preview here; the full story is read on the publisher's site
    const prose = el("div", "", "prose");
    // stories saved before this update have no preview, so fall back to the summary
    const long = (n.preview || []).join(" ").length > (n.summary || "").length;
    const paragraphs = long
      ? n.preview
      : [n.summary || "No summary is available for this story."];
    prose.append(...paragraphs.map((t) => el("p", t)));
    const end = el("div", "", "origin");
    end.append(el("p", "Continue reading the full story on " + n.source + "."));
    if (/^https?:/.test(n.link)) {
      const link = el("a", "Read the full story on " + n.source, "source");
      link.href = n.link;
      link.target = "_blank";
      link.rel = "noopener";
      end.append(link);
      const keep = iconButton("bookmark", "Save story");
      const has = () => saved.some((x) => x.link === n.link);
      const label = () => {
        keep.setAttribute("aria-pressed", has());
        keep.title = has() ? "Remove from saved" : "Save story";
      };
      keep.onclick = () => {
        saved = has() ? saved.filter((x) => x.link !== n.link) : [n, ...saved];
        store("techbrief-saved", saved);
        // keep the photo for offline reading
        if (has() && hasImage(n) && window.caches)
          caches
            .open("tb-saved")
            .then(async (c) =>
              c.put(n.image, await fetch(n.image, { mode: "no-cors" })),
            )
            .catch(() => {});
        label();
        show();
      };
      label();
      end.append(keep);
      const copy = iconButton("link", "Copy link");
      const copied = (icon, text) => {
        copy.innerHTML = svg(icon);
        copy.title = text;
        copy.setAttribute("aria-label", text);
      };
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(n.link);
          copied("check", "Link copied");
        } catch {
          copied("x", "Couldn’t copy the link");
        }
      };
      // the system share sheet where there is one, otherwise Copy link
      if (navigator.share) {
        const share = iconButton("share", "Share");
        share.onclick = () =>
          navigator.share({ title: n.title, url: n.link }).catch((e) => {
            if (e.name !== "AbortError") share.replaceWith(copy);
          });
        end.append(share);
      } else end.append(copy);
    }
    const main = el("div");
    main.append(prose, end);
    $("story").replaceChildren(head, main);
    const more = related(n);
    if (more.length) {
      const box = el("aside", "", "related");
      box.append(
        el("h2", "Related stories"),
        ...more.map((x) => {
          const a = storyLink(el("a"), x);
          const text = el("div");
          text.append(el("strong", x.title), meta(x));
          a.append(picture(x), text);
          return a;
        }),
      );
      $("story").append(box);
    }
    document.title = n.title + " | TechBrief";
    scrollTo(0, 0);
    const h = $("story").querySelector("h1");
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    icons();
    enter([...$("story").children].slice(0, 8));
  }
  onhashchange = () => {
    if (history.state) back = history.state.back;
    else {
      back = !location.hash.startsWith("#story-")
        ? 0
        : back === null
          ? null
          : back + 1;
      history.replaceState({ back }, "");
    }
    route();
  };
  $("close").onclick = () => {
    if (back > 0) return history.go(-back);
    back = 0;
    history.replaceState({ back }, "", homeUrl());
    route();
  };

  for (const name of ["", ...Object.keys(feeds)]) {
    const b = el("button", name || "All");
    b.setAttribute("aria-pressed", !name);
    b.onclick = () => {
      goHome();
      setSource(name);
      limit = 12;
      show();
      enter([...$("list").children].slice(0, 9));
    };
    $("chips").append(b);
  }

  let limit = 12;
  const MAX = 100; // most stories kept at one time

  // Profile: saved in this browser only
  let prefs = { topics: [], sources: [] };
  try {
    const saved = JSON.parse(localStorage.getItem("techbrief-profile"));
    if (saved)
      prefs = {
        topics: (saved.topics || []).filter((t) => t in topics),
        sources: (saved.sources || []).filter((s) => s in feeds),
      };
  } catch {}
  const person =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
  $("avatar").innerHTML = $("pface").innerHTML = person;
  function choices(box, all, picked) {
    box.replaceChildren(
      ...all.map((name) => {
        const label = el("label"),
          input = el("input");
        input.type = "checkbox";
        input.value = name;
        input.checked = picked.includes(name);
        label.append(input, el("span", name));
        return label;
      }),
    );
  }
  function showTab(name) {
    for (const b of document.querySelectorAll("[data-tab]"))
      b.setAttribute("aria-pressed", b.dataset.tab === name);
    $("psaved").hidden = name !== "saved";
    $("pundo").hidden = true;
    $("pprefs").hidden = name !== "prefs";
    document.querySelector("#profile .actions").hidden = name !== "prefs";
  }
  function setSaved(list) {
    saved = list;
    store("techbrief-saved", saved);
    // keep the open story's bookmark in step
    const mark = $("story").querySelector("[aria-pressed].icon");
    if (current && mark) {
      const has = saved.some((x) => x.link === current.link);
      mark.setAttribute("aria-pressed", has);
      mark.title = has ? "Remove from saved" : "Save story";
    }
    drawSaved();
  }
  function drawSaved() {
    $("scount").textContent = saved.length || "";
    $("psaved").replaceChildren(
      ...saved.map((n, index) => {
        const li = el("li"),
          a = storyLink(el("a"), n),
          text = el("div"),
          remove = el("button", "Remove", "remove");
        remove.type = "button";
        remove.setAttribute("aria-label", "Remove from saved: " + n.title);
        text.append(meta(n), el("strong", n.title));
        a.append(text, picture(n));
        a.onclick = () => $("profile").close();
        remove.onclick = () => {
          setSaved(saved.filter((x) => x.link !== n.link));
          $("pundo").hidden = false;
          const undo = $("pundo").querySelector("button");
          undo.onclick = () => {
            const list = saved.filter((x) => x.link !== n.link);
            list.splice(index, 0, n);
            setSaved(list);
            $("pundo").hidden = true;
          };
          undo.focus();
        };
        li.append(a, remove);
        return li;
      }),
    );
    if (!saved.length) {
      const li = el("li", "", "none"),
        go = el("button", "Browse stories", "primary");
      go.type = "button";
      go.innerHTML = "Browse stories";
      go.onclick = () => $("profile").close();
      const mark = el("span");
      mark.innerHTML = svg("bookmark");
      li.append(
        mark,
        el("strong", "Nothing saved yet"),
        el("p", "Open a story and tap the bookmark to keep it here."),
        go,
      );
      $("psaved").append(li);
    }
  }
  for (const b of document.querySelectorAll("[data-tab]"))
    b.onclick = () => showTab(b.dataset.tab);
  $("pclose").onclick = () => $("profile").close();
  $("profile").onclick = (e) => {
    if (e.target === $("profile")) $("profile").close();
  };
  $("preset").onclick = () => $("profile").close("reset");
  $("avatar").onclick = () => {
    drawSaved();
    showTab(saved.length ? "saved" : "prefs");
    choices($("ptopics"), Object.keys(topics), prefs.topics);
    choices($("psources"), Object.keys(feeds), prefs.sources);
    $("profile").returnValue = "";
    $("profile").showModal();
  };
  $("profile").onclose = () => {
    const action = $("profile").returnValue;
    if (action !== "save" && action !== "reset") return;
    const checked = (id) =>
      [...$(id).querySelectorAll(":checked")].map((i) => i.value);
    prefs =
      action === "reset"
        ? { topics: [], sources: [] }
        : {
            topics: checked("ptopics"),
            sources: checked("psources"),
          };
    try {
      localStorage.setItem("techbrief-profile", JSON.stringify(prefs));
    } catch {}
    goHome();
    clearFilters();
    show();
    scrollTo(0, 0);
  };
  // 2 = matches topic and source, 1 = one of them, 0 = neither
  const score = (n) =>
    (!prefs.topics.length || tagsOf(n).some((t) => prefs.topics.includes(t))) +
    (!prefs.sources.length || prefs.sources.includes(n.source));
  function featured() {
    const mine = prefs.topics.length || prefs.sources.length;
    if (!mine) {
      const first = news.find(hasImage) || news[0];
      const top = first ? [first] : [];
      for (const n of news)
        if (top.length < 5 && !top.some((x) => x.source === n.source))
          top.push(n);
      $("picked").hidden = true;
      return top;
    }
    // best matches first, newest first within each group; the lead needs a photo if one has it
    const ranked = [...news].sort((a, b) => score(b) - score(a));
    const lead =
      ranked.find((n) => score(n) === score(ranked[0]) && hasImage(n)) ||
      ranked[0];
    const top = lead
      ? [lead, ...ranked.filter((n) => n !== lead).slice(0, 4)]
      : [];
    const exact = top.filter((n) => score(n) === 2).length;
    $("picked").hidden = !top.length;
    $("picked").textContent =
      exact === top.length
        ? "Picked from your choices."
        : exact
          ? "Your matches come first, followed by the closest stories."
          : "Nothing matches all your choices right now. Showing the closest stories.";
    return top;
  }
  function card(n, tagName = "article", cls = "card") {
    const c = el(tagName, "", cls),
      box = el("div", "", "body"),
      h = el("h3"),
      link = storyLink(el("a", n.title), n);
    h.append(link);
    box.append(meta(n), h, el("p", n.text, "summary"), tagRow(n));
    c.append(picture(n), box);
    return c;
  }
  function go(target) {
    goHome();
    // Headlines is hidden while filtering, so clear the filters to reach it
    if (target === "trend" && $("trend").hidden) {
      clearFilters();
      show();
    }
    $(target).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
  }
  function show() {
    $("list").classList.remove("loading");
    const q = $("q").value.trim();
    // match from the start of a word; one or two letters must be a whole word
    const match = new RegExp(
      "(?<![\\p{L}\\p{N}])" +
        q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
        (q.length && q.length < 3 ? "(?![\\p{L}\\p{N}])" : ""),
      "iu",
    );
    const filtered = !!(q || source || tag);
    const found = news.filter(
      (n) =>
        (!source || n.source === source) &&
        (!tag || tagsOf(n).includes(tag)) &&
        match.test(n.title + " " + n.text + " " + n.summary),
    );
    // Front page: the lead and four picks, shaped by the profile
    const top = featured();
    $("front").hidden = filtered || !news.length;
    $("hero").replaceChildren(
      ...top.flatMap((n, i) => {
        if (!i) {
          const c = card(n, "article", "card lead");
          c.querySelector(".body").prepend(
            el(
              "span",
              score(n) === 2 && (prefs.topics.length || prefs.sources.length)
                ? "Picked for you"
                : "Featured story",
              "badge",
            ),
          );
          return [c];
        }
        const c = card(n, "article", "card pick");
        return [c];
      }),
    );
    const rest = news.filter((n) => !top.includes(n));
    const wire = rest.slice(6, 12);
    $("trend").hidden = filtered || !wire.length;
    $("wire").replaceChildren(
      ...wire.map((n) => {
        const li = card(n, "li", "row");
        li.querySelector(".media").remove();
        return li;
      }),
    );
    const grid = filtered ? found : rest.filter((n) => !wire.includes(n));
    $("list").replaceChildren(...grid.slice(0, limit).map((n) => card(n)));
    $("more").hidden = grid.length <= limit;
    if (news.length && !found.length)
      $("list").append(
        el("p", "No stories match. Try another word or source.", "empty"),
      );
    $("tagbar").replaceChildren();
    if (tag) {
      const b = el("button", "Tag: " + tag + " ✕");
      b.onclick = () => {
        tag = "";
        show();
      };
      $("tagbar").append(b);
    }
    $("tiles").replaceChildren(
      ...Object.keys(topics)
        .map((t) => [t, news.filter((n) => tagsOf(n).includes(t)).length])
        .filter(([, count]) => count)
        .sort((x, y) => y[1] - x[1])
        .map(([t, count]) => {
          const b = el("button", "", "tile");
          const photo = news.find((n) => tagsOf(n).includes(t) && hasImage(n));
          if (photo)
            b.style.setProperty(
              "--photo",
              "url(" + JSON.stringify(photo.image) + ")",
            );
          b.append(
            el("strong", t),
            el("span", count + (count > 1 ? " stories" : " story")),
          );
          b.onclick = () => pickTag(t);
          return b;
        }),
    );
    icons();
  }
  $("more").onclick = () => {
    limit += 12;
    show();
  };
  $("top").onclick = () =>
    scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
  for (const [name, url] of Object.entries(feeds)) {
    const li = el("li"),
      a = el("a", name);
    a.href = new URL(url).origin
      .replace("feeds.bbci.co.uk", "www.bbc.com/news/technology")
      .replace("feeds.arstechnica", "arstechnica");
    a.target = "_blank";
    a.rel = "noopener";
    li.append(a);
    $("sources").append(li);
  }
  for (const b of document.querySelectorAll("[data-go]"))
    b.onclick = () => go(b.dataset.go);
  $("today").textContent = new Date().toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  async function load() {
    $("status").textContent = "Loading news…";
    $("reload").disabled = true;
    if (!news.length) {
      $("list").classList.add("loading");
      $("list").replaceChildren(
        ...Array.from({ length: 8 }, () => el("div", "", "skeleton")),
      );
    }
    const failed = [];
    const all = await Promise.all(
      Object.entries(feeds).map(async ([source, url]) => {
        try {
          const r = await fetch(
            "https://api.rss2json.com/v1/api.json?rss_url=" +
              encodeURIComponent(url),
          );
          const d = await r.json();
          if (d.status !== "ok") throw 0;
          return d.items.map((i) => ({
            source,
            title: plain(i.title),
            text: brief(i.description || i.content, 220),
            summary: [i.description, i.content]
              .map((h) => brief(h, 600))
              .sort(
                (a, b) => /…$/.test(a) - /…$/.test(b) || b.length - a.length,
              )[0],
            preview: preview(
              (i.content || "").length > (i.description || "").length
                ? i.content
                : i.description,
            ),
            link: i.link,
            image: (
              i.thumbnail ||
              i.enclosure?.link ||
              parse(i.content).querySelector("img")?.getAttribute("src")
            )?.replace(/(ichef\.bbci\.co\.uk\/ace\/standard\/)\d+\//, "$1976/"),
            date: when(i.pubDate),
          }));
        } catch {
          failed.push(source);
          return [];
        }
      }),
    );
    // Feeds send only a few stories each, so keep recent earlier ones as well,
    // up to 100. A fresh copy of a story replaces the old one.
    const fresh = all.flat();
    const links = new Set(fresh.map((n) => n.link));
    const cutoff = Date.now() - 15 * 24 * 60 * 60 * 1000;
    const kept = news.filter(
      (n) =>
        n.source in feeds &&
        !links.has(n.link) &&
        (failed.includes(n.source) || n.date > cutoff),
    );
    news = [...fresh, ...kept].sort((a, b) => b.date - a.date).slice(0, MAX);
    const ok = Object.keys(feeds).length - failed.length;
    $("status").textContent = !news.length
      ? "No news loaded. Check your internet connection, then press Refresh."
      : !ok
        ? "Could not refresh. Showing the stories loaded earlier."
        : "Updated " +
          new Date().toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }) +
          "." +
          (failed.length
            ? " Could not refresh: " + failed.join(", ") + "."
            : "");
    $("reload").disabled = false;
    if (news.length) store("techbrief-news", news);
    show();
    const first = !loaded;
    loaded = true;
    route(!first);
    if (first && !onStory)
      enter([document.querySelector(".mast"), ...$("hero").children]);
  }
  $("q").oninput = () => {
    goHome();
    limit = 12;
    show();
  };
  $("reload").onclick = load;
  // last visit's stories show at once, and stay if you are offline
  news = stored("techbrief-news");
  if (news.length) show();
  load();
  icons();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  let lastY = 0;
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    $("progress").style.transform =
      "scaleX(" + (onStory && max > 0 ? scrollY / max : 0) + ")";
    // phones: the header steps aside going down and returns going up
    if (Math.abs(scrollY - lastY) > 6) {
      document
        .querySelector("header")
        .classList.toggle("down", scrollY > lastY && scrollY > 120);
      lastY = scrollY;
    }
    // mark the section being read
    let here = "home";
    for (const s of ["latest", "trend", "topics"])
      if (!$(s).hidden && $(s).getBoundingClientRect().top < 180) here = s;
    if (scrollY > 0 && scrollY >= max - 2) here = "topics";
    for (const b of document.querySelectorAll(".menu [data-go]")) {
      if (!onStory && b.dataset.go === here)
        b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("hashchange", onScroll);
  onScroll();
}
