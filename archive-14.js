// REBUILT: published postcards use the replica community service; local drafts remain opt-in.
// The recoverable composer and Canvas PNG export live in the original tour script.
// JSON export follows the supplied v23 postcard data contract (schemaVersion 2).
(() => {
  "use strict";

  const storageKey = "hk-cinema-v16-public-wall";
  const collectionLimit = 30;
  const routeCategories = ["place", "person", "object"];
  const categoryCovers = {
    place: {
      image: "HK01.png",
      alt: ["皇都戲院街面入口", "The street entrance of Imperial Cinema"],
      description: [
        "從香港的實際取景地找明信片。",
        "Find postcards through filming locations in Hong Kong.",
      ],
    },
    person: {
      image: "HK29.webp",
      alt: ["《無間道》人物合照", "The cast of Infernal Affairs"],
      description: ["一本人物相冊", "An album of people"],
    },
    object: {
      image: "HK03.jpg",
      alt: ["碧麗宮戲院夜景", "Palace Theatre at night"],
      description: ["一個放映票夾", "A collection of cinema keepsakes"],
    },
  };
  const memoryKinds = ["recollection", "response"];
  const bodyLanguages = ["zh", "en", "mixed", "other"];
  const traceFields = [
    "film",
    "kind",
    "category",
    "token",
    "place",
    "note",
    "placeNote",
    "date",
  ];
  const translate = (zh, en) => (lang === "zh" ? zh : en);
  let category = "";
  let tokenId = "";
  let volatileCollection = false;
  let status = ["", ""];
  let opener;
  let currentDraft;
  let publishing = false;
  let wallRequest = 0;
  let wallAbort;
  let session;
  const publishedById = new Map();

  async function api(path, options = {}) {
    const response = await fetch("/api/community/" + path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(
        data.error ||
          translate(
            "暫時未能完成，請重試。",
            "Unable to complete the request. Please try again.",
          ),
      );
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function getSession() {
    if (!session)
      session = api("session").catch((error) => {
        session = undefined;
        throw error;
      });
    return session;
  }

  async function publishPostcard(post) {
    const {
      id,
      film,
      shot,
      name,
      words,
      date,
      draftedAt,
      kind,
      bodyLanguage,
      viewingWhen,
      viewingWhere,
      trace,
    } = post;
    const result = await api("postcards", {
      method: "POST",
      body: JSON.stringify({
        id,
        film,
        shot,
        name,
        words,
        date,
        draftedAt,
        kind,
        bodyLanguage,
        viewingWhen,
        viewingWhere,
        trace,
      }),
    });
    const published = normalizePost(result.item, true);
    if (!published)
      throw new Error(
        translate(
          "發表結果無法讀取，請重試。",
          "The published postcard could not be read. Please try again.",
        ),
      );
    publishedById.set(post.id, published);
    if (currentDraft?.post.id === post.id) currentDraft.post = published;
    return published;
  }

  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function action(text, onClick, className = "outline") {
    const control = element("button", text, className);
    control.type = "button";
    control.addEventListener("click", onClick);
    return control;
  }

  function limitText(value, length) {
    return typeof value === "string"
      ? Array.from(value.trim()).slice(0, length).join("")
      : "";
  }

  function normalizePost(post, shared = false) {
    if (
      !post ||
      typeof post.id !== "string" ||
      !post.id ||
      post.id.length > 100 ||
      !Number.isInteger(post.film) ||
      !Number.isInteger(post.shot) ||
      !DATA.films[post.film] ||
      !MOVIES[post.film]?.shots[post.shot] ||
      typeof post.words !== "string"
    )
      return null;
    const trace = Object.fromEntries(
      traceFields
        .map((key) => [key, limitText(post.trace?.[key], 600)])
        .filter(([, value]) => value),
    );
    const kind = memoryKinds.includes(post.kind) ? post.kind : "unclassified";
    const draftedAt =
      typeof post.draftedAt === "number"
        ? post.draftedAt
        : typeof post.createdAt === "number"
          ? post.createdAt
          : Date.parse(post.createdAt);
    return {
      id: post.id,
      film: post.film,
      shot: post.shot,
      name: limitText(post.name, 70),
      words: limitText(post.words, 550),
      date:
        typeof post.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(post.date)
          ? post.date
          : "",
      draftedAt: Number.isFinite(new Date(draftedAt).getTime())
        ? draftedAt
        : null,
      kind,
      bodyLanguage: bodyLanguages.includes(post.bodyLanguage)
        ? post.bodyLanguage
        : "unknown",
      viewingWhen:
        kind === "recollection"
          ? limitText(post.viewingWhen ?? post.when, 120)
          : "",
      viewingWhere:
        kind === "recollection"
          ? limitText(post.viewingWhere ?? post.where, 160)
          : "",
      trace: Object.keys(trace).length ? trace : null,
      published: shared,
      own: shared && post.own === true,
      createdAt:
        shared && Number.isFinite(post.createdAt) ? post.createdAt : null,
    };
  }

  function composedPostcard() {
    if (!DATA.films[film] || !MOVIES[film]?.shots[shot]) return null;
    const meta = window.getPostcardMeta?.();
    const details = {
      film,
      shot,
      name: el("visitorName").value,
      words: el("memoryText").value,
      kind: meta?.memoryKind,
      bodyLanguage: meta?.bodyLanguage,
      viewingWhen: meta?.viewingWhen,
      viewingWhere: meta?.viewingWhere,
      trace: window.getPostcardTrace?.(),
    };
    const signature = JSON.stringify(details);
    if (currentDraft?.signature !== signature) {
      const draftedAt = meta?.draftedAt || Date.now();
      const nonce =
        globalThis.crypto?.randomUUID?.() ||
        Date.now() + "-" + Math.random().toString(36).slice(2);
      currentDraft = {
        signature,
        post: normalizePost({
          ...details,
          id: "postcard-" + nonce,
          date: new Date(draftedAt).toISOString().slice(0, 10),
          draftedAt,
        }),
      };
    }
    return currentDraft.post;
  }

  function postcardRecord(post) {
    const filmRecord = DATA.films[post.film];
    const file = MOVIES[post.film].shots[post.shot];
    const imagePath = "" + file;
    const image = window.HK_ARCHIVE?.images?.items?.find(
      (record) => record.src?.replace(/^\//, "") === imagePath,
    );
    const evidenceTypes = {
      recollection: "later_recollection",
      response: "visitor_response",
    };
    return {
      schemaVersion: 2,
      id: post.id,
      status: post.published ? "published" : "local_only",
      createdAt:
        post.draftedAt === null
          ? post.date || null
          : new Date(post.draftedAt).toISOString(),
      filmId: filmRecord.id,
      film: filmRecord.title,
      filmRelease: filmRecord.year,
      imageId: image?.id ?? null,
      image: imagePath,
      imageCaption: image?.caption ?? null,
      source: image?.source ?? null,
      imageRights: image?.rights ?? null,
      rightsStatus: image?.rights_status ?? "Unknown",
      kind: post.kind,
      evidenceType: evidenceTypes[post.kind] ?? null,
      name: post.name || null,
      words: post.words,
      bodyLanguage: post.bodyLanguage,
      viewingWhen: post.viewingWhen || null,
      viewingWhere: post.viewingWhere || null,
      published: Boolean(post.published),
    };
  }

  function jsonCopy(key, zh, en) {
    return window.HK_ARCHIVE?.ui?.[key]?.[lang] ?? translate(zh, en);
  }

  function jsonAction(post, announcement) {
    if (!post) return;
    const record = postcardRecord(post);
    const data = new Blob([JSON.stringify(record, null, 2) + "\n"], {
      type: "application/json",
    });
    const url = URL.createObjectURL(data);
    const anchor = element("a");
    anchor.hidden = true;
    anchor.href = url;
    anchor.download = "hk-cinema-postcard-" + record.filmId + ".json";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    announcement.textContent = jsonCopy(
      "jsonOK",
      "已啟動明信片 JSON 下載。",
      "Postcard JSON download requested.",
    );
  }

  function jsonButtonText() {
    return jsonCopy(
      "downloadJSON",
      "匯出明信片資料 · JSON",
      "Export postcard data · JSON",
    );
  }

  const composerJsonNotice = element("p", "", "post-status");
  composerJsonNotice.id = "postcardJsonStatus";
  composerJsonNotice.setAttribute("role", "status");
  const composerJson = action(jsonButtonText(), () =>
    jsonAction(composedPostcard(), composerJsonNotice),
  );
  composerJson.id = "completeJSON";
  el("completeDownload").after(composerJson);
  el("completeDownload").parentElement.after(composerJsonNotice);

  function normalizedPosts(posts) {
    if (!Array.isArray(posts)) return [];
    const accepted = new Map();
    for (const rawPost of posts) {
      const post = normalizePost(rawPost);
      if (post && !accepted.has(post.id)) accepted.set(post.id, post);
      if (accepted.size >= collectionLimit) break;
    }
    return [...accepted.values()];
  }

  function syncCollection() {
    if (volatileCollection) return;
    try {
      memoryPosts = normalizedPosts(
        JSON.parse(localStorage.getItem(storageKey) || "[]"),
      );
    } catch {
      memoryPosts = normalizedPosts(memoryPosts);
    }
  }

  function commitCollection(posts) {
    memoryPosts = posts.slice(0, collectionLimit);
    const persisted = localWallSave();
    volatileCollection = !persisted;
    return persisted;
  }

  function classification(trace) {
    if (routeCategories.includes(trace?.category)) return trace.category;
    if (trace?.kind === "place") return "place";
    if (trace?.kind === "tin" || trace?.kind === "shoe") return "object";
    return "";
  }

  function postDate(post) {
    return post.draftedAt === null
      ? post.date
      : new Intl.DateTimeFormat(lang === "zh" ? "zh-HK" : "en-GB").format(
          post.draftedAt,
        );
  }

  function postImage(post) {
    const picture = element("img");
    picture.src = "" + MOVIES[post.film].shots[post.shot];
    picture.alt = tr(DATA.films[post.film].title);
    return picture;
  }

  const reader = element("dialog", "", "post-reader");
  reader.setAttribute("aria-labelledby", "reader-title");
  document.body.append(reader);
  reader.addEventListener("close", () => {
    if (opener?.isConnected) opener.focus();
    else el("wallGrid").querySelector("button")?.focus();
    opener = undefined;
  });

  const replyReader = element("dialog", "", "post-reply-reader");
  replyReader.setAttribute("aria-labelledby", "post-reply-title");
  document.body.append(replyReader);
  let replyGeneration = 0;
  let replyOpener;
  let replyAbort;
  replyReader.addEventListener("close", () => {
    if (replyReader.open) return;
    replyGeneration += 1;
    replyAbort?.abort();
    replyAbort = undefined;
    if (replyOpener?.isConnected) replyOpener.focus();
    else el("wallGrid").querySelector("button")?.focus();
    replyOpener = undefined;
  });
  let replyBackdrop = false;
  replyReader.addEventListener("pointerdown", (event) => {
    const bounds = replyReader.getBoundingClientRect();
    replyBackdrop =
      event.target === replyReader &&
      (event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom);
  });
  replyReader.addEventListener("click", (event) => {
    const bounds = replyReader.getBoundingClientRect();
    if (
      replyBackdrop &&
      event.target === replyReader &&
      (event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom)
    )
      replyReader.close();
    replyBackdrop = false;
  });

  function openPostcardReplies(post, trigger) {
    if (!post.published) return;
    replyAbort?.abort();
    const generation = ++replyGeneration;
    const language = lang;
    const t = (zh, en) => (language === "zh" ? zh : en);
    const active = () =>
      generation === replyGeneration && replyReader.open && lang === language;
    let identity;
    let replies = [];
    let requestNumber = 0;
    let busy = false;
    let parentMissing = false;
    let submission;
    const top = element("div", "", "reader-top");
    top.append(
      element("span", "MEMORY POST OFFICE", "about-eyebrow"),
      action(t("關閉", "Close"), () => replyReader.close(), "reader-close"),
    );
    const body = element("div", "", "reader-body post-reply-body");
    const heading = element("h2", t("回信與留言", "Replies & messages"));
    heading.id = "post-reply-title";
    heading.tabIndex = -1;
    const intro = element(
      "p",
      t(
        "用一句話，讓另一段記憶與這張明信片相遇。",
        "Let another memory meet this postcard in a few words.",
      ),
      "post-reply-intro",
    );
    const list = element("div", "", "post-reply-list");
    list.setAttribute("aria-live", "polite");
    const form = element("form", "", "post-comment-form");
    const nameLabel = element(
      "label",
      t("你的回信署名", "Your reply signature"),
    );
    nameLabel.htmlFor = "post-reply-name";
    const name = element("input");
    name.id = "post-reply-name";
    name.name = "name";
    name.maxLength = 60;
    name.autocomplete = "nickname";
    const wordsLabel = element("label", t("寫一則留言", "Write a message"));
    wordsLabel.htmlFor = "post-reply-words";
    const words = element("textarea");
    words.id = "post-reply-words";
    words.name = "words";
    words.required = true;
    words.maxLength = 500;
    words.rows = 5;
    words.placeholder = t(
      "這張明信片讓你想起了什麼？",
      "What does this postcard remind you of?",
    );
    const disclosure = element(
      "small",
      t(
        "留言與稱呼將向所有獲准訪問本站的讀者顯示，請勿填寫私人聯絡資料。最多 500 字。",
        "Your message and signature are visible to everyone who can visit this Site. Please leave out private contact details. Up to 500 characters.",
      ),
    );
    disclosure.id = "post-reply-disclosure";
    words.setAttribute("aria-describedby", disclosure.id);
    const send = element("button", t("寄出留言", "Send message"), "primary");
    send.type = "submit";
    send.disabled = true;
    const feedback = element("p", "", "post-status");
    feedback.setAttribute("role", "status");
    const auth = element("div", "", "post-reply-auth");
    const date = new Intl.DateTimeFormat(
      language === "zh" ? "zh-HK" : "en-GB",
      { dateStyle: "medium", timeStyle: "short" },
    );
    form.append(
      nameLabel,
      name,
      wordsLabel,
      words,
      disclosure,
      auth,
      send,
      feedback,
    );
    body.append(heading, intro, list, form);
    replyReader.replaceChildren(top, body);
    replyOpener = trigger;
    if (!replyReader.open) replyReader.showModal();
    replyReader.scrollTop = 0;
    heading.focus({ preventScroll: true });

    function displayReplies() {
      list.replaceChildren();
      if (!replies.length) {
        list.append(
          element(
            "p",
            t(
              "還沒有回信。你的回應可以是第一封。",
              "No replies yet. Yours can be the first.",
            ),
            "comments-empty",
          ),
        );
        return;
      }
      for (const reply of replies) {
        const row = element("article", "", "post-comment comment-thread");
        row.append(
          element(
            "strong",
            reply.name || t("匿名影迷", "Anonymous film lover"),
          ),
        );
        if (Number.isFinite(reply.createdAt))
          row.append(element("small", date.format(reply.createdAt)));
        row.append(element("p", reply.words));
        if (reply.own || identity?.canModerate) {
          const result = element("p", "", "post-status");
          result.setAttribute("role", "status");
          const remove = action(
            t("刪除留言", "Delete message"),
            async () => {
              remove.disabled = true;
              try {
                await api(
                  "postcard-replies?id=" + encodeURIComponent(reply.id),
                  { method: "DELETE" },
                );
                if (!active()) return;
                requestNumber += 1;
                replyAbort?.abort();
                replies = replies.filter((item) => item.id !== reply.id);
                displayReplies();
              } catch (error) {
                if (active()) {
                  result.textContent = error.message;
                  remove.disabled = false;
                }
              }
            },
            "post-text-button",
          );
          row.append(remove, result);
        }
        list.append(row);
      }
    }

    async function loadReplies() {
      const request = ++requestNumber;
      replyAbort?.abort();
      replyAbort = new AbortController();
      list.replaceChildren(
        element("p", t("正在讀取回信…", "Loading replies…"), "comments-empty"),
      );
      try {
        const data = await api(
          "postcard-replies?postcard=" + encodeURIComponent(post.id),
          { signal: replyAbort.signal },
        );
        if (!active() || request !== requestNumber) return;
        replies = Array.isArray(data.replies) ? data.replies : [];
        displayReplies();
      } catch (error) {
        if (
          !active() ||
          request !== requestNumber ||
          error.name === "AbortError"
        )
          return;
        list.replaceChildren(
          element(
            "p",
            error.status === 404
              ? t(
                  "這張明信片已不存在，無法讀取或寄出回信。",
                  "This postcard is no longer available. Replies cannot be read or sent.",
                )
              : t("暫時未能讀取回信。", "Replies could not be loaded."),
            "post-error",
          ),
        );
        if (error.status === 404) {
          parentMissing = true;
          send.disabled = true;
        } else
          list.append(
            action(t("重試", "Retry"), loadReplies, "post-text-button"),
          );
      }
    }
    async function loadIdentity() {
      auth.replaceChildren();
      try {
        const data = await getSession();
        if (!active()) return;
        identity = data;
        send.disabled = parentMissing || !data.signedIn || busy;
        if (!data.signedIn) {
          auth.append(
            element(
              "p",
              t("請先登入以寄出留言。", "Sign in to send a message."),
            ),
          );
          const login = element("a", t("登入", "Sign in"));
          login.href =
            "/signin-with-chatgpt?return_to=" +
            encodeURIComponent(
              location.pathname + location.search + location.hash,
            );
          auth.append(login);
        }
      } catch {
        if (!active()) return;
        identity = undefined;
        send.disabled = true;
        auth.append(
          element(
            "p",
            t(
              "未能確認登入狀態，請重試。",
              "Your sign-in status could not be checked. Please retry.",
            ),
          ),
          action(
            t("重試登入狀態", "Retry sign-in check"),
            loadIdentity,
            "post-text-button",
          ),
        );
      }
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (
        busy ||
        parentMissing ||
        !identity?.signedIn ||
        !form.reportValidity()
      )
        return;
      const message = words.value.trim();
      if (!message) {
        feedback.textContent = t("請先寫下留言。", "Write your message first.");
        words.focus();
        return;
      }
      const signature = JSON.stringify([name.value.trim(), message]);
      if (submission?.signature !== signature)
        submission = { signature, id: "reply-" + crypto.randomUUID() };
      busy = true;
      send.disabled = true;
      feedback.textContent = t("正在寄出…", "Sending…");
      try {
        await api("postcard-replies", {
          method: "POST",
          body: JSON.stringify({
            id: submission.id,
            postcardId: post.id,
            name: name.value.trim(),
            words: message,
          }),
        });
        if (!active()) return;
        words.value = "";
        submission = undefined;
        feedback.textContent = t("留言已寄出。", "Your message has been sent.");
        await loadReplies();
      } catch (error) {
        if (active()) feedback.textContent = error.message;
      } finally {
        busy = false;
        if (active()) send.disabled = parentMissing || !identity?.signedIn;
      }
    });
    loadIdentity();
    loadReplies();
  }

  function openPostcard(post, trigger) {
    const title = postcardSignature(post.name);
    const heading = element("h2", title);
    heading.id = "reader-title";
    const top = element("div", "", "reader-top");
    top.append(
      element(
        "span",
        post.published
          ? translate("已發表明信片", "PUBLISHED POSTCARD")
          : translate("本機草稿", "LOCAL DRAFT"),
        "about-eyebrow",
      ),
      action(translate("關閉", "Close"), () => reader.close(), "reader-close"),
    );

    const figure = element("figure", "", "reader-image");
    const filmRecord = DATA.films[post.film];
    figure.append(
      postImage(post),
      element("figcaption", tr(filmRecord.title) + " · " + filmRecord.year),
    );

    const body = element("div", "", "reader-body");
    body.append(heading);
    const date = postDate(post);
    if (date)
      body.append(
        element(
          "p",
          translate("創建日期：", "Created: ") + date,
          "reader-date",
        ),
      );
    if (post.words) body.append(element("p", post.words, "reader-letter"));
    const trace = window.renderPostcardTrace?.(post.trace);
    if (trace) body.append(trace);
    const readerJsonNotice = element("p", "", "post-status");
    readerJsonNotice.setAttribute("role", "status");
    body.append(
      element(
        "p",
        post.published
          ? translate(
              "已發表至本站記憶郵局，其他獲准訪問本站的讀者可以閱讀。",
              "Published in this site’s post office for readers who can access this site.",
            )
          : translate(
              "這是此瀏覽器的草稿。你可以選擇將它發表至本站。",
              "This is a draft in this browser. You can choose to publish it on this site.",
            ),
      ),
      action(jsonButtonText(), () => jsonAction(post, readerJsonNotice)),
    );
    if (!post.published) {
      const publish = action(
        translate("公開發表這張草稿", "Publish this draft"),
        async () => {
          publish.disabled = true;
          readerJsonNotice.textContent = translate("正在發表…", "Publishing…");
          try {
            const published = await publishPostcard(post);
            syncCollection();
            commitCollection(memoryPosts.filter((item) => item.id !== post.id));
            status = [
              "明信片已發表至本站。",
              "Postcard published on this site.",
            ];
            reader.close();
            renderWall();
          } catch (error) {
            readerJsonNotice.textContent = error.message;
          } finally {
            publish.disabled = false;
          }
        },
      );
      body.append(publish);
    }
    if (!post.published || post.own) {
      const remove = action(
        translate("刪除明信片", "Delete postcard"),
        async () => {
          if (
            !window.confirm(
              post.published
                ? translate(
                    "刪除這張已發表的明信片？",
                    "Delete this published postcard?",
                  )
                : translate("刪除這張本機草稿？", "Delete this local draft?"),
            )
          )
            return;
          remove.disabled = true;
          try {
            if (post.published) {
              await api("postcards?id=" + encodeURIComponent(post.id), {
                method: "DELETE",
              });
              publishedById.delete(post.id);
              status = ["已刪除明信片。", "Postcard deleted."];
            } else {
              syncCollection();
              status = commitCollection(
                memoryPosts.filter((item) => item.id !== post.id),
              )
                ? ["已刪除本機草稿。", "Local draft deleted."]
                : [
                    "已從本次工作階段移除，瀏覽器無法更新已儲存的資料。",
                    "Removed for this session. Stored data could not be updated.",
                  ];
            }
            reader.close();
            renderWall();
          } catch (error) {
            readerJsonNotice.textContent = error.message;
            remove.disabled = false;
          }
        },
        "post-text-button",
      );
      body.append(remove);
    }
    body.append(readerJsonNotice);
    if (post.published) {
      const replies = action(
        translate("回信與留言", "Replies & messages"),
        () => openPostcardReplies(post, replies),
        "post-reply-open",
      );
      body.append(replies);
    }
    reader.replaceChildren(top, figure, body);
    opener = trigger;
    reader.showModal();
    reader.scrollTop = 0;
  }

  function postcardCard(post) {
    const title = postcardSignature(post.name);
    const card = element("article", "", "post-office-card");
    const open = action("", () => openPostcard(post, open), "post-card-open");
    open.setAttribute(
      "aria-label",
      translate("打開明信片 · ", "Open postcard · ") + title,
    );
    const image = postImage(post);
    image.loading = "lazy";
    const copy = element("div", "", "post-card-copy");
    const route = classification(post.trace);
    const details = [
      route && window.HKMemoryRoutes?.label(route),
      tr(DATA.films[post.film].title),
      postDate(post),
    ]
      .filter(Boolean)
      .join(" · ");
    copy.append(
      element("small", details),
      element("h3", title),
      element("p", post.words),
      element(
        "span",
        post.published
          ? translate("已公開發表 · 點擊閱讀", "Published · Open postcard")
          : translate("本機草稿 · 點擊閱讀", "Local draft · Open postcard"),
        "post-card-caption",
      ),
    );
    open.append(image, copy);
    card.append(open);
    if (post.published) {
      const footer = element("div", "", "post-card-actions");
      const replies = action(
        translate("回信與留言", "Replies & messages"),
        () => openPostcardReplies(post, replies),
        "post-reply-open",
      );
      footer.append(replies);
      card.append(footer);
    }
    return card;
  }

  window.HKSetPostcardFilter = (nextCategory = "", nextTokenId = "") => {
    category = routeCategories.includes(nextCategory) ? nextCategory : "";
    tokenId = category ? nextTokenId : "";
  };

  function focusPostcardResults() {
    const heading = el("post-results-title");
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }

  function categoryChoices() {
    const choices = element("div", "", "post-route-choices");
    for (const key of routeCategories) {
      const cover = categoryCovers[key];
      const card = element("article");
      card.dataset.category = key;
      const image = element("img");
      image.src = cover.image;
      image.alt = translate(...cover.alt);
      const figure = element("div", "", "post-route-cover");
      figure.append(image);
      const title = element("h3", window.HKMemoryRoutes?.label(key));
      title.id = "post-category-" + key;
      card.setAttribute("aria-labelledby", title.id);
      card.append(
        figure,
        title,
        element("p", translate(...cover.description)),
        action(translate("閱讀明信片", "Read postcards"), () => {
          window.HKSetPostcardFilter(key);
          renderWall();
          focusPostcardResults();
        }),
      );
      choices.append(card);
    }
    return choices;
  }

  function filterControls() {
    const routes = window.HKMemoryRoutes;
    const root = element("div", "", "post-route-filters");
    root.id = "postRouteFilters";
    if (!category) {
      root.append(
        categoryChoices(),
        action(
          translate("查看所有明信片", "View all postcards"),
          focusPostcardResults,
          "post-text-button post-view-all",
        ),
      );
    } else {
      root.append(
        action(
          translate("返回明信片分類", "Back to postcard categories"),
          () => {
            window.HKSetPostcardFilter();
            renderWall();
            const first = el("postRouteFilters").querySelector(
              ".post-route-choices button",
            );
            first?.focus({ preventScroll: true });
            el("wallTitle").scrollIntoView({ block: "start" });
          },
          "post-filter-back",
        ),
      );
    }
    const panel = element("div", "", "post-filter-panel");
    const heading = element(
      "h3",
      category
        ? routes?.label(category)
        : translate("所有明信片", "All postcards"),
    );
    heading.id = "post-results-title";
    heading.tabIndex = -1;
    const filterHeading = element("div", "", "post-filter-heading");
    filterHeading.append(heading);
    const categories = element("nav");
    categories.setAttribute(
      "aria-label",
      translate("明信片分類", "Postcard categories"),
    );
    for (const key of ["", ...routeCategories]) {
      const caption = key
        ? routes?.label(key)
        : translate("所有明信片", "All postcards");
      if (!caption) continue;
      const control = action(caption, () => {
        window.HKSetPostcardFilter(key);
        renderWall();
        el("postRouteFilters").querySelector('[aria-pressed="true"]')?.focus();
      });
      control.setAttribute("aria-pressed", String(key === category));
      categories.append(control);
    }
    filterHeading.append(categories);
    panel.append(filterHeading);

    const records = category ? routes?.records()[category] : undefined;
    if (records?.length) {
      const label = element("label", translate("選擇線索", "Choose a clue"));
      const selector = element("select");
      selector.id = "localPostcardClue";
      selector.setAttribute("aria-label", label.textContent);
      selector.append(new Option(translate("所有線索", "All clues"), ""));
      for (const entry of records) {
        selector.append(
          new Option(entry.name[lang] || entry.name.en, entry.id),
        );
      }
      selector.value = records.some((entry) => entry.id === tokenId)
        ? tokenId
        : "";
      selector.addEventListener("change", () => {
        tokenId = selector.value;
        renderWall();
        el("localPostcardClue").focus();
      });
      label.append(selector);
      panel.append(label);
    }
    root.append(panel);
    return root;
  }

  renderWall = function renderSharedWall() {
    const request = ++wallRequest;
    wallAbort?.abort();
    wallAbort = new AbortController();
    syncCollection();
    set(
      "wallEyebrow",
      translate("記憶郵局 / MEMORY POST OFFICE", "MEMORY POST OFFICE"),
    );
    set("wallTitle", translate("其他人記得的電影", "Cinema, as remembered"));
    set(
      "wallLead",
      translate(
        "按物件、人物或電影空間，找一張你想讀的明信片。",
        "Find a postcard through objects, people or spaces in the films.",
      ),
    );
    set("wallBack", translate("返回漫遊", "Return to tour"));
    set("wallRestart", translate("重新開始漫遊", "Begin another tour"));
    set("wallCount", translate("讀取明信片中…", "Loading postcards…"));
    const grid = el("wallGrid");
    el("postRouteFilters")?.remove();
    el("localPostcardStatus")?.remove();
    el("localPostcardDrafts")?.remove();
    const liveStatus = element("p", translate(...status), "post-status");
    liveStatus.id = "localPostcardStatus";
    liveStatus.setAttribute("role", "status");
    grid.before(filterControls(), liveStatus, el("wallCount"));
    grid.classList.add("post-office-grid");
    grid.replaceChildren();
    const matches = (post) =>
      (!category || classification(post.trace) === category) &&
      (!tokenId || post.trace?.token === tokenId);
    const drafts = memoryPosts.filter(
      (post) => !publishedById.has(post.id) && matches(post),
    );
    if (drafts.length) {
      const section = element("section");
      section.id = "localPostcardDrafts";
      section.append(
        element(
          "h3",
          translate(
            "此瀏覽器的未發表草稿",
            "Unpublished drafts in this browser",
          ),
        ),
        element(
          "p",
          translate(
            "打開草稿後，可選擇發表至本站。",
            "Open a draft to choose whether to publish it on this site.",
          ),
        ),
      );
      const cards = element("div", "", "post-office-grid");
      cards.append(...drafts.map(postcardCard));
      section.append(cards);
      grid.after(section);
    }
    const currentCategory = category;
    const currentToken = tokenId;
    const params = new URLSearchParams();
    if (currentCategory) params.set("category", currentCategory);
    if (currentToken) params.set("token", currentToken);
    Promise.all([
      api("postcards?" + params, { signal: wallAbort.signal }),
      getSession(),
    ])
      .then(([data, identity]) => {
        if (request !== wallRequest || stage !== 8) return;
        const posts = (Array.isArray(data.postcards) ? data.postcards : [])
          .map((post) =>
            normalizePost(
              { ...post, own: post.own || identity.canModerate },
              true,
            ),
          )
          .filter(Boolean)
          .filter(matches);
        for (const post of posts) publishedById.set(post.id, post);
        set(
          "wallCount",
          translate(
            `已發表 ${posts.length} 張明信片`,
            `${posts.length} published postcards`,
          ),
        );
        grid.replaceChildren(...posts.map(postcardCard));
        if (!posts.length)
          grid.append(
            element(
              "p",
              translate(
                "這裡還沒有符合條件的已發表明信片。",
                "No published postcards match yet.",
              ),
              "wallEmpty",
            ),
          );
      })
      .catch((error) => {
        if (
          error.name === "AbortError" ||
          request !== wallRequest ||
          stage !== 8
        )
          return;
        set(
          "wallCount",
          translate("暫時未能讀取明信片", "Postcards could not be loaded"),
        );
        grid.replaceChildren(
          element("p", error.message, "post-status"),
          action(translate("重新載入", "Try again"), () => renderWall()),
        );
      });
  };

  publicSharingDisclosure = [
    "確認後，明信片與署名會發表至本站，其他獲准訪問本站的讀者可以閱讀。",
    "Confirming publishes this postcard and its signature on this site for readers who can access this site.",
  ];
  const baseSave = saveDecision;
  saveDecision = async function saveSharedDecision() {
    if (visibility !== "public") return baseSave();
    if (publishing || savedChoice) return;
    const post = composedPostcard();
    if (!post || !post.words.trim()) {
      setDecisionNotice(
        "請先選擇電影畫面並寫下明信片內容。",
        "Choose a film still and write your postcard first.",
      );
      return;
    }
    publishing = true;
    for (const id of ["saveDecision", "publicChoice", "privateChoice"])
      el(id).disabled = true;
    setDecisionNotice("正在發表明信片…", "Publishing your postcard…");
    try {
      await publishPostcard(post);
      savedChoice = true;
      window.HKSetPostcardFilter();
      status = ["明信片已發表至本站。", "Postcard published on this site."];
      setDecisionNotice(...status);
    } catch (error) {
      setDecisionNotice(error.message, error.message);
    } finally {
      publishing = false;
      el("saveDecision").disabled = savedChoice;
      el("publicChoice").disabled = false;
      el("privateChoice").disabled = false;
    }
  };

  const baseRender = render;
  render = function renderWithSharedPostOffice() {
    if (replyReader.open) replyReader.close();
    baseRender();
    composerJsonNotice.textContent = "";
    if (stage !== 7) return;
    composedPostcard();
    composerJson.textContent = jsonButtonText();
    const choice = el("publicChoice");
    choice.querySelector("strong").textContent = translate(
      "公開發表明信片",
      "Publish this postcard",
    );
    choice.querySelector("small").textContent = translate(
      "發表至本站記憶郵局",
      "Share in this site’s post office",
    );
    for (const id of ["publicChoice", "privateChoice"])
      el(id).disabled = publishing;
    el("saveDecision").disabled = publishing || savedChoice || !visibility;
    set(
      "shareLead",
      translate(
        "下載收藏，或選擇將這張明信片發表到記憶郵局。",
        "Download your postcard or choose to publish it in the memory post office.",
      ),
    );
    renderSharingDisclosure();
  };

  const baseRestart = restart;
  restart = function restartWithFreshPostcard() {
    currentDraft = undefined;
    baseRestart();
  };

  window.addEventListener("storage", (event) => {
    if (
      (event.key === storageKey || event.key === null) &&
      stage === 8 &&
      !reader.open
    )
      renderWall();
  });
})();
