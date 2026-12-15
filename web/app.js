const state = {
  articles: [],
  analyses: [],
  analysisTotal: 0,
  analysisCursor: null,
  loadingAnalysisPage: false,
  aiConfigured: false,
  query: "",
  generalSelected: false,
  searchSequence: 0,
  toastTimer: null,
  lastFocus: null,
};

const $ = (selector, root = document) => root.querySelector(selector);
const storyList = $("#story-list");
const savedList = $("#saved-list");
const drawer = $("#analysis-drawer");
const drawerContent = $("#drawer-content");
const backdrop = $("#drawer-backdrop");
const searchButton = $("#search-submit");

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function relativeTime(value) {
  if (!value) return "Recently";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  const minutes = Math.round((date.getTime() - Date.now()) / 60000);
  const absolute = Math.abs(minutes);
  if (absolute < 2) return minutes <= 0 ? "Just now" : "In a moment";
  if (absolute < 60) return minutes < 0 ? `${absolute} min ago` : `In ${absolute} min`;
  const hours = Math.round(absolute / 60);
  if (hours < 24) return minutes < 0 ? `${hours} hr${hours === 1 ? "" : "s"} ago` : `In ${hours} hr${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return minutes < 0 ? `${days} day${days === 1 ? "" : "s"} ago` : `In ${days} day${days === 1 ? "" : "s"}`;
}

function setDateLabel() {
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  $("#today-label").textContent = `${date.toUpperCase()}  /  YOUR DAILY PERSPECTIVE`;
  $("#edition-number").textContent = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date()).toUpperCase();
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Something went wrong. Please try again.");
  return body;
}

function confirmAction({ eyebrow, title, message, acceptLabel, cancelLabel }) {
  const dialog = $("#confirm-dialog");
  $("#confirm-eyebrow").textContent = eyebrow;
  $("#confirm-title").textContent = title;
  $("#confirm-message").textContent = message;
  $("#confirm-accept").textContent = acceptLabel;
  $("#confirm-cancel").textContent = cancelLabel;
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "confirm"), { once: true });
    dialog.showModal();
  });
}

function renderSkeletons() {
  storyList.replaceChildren();
  storyList.classList.add("is-loading");
  storyList.setAttribute("aria-busy", "true");
  for (let index = 0; index < 7; index += 1) {
    const skeleton = node("div", "skeleton");
    skeleton.setAttribute("aria-hidden", "true");
    storyList.append(skeleton);
  }
  $("#empty-stories").hidden = true;
  $("#feed-error").hidden = true;
  $("#feed-count").textContent = "Gathering stories";
}

function sentimentClass(value) {
  return `sentiment-${["positive", "neutral", "negative"].includes(value) ? value : "neutral"}`;
}

function renderStories(articles) {
  state.articles = articles;
  renderTicker(articles);
  storyList.classList.remove("is-loading");
  storyList.setAttribute("aria-busy", "false");
  storyList.replaceChildren();
  $("#feed-count").textContent = `${articles.length} ${articles.length === 1 ? "story" : "stories"} · ${state.query ? `“${state.query}”` : "top headlines"}`;
  const empty = articles.length === 0;
  $("#empty-stories").hidden = !empty;
  if (empty) {
    $("#empty-title").textContent = state.query ? "No stories found." : "No headlines came through.";
    $("#empty-description").textContent = state.query
      ? `Nothing matched “${state.query}”. Try a broader phrase or browse general news.`
      : "No headlines came through this time. Try loading the general feed again.";
    $("#empty-action").replaceChildren(
      node("span", "", state.query ? "Browse general news" : "Try again"),
      node("span", "empty-action-arrow", "↗"),
    );
  }
  articles.forEach((article, index) => {
    const card = node("article", `story-card${index === 0 ? " featured" : ""}`);
    card.style.animationDelay = `${Math.min(index * 45, 270)}ms`;

    const content = node("div", "story-content");
    const topline = node("div", "story-topline");
    const mark = node("span", "source-mark", (article.source || "N").trim().slice(0, 1).toUpperCase());
    const source = node("span", "story-source", article.source || "News source");
    const age = node("span", "story-age", relativeTime(article.published_at));
    topline.append(mark, source, age);

    const title = node("h3", "story-title", article.title);
    const excerpt = node("p", "story-excerpt", article.description || "Open the original report to read the full story and its context.");
    const actions = node("div", "story-actions");
    const saved = state.analyses.find((item) => item.article_id === article.article_id);
    const savedHasArticleText = saved?.analysis_basis === "article_text";
    const analyzeLabel = saved ? (savedHasArticleText ? "View analysis" : "Try full text") : "Analyse this story";
    const analyze = node("button", "analyze-button", analyzeLabel);
    analyze.type = "button";
    analyze.append(node("span", "action-arrow", saved ? "↗" : "↗"));
    analyze.addEventListener("click", () => saved && savedHasArticleText ? showAnalysis(saved) : analyzeStory(article, analyze, saved?.id ?? null));
    const link = node("a", "source-link", "Original story ↗");
    link.href = article.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    actions.append(analyze, link);
    content.append(topline, title, excerpt, actions);
    const imageUrl = typeof article.image === "string" && article.image.startsWith("https://") ? article.image : "";
    if (imageUrl) {
      const media = node("div", "story-media");
      const image = node("img", "story-image");
      image.src = imageUrl;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("error", () => {
        media.remove();
        card.classList.remove("has-image");
      }, { once: true });
      media.append(image);
      card.classList.add("has-image");
      card.append(content, media);
    } else {
      card.append(content);
    }
    storyList.append(card);
  });
  updateTopicState();
}

function renderTicker(articles) {
  const ticker = $("#ticker-items");
  ticker.replaceChildren();
  const items = articles.slice(0, 5);
  if (!items.length) {
    ticker.append(node("span", "ticker-placeholder", "No headlines for this search"));
    return;
  }
  const track = node("div", "ticker-track");
  const primary = node("div", "ticker-group");
  const duplicate = node("div", "ticker-group ticker-group-copy");
  duplicate.setAttribute("aria-hidden", "true");
  duplicate.inert = true;
  items.forEach((article) => {
    const item = node("a", "ticker-item", article.title);
    item.href = article.url;
    item.target = "_blank";
    item.rel = "noopener noreferrer";
    item.append(node("span", "ticker-age", relativeTime(article.published_at)));
    primary.append(item);

    const copy = node("span", "ticker-item", article.title);
    copy.append(node("span", "ticker-age", relativeTime(article.published_at)));
    duplicate.append(copy);
  });
  track.append(primary, duplicate);
  ticker.append(track);
}

function renderSaved() {
  savedList.replaceChildren();
  const items = state.analyses;
  const count = state.analysisTotal;
  const savedCount = $("#saved-count");
  if (savedCount) savedCount.textContent = count > 99 ? "99+" : String(count);
  const mobileSavedCount = $("#mobile-saved-count");
  if (mobileSavedCount) mobileSavedCount.textContent = count > 99 ? "99+" : String(count);
  $("#saved-total").textContent = String(count).padStart(2, "0");
  $("#saved-empty").hidden = count > 0;
  $("#clear-briefing").hidden = count === 0;
  $(".saved-actions").hidden = count === 0 && !state.analysisCursor;
  const loadMore = $("#load-more-analyses");
  loadMore.hidden = !state.analysisCursor;
  loadMore.disabled = state.loadingAnalysisPage;
  loadMore.textContent = state.loadingAnalysisPage ? "Loading older analyses…" : "Load older analyses";
  items.forEach((analysis) => {
    const item = node("article", "saved-item");
    const meta = node("div", "saved-item-top");
    meta.append(
      node("span", `sentiment-tag ${sentimentClass(analysis.sentiment)}`, `TONE · ${analysis.sentiment}`),
      node("span", "saved-time", relativeTime(analysis.created_at)),
    );
    const open = node("button", "saved-open");
    open.type = "button";
    open.setAttribute("aria-label", `Read analysis: ${analysis.title}`);
    open.addEventListener("click", () => showAnalysis(analysis));
    open.append(node("h3", "", analysis.title), node("p", "saved-item-source", analysis.source));
    item.append(meta, open);
    savedList.append(item);
  });
  if (state.articles.length) renderStories(state.articles);
}

function updateTopicState() {
  document.querySelectorAll(".topic-chip").forEach((chip) => {
    const selected = chip.dataset.query === "" ? state.generalSelected : chip.dataset.query === state.query;
    chip.classList.toggle("is-selected", selected);
    if (selected) chip.setAttribute("aria-pressed", "true");
    else chip.setAttribute("aria-pressed", "false");
  });
}

async function search(query = "", selectGeneral = false) {
  const sequence = ++state.searchSequence;
  state.query = query.trim();
  state.generalSelected = selectGeneral && !state.query;
  $("#search-input").value = state.query;
  updateTopicState();
  searchButton.disabled = true;
  renderSkeletons();
  try {
    const response = await request(`/api/news?q=${encodeURIComponent(state.query)}`);
    if (sequence !== state.searchSequence) return;
    renderStories(response.articles || []);
  } catch (error) {
    if (sequence !== state.searchSequence) return;
    storyList.replaceChildren();
    storyList.classList.remove("is-loading");
    storyList.setAttribute("aria-busy", "false");
    $("#feed-count").textContent = "Feed unavailable";
    $("#empty-stories").hidden = true;
    const notice = $("#feed-error");
    notice.textContent = error.message;
    notice.hidden = false;
  } finally {
    if (sequence === state.searchSequence) searchButton.disabled = false;
  }
}

function setDrawer(open) {
  drawer.classList.toggle("is-open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  drawer.inert = !open;
  backdrop.hidden = !open;
  document.body.style.overflow = open ? "hidden" : "";
  if (open) $("#drawer-close").focus();
  else if (state.lastFocus?.isConnected) state.lastFocus.focus();
}

function openDrawer(content = "") {
  state.lastFocus = document.activeElement;
  drawerContent.replaceChildren();
  if (content) drawerContent.append(content);
  setDrawer(true);
}

function formatPublished(value) {
  if (!value) return "Recent coverage";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recent coverage";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(date) + " LONDON";
}

function renderAnalysis(analysis) {
  const root = document.createDocumentFragment();
  const kicker = node("div", "drawer-kicker");
  kicker.append(node("span", "drawer-kicker-mark", "S"), node("span", "", "STORY CONTEXT"));
  const title = node("h2", "drawer-title", analysis.title);
  title.id = "drawer-title";
  const byline = node("div", "drawer-byline");
  byline.append(node("span", "", analysis.source), node("span", "drawer-byline-dot", "·"), node("span", "", formatPublished(analysis.published_at)));
  const source = node("a", "drawer-source");
  source.href = analysis.url;
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  source.append(node("span", "", "↗"), node("span", "", "PUBLISHED BY " + analysis.source));
  let cover = null;
  if (typeof analysis.image_url === "string" && analysis.image_url.startsWith("https://")) {
    cover = node("img", "analysis-image");
    cover.src = analysis.image_url;
    cover.alt = "";
    cover.loading = "lazy";
    cover.decoding = "async";
    cover.referrerPolicy = "no-referrer";
    cover.addEventListener("error", () => cover.remove(), { once: true });
  }

  const report = node("section", "analysis-report");
  const analysisBasis = ["article_text", "partial_article", "gnews_content", "gnews_preview", "gnews_description", "rss_excerpt"].includes(analysis.analysis_basis)
    ? analysis.analysis_basis
    : "rss_excerpt";
  const coverageLabels = {
    article_text: "Based on publisher article text",
    partial_article: "Based on part of publisher article",
    gnews_content: "Based on content returned by GNews",
    gnews_preview: "Based on a short GNews preview",
    gnews_description: "Based on the headline and GNews description",
    rss_excerpt: "Based on an older RSS preview",
  };
  report.append(node("div", "report-label", "THE SHORT READ"));
  report.append(node("div", `analysis-basis${analysisBasis === "article_text" ? "" : " is-limited"}`, coverageLabels[analysisBasis]));
  report.append(node("p", "analysis-summary", analysis.summary));
  const sentiment = node("div", "sentiment-block");
  const head = node("div", "sentiment-head");
  head.append(node("span", "", "Article tone"), node("span", `sentiment-pill ${sentimentClass(analysis.sentiment)}`, analysis.sentiment));
  sentiment.append(head);
  if (analysis.rationale) {
    const rationale = node("p", "analysis-rationale");
    rationale.append(node("strong", "", "Why this read"), node("span", "", analysis.rationale));
    sentiment.append(rationale);
  }
  report.append(sentiment);
  const note = node("p", "drawer-note");
  const coverageNotes = {
    article_text: "AI-assisted reading of text extracted from the publisher page. Open the original report for full context.",
    partial_article: "Only part of the publisher page was readable, so this may miss context. Open the original report for the full story.",
    gnews_content: "Uses article content supplied by GNews; this may not include the full publisher article.",
    gnews_preview: "GNews supplied only a short excerpt, so this reading may miss important context.",
    gnews_description: "GNews supplied only the headline and description, so this reading may miss important context.",
    rss_excerpt: "This older saved analysis used an RSS excerpt. Analyse the story again for an updated reading.",
  };
  note.append(node("span", "", "✳"), node("span", "", coverageNotes[analysisBasis]));
  const actions = node("div", "drawer-actions");
  const openSource = node("a", "open-source-button");
  openSource.href = analysis.url;
  openSource.target = "_blank";
  openSource.rel = "noopener noreferrer";
  openSource.append(node("span", "", "Read the original"), node("span", "", "↗"));
  const actionTools = node("div", "drawer-action-tools");
  actionTools.append(node("span", "saved-confirm", "✓ SAVED TO BRIEFING"));
  const deleteButton = node("button", "drawer-delete-button", "Delete");
  deleteButton.type = "button";
  deleteButton.setAttribute("aria-label", `Delete analysis: ${analysis.title}`);
  deleteButton.addEventListener("click", () => deleteAnalysis(analysis, deleteButton));
  actionTools.append(deleteButton);
  actions.append(openSource, actionTools);
  root.append(kicker, title, byline, source);
  if (cover) root.append(cover);
  root.append(report, note, actions);
  return root;
}

function showAnalysis(analysis) {
  openDrawer(renderAnalysis(analysis));
}

function showLoading(article) {
  const root = document.createDocumentFragment();
  root.append(node("div", "drawer-kicker", "✳  GENERATING YOUR BRIEF"));
  const title = node("h2", "drawer-title", article.title);
  title.id = "drawer-title";
  const byline = node("div", "drawer-byline", `${article.source} · ${formatPublished(article.published_at)}`);
  const loading = node("div", "drawer-loading");
  const orbit = node("div", "loading-orbit");
  orbit.append(node("i"));
  loading.append(orbit, node("h3", "", "Finding the shape of the story."), node("p", "", "Trying the publisher page for article text. If it’s unavailable, I’ll use the content returned by GNews and label it accordingly."), node("div", "loading-line"), node("div", "loading-line short"));
  root.append(title, byline, loading);
  return root;
}

function showDrawerError(message, missingKey = false) {
  const root = node("div", "drawer-error");
  root.append(node("h3", "", missingKey ? "One small setup step." : "That didn't come through."));
  const text = node("p");
  if (missingKey) {
    text.append(document.createTextNode("Add your API key in "));
    text.append(node("code", "", ".env"));
    text.append(document.createTextNode(" as "));
    text.append(node("code", "", "OPENAI_API_KEY=…"));
    text.append(document.createTextNode(" then restart the app. This keeps your key on the server."));
  } else {
    text.textContent = message;
  }
  root.append(text);
  drawerContent.append(root);
}

function showSetupNotice(article) {
  const root = document.createDocumentFragment();
  root.append(node("div", "drawer-kicker", "✳  ANALYSIS SETUP"));
  const title = node("h2", "drawer-title", article.title);
  title.id = "drawer-title";
  root.append(title, node("div", "drawer-byline", `${article.source} · ${formatPublished(article.published_at)}`));
  openDrawer(root);
  showDrawerError("Add OPENAI_API_KEY to .env, then restart the app. Your key stays on the server.", true);
}

async function analyzeStory(article, button, analysisId = null) {
  if (!state.aiConfigured) {
    showSetupNotice(article);
    return;
  }
  button.disabled = true;
  openDrawer(showLoading(article));
  try {
    const path = analysisId ? `/api/analyses/${analysisId}` : "/api/analyses";
    const method = analysisId ? "PUT" : "POST";
    const response = await request(path, { method, body: JSON.stringify(article) });
    const analysis = response.analysis;
    state.analyses = [analysis, ...state.analyses.filter((item) => item.id !== analysis.id)];
    if (response.created) state.analysisTotal += 1;
    else if (!state.analysisTotal) state.analysisTotal = state.analyses.length;
    renderSaved();
    showAnalysis(analysis);
    showToast("Analysis saved to your briefing.");
  } catch (error) {
    showDrawerError(error.message, error.message.includes("OPENAI_API_KEY"));
  } finally {
    button.disabled = false;
  }
}

async function loadMoreAnalyses() {
  if (!state.analysisCursor || state.loadingAnalysisPage) return;
  state.loadingAnalysisPage = true;
  renderSaved();
  try {
    const response = await request(`/api/analyses?limit=20&cursor=${encodeURIComponent(state.analysisCursor)}`);
    state.analyses = [...state.analyses, ...(response.analyses || [])];
    state.analysisTotal = response.count || state.analysisTotal;
    state.analysisCursor = response.next_cursor || null;
    renderSaved();
  } catch (error) {
    showToast(error.message);
  } finally {
    state.loadingAnalysisPage = false;
    renderSaved();
  }
}

async function deleteAnalysis(analysis, button) {
  const accepted = await confirmAction({
    eyebrow: "YOUR READING ROOM",
    title: "Delete this analysis?",
    message: `“${analysis.title}” will be removed from your briefing. You can’t undo this action.`,
    acceptLabel: "Delete analysis",
    cancelLabel: "Keep analysis",
  });
  if (!accepted) return;
  button.disabled = true;
  button.textContent = "Deleting…";
  try {
    const response = await request(`/api/analyses/${analysis.id}`, { method: "DELETE" });
    state.analyses = state.analyses.filter((item) => item.id !== analysis.id);
    state.analysisTotal = Math.max(0, state.analysisTotal - (response.deleted || 1));
    if (!state.analysisTotal) state.analysisCursor = null;
    state.lastFocus = savedList;
    renderSaved();
    setDrawer(false);
    showToast("Analysis deleted from your briefing.");
  } catch (error) {
    button.disabled = false;
    button.textContent = "Delete";
    showToast(error.message);
  }
}

async function clearBriefing() {
  if (!state.analysisTotal) return;
  const savedCount = state.analysisTotal;
  const accepted = await confirmAction({
    eyebrow: "YOUR READING ROOM",
    title: "Clear your briefing?",
    message: `${savedCount} saved ${savedCount === 1 ? "analysis" : "analyses"} will be removed from this device. You can’t undo this action.`,
    acceptLabel: "Clear briefing",
    cancelLabel: "Keep briefing",
  });
  if (!accepted) return;
  const button = $("#clear-briefing");
  button.disabled = true;
  try {
    const response = await request("/api/analyses", { method: "DELETE" });
    state.analyses = [];
    state.analysisTotal = 0;
    state.analysisCursor = null;
    renderSaved();
    showToast(`${response.deleted || 0} saved analyses cleared.`);
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2500);
}

async function init() {
  setDateLabel();
  $("#search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    search($("#search-input").value);
  });
  document.querySelectorAll(".topic-chip").forEach((chip) => chip.addEventListener("click", () => {
    const query = chip.dataset.query;
    search(query, query === "");
  }));
  $("#empty-action").addEventListener("click", () => search("", true));
  $("#load-more-analyses").addEventListener("click", loadMoreAnalyses);
  $("#clear-briefing").addEventListener("click", clearBriefing);
  $("#confirm-cancel").addEventListener("click", () => $("#confirm-dialog").close("cancel"));
  $("#confirm-accept").addEventListener("click", () => $("#confirm-dialog").close("confirm"));
  $("#confirm-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close("cancel");
  });
  $("#drawer-close").addEventListener("click", () => setDrawer(false));
  backdrop.addEventListener("click", () => setDrawer(false));
  $("#ticker-toggle").addEventListener("click", (event) => {
    const paused = $(".breaking-bar").classList.toggle("ticker-paused");
    event.currentTarget.setAttribute("aria-pressed", String(paused));
    event.currentTarget.setAttribute("aria-label", paused ? "Resume headline ticker" : "Pause headline ticker");
    event.currentTarget.querySelector("span").textContent = paused ? "▶" : "Ⅱ";
  });
  const mobileSavedButton = $("#mobile-saved");
  if (mobileSavedButton) mobileSavedButton.addEventListener("click", () => $("#saved").scrollIntoView({ behavior: "smooth", block: "start" }));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) setDrawer(false);
  });
  state.generalSelected = true;
  updateTopicState();
  renderSkeletons();
  try {
    const [health, archive] = await Promise.all([request("/api/health"), request("/api/analyses?limit=20")]);
    state.aiConfigured = health.ai_configured;
    state.analyses = archive.analyses || [];
    state.analysisTotal = archive.count || 0;
    state.analysisCursor = archive.next_cursor || null;
    renderSaved();
  } catch {
    // The feed and article reader remain usable if saved storage is temporarily offline.
  }
  await search(state.query, true);
}

init();
