/* Readable, linked archive views. Legacy source records remain available under the source drawer. */
(() => {
  "use strict";
  const C = window.HK_ROOM,
    T = (z, e) => (lang === "zh" ? z : e),
    v = (x) => (typeof x === "object" ? x[lang] || x.en || x.zh : x);
  const n = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const button = (text, fn, cls = "room-text-button") => {
    const b = n("button", text, cls);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const a = (text, url) => {
    const e = n("a", text);
    e.href = url;
    e.target = "_blank";
    e.rel = "noopener";
    return e;
  };
  let returnToTour = false;
  function resumeTour() {
    returnToTour = false;
    history.replaceState(null, "", location.pathname + location.search);
    el("globalBack").click();
  }
  let section = "films",
    selected = null,
    query = "",
    root,
    body,
    materialsView,
    legacyStories = [];
  const categories = () => [
    ["films", T("影片庫", "Film library")],
    ["discussions", T("專題討論", "Discussions")],
    ["materials", T("材料目錄", "Materials catalogue")],
  ];
  function filmRow(id) {
    const i = DATA.films.findIndex((f) => f.id === id);
    if (i < 0) return null;
    const f = DATA.films[i],
      b = n("article", undefined, "room-film");
    const img = n("img");
    img.src = "" + MOVIES[i].img;
    img.alt = tr(f.title);
    img.loading = "lazy";
    const copy = n("span");
    copy.append(
      n("small", String(f.year)),
      n("strong", tr(f.title)),
      n("span", tr(f.director)),
    );
    b.append(
      img,
      copy,
      button(
        T("進入電影專題", "Open film dossier"),
        () => chooseFilm(i),
        "outline room-film-action",
      ),
    );
    return b;
  }
  function films(host, ids) {
    const list = n("div", undefined, "room-films");
    ids.forEach((id) => {
      const row = filmRow(id);
      if (row) list.append(row);
    });
    host.append(list);
  }
  window.HKPhotoCredit = function (p) {
    const cap = n("div", undefined, "photo-credit"),
      shot = n("span"),
      source = n("span"),
      license = n("span");
    const date = p.date?.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, (all, y, m, d) =>
      lang === "zh" ? y + "年" + m + "月" + d + "日" : all,
    );
    shot.textContent = [p.author, date].filter(Boolean).join(" · ");
    if (shot.textContent)
      cap.append(n("span", T("拍攝：", "Photo: ") + shot.textContent));
    const url = p.url || p.source;
    if (url) {
      source.append(
        n("span", T("照片來源：", "Source: ")),
        a(
          url.startsWith("https://commons.wikimedia.org/")
            ? T("維基共享資源", "Wikimedia Commons")
            : T("查看原始頁面", "View original page"),
          url,
        ),
      );
      cap.append(source);
    }
    if (p.license) {
      license.append(
        n("span", T("授權：", "License: ")),
        p.licenseUrl ? a(p.license, p.licenseUrl) : n("span", p.license),
      );
      cap.append(license);
    }
    return cap;
  };
  function sourceDrawer(host, keys, portrait = false) {
    const d = n("details", undefined, "room-sources");
    d.append(n("summary", T("資料與來源", "Details and sources")));
    for (const key of keys || []) {
      const s = C.sources[key];
      if (s) {
        const p = n("p");
        p.append(a(s.title, s.url));
        d.append(p);
      }
    }
    if (portrait?.portraitCredit) {
      const credit = portrait.portraitCredit;
      d.append(window.HKPhotoCredit(credit));
    } else if (portrait) {
      const im = DATA.people?.[0]?.image;
      if (im) {
        d.append(n("p", tr(im.rights)));
        if (im.sourcePage)
          d.append(a(T("肖像原圖", "Portrait source"), im.sourcePage));
        if (im.licenseUrl) d.append(a("CC BY 3.0", im.licenseUrl));
      }
    }
    host.append(d);
  }
  function photo(host, file, overview = false) {
    const figure = n("figure", undefined, "room-photo"),
      im = n("img");
    im.src = file;
    im.loading = "lazy";
    im.alt =
      (file.includes("escalator")
        ? T("中環半山扶梯", "Central–Mid-Levels Escalators")
        : file.includes("chungking")
          ? T("彌敦道重慶大廈", "Chungking Mansions on Nathan Road")
          : T("永利街", "Wing Lee Street")) +
      (C.photoCredits[file] ? " · " + C.photoCredits[file].date : "");
    figure.append(im);
    const p = C.photoCredits[file];
    if (p) {
      const cap = n("figcaption");
      cap.append(window.HKPhotoCredit(p));
      figure.append(cap);
    }
    host.append(figure);
  }
  const placePhotos = {
    wing: ["wing-lee-2010.jpg", "wing-lee-2022.jpg"],
    escalator: ["escalator-2015.jpg", "escalator-2022.jpg"],
    mansions: ["chungking-2008.jpg", "chungking-2022.jpg"],
  };
  function streetPair(host, place, compact = false) {
    const files = placePhotos[place.id];
    if (!files) {
      photo(host, place.image);
      return;
    }
    const pair = n(
      "div",
      undefined,
      "room-street-pair" + (compact ? " is-compact" : ""),
    );
    files.forEach((file, i) => {
      const cell = n("div", undefined, "room-street-view");
      cell.append(
        n(
          "strong",
          (i ? T("近年", "Recent") : T("昔日", "Earlier")) +
            " · " +
            C.photoCredits[file].date.slice(0, 4),
        ),
      );
      photo(cell, file);
      pair.append(cell);
    });
    host.append(pair);
  }
  window.HKRenderStreetPair = (host, id) => {
    const place = C.places.find((p) => p.id === id);
    if (place) streetPair(host, place);
  };
  window.HKOpenLegacyMap = (id) => {
    section = "places";
    selected = null;
    query = "";
    filters = id ? { focus: id } : {};
    writeURL();
    go(9);
  };
  window.HKOpenMemoryMap = window.HKOpenLegacyMap;
  function navigate(type, id = null) {
    section = type;
    selected = id;
    query = "";
    filters = {};
    writeURL();
    const input = document.getElementById("roomSearch");
    if (input) input.value = "";
    renderBody();
    el("scene9").scrollTop = 0;
  }
  window.HKOpenArchiveSection = (type) => {
    section = type;
    selected = null;
    query = "";
    filters = {};
    writeURL();
    go(9);
  };
  window.HKOpenFilmDiscussions = (film) =>
    openFromFilm("discussions", film + "-0");
  window.HKOpenMonthlyDiscussion = () => {
    section = "discussions";
    selected = null;
    query = "";
    filters = { monthly: "1" };
    writeURL();
    go(9);
  };
  function openFromFilm(type, id) {
    section = type;
    selected = id;
    query = "";
    filters = {};
    writeURL();
    go(9);
  }
  window.HKOpenArchivePlace = (id) => window.HKOpenMemoryRoute?.(id);
  function heading(title, lead) {
    body.append(n("h3", title, "room-heading"));
    if (lead) body.append(n("p", lead, "room-lead"));
  }
  function tags(host, filmIds, skip) {
    const related = n("div", undefined, "room-links");
    for (const type of ["genres", "places", "people", "companies"]) {
      const records = C[type]
        .filter(
          (e) => e.films.some((f) => filmIds.includes(f)) && e.id !== skip,
        )
        .slice(0, type === "people" ? 3 : 2);
      records.forEach((e) =>
        related.append(button(v(e.name), () => navigate(type, e.id))),
      );
    }
    host.append(related);
  }
  function home() {
    const hero = n("div", undefined, "room-intro");
    const text = n("div");
    text.append(
      n("span", "HONG KONG / CINEMA / MEMORY", "room-eyebrow"),
      n(
        "h3",
        T(
          "一部電影的記憶，\n也在人與城市之間。",
          "A film’s memory lives\nbetween people and places.",
        ),
      ),
      n(
        "p",
        T(
          "從五部電影出發，尋找它們身邊的街道、人物與製作故事。選一個入口，沿著關係繼續走。",
          "Begin with five films, then follow the streets, people and working histories around them. Choose an entrance and follow the connections.",
        ),
      ),
    );
    const im = n("img");
    im.src = "HK13.jpg";
    im.alt = T("《重慶森林》劇照", "Chungking Express film still");
    hero.append(text, im);
    body.append(hero);
    const doors = n("div", undefined, "room-doors");
    for (const [key, title, lead, count] of categories()) {
      const b = button("", () => navigate(key), "room-door");
      b.append(
        n("span", title, "room-door-title"),
        n("p", lead),
        n("small", count + " " + T("個入口", "entries")),
      );
      doors.append(b);
    }
    body.append(doors);
    const start = n("div", undefined, "room-start");
    start.append(
      n("h4", T("不妨從這裡開始", "A few starting points")),
      button(
        T(
          "《重慶森林》：一段相遇，兩處城市空間",
          "Chungking Express: encounters across two locations",
        ),
        () => navigate("places"),
      ),
      button(
        T("梁朝偉：警員663與陳永仁", "Tony Leung: Cop 663 and Chan Wing-yan"),
        () => navigate("people", "tony"),
      ),
      button(
        T(
          "從製作到修復：澤東與《重慶森林》",
          "From production to restoration: Jet Tone",
        ),
        () => navigate("companies", "jettone"),
      ),
    );
    body.append(start);
  }
  function genreList() {
    heading(
      T("從類型進入", "Enter through a genre"),
      T(
        "類型可以交叉；每一種分法，都讓同一部電影露出不同面向。",
        "Genres overlap. Each grouping brings a different aspect of a film into view.",
      ),
    );
    const list = n("div", undefined, "room-genre-list");
    C.genres.forEach((g) => {
      const row = button("", () => filterGenre(g.id), "room-genre");
      row.append(
        n("strong", v(g.name)),
        n("p", v(g.body)),
        n(
          "small",
          g.films
            .map((id) => tr(DATA.films.find((f) => f.id === id).title))
            .join(" · "),
        ),
      );
      list.append(row);
    });
    body.append(list);
  }
  function placeList() {
    heading(
      T("銀幕上的地方，城市裡的生活", "Screen locations, lived places"),
      T(
        "照片標明拍攝年份。電影場景、後來的街景與今天的城市，各有自己的時間。",
        "Photographs carry dates. A film scene, a later photograph and today’s city belong to different moments.",
      ),
    );
    const list = n("div", undefined, "room-place-list");
    C.places.forEach((p) => {
      const article = n("article", undefined, "room-place");
      photo(article, p.image, true);
      const copy = n("div");
      copy.append(
        n("small", v(p.role)),
        n("h4", v(p.name), "room-title-button"),
        n("p", v(p.body)),
      );
      copy.append(
        button(T("走進這個地方", "Explore this place"), () =>
          navigate("places", p.id),
        ),
      );
      article.append(copy);
      list.append(article);
    });
    body.append(list);
  }
  function personList() {
    heading(
      T("電影裡外的人", "People on both sides of the camera"),
      T(
        "從一個名字，找到一種工作、一次表演，以及彼此合作的痕跡。",
        "Follow a name into a job, a performance and the traces of collaboration.",
      ),
    );
    const list = n("div", undefined, "room-person-list");
    C.people.forEach((p) => {
      const row = n("article", undefined, "room-person");
      if (p.portrait) {
        const image = n("img", undefined, "room-person-thumb");
        image.src = p.portrait;
        image.alt = v(p.name);
        image.loading = "lazy";
        image.style.objectPosition = p.portraitPosition || "50% 35%";
        row.append(image);
      }
      const copy = n("div", undefined, "room-person-copy");
      copy.append(
        n("small", v(p.role)),
        n("h4", v(p.name), "room-title-button"),
        n("p", v(p.body)),
      );
      row.append(copy);
      const rel = n("div", undefined, "room-links");
      p.films.forEach((id) => {
        const f = DATA.films.find((f) => f.id === id);
        rel.append(
          button(tr(f.title), () => chooseFilm(DATA.films.indexOf(f))),
        );
      });
      copy.append(rel);
      list.append(row);
    });
    body.append(list);
  }
  function companyList() {
    heading(
      T("電影背後的工作與流通", "How films are made and circulated"),
      T(
        "製作公司、發行商與資料館承擔不同工作。這裡從它們和作品的具體關係說起。",
        "Production companies, distributors and archives do different work. Begin with their documented connections to the films.",
      ),
    );
    const list = n("div", undefined, "room-company-list");
    C.companies.forEach((p) => {
      const row = n("article", undefined, "room-company");
      row.append(
        n("small", v(p.role)),
        n("h4", v(p.name), "room-title-button"),
        n("p", v(p.body)),
      );
      p.relations.forEach((r) => row.append(n("div", v(r), "room-relation")));
      row.append(
        button(T("查看相關作品與資料", "Related films and details"), () =>
          navigate("companies", p.id),
        ),
      );
      list.append(row);
    });
    body.append(list);
  }
  function detail(type, id) {
    const entry = C[type].find((e) => e.id === id);
    if (!entry) {
      navigate(type);
      return;
    }
    body.append(
      button(T("返回列表", "Back to list"), () => navigate(type), "room-back"),
    );
    heading(v(entry.name), v(entry.role) || "");
    if (type === "places") {
      body.append(n("p", v(entry.address), "room-address"));
      renderFacts(body, entry.facts);
      if (entry.intro) body.append(n("p", v(entry.intro), "room-body-copy"));
      body.append(
        n("h4", T("街景今昔", "Street views then and now"), "room-subheading"),
      );
      streetPair(body, entry);
      body.append(
        n(
          "p",
          T("拍攝角度不同。", "Photographed from different angles."),
          "room-caption",
        ),
      );
      body.append(
        n("h4", T("電影與這個地方", "The place on screen"), "room-subheading"),
        n("p", v(entry.body), "room-body-copy"),
      );
      if (entry.id === "escalator") {
        const frame = n("figure", undefined, "room-photo room-film-frame"),
          record = window.HK_ARCHIVE.images.items.find(
            (i) => i.catalogue_id === "HKC-CE-004",
          );
        if (record?.src) {
          const img = n("img");
          img.src = "" + record.src.replace(/^\/+/, "");
          img.alt = T(
            "電影畫面：王菲與扶梯上的倒影",
            "Film frame: Faye Wong and an escalator reflection",
          );
          img.loading = "lazy";
          frame.append(img);
          const cap = n("figcaption");
          cap.append(
            n("span", T("《重慶森林》（1994）", "Chungking Express (1994)")),
            button(T("查看材料記錄", "View material record"), () =>
              window.HKOpenMaterialRecord("HKC-CE-004"),
            ),
          );
          frame.append(cap);
          body.append(frame);
        }
      }
      const controls = n("div", undefined, "room-links");
      controls.append(
        a(
          T("在OpenStreetMap查找位置", "Find this place on OpenStreetMap"),
          "https://www.openstreetmap.org/search?query=" +
            encodeURIComponent(entry.address.en),
        ),
      );
      if (returnToTour)
        controls.append(
          button(
            returnToTour
              ? T("返回旅程", "Back to the tour")
              : T("探索取景地", "Explore this location"),
            () =>
              returnToTour
                ? resumeTour()
                : window.HKExploreLocation(entry.explore || "ce", entry.id),
          ),
        );
      body.append(controls);
    } else if (type === "people") {
      personProfile(entry);
      renderPersonStories(body, entry);
    } else if (type === "companies") {
      companyDetail(entry);
    } else {
      body.append(n("p", v(entry.body), "room-body-copy"));
      for (const r of entry.relations || [])
        body.append(n("div", v(r), "room-relation"));
    }
    if (entry.films.length) {
      body.append(n("h4", T("相關作品", "Connected films"), "room-subheading"));
      films(body, entry.films);
    }
    if (type === "genres") {
      const text = n(
        "p",
        T(
          "這是本網站的交叉分類，並非影片唯一的類型定義。",
          "This is an editorial grouping, not an exclusive genre definition.",
        ),
        "room-caption",
      );
      body.append(text);
    }
    if (entry.films.length) {
      body.append(
        n(
          "h4",
          T("繼續沿著關係探索", "Follow the connections"),
          "room-subheading",
        ),
      );
      tags(body, entry.films, entry.id);
    }
    sourceDrawer(
      body,
      entry.sources || entry.films.map((f) => (f === "ce" ? "ce" : f)),
      entry.portrait ? entry : null,
    );
  }
  const searchNorm = (s) =>
    String(s)
      .normalize("NFKC")
      .toLowerCase()
      .replace(
        /[衛澤東歲慶國環廈劉偉輝張體愛陳與館類製場來間]/g,
        (c) =>
          ({
            衛: "卫",
            澤: "泽",
            東: "东",
            歲: "岁",
            慶: "庆",
            國: "国",
            環: "环",
            廈: "厦",
            劉: "刘",
            偉: "伟",
            輝: "辉",
            張: "张",
            體: "体",
            愛: "爱",
            陳: "陈",
            與: "与",
            館: "馆",
            類: "类",
            製: "制",
            場: "场",
            來: "来",
            間: "间",
          })[c] || c,
      );
  function searchable(entry) {
    return searchNorm(
      [
        JSON.stringify(entry.name),
        JSON.stringify(entry.role || ""),
        JSON.stringify(entry.body),
        JSON.stringify(entry.profile || entry.intro || ""),
        JSON.stringify(entry.chapters || ""),
        ...(entry.films || []).map((id) =>
          JSON.stringify(DATA.films.find((f) => f.id === id)?.title),
        ),
      ].join(" "),
    );
  }
  function search() {
    const q = searchNorm(query).trim();
    heading(T("搜尋結果", "Search results"));
    let count = 0;
    for (const [type, title] of [
      ["people", T("人物專題", "People profiles")],
      ["places", T("取景地", "Locations")],
      ["companies", T("電影公司", "Companies")],
    ]) {
      const found = C[type].filter((e) => searchable(e).includes(q));
      if (!found.length) continue;
      count += found.length;
      const group = n("section", undefined, "room-search-group");
      group.append(n("h4", title));
      found.forEach((e) => {
        const row = n("article", undefined, "room-search-result");
        row.append(
          n("strong", v(e.name)),
          n("span", v(e.role) || v(e.body)),
          button(
            T("查看專題", "View entry"),
            () => navigate(type, e.id),
            "outline",
          ),
        );
        group.append(row);
      });
      body.append(group);
    }
    const matching = DATA.films.filter((f) =>
      searchNorm(JSON.stringify(f.title)).includes(q),
    );
    if (matching.length) {
      const group = n("section");
      group.append(n("h4", T("相關影片", "Matching films")));
      films(
        group,
        matching.map((f) => f.id),
      );
      body.append(group);
      count += matching.length;
    }
    if (!count)
      body.append(
        n(
          "p",
          T(
            "暫時沒有找到。可試試「王菲」「扶梯」「功夫」或公司名稱。",
            "No match yet. Try “Faye Wong”, “escalator”, “Kung Fu” or a company name.",
          ),
        ),
      );
    const status = root.querySelector("#roomSearchStatus");
    status.textContent = count + " " + T("項結果", "results");
  }
  const maps = new Map();
  window.HKDisposeLocationMaps = (host) => {
    for (const [node, map] of maps) {
      if (!node.isConnected || (host && host.contains(node))) {
        map.remove();
        maps.delete(node);
      }
    }
  };
  function renderBody() {
    if (!body) return;
    window.HKDisposeLocationMaps(root);
    body.replaceChildren();
    root.querySelectorAll(".room-nav button").forEach((b) => {
      const active =
        (b.dataset.section === section ||
          (section === "people" && b.dataset.section === "discussions") ||
          (section === "places" && b.dataset.section === "about")) &&
        !query;
      b.setAttribute("aria-pressed", String(active));
    });
    root.querySelector(".room-search").hidden = [
      "films",
      "materials",
      "discussions",
    ].includes(section);
    if (section === "materials") {
      if (materialsView) {
        materialsView.hidden = false;
        body.append(materialsView);
      }
      return;
    }
    if (query.trim()) {
      search();
      return;
    }
    root.querySelector("#roomSearchStatus").textContent = "";
    if (section === "discussions") {
      window.HKRenderDiscussions?.(
        body,
        dossierReading,
        C.people,
        (id) => navigate("people", id),
        {
          focusMonthly: filters.monthly === "1",
          topicId: selected,
          backToTopics: () => navigate("discussions"),
          openTopic: (id) => navigate("discussions", id),
          openFilm: (id) =>
            chooseFilm(DATA.films.findIndex((film) => film.id === id)),
        },
      );
      return;
    }
    if (selected) {
      detail(section, selected);
      return;
    }
    if (section === "people")
      body.append(
        button(
          T("返回專題討論", "Back to discussions"),
          () => navigate("discussions"),
          "room-back",
        ),
      );
    catalogue();
  }
  let filters = {};
  function writeURL() {
    const q = new URLSearchParams(filters);
    history.pushState(
      null,
      "",
      "#archive/" +
        section +
        (selected ? "/" + selected : "") +
        (q.size ? "?" + q : ""),
    );
  }
  function readURL() {
    const m = location.hash.match(
      /^#archive\/(films|people|places|companies|discussions|materials)(?:\/([^?]+))?(?:\?(.*))?$/,
    );
    if (m) {
      section = m[1];
      selected = m[2] || null;
      filters = Object.fromEntries(new URLSearchParams(m[3] || ""));
    }
  }
  function filterGenre(id) {
    section = "films";
    selected = null;
    filters = { genre: id };
    query = "";
    writeURL();
    renderBody();
  }
  function openGenre(id) {
    section = "films";
    selected = null;
    filters = { genre: id };
    query = "";
    writeURL();
    go(9);
  }
  function options(type) {
    return C[type].map((x) => [x.id, v(x.name)]);
  }
  function control(host, key, label, opts) {
    const wrap = n("label", label),
      select = n("select");
    select.id = "catalog-" + key;
    select.append(
      new Option(
        key === "sort"
          ? section === "films"
            ? T("年份由晚至早", "Newest first")
            : T("檔案編排", "Archive order")
          : T("不限", "All"),
        "",
      ),
    );
    opts.forEach(([id, title]) => select.append(new Option(title, id)));
    select.value = filters[key] || "";
    select.onchange = () => {
      filters[key] = select.value;
      writeURL();
      renderBody();
    };
    wrap.append(select);
    host.append(wrap);
  }
  function catalogue() {
    heading(
      {
        films: T(
          "從作品開始，沿著關係探索",
          "Start with a film. Follow its connections.",
        ),
        people: T("鏡頭前後的人", "People behind and within the image"),
        places: T(
          "在地圖上，找到銀幕裡的地方",
          "Find the places behind the screen",
        ),
        companies: T(
          "製作電影，也塑造電影史",
          "Making films, shaping cinema history",
        ),
      }[section],
    );
    const panel = n("section", undefined, "catalog-panel");
    panel.setAttribute("aria-label", T("篩選與排序", "Filter and sort"));
    const controls = n("div", undefined, "catalog-controls");
    if (section === "films") {
      control(controls, "genre", T("類型", "Genre"), options("genres"));
      control(controls, "decade", T("上映年代", "Release decade"), [
        ["1990", "1990–1999"],
        ["2000", "2000–2009"],
        ["2010", "2010–2019"],
      ]);
      control(
        controls,
        "director",
        T("導演", "Director"),
        C.people
          .filter((p) => p.roles?.includes("director"))
          .map((p) => [p.id, v(p.name)]),
      );
      control(
        controls,
        "actor",
        T("演員", "Performer"),
        C.people
          .filter((p) => p.roles?.includes("actor"))
          .map((p) => [p.id, v(p.name)]),
      );
      control(
        controls,
        "company",
        T("製作公司", "Company"),
        options("companies"),
      );
    }
    if (section === "people") {
      control(controls, "role", T("工作", "Work"), [
        ["director", T("導演", "Director")],
        ["actor", T("演員", "Performer")],
        ["writer", T("編劇", "Writer")],
        ["producer", T("監製", "Producer")],
        ["camera", T("攝影", "Cinematography")],
        ["action", T("動作設計", "Action choreography")],
        ["editor", T("剪接", "Editing")],
        ["singer", T("歌手", "Singing")],
      ]);
    }
    if (section === "places") {
      control(controls, "region", T("地區", "Area"), [
        ["island", T("香港島", "Hong Kong Island")],
        ["kowloon", T("九龍", "Kowloon")],
      ]);
    }
    control(controls, "sort", T("排序", "Sort"), [
      ["name", T("中文名稱：筆畫由少至多", "Name: A–Z")],
      ...(section === "films"
        ? [["oldest", T("年份由早至晚", "Oldest first")]]
        : section === "companies"
          ? [
              ["oldest", T("年份：由早至晚", "Year: oldest first")],
              ["newest", T("年份：由晚至早", "Year: newest first")],
            ]
          : []),
    ]);
    const actions = n("div", undefined, "catalog-actions");
    if (section === "films") {
      actions.classList.add("film-catalog-actions");
      const form = n("form", undefined, "room-search film-catalog-search");
      form.setAttribute("role", "search");
      const label = n("label", T("搜尋影片庫", "Search the film library"));
      label.htmlFor = "film-catalog-query";
      const input = n("input");
      input.id = label.htmlFor;
      input.type = "search";
      input.value = filters.q || "";
      input.placeholder = T("片名、演員或關鍵字", "Film, cast or keyword");
      const submit = n("button", T("搜尋", "Search"), "outline");
      submit.type = "submit";
      form.onsubmit = (e) => {
        e.preventDefault();
        if (input.value.trim()) filters.q = input.value.trim();
        else delete filters.q;
        writeURL();
        renderBody();
        el("film-catalog-query")?.focus({ preventScroll: true });
      };
      form.append(label, input, submit);
      actions.append(form);
    }
    actions.append(
      button(
        T("清除篩選", "Clear filters"),
        () => {
          filters = {};
          writeURL();
          renderBody();
        },
        "outline",
      ),
    );
    panel.append(controls, actions);
    body.append(panel);
    let rows = section === "films" ? DATA.films.slice() : C[section].slice();
    rows = rows.filter((x) => {
      const f = filters,
        m = C.filmMeta[x.id] || {};
      const terms =
        section === "films" && f.q
          ? [
              x.title,
              x.director,
              x.aliases,
              window.HKFilmProfiles?.[x.id]?.cast,
              ...C.people
                .filter(
                  (p) =>
                    m.actor?.includes(p.id) ||
                    m.director?.includes(p.id) ||
                    p.films?.includes(x.id),
                )
                .map((p) => p.name),
              ...C.companies
                .filter((p) => m.company?.includes(p.id))
                .map((p) => p.name),
              ...C.places
                .filter((p) => p.films?.includes(x.id))
                .map((p) => p.name),
              ...C.genres
                .filter((p) => p.films?.includes(x.id))
                .map((p) => p.name),
            ]
          : null;
      return (
        (!terms ||
          searchNorm(JSON.stringify(terms)).includes(searchNorm(f.q).trim())) &&
        (!f.genre ||
          C.genres.find((g) => g.id === f.genre)?.films.includes(x.id)) &&
        (!f.decade || Math.floor(x.year / 10) * 10 === +f.decade) &&
        (!f.director || m.director?.includes(f.director)) &&
        (!f.actor || m.actor?.includes(f.actor)) &&
        (!f.company || m.company?.includes(f.company)) &&
        (!f.role || x.roles?.includes(f.role)) &&
        (!f.region || x.region === f.region)
      );
    });
    if (filters.sort === "name")
      rows.sort((a, b) =>
        String(v(a.name || a.title)).localeCompare(
          String(v(b.name || b.title)),
          lang === "zh" ? "zh-Hant-u-co-stroke" : "en",
        ),
      );
    else if (filters.sort)
      rows.sort(
        (a, b) =>
          (filters.sort === "oldest" ? 1 : -1) *
          ((a.year || 0) - (b.year || 0)),
      );
    const status = n(
      "p",
      rows.length + " " + T("項結果", "results"),
      "catalog-status",
    );
    status.setAttribute("role", "status");
    body.append(status);
    if (!rows.length) {
      body.append(
        n(
          "p",
          T(
            "沒有符合這組條件的檔案。請移除部分篩選。",
            "No entries match this combination. Try removing a filter.",
          ),
        ),
      );
      return;
    }
    if (section === "films") {
      if (!filters.sort) rows.sort((a, b) => b.year - a.year);
      films(
        body,
        rows.map((f) => f.id),
      );
      return;
    }
    if (section === "places") {
      placeMap(rows, body, { focus: filters.focus });
      return;
    }
    if (section === "people") {
      const featured = rows.find((p) => p.id === "wong");
      if (featured) renderPersonStories(body, featured);
    }
    const list = n(
      "div",
      undefined,
      section === "people" ? "room-person-list" : "room-company-list",
    );
    rows.forEach((p) => {
      const row = n(
        "article",
        undefined,
        section === "people" ? "room-person" : "room-company",
      );
      const copy =
        section === "people" ? n("div", undefined, "room-person-copy") : row;
      if (section === "people") {
        if (p.portrait) {
          const image = n("img", undefined, "room-person-thumb");
          image.src = p.portrait;
          image.alt = v(p.name);
          image.loading = "lazy";
          image.style.objectPosition = p.portraitPosition || "50% 35%";
          row.append(image);
        }
        row.append(copy);
      }
      copy.append(
        n("small", (p.year ? p.year + " · " : "") + v(p.role)),
        n("h4", v(p.name), "room-title-button"),
        n("p", v(p.profile?.intro || p.body)),
        ...(section === "companies"
          ? [n("p", v(p.focus), "company-focus")]
          : []),
        button(T("閱讀專題", "Read profile"), () => navigate(section, p.id)),
      );
      list.append(row);
    });
    body.append(list);
  }
  function renderFacts(host, records, extra = "") {
    if (!records?.length) return;
    const dl = n("dl", undefined, "profile-facts " + extra);
    for (const record of records) {
      const pair = n("div");
      pair.append(n("dt", v(record.label)), n("dd", v(record.value)));
      dl.append(pair);
    }
    host.append(dl);
  }
  function personProfile(entry) {
    const p = entry.profile;
    if (!p) {
      body.append(n("p", v(entry.body), "room-body-copy"));
      return;
    }
    const sectionEl = n("section", undefined, "person-profile");
    const intro = n("div", undefined, "person-profile-intro");
    if (entry.portrait) {
      const fig = n("figure", undefined, "person-profile-photo"),
        im = n("img");
      im.src = entry.portrait;
      im.alt = v(entry.name);
      im.style.objectPosition = entry.portraitPosition || "50% 35%";
      fig.append(im);
      intro.append(fig);
    }
    const copy = n("div");
    copy.append(
      n("span", entry.name.en, "profile-english-name"),
      n("h4", T("人物簡介", "Biography"), "room-subheading"),
      n("p", v(p.intro), "room-body-copy"),
    );
    intro.append(copy);
    sectionEl.append(intro);
    renderFacts(sectionEl, p.facts);
    const columns = n("div", undefined, "profile-sections"),
      career = n("section");
    career.append(
      n("h4", T("職業經歷", "Career milestones"), "room-subheading"),
    );
    const timeline = n("ol", undefined, "profile-timeline");
    for (const item of p.career) {
      const li = n("li");
      li.append(n("time", item.year), n("p", v(item.body)));
      timeline.append(li);
    }
    career.append(timeline);
    const achievements = n("section");
    achievements.append(
      n("h4", T("重要成就", "Selected honours"), "room-subheading"),
    );
    p.honours.forEach((h) =>
      achievements.append(n("p", v(h), "profile-honour")),
    );
    columns.append(career, achievements);
    sectionEl.append(
      columns,
      n("h4", T("代表作品", "Selected works"), "room-subheading"),
    );
    const works = n("ol", undefined, "profile-works");
    p.works.forEach((w) => {
      const li = n("li"),
        label = n("div");
      label.append(n("strong", v(w.title)), n("span", v(w.role)));
      li.append(n("time", String(w.year)), label);
      if (w.film)
        li.append(
          button(T("進入電影專題", "Open film dossier"), () =>
            chooseFilm(DATA.films.findIndex((f) => f.id === w.film)),
          ),
        );
      works.append(li);
    });
    sectionEl.append(
      works,
      n(
        "h4",
        T("與本館作品的關係", "Connection to this collection"),
        "room-subheading",
      ),
      n("p", v(entry.body), "room-body-copy"),
    );
    body.append(sectionEl);
  }
  function filmProfile() {
    const f = DATA.films[film],
      p = C.filmProfiles?.[f?.id];
    document.getElementById("filmQuickFacts")?.remove();
    if (!p) return;
    const quick = n(
      "p",
      String(f.year) + " · " + v(p.region) + " · " + v(p.language),
      "film-quick-facts",
    );
    quick.id = "filmQuickFacts";
    el("dossierLead").after(quick);
    if (tab !== 0) return;
    const host = el("detailBox");
    host.replaceChildren(n("h3", T("影片資料", "Film information")));
    renderFacts(
      host,
      [
        {
          label: { zh: "上映年份", en: "Release year" },
          value: String(f.year),
        },
        { label: { zh: "地區", en: "Region" }, value: p.region },
        { label: { zh: "片長", en: "Runtime" }, value: p.runtime },
        { label: { zh: "語言", en: "Language" }, value: p.language },
        {
          label: { zh: "類型", en: "Genres" },
          value: C.genres
            .filter((g) => g.films.includes(f.id))
            .map((g) => v(g.name))
            .join(" · "),
        },
        { label: { zh: "導演", en: "Director" }, value: f.director },
        { label: { zh: "編劇", en: "Screenplay" }, value: p.writer },
        { label: { zh: "主演", en: "Cast" }, value: p.cast },
        { label: { zh: "攝影", en: "Cinematography" }, value: p.camera },
        ...(p.producer
          ? [{ label: { zh: "監製", en: "Producer" }, value: p.producer }]
          : []),
        ...(p.action
          ? [
              {
                label: { zh: "動作指導", en: "Action choreography" },
                value: p.action,
              },
            ]
          : []),
        {
          label: { zh: "出品／製作", en: "Presenting / production" },
          value: p.production,
        },
      ],
      "film-facts",
    );
    host.append(
      n("h4", T("劇情簡介", "Synopsis"), "room-subheading"),
      n("p", v(p.synopsis), "film-synopsis"),
    );
    if (p.note) host.append(n("p", v(p.note), "room-caption"));
    const refs = n("div", undefined, "profile-inline-sources");
    refs.append(n("span", T("資料來源", "Sources")));
    for (const key of p.sources || []) {
      const source = C.sources[key];
      if (source) refs.append(a(source.title, source.url));
    }
    host.append(refs);
  }
  function livePerson(entry) {
    return (DATA.people || []).find(
      (p) => p.name?.zh === entry.name?.zh || p.name?.en === entry.name?.en,
    );
  }
  function renderPersonStories(host, entry) {
    const person = livePerson(entry);
    if (!person?.stories?.length) return;
    const sectionEl = n("section", undefined, "person-stories");
    sectionEl.append(
      n(
        "span",
        T("人物專題 · " + v(entry.name), "PEOPLE & STORIES · " + v(entry.name)),
        "room-eyebrow",
      ),
      n(
        "h4",
        T(
          "銀幕之外，故事在這裡繼續",
          "Beyond the screen, the stories continue",
        ),
        "person-stories-title",
      ),
    );
    const grid = n("div", undefined, "person-story-grid");
    person.stories.forEach((story, i) => {
      const article = n("article", undefined, "person-story");
      article.id = "person-story-" + story.id;
      if (story.image) {
        const fig = n("figure");
        const im = n("img");
        im.src = story.image.src;
        im.alt = v(story.image.alt) || v(story.title);
        im.loading = "lazy";
        fig.append(im);
        if (story.image.rights || story.image.sourcePage) {
          const cap = n("figcaption", v(story.image.rights) || "");
          if (story.image.sourcePage)
            cap.append(
              n("span", " · "),
              a(T("圖片來源", "Image source"), story.image.sourcePage),
            );
          fig.append(cap);
        }
        article.append(fig);
      }
      article.append(
        n("small", v(story.dateLabel) || "", "story-date"),
        n("h5", v(story.title)),
        n("p", v(story.summary), "story-summary"),
      );
      const paragraphs = Array.isArray(story.body)
        ? story.body
        : (v(story.body) || "").split(/\n\s*\n/);
      paragraphs.forEach((p) => article.append(n("p", v(p))));
      if (story.note) article.append(n("p", v(story.note), "story-note"));
      const sources = n("div", undefined, "story-sources");
      sources.append(n("span", T("來源", "Sources")));
      (story.sources || []).forEach((src, j) =>
        sources.append(
          a("[" + (j + 1) + "] " + v(src.publisher || src.title), src.url),
        ),
      );
      article.append(sources);
      grid.append(article);
    });
    sectionEl.append(grid);
    host.append(sectionEl);
  }
  function companyDetail(entry) {
    renderFacts(body, entry.identityFacts, "company-identity");
    const facts = n("dl", undefined, "company-facts");
    for (const [label, value] of [
      [T("沿革", "History"), entry.period],
      [T("創辦人", "Founders"), entry.founders],
      [T("製作方向", "Production focus"), entry.focus],
    ])
      if (value) {
        const pair = n("div");
        pair.append(n("dt", label), n("dd", v(value)));
        facts.append(pair);
      }
    body.append(facts, n("p", v(entry.body), "room-body-copy"));
    const chapters = n("div", undefined, "company-chapters");
    chapters.append(
      n(
        "span",
        T("觀看線索 · 本站編輯", "VIEWING NOTES · EDITORIAL"),
        "room-eyebrow",
      ),
    );
    for (const ch of entry.chapters || []) {
      const article = n("article");
      article.append(n("h4", v(ch.title)), n("p", v(ch.body)));
      chapters.append(article);
    }
    body.append(chapters);
    if (entry.works?.length) {
      body.append(
        n("h4", T("代表作品", "Selected productions"), "room-subheading"),
      );
      const works = n("ol", undefined, "company-works");
      entry.works.forEach((w) => {
        const li = n("li");
        li.append(n("time", String(w.year)), n("strong", v(w.title)));
        if (w.film)
          li.append(
            button(T("進入電影專題", "Open film dossier"), () =>
              chooseFilm(DATA.films.findIndex((f) => f.id === w.film)),
            ),
          );
        else if (C.sources[w.source])
          li.append(
            a(T("查看作品資料", "View source record"), C.sources[w.source].url),
          );
        works.append(li);
      });
      body.append(works);
    }
    if (entry.people?.length || entry.relatedCompanies?.length) {
      body.append(
        n(
          "h4",
          T("合作與關聯", "Collaborations and connections"),
          "room-subheading",
        ),
      );
      const links = n("div", undefined, "room-links");
      for (const id of entry.people || []) {
        const p = C.people.find((p) => p.id === id);
        if (p) links.append(button(v(p.name), () => navigate("people", id)));
      }
      for (const id of entry.relatedCompanies || []) {
        const c = C.companies.find((c) => c.id === id);
        if (c) links.append(button(v(c.name), () => navigate("companies", id)));
      }
      body.append(links);
    }
  }
  window.HKRenderLocationMap = (host, filmId) => {
    const rows = C.places.filter((p) => !filmId || p.films.includes(filmId));
    if (!rows.length) return false;
    placeMap(rows, host, { film: !!filmId, embedded: true });
    return true;
  };
  window.HKAddTextMapZoom = (map) =>
    window.L.control
      .zoom({
        zoomInText: T("放大", "Zoom in"),
        zoomInTitle: T("放大地圖", "Zoom in on map"),
        zoomOutText: T("縮小", "Zoom out"),
        zoomOutTitle: T("縮小地圖", "Zoom out on map"),
      })
      .addTo(map);
  function placeMap(
    rows,
    host,
    { film = false, embedded = false, focus } = {},
  ) {
    const experience = n("section", undefined, "memory-map-experience"),
      toolbar = n("div", undefined, "memory-map-toolbar"),
      intro = n("div");
    intro.append(
      n("span", "SCREEN / STREET / MEMORY", "room-eyebrow"),
      n(
        "h4",
        film
          ? T("本片取景地", "Filming locations in this film")
          : T("香港電影取景地", "Hong Kong filming locations"),
      ),
    );
    toolbar.append(intro);
    const controls = n("div", undefined, "memory-map-controls");
    if (!film && rows.length > 1)
      controls.append(
        button(T("查看全部地點", "Show all places"), () => fitAll(), "outline"),
      );
    if (film)
      controls.append(
        button(
          T("查看總地圖", "View full map"),
          () => window.HKOpenTotalMap?.(),
          "outline",
        ),
      );
    if (returnToTour)
      controls.append(
        button(T("返回旅程", "Back to the tour"), resumeTour, "outline"),
      );
    if (controls.childElementCount) toolbar.append(controls);
    experience.append(toolbar);
    const grid = n("div", undefined, "catalog-map-grid"),
      mapCard = n("div", undefined, "memory-map-card"),
      map = n("div", undefined, "catalog-map"),
      list = n("div", undefined, "catalog-map-list");
    map.setAttribute("role", "region");
    map.setAttribute(
      "aria-label",
      T("香港電影地點互動地圖", "Interactive map of Hong Kong film locations"),
    );
    mapCard.append(map);
    grid.append(mapCard, list);
    experience.append(grid);
    const picker = n("div", undefined, "map-place-picker");
    picker.setAttribute("role", "group");
    picker.setAttribute(
      "aria-label",
      T("選擇取景地", "Choose a filming location"),
    );
    if (rows.length > 1) grid.insertBefore(picker, list);
    host.append(experience);
    let mapView = null;
    const markers = new Map(),
      buttons = new Map();
    const previewBox = n("article", undefined, "catalog-place-preview");
    previewBox.setAttribute("aria-live", "polite");
    list.append(previewBox);
    function filmLinks(place) {
      const links = n("div", undefined, "map-film-label");
      links.append(
        n("span", T("影片檔案", "Film dossier"), "map-film-eyebrow"),
      );
      for (const id of place.films) {
        const index = DATA.films.findIndex((film) => film.id === id);
        if (index < 0) continue;
        const title = tr(DATA.films[index].title);
        const open = button(title, () => chooseFilm(index), "map-film-link");
        open.setAttribute(
          "aria-label",
          T("查看影片檔案", "View film dossier") + " · " + title,
        );
        links.append(open);
      }
      return links;
    }
    if (rows.length > 1)
      rows.forEach((p, i) => {
        const choice = button(
          "",
          () => selectPlace(i, true),
          "map-place-option",
        );
        choice.textContent = v(p.name);
        choice.setAttribute("aria-pressed", "false");
        buttons.set(p.id, choice);
        picker.append(choice);
      });
    function preview(p) {
      previewBox.replaceChildren();
      previewBox.append(
        n("div", T("街景對照", "STREET VIEWS"), "map-selection-count"),
        n("h4", v(p.name)),
        n("p", v(p.address), "map-address"),
        filmLinks(p),
      );
      streetPair(previewBox, p, true);
      previewBox.append(n("p", v(p.body)));
      const actions = n("div", undefined, "map-preview-actions");
      if (!embedded)
        actions.append(
          button(
            T("查看街景詳情", "View location details"),
            () => openFromFilm("places", p.id),
            "outline",
          ),
        );
      if (returnToTour)
        actions.append(
          button(
            returnToTour
              ? T("返回旅程", "Back to the tour")
              : T("探索取景地", "Explore this location"),
            () =>
              returnToTour
                ? resumeTour()
                : window.HKExploreLocation(p.explore || "ce", p.id),
            "primary",
          ),
        );
      if (actions.childElementCount) previewBox.append(actions);
      previewBox.querySelector("h4").tabIndex = -1;
    }
    function selectPlace(index, move = false) {
      const p = rows[index];
      buttons.forEach((b, id) =>
        b.setAttribute("aria-pressed", String(id === p.id)),
      );
      markers.forEach((m, id) => {
        const element = m.getElement();
        element?.classList.toggle("is-selected", id === p.id);
        element?.setAttribute(
          "aria-label",
          v(rows.find((x) => x.id === id).name) +
            (id === p.id ? T("，已選取", ", selected") : ""),
        );
        m.setZIndexOffset(id === p.id ? 1000 : 0);
      });
      if (move && mapView) {
        mapView.invalidateSize({ pan: false });
        mapView.flyTo([p.lat, p.lon], Math.max(mapView.getZoom(), 15), {
          duration: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? 0
            : 0.6,
        });
      }
      preview(p);
    }
    function fitAll() {
      if (mapView)
        mapView.fitBounds(
          rows.map((p) => [p.lat, p.lon]),
          { padding: [60, 65], maxZoom: 16 },
        );
    }
    if (window.L) {
      mapView = window.L.map(map, {
        scrollWheelZoom: false,
        attributionControl: true,
        zoomControl: false,
      }).setView([22.289, 114.16], 14);
      window.HKAddTextMapZoom(mapView);
      maps.set(map, mapView);
      window.HKMountOptionalBasemap(mapView, mapCard, lang, true);
      rows.forEach((p, i) => {
        const marker = window.L.marker([p.lat, p.lon], {
          title: v(p.name),
          interactive: true,
          keyboard: true,
          icon: window.L.divIcon({
            className: "catalog-marker",
            html: "<span></span>",
            iconSize: [38, 38],
            iconAnchor: [19, 19],
          }),
        })
          .addTo(mapView)
          .bindTooltip(v(p.name), {
            permanent: true,
            direction: "top",
            offset: [0, -20],
            className: "memory-map-tooltip",
          });
        marker.on("click", () => selectPlace(i, true));
        markers.set(p.id, marker);
      });
      if (window.ResizeObserver) {
        const observer = new ResizeObserver(() => {
          if (maps.get(map) === mapView) mapView.invalidateSize({ pan: false });
        });
        observer.observe(map);
        mapView.on("unload", () => observer.disconnect());
      }
      requestAnimationFrame(() => {
        if (maps.get(map) === mapView) {
          mapView.invalidateSize();
          fitAll();
        }
      });
    } else
      map.append(
        n(
          "p",
          T(
            "地圖未能載入，仍可查看街景照片。",
            "The map is unavailable, but street photos are still available.",
          ),
        ),
      );
    selectPlace(
      Math.max(
        0,
        rows.findIndex((p) => p.id === focus),
      ),
    );
  }

  readURL();
  window.addEventListener("popstate", () => {
    readURL();
    if (stage === 9) renderBody();
  });
  function renderRoom() {
    root = document.querySelector("#scene9 .archive-hub");
    if (!root) return;
    materialsView = root.querySelector("#hub-materials");
    legacyStories = [...root.querySelectorAll("#hub-people .text-action")];
    root.replaceChildren();
    root.classList.add("cinema-room");
    const head = n("div", undefined, "room-header");
    head.append(
      n(
        "div",
        T("查閱檔案 / ARCHIVE", "ARCHIVE / HONG KONG CINEMA"),
        "room-eyebrow",
      ),
      n("h2", T("香港電影檔案室", "The cinema archive"), "room-main-title"),
    );
    const form = n("form", undefined, "room-search");
    form.setAttribute("role", "search");
    const label = n(
      "label",
      T(
        "搜尋人物、類型、地點、公司或片名",
        "Search people, genres, places, companies or films",
      ),
    );
    label.htmlFor = "roomSearch";
    const input = n("input");
    input.id = "roomSearch";
    input.type = "search";
    input.value = query;
    input.placeholder = T(
      "例如：王菲、永利街、澤東",
      "Try Faye Wong, Wing Lee Street or Jet Tone",
    );
    const status = n("span", "", "room-search-status");
    status.id = "roomSearchStatus";
    status.setAttribute("role", "status");
    const searchButton = n("button", T("搜尋", "Search"), "outline");
    searchButton.type = "submit";
    const run = () => {
      query = input.value;
      selected = null;
      renderBody();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      run();
    };
    form.append(label, input, searchButton, status);
    head.append(form);
    root.append(head);
    const nav = n("nav", undefined, "room-nav");
    nav.setAttribute("aria-label", T("檔案分類", "Archive categories"));
    const aboutTab = button(T("關於這次漫遊", "About this memory tour"), () =>
      window.HKOpenAbout?.(),
    );
    aboutTab.dataset.section = "about";
    nav.append(aboutTab);
    for (const [key, title] of categories()) {
      const b = button(title, () => navigate(key));
      b.dataset.section = key;
      nav.append(b);
    }
    root.append(nav);
    body = n("div", undefined, "room-content");
    root.append(body);
    renderBody();
  }
  const dossierReading = {
    ce: [
      [
        "道具與時間：五月一日的鳳梨罐頭",
        "Props and time: the pineapple tins",
        "何志武把五月一日當成等待的最後一天。同一種罐頭一再出現，讓觀眾不用看日曆，也感覺得到這段等待正在倒數。第二段故事則換成阿菲偷偷調動公寓裡的物件，讓同一個房間慢慢變了樣。",
        "Cop 223 sets 1 May as the last day of his wait. The repeated tins turn that countdown into something visible. The second story shifts to Faye rearranging objects in a flat, changing a familiar room a little at a time.",
        "HKC-CE-002",
        "HK11.jpg",
        "The Criterion Collection",
        "https://www.criterion.com/films/226-chungking-express",
      ],
      [
        "城市路線：重慶大廈與半山扶梯",
        "Two routes: Chungking Mansions and the escalators",
        "第一段把人群和狹窄通道擠進畫面；第二段在扶梯、快餐店與公寓之間來回，人物即使住得很近，也總要等下一次相遇。地圖可對照這兩處的實景。",
        "The first story presses through crowds and narrow passages. The second moves between escalators, a takeaway counter and a flat, where people live close together yet keep missing each other. Compare the actual locations on the map.",
        "HKC-CE-004",
        null,
        "香港旅遊發展局 / Hong Kong Tourism Board",
        "https://www.discoverhongkong.com/eng/place-to-go/travel.guide-central-mid-levels-escalator.html",
        "escalator",
      ],
    ],
    mh: [
      [
        "隔著鐵網看屋邨",
        "Looking at the estate through a fence",
        "球場、樓梯和屋邨走廊是中秋平日活動的地方。開頭的球場鐵網在鏡頭前劃出一道界線：觀眾看得見裡面的人，也始終看得見隔在中間的網。這個取景方式可以和後來更開闊的墓地畫面一起看。",
        "Courts, stairs and estate corridors are part of Autumn Moon’s daily route. The fence at the opening cuts across our view: we can see the people beyond it, and we keep seeing the barrier. Compare this framing with the more open cemetery scenes.",
        "HKC-MH-002",
        "HK18.jpg",
        "South China Morning Post",
        "https://www.scmp.com/article/989491/film-1997",
      ],
      [
        "從獨立製作到修復放映",
        "From independent production to restored screenings",
        "這部電影的獨立製作條件，與它把鏡頭放在屋邨青年身上的選擇可以一起讀。亞洲電影資料館的4K修復版放映頁提供後來的放映資料，也讓觀眾看到一部1997年的作品如何重新進入影院。",
        "The conditions of independent production sit alongside the film’s decision to centre young people on an estate. The Asian Film Archive’s 4K screening page documents how a work from 1997 returned to cinemas.",
        "HKMA-MH-S01",
        null,
        "Asian Film Archive",
        "https://asianfilmarchive.org/event-calendar/4k-made-in-hong-kong-1997/",
      ],
    ],
    ia: [
      [
        "音響店：兩個人第一次坐在一起",
        "The hi-fi shop: the first time the two men sit together",
        "兩人在音響店談的是機器和聲音，觀眾後來才更明白這次相遇的分量。把這場戲和天台對峙放在一起看：同樣是兩個人在一個空間裡，一場是偶遇，另一場卻連開口都可能暴露身份。",
        "The two men talk about equipment and sound in the hi-fi shop. The weight of the encounter becomes clearer later. Compare it with the rooftop confrontation: one meeting is casual; at the other, even speaking can expose an identity.",
        "HKC-IA-002",
        "HK25.jpg",
        "The Criterion Collection",
        "https://www.criterion.com/films/32453-infernal-affairs",
      ],
      [
        "兩種結尾，兩種餘味",
        "Two endings, two aftertastes",
        "不同版本的結尾改變了劉健明走出電梯之後的命運，也改變觀眾最後怎麼理解他想做「好人」的願望。Criterion Channel 將另一結尾單獨列出，方便比較版本。",
        "The alternate ending changes what happens to Lau after he leaves the lift, and with it how we read his wish to become a “good person.” The Criterion Channel lists the alternate ending separately for comparison.",
        "HKMA-IA-S02",
        null,
        "The Criterion Channel",
        "https://www.criterionchannel.com/supplements/lUU421BY/infernal-affairs-alternate-ending",
      ],
    ],
    kh: [
      [
        "斧頭幫的群舞",
        "The Axe Gang dance",
        "斧頭幫一出場就以整齊步伐和黑色服裝佔滿畫面。把這段群舞和豬籠城寨的打鬥對照：前者把幫派拍得像一個整齊的隊形，後者則從各個住戶各自的身手打開場面。",
        "The Axe Gang fills the frame with black suits and synchronised steps. Compare their dance with the fights at Pigsty Alley: the gang moves as a formation, while the residents break the action open with their individual skills.",
        "HKC-KH-006",
        null,
        "Sony Pictures Entertainment",
        "https://www.sonypictures.com/movies/kungfuhustle",
      ],
      [
        "豬籠城寨：院子怎樣變成舞台",
        "Pigsty Alley: a courtyard becomes a stage",
        "走廊、樓梯和院子原本是居民出入的路線。打鬥開始後，這些高低不同的位置也決定了誰先出場、誰在旁邊看。看一張全景劇照，能先弄清這些路線，再回頭看動作怎樣穿過空間。",
        "Corridors, stairs and the courtyard begin as routes residents use every day. Once the fighting starts, their different levels shape who enters first and who watches from the side. A wide still helps orient us before the action crosses the space.",
        "HKC-KH-005",
        null,
        "Ritz Cinemas",
        "https://www.ritzcinemas.com.au/movies/kung-fu-hustle-2004",
      ],
    ],
    er: [
      [
        "在鞋店裡看一家人",
        "A family in the shoe shop",
        "店面既是家人的生計，也是他們相處的地方。制鞋劇照讓人先看到手上的活、身旁的工具和兩人的距離；這些日常細節，比一句「一家人開鞋店」更能說明店裡怎麼過日子。",
        "The shop provides a livelihood and a place for the family to spend time together. The still draws attention to the work in their hands, the tools nearby and the space between the two adults. Those details show how a day in the shop is lived.",
        "HKC-ER-002",
        "HK39.jpg",
        "香港電影資料館 / Hong Kong Film Archive",
        "https://www.info.gov.hk/gia/general/202104/09/P2021040800475.htm",
      ],
      [
        "永利街：銀幕上的六十年代",
        "Wing Lee Street: the 1960s on screen",
        "電影借用上環永利街的唐樓和街道尺度，重現六十年代的街坊生活。實景照片拍於2010及2022年，可以先認出街道與樓房，再分辨銀幕上為故事重新布置的細節。",
        "The film uses the tenements and scale of Wing Lee Street to evoke neighbourhood life in the 1960s. The real street photographs, taken in 2010 and 2022, help distinguish the setting from the details dressed for the film.",
        "HKC-ER-007",
        null,
        "香港旅遊發展局 / Hong Kong Tourism Board",
        "https://www.discoverhongkong.com/tc/place-to-go/travel.guide-wing-lee-street.html",
        "wing",
      ],
    ],
  };
  window.HKDiscussionMaterialReferences = Object.fromEntries(
    Object.entries(dossierReading).map(([film, entries]) => [
      film,
      entries.filter((entry) => entry[7]).map((entry) => [entry[6], entry[7]]),
    ]),
  );
  const old = render;
  render = function () {
    old();
    if (stage === 9) renderRoom();
    else returnToTour = false;
    window.HKDisposeLocationMaps();
  };
  const od = renderDossier;
  renderDossier = function () {
    od();
    filmProfile();
  };
  render();
  if (location.hash.startsWith("#archive/")) go(9);
})();
