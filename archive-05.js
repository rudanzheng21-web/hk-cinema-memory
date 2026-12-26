/* Focused v23 improvements on the supplied v22 tour.
 * The original route choices, five dossiers and visual language remain intact.
 * New and visitor-authored text is rendered with textContent, never HTML interpolation.
 */
(function () {
  "use strict";
  const content = window.HK_ARCHIVE;
  const core = {
    safeURL(raw) {
      try {
        const url = new URL(raw);
        return ["http:", "https:"].includes(url.protocol) ? url.href : null;
      } catch {
        return null;
      }
    },
  };
  const historyStack = [];
  let memoryKind = "",
    createdAt = null,
    downloadBusy = false,
    hubBack = 0;
  let activeRecord = null,
    dialogReturn = null,
    memoryBodyLanguage = "unknown";
  let filters = { q: "", group: "", film: "" };
  const expandedMaterials = new Set();
  const materialOrder = new Intl.Collator("en", { numeric: true });
  const debug =
    location.protocol === "file:" ||
    ["localhost", "127.0.0.1", "terminal.local"].includes(location.hostname) ||
    new URLSearchParams(location.search).has("dev");
  const pair = (value) =>
    value && typeof value === "object" && ("en" in value || "zh" in value);
  function value(v) {
    if (v === null || v === undefined || v === "" || v === "Unknown")
      return content.ui.unknown[lang];
    if (pair(v)) {
      if (!v[lang]) {
        if (debug) console.warn("Missing translation", lang, v);
        return content.ui.unknown[lang];
      }
      return v[lang] === "Unknown" ? content.ui.unknown[lang] : v[lang];
    }
    if (Array.isArray(v))
      return v.length ? v.map(value).join(" · ") : content.ui.unknown[lang];
    return String(v);
  }
  function text(key, substitutions = {}) {
    if (key === "sourceDate")
      return lang === "zh" ? "文章刊登日期" : "Article publication date";
    if (key === "articleAuthor")
      return lang === "zh" ? "文章作者" : "Article author";
    if (!content.ui[key]) {
      if (debug) console.warn("Missing UI key", key);
      return value(null);
    }
    let result = value(content.ui[key]);
    for (const [name, replacement] of Object.entries(substitutions))
      result = result.replaceAll("{" + name + "}", String(replacement));
    return result;
  }
  function node(tag, copy, className) {
    const result = document.createElement(tag);
    if (copy !== undefined) result.textContent = copy;
    if (className) result.className = className;
    return result;
  }
  function button(copy, callback, className = "outline") {
    const result = node("button", copy, className);
    result.type = "button";
    result.addEventListener("click", callback);
    return result;
  }
  function link(copy, url) {
    const safe = core.safeURL(url);
    if (!safe) return node("span", copy);
    const result = node("a", copy);
    result.href = safe;
    result.target = "_blank";
    result.rel = "noopener noreferrer";
    return result;
  }
  const imageByFile = (filename) =>
    content.images.items.find(
      (row) => row.src?.split("/").at(-1) === filename,
    ) ||
    (filename
      ? {
          src: "" + filename,
          alt: { zh: "電影檔案圖片", en: "Cinema archive image" },
        }
      : null);
  const imageFor = (fi = film, si = shot) =>
    imageByFile(MOVIES[fi]?.shots[Math.max(0, si)]);
  const recordForImage = (image) =>
    content.catalogue.items.find((row) => row.id === image?.catalogue_id);
  const filmFor = (id) => DATA.films.find((row) => row.id === id);
  const kindLabel = (key) =>
    text(
      !key
        ? "kindUnselected"
        : key === "response"
          ? "response"
          : key === "recollection"
            ? "recollection"
            : "unclassified",
    );
  const rows = content.catalogue.items
    .map((data) => ({
      group: "images",
      data,
      image: content.images.items.find((image) => image.id === data.image),
    }))
    .concat(
      DATA.records
        .filter(
          (data) =>
            data.evidence !== "curatorial" && core.safeURL(data.sourceUrl),
        )
        .map((data) => ({ group: "research", data })),
    );
  const room = window.HK_ROOM;
  const urlKey = (url) =>
    core
      .safeURL(url)
      ?.replace(/[#].*$/, "")
      .replace(/\/$/, "");
  const sourceURLs = new Set(
    rows
      .map((row) =>
        urlKey(
          row.data.sourceUrl || row.data.source?.url || row.image?.source?.url,
        ),
      )
      .filter(Boolean),
  );
  const sourceFilms = {
    bfi: "ce",
    ce: "ce",
    mh: "mh",
    ia: "ia",
    media: "ia",
    kh: "kh",
    er: "er",
    restore: "ce",
    wing: "er",
    escalator: "ce",
    mansions: "ce",
    "mh-credits": "mh",
    "kh-credits": "kh",
    "kh-moma": "kh",
    hkfaa29: "er",
  };
  for (const [key, source] of Object.entries(room.sources)) {
    const url = urlKey(source.url);
    if (!url || sourceURLs.has(url)) continue;
    sourceURLs.add(url);
    rows.push({
      group: "research",
      data: {
        id: "room-source-" + key,
        film: sourceFilms[key],
        title: source.titleEn
          ? { zh: source.title, en: source.titleEn }
          : source.title,
        sourceUrl: source.url,
      },
    });
  }
  for (const { films, ...data } of window.HKArchiveSupplement) {
    const url = urlKey(data.sourceUrl);
    if (!url || sourceURLs.has(url)) continue;
    sourceURLs.add(url);
    rows.push({ group: "research", data, films });
  }
  function addPhoto(id, title, src, credit, films) {
    if (!src || !credit) return;
    const existing = rows.find(
      (row) => row.image?.src?.replace(/^\/+/, "") === src.replace(/^\/+/, ""),
    );
    if (existing) {
      existing.credit = credit;
      existing.films = films;
      return;
    }
    rows.push({
      group: "photos",
      data: { id, title, creator: credit.author, itemDate: credit.date },
      image: { src, alt: title },
      credit,
      films,
    });
  }
  for (const person of room.people) {
    addPhoto(
      "portrait-" + person.id,
      person.name,
      person.portrait,
      person.portraitCredit,
      person.films,
    );
  }
  for (const [src, credit] of Object.entries(room.photoCredits)) {
    const id = src.includes("wing-lee")
      ? "wing"
      : src.includes("escalator")
        ? "escalator"
        : "mansions";
    const place = room.places.find((item) => item.id === id);
    const title = {
      zh: place.name.zh + "（" + credit.date.slice(0, 4) + "）",
      en: place.name.en + " (" + credit.date.slice(0, 4) + ")",
    };
    addPhoto(
      "photo-" +
        src
          .split("/")
          .at(-1)
          .replace(/\.[^.]+$/, ""),
      title,
      src,
      credit,
      place.films,
    );
  }
  rows.push({
    group: "research",
    data: {
      id: "site-background-music",
      title: { zh: "王菲《季候風》", en: "Faye Wong · 季候風" },
      type: { zh: "背景音樂", en: "Background music" },
      creator: { zh: "王菲（演唱）", en: "Faye Wong (performer)" },
    },
  });
  const cinemaRecords = [
    {
      id: "HKC-CIN-001",
      title: { zh: "港九戲院聯合廣告", en: "Joint cinema advertisements" },
      type: {
        zh: "報章廣告 · 史料索引",
        en: "Newspaper advertising · Reference",
      },
      itemDate: "1956–2012",
      sourceTitle: {
        zh: "香港記憶 · 宣傳的平台",
        en: "Hong Kong Memory · Cinema publicity",
      },
      sourceUrl:
        "https://www.hkmemory.hk/tc/collections-theatre-place_for_publicity-place_for_publicity.html",
      description: {
        zh: "香港戲院商會在報章刊登各院當日的放映資料。聯合廣告於1956年開始刊登，2012年改為網上版。",
        en: "The Hong Kong Theatres Association published daily cinema listings in newspapers. The joint advertisements began in 1956 and moved online in 2012.",
      },
    },
    {
      id: "HKC-CIN-002",
      title: {
        zh: "官涌戲院：放映時間告示膠牌",
        en: "Kwun Chung Theatre: screening times sign",
      },
      type: { zh: "放映時間表", en: "Screening timetable" },
      sourceTitle: {
        zh: "香港電影資料館／香港記憶 · 票房文物",
        en: "Hong Kong Film Archive / Hong Kong Memory · Box office artefacts",
      },
      sourceUrl:
        "https://www.hkmemory.hk/tc/collections-theatre-theatre_artefacts-box_office_artefacts.html",
      description: {
        zh: "膠牌列出七個放映場次。當時購買中午12:30或之後的正場票，當日可多次進場。",
        en: "The sign lists seven screening times. Tickets for regular screenings from 12:30 p.m. allowed repeat entry that day.",
      },
    },
    {
      id: "HKC-CIN-003",
      title: {
        zh: "銀都戲院：戲票簿及畫位筆",
        en: "Silver Theatre: ticket booklet and seat-marking pen",
      },
      type: { zh: "戲票及票房用品", en: "Tickets and box office objects" },
      itemDate: "2009-03",
      sourceTitle: {
        zh: "香港電影資料館／香港記憶 · 票房文物",
        en: "Hong Kong Film Archive / Hong Kong Memory · Box office artefacts",
      },
      sourceUrl:
        "https://www.hkmemory.hk/tc/collections-theatre-theatre_artefacts-box_office_artefacts.html",
      description: {
        zh: "2009年3月的早場戲票簿：上午10:30，票價港幣18元。畫位筆用於在戲票上填寫座位號。",
        en: "A March 2009 booklet for the 10:30 a.m. screening (HK$18) and the pen used to write seat numbers on the tickets.",
      },
    },
    {
      id: "HKC-CIN-004",
      title: {
        zh: "香港電影資料館：館藏目錄",
        en: "Hong Kong Film Archive: collections catalogue",
      },
      type: { zh: "館藏目錄", en: "Collections catalogue" },
      sourceTitle: {
        zh: "香港電影資料館 · 藏品及資源",
        en: "Hong Kong Film Archive · Collections and resources",
      },
      sourceUrl: "https://www.filmarchive.gov.hk/tc/web/hkfa/resources.html",
      description: {
        zh: "從「館藏目錄搜索」查閱館藏；「香港電影檢索」可按片名、人物和首映年份查找影片資料。",
        en: "Use the collections catalogue to find holdings, or search film information by title, person or premiere year.",
      },
    },
  ];
  rows.unshift(...cinemaRecords.map((data) => ({ group: "cinemas", data })));
  const directImageURLs = {
    HK01: "https://gwulo.com/sites/default/files/styles/extra_large_640x640_/public/2023-01/1997-imperial-cinema.png?itok=vOKXwazx",
    HK02: "https://www.ourchinastory.com/images/content/hong-kong/2021/04/%E7%95%B6%E4%BB%A3%E4%B8%AD%E5%9C%8B-%E7%B2%B5%E6%B8%AF%E6%BE%B3%E5%A4%A7%E7%81%A3%E5%8D%80-%E9%A6%99%E6%B8%AF%E6%96%87%E5%8C%96-%E7%9A%87%E9%83%BD%E6%88%B2%E9%99%A2-old-1_x1.jpg",
    HK03: "https://cdn.orangenews.hk/common/2025/07/22/9d718f8e81804aa4945a19edf68f9342.jpg?x-oss-process=style%2Fw960",
    HK04: "https://cdn.art-mate.net/uploads/artmate/202507/20250718_172514_IKbr1pVVbR_p.jpeg",
    HK05: "https://www.ourchinastory.com/images/content/hong-kong/2025/05/GrandOceanCinema7_x1.jpg",
    HK06: "https://media.karousell.com/media/photos/products/2023/10/24/hong_kong_old_movie_cinema_tic_1698139873_523917ee.jpg",
    HK07: "https://storage.ghost.io/c/6f/52/6f528732-d14b-4d0b-b7f1-ce233afc4e34/content/images/2025/05/----1-1.jpg",
    HK08: "https://www.ourchinastory.com/images/content/hong-kong/2024/05/PresidentTheatre6_x1.jpg",
    HK09: "https://www.filmarchive.gov.hk/image/image_gallery-2357307c-a430-46e8-b0dc-fbd1e6f7f7c2-2.jpg",
    HK10: "https://assets.eyefilm.nl/images/programme-item/_1440x810_crop_center-center_none/still_Chungking_Expres-1.jpg",
    HK11: "https://adayimg.com/wp-content/uploads/2020/04/ec5260e366f5f52c9005b4f752f6174e.jpg",
    HK12: "https://pbs.twimg.com/media/E1-BWYxVgAMk4dA.jpg",
    HK13: "https://img.tvreportcdn.de/cms-content/uploads/2022/08/05/e7631399-2b10-48ef-8898-a7f5c3bed135.jpg",
    HK14: "https://m.media-amazon.com/images/M/MV5BM2QxMzkyMTgtNWIzZi00ZTEwLWFhMTctZWQzMjgwZGJlMmZmXkEyXkFqcGc%40._V1_FMjpg_UX1000_.jpg",
    HK15: "https://pgw.udn.com.tw/gw/photo.php?exp=3600&sh=0&sw=0&u=https%3A%2F%2Fuc.udn.com.tw%2Fphoto%2F2024%2F07%2F16%2F0%2F30015199.jpg&x=0&y=0",
    HK16: "https://k.sinaimg.cn/n/sinacn23/320/w1200h720/20180503/8875-fzrwiaz3313164.jpg/w700d1q75cms.jpg",
    HK17: "https://storage.ghost.io/c/02/e4/02e4ca1a-4d0a-4f26-b180-8d73e602a672/content/images/size/w1200/2024/05/Made-in-Hong-King-Still-1-Masters-of-Cinema.jpeg",
    HK18: "https://img.i-scmp.com/cdn-cgi/image/fit%3Dcontain%2Cwidth%3D1098%2Cformat%3Dauto/sites/default/files/styles/1200x800/public/images/methode/2017/06/26/2ff637fa-57e9-11e7-839c-33f85c43b72e_1280x720_171441.jpg?itok=kQs8s8xb",
    HK19: "https://bs.biosmonthly.com/storage/upload/article/articles_coverphoto_20170606171547_q26.jpg",
    HK20: "https://imagenfs.thepaper.cn/image/5/267/787.jpg",
    HK21: "https://m.media-amazon.com/images/M/MV5BYTBhMmU2ZDktZjc2Yy00YmJlLWE1N2QtYTBhODFmYjYyY2Y4XkEyXkFqcGc%40._V1_.jpg",
    HK22: "https://i.pinimg.com/originals/c9/9b/1a/c99b1a42626d7cb6c427769f3f627740.jpg",
    HK23: "https://pad.mymovies.it/img/image/format.php?crop=0&format=jpeg&size=420x600&source=https%3A%2F%2Fpad.mymovies.it%2Ffilmclub%2F2017%2F04%2F184%2Flocandina.jpg",
    HK24: "https://images-prod.anothermag.com/1244/azure/another-prod/420/8/428279.jpg",
    HK26: "https://ilarge.lisimg.com/image/6875821/740full-infernal-affairs-screenshot.jpg",
    HK27: "https://m.media-amazon.com/images/M/MV5BODg4NzI4ZmEtMDEyYy00MTdiLWFmOGYtOTMxMWQzZmZmZTdmXkEyXkFqcGc%40._V1_.jpg",
    HK28: "https://images.vocus.cc/42fd7a43-9ac4-449b-92d8-554535020ce2.jpg",
    HK29: "https://images.squarespace-cdn.com/content/v1/6657277c35d79556a7079211/f07fe80d-6493-4db7-a37d-e507c93dac01/%2Binfernal%2Baffairs%2B2025-05-29%2Bat%2B7.24.44%E2%80%AFPM.png",
    HK30: "https://image.tmdb.org/t/p/original/a5Jm2lildmzeOZz8lo7dQIVdOrY.jpg",
    HK31: "https://movingstory-prod.imgix.net/movies/posters/kung-fu-hustle.jpg",
    HK32: "https://images.squarespace-cdn.com/content/v1/56cdc4478259b5c112bb2285/85c246f9-46b6-42e1-92b5-e6724a562b8e/4f16ad0c-aee6-11ea-a77b-87dc2115315d_image_hires_140051.jpeg",
    HK33: "https://s2.dmcdn.net/v/Ru7cr1ep5utMGG0hJ/x480",
    HK34: "https://ilarge.lisimg.com/image/6440844/1118full-kung-fu-hustle-%282004%29-screenshot.jpg",
    HK35: "https://image.tmdb.org/t/p/w780/yru7uldq9EwxCg59is5nBX5eFUN.jpg",
    HK36: "https://springbackmagazine.com/wp-content/uploads/2019/10/kung-fu-hustle-screenshot.jpg",
    HK37: "https://www.hkx.it/images/stories/lifting/Kung_Fu_Hustle_7.jpg",
    HK38: "https://p9.qhimg.com/t11508c75c8bb2e6f01b2a416de.jpg",
    HK39: "https://k.sinaimg.cn/n/sinakd2020626s/200/w1080h720/20200626/c919-ivmqpci9813595.jpg/w700d1q75cms.jpg",
    HK41: "https://m.media-amazon.com/images/M/MV5BN2FlMWYzZjQtZTEwMy00ZjU2LWE2YjktNDUxZjFmYWViMjM1XkEyXkFqcGc%40._V1_.jpg",
    HK42: "https://k.sinaimg.cn/n/front/260/w640h420/20190202/Msqg-hsmkfyn7329313.jpg/w700d1q75cms.jpg",
    HK44: "https://www.discoverhongkong.com/content/dam/dhk/data/poi/media/w/wing-lee-street/wing-lee-street-01.jpg",
    HK45: "https://m.media-amazon.com/images/M/MV5BMWZmY2IyMWMtMTYxNi00ODI2LWE0MzktMzRmYzg0ZTBmMWRlXkEyXkFqcGc%40._V1_.jpg",
    HK46: "https://image.tmdb.org/t/p/original/70EDvX3SnIAL2w0PjOTBGXh4pRr.jpg",
  };
  const verifiedImages = {
    "HKC-GEN-001": [
      "Gwulo · Imperial Cinema (1997)",
      "https://gwulo.com/media/44193",
    ],
    "HKC-CE-001": [
      "Eye Filmmuseum · Chungking Express",
      "https://www.eyefilm.nl/en/whats-on/chungking-express/756309",
    ],
    "HKC-CE-002": [
      "A Day Magazine · 《重慶森林》：那罐過期的鳳梨罐頭，代表愛情即將重新開始",
      "https://www.adaymag.com/2020/04/29/may-1-chungking-express-pineapple-can-love-deadline.html",
      "2020-04-29",
      "Mandy Pan",
    ],
    "HKC-MH-003": [
      "BIOS monthly · 香港政權移交 20 年，陳果《香港製造》數位修復版上映",
      "https://bs.biosmonthly.com/article/8911",
    ],
    "HKC-KH-001": [
      "Ritz Cinemas · Kung Fu Hustle (2004)",
      "https://www.ritzcinemas.com.au/movies/kung-fu-hustle-2004",
    ],
    "HKC-ER-006": [
      "同濟大學 · 《歲月神偷》",
      "https://sino-german-dialogue.tongji.edu.cn/c9/fb/c10848a248315/page.htm",
    ],
    "HKC-ER-007": [
      "香港旅遊發展局 / Hong Kong Tourism Board · 永利街 / Wing Lee Street",
      "https://www.discoverhongkong.com/tc/place-to-go/travel.guide-wing-lee-street.html",
    ],
  };
  window.HKVerifiedImageSource = (id) => verifiedImages[id];
  const itemPage = (record, channel) =>
    "https://www.hkmemory.hk/tc/collection_details.html?catalogueRecordId=" +
    record +
    "&channelId=" +
    channel;
  const cinemaLinks = {
    "HKC-CIN-001": [
      [
        "香港記憶 · 宣傳的平台（「聯合廣告」一節）",
        "Hong Kong Memory · Cinema publicity (joint advertisements section)",
        cinemaRecords[0].sourceUrl,
      ],
    ],
    "HKC-CIN-002": [
      [
        "香港記憶 · 官涌戲院放映時間告示膠牌",
        "Hong Kong Memory · Kwun Chung Theatre screening times sign",
        itemPage(94461, 2023070566410350),
      ],
    ],
    "HKC-CIN-003": [
      [
        "香港記憶 · 銀都戲院戲票簿",
        "Hong Kong Memory · Silver Theatre ticket booklet",
        itemPage(94469, 2023070566410351),
      ],
      [
        "香港記憶 · 畫位筆、筆芯及筆芯筒",
        "Hong Kong Memory · Seat-marking pen, refills and case",
        itemPage(94468, 2023070566410351),
      ],
    ],
    "HKC-CIN-004": [
      [
        "康文署 · 館藏目錄搜尋",
        "LCSD · Museum collections search",
        "https://mcms.lcsd.gov.hk/Search/search/enquire?request_locale=zh_HK",
      ],
    ],
  };
  const groups = [
    ["stills", "劇照", "Film stills"],
    ["posters", "海報", "Posters"],
    ["cinemas", "放映史料", "Screening records"],
    ["portraits", "人物肖像", "Portraits"],
    ["locations", "取景地照片", "Location photographs"],
    ["research", "文字資料", "Written sources"],
    ["music", "音樂", "Music"],
  ];
  function groupOf(row) {
    const d = row.data;
    if (row.group === "music" || d.id === "site-background-music")
      return "music";
    if (row.group === "research") return "research";
    if (row.group === "photos")
      return d.id.startsWith("portrait-") ? "portraits" : "locations";
    if (d.material_type === "poster") return "posters";
    if (d.material_type === "portrait") return "portraits";
    if (d.id === "HKC-ER-007") return "locations";
    return row.group === "cinemas" || !d.film ? "cinemas" : "stills";
  }
  function materialValue(entry, language) {
    const otherLanguage = language === "zh" ? "en" : "zh";
    if (pair(entry))
      return String(entry[language] || entry[otherLanguage] || "");
    return String(entry ?? "");
  }
  const publicText = (entry) => {
    const copy = materialValue(entry, lang).trim();
    return /^(unknown|not yet confirmed|not confirmed|pending|未知|不詳|未詳|待確認|待核實|未確認|不明|未記載|尚待核實)$/i.test(
      copy,
    )
      ? ""
      : copy;
  };
  const sourceEntry = (row) =>
    row.data.source?.name || row.data.sourceTitle || row.image?.source?.name;
  function sourceOf(row, language = lang) {
    const source = materialValue(sourceEntry(row), language);
    return row.group === "images"
      ? source.replace(
          /（链接可能过期）|\s*[（(]link may be expired[）)]/gi,
          "",
        )
      : source;
  }
  const dateOf = (row) => row.data.date?.work_created || row.data.itemDate;
  const shortTitles = {
    "HKC-GEN-001": ["皇都戲院入口（1997）", "State Theatre entrance (1997)"],
    "HKC-GEN-002": ["皇都戲院夜景", "State Theatre at night"],
    "HKC-GEN-003": ["碧麗宮戲院夜景", "Palace Theatre at night"],
    "HKC-GEN-004": [
      "戲院外牆手繪廣告（1987）",
      "Hand-painted cinema billboard (1987)",
    ],
    "HKC-GEN-005": ["海運戲院內景", "Ocean Theatre auditorium"],
    "HKC-GEN-006": ["香港舊戲票", "Hong Kong cinema ticket stubs"],
    "HKC-GEN-007": [
      "海運戲院階梯與《潛龍轟天》海報（1990年代）",
      "Ocean Theatre stairs with an Under Siege poster (1990s)",
    ],
    "HKC-GEN-008": ["總統戲院門前的觀眾", "Queue outside President Theatre"],
    "HKC-GEN-009": ["舊式電影放映機", "Film projector"],
  };
  const titleOf = (row, language = lang) =>
    shortTitles[row.data.id]?.[language === "zh" ? 0 : 1] ||
    materialValue(row.data.title, language) ||
    content.ui.unknown[language];
  const relatedFilmsOf = (row) =>
    [...new Set([row.data.film, ...(row.films || [])])]
      .map(filmFor)
      .filter(Boolean);
  function filmLabel(film, language) {
    const title = materialValue(film.title, language);
    return language === "zh" ? `《${title}》` : title;
  }
  function catalogueTitle(row, language = lang) {
    const title = titleOf(row, language);
    const film = filmFor(row.data.film);
    if (
      !film ||
      !["images", "music"].includes(row.group) ||
      groupOf(row) === "locations"
    )
      return title;
    const name = materialValue(film.title, language);
    const description = title
      .toLocaleLowerCase()
      .startsWith(name.toLocaleLowerCase())
      ? title.slice(name.length).trimStart()
      : title;
    const label = filmLabel(film, language);
    return description ? label + " · " + description : label;
  }
  function picture(image, fallback = "") {
    if (!image?.src) return node("div", text("missingImage"), "image-missing");
    const result = node("img");
    result.src = image.src;
    result.alt = value(image.alt || image.caption || fallback);
    window.HKMemoryRoutes?.applyCrop(result, image.crop);
    result.loading = "lazy";
    result.decoding = "async";
    result.width = image.width || 640;
    result.height = image.height || 430;
    return result;
  }
  function facts(entries) {
    const dl = node("dl", undefined, "record-facts");
    for (const [label, entry] of entries) {
      const row = node("div");
      row.append(node("dt", text(label)));
      const dd = node("dd");
      if (entry instanceof Node) dd.append(entry);
      else dd.textContent = materialValue(entry, lang) || value(null);
      row.append(dd);
      dl.append(row);
    }
    return dl;
  }
  // Add an always-available catalogue entrance; the original start button stays primary.
  const coverActions = node("div", undefined, "cover-actions");
  const startButton = el("startBtn");
  startButton.replaceWith(coverActions);
  coverActions.append(startButton);
  const coverArchive = button("", () =>
    window.HKOpenAbout ? window.HKOpenAbout() : openArchive(),
  );
  coverArchive.id = "coverArchive";
  coverActions.append(coverArchive);
  const headerArchive = button(
    "",
    () => (window.HKOpenAbout ? window.HKOpenAbout() : openArchive()),
    "navAction archiveNav",
  );
  headerArchive.id = "headerArchive";
  el("langBtn").before(headerArchive);

  const hub = node("section", undefined, "scene");
  hub.id = "scene9";
  const hubInner = node("div", undefined, "sceneInner archive-hub");
  hub.append(hubInner);
  document.querySelector("main.theatre").append(hub);
  function hubSection(id, titleKey) {
    const section = node("section", undefined, "hub-section");
    section.id = id;
    section.append(node("h3", text(titleKey)));
    hubInner.append(section);
    return section;
  }
  let hubResults, hubCount, exportControls;
  let catalogueMatches = [];
  function exportCatalogue(format) {
    const metadata = catalogueMatches.map((row) => {
      const data = row.data;
      const credit = row.credit;
      return {
        id: data.id,
        title_zh: catalogueTitle(row, "zh"),
        title_en: catalogueTitle(row, "en"),
        group: groupOf(row),
        films: relatedFilmsOf(row).map((item) => item.id),
        source: publicText(sourceOf(row) || credit?.author),
        source_url:
          core.safeURL(
            data.sourceUrl ||
              data.source?.url ||
              row.image?.source?.url ||
              credit?.url,
          ) || "",
        rights:
          publicText(credit?.license || data.rights || row.image?.rights) ||
          "Unknown",
        edition: data.edition || "",
      };
    });
    window.HKDownloadCatalogue(format, metadata);
  }
  function renderHub() {
    hubInner.replaceChildren(
      node("div", text("hubEye"), "breadcrumb"),
      node("h2", text("hubTitle"), "sceneTitle"),
      node("p", text("hubIntro"), "sectionIntro"),
    );
    const jumps = node("nav", undefined, "hub-jumps");
    jumps.setAttribute("aria-label", text("archive"));
    for (const [id, key] of [
      ["hub-films", "filmSection"],
      ["hub-routes", "routeSection"],
      ["hub-people", "peopleSection"],
      ["hub-materials", "materialsSection"],
      ["hub-about", "aboutSection"],
    ]) {
      const a = node("a", text(key));
      a.href = "#" + id;
      a.addEventListener("click", (event) => {
        event.preventDefault();
        document.getElementById(id).scrollIntoView({ behavior: "auto" });
      });
      jumps.append(a);
    }
    hubInner.append(jumps);
    const filmsSection = hubSection("hub-films", "filmSection"),
      filmGrid = node("div", undefined, "filmGrid hub-film-grid");
    DATA.films.forEach((f, i) => {
      const card = button("", () => chooseFilm(i), "filmCard");
      const img = picture(imageByFile(MOVIES[i].img));
      const body = node("div");
      body.append(
        node("span", String(f.year), "match"),
        node("h4", value(f.title)),
        node("p", value(MOVIES[i].focus)),
        node("span", text("openFilm"), "openHint"),
      );
      card.append(img, body);
      filmGrid.append(card);
    });
    filmsSection.append(filmGrid);
    const peopleSection = hubSection("hub-people", "peopleSection");
    DATA.people.forEach((person) => {
      const card = node("article", undefined, "person-hub");
      if (
        person.image?.src &&
        content.localFiles.includes(person.image.src.replace(/^\//, ""))
      ) {
        const img = node("img");
        img.src = person.image.src.replace(/^\//, "");
        img.alt = value(person.image.alt);
        img.loading = "lazy";
        img.width = person.image.width;
        img.height = person.image.height;
        card.append(img);
      } else card.append(node("div", text("noPortrait"), "image-missing"));
      const copy = node("div");
      copy.append(
        node("h4", value(person.name)),
        node("p", value(person.introduction)),
      );
      for (const story of person.stories || [])
        copy.append(
          button(
            value(story.title),
            () => openPersonStory(person, story),
            "text-action",
          ),
        );
      if (person.image?.sourceName)
        copy.append(
          node(
            "small",
            text("imageSource") + ": " + value(person.image.sourceName),
          ),
        );
      if (person.image?.sourcePage)
        copy.append(link(text("sourceLink"), person.image.sourcePage));
      if (person.image?.licenseUrl)
        copy.append(link(" · " + text("licence"), person.image.licenseUrl));
      if (person.image?.rights)
        copy.append(node("small", value(person.image.rights)));
      peopleSection.append(card);
      card.append(copy);
    });
    const materials = hubSection("hub-materials", "materialsSection");
    materials.querySelector("h3").textContent =
      lang === "zh" ? "材料目錄" : "Materials catalogue";
    const form = node("form", undefined, "material-search");
    form.setAttribute("role", "search");
    form.onsubmit = (e) => {
      e.preventDefault();
      renderResults();
    };
    const q = node("input");
    q.type = "search";
    q.id = "hub-filter-q";
    q.value = filters.q;
    q.placeholder =
      lang === "zh"
        ? "片名、資料名稱、作者或關鍵詞"
        : "Film title, material title, creator or keyword";
    const label = node(
      "label",
      lang === "zh" ? "搜尋目錄" : "Search catalogue",
    );
    label.htmlFor = q.id;
    const type = node("select");
    type.id = "material-type";
    type.append(new Option(lang === "zh" ? "全部資料" : "All materials", ""));
    for (const [key, zh, en] of groups)
      type.append(new Option(lang === "zh" ? zh : en, key));
    type.value = filters.group;
    const typeLabel = node(
      "label",
      lang === "zh" ? "資料類型" : "Material type",
    );
    typeLabel.htmlFor = type.id;
    const filmSelect = node("select");
    filmSelect.id = "material-film";
    filmSelect.append(new Option(lang === "zh" ? "全部影片" : "All films", ""));
    for (const item of DATA.films)
      filmSelect.append(new Option(value(item.title), item.id));
    filmSelect.value = filters.film;
    const filmFilterLabel = node(
      "label",
      lang === "zh" ? "相關影片" : "Related film",
    );
    filmFilterLabel.htmlFor = filmSelect.id;
    filmSelect.onchange = () => {
      filters.film = filmSelect.value;
      renderResults();
    };
    q.oninput = () => {
      filters.q = q.value;
      renderResults();
    };
    type.onchange = () => {
      filters.group = type.value;
      renderResults();
    };
    const clear = button(
      lang === "zh" ? "清除篩選" : "Clear filters",
      () => {
        filters.q = q.value = "";
        filters.group = type.value = "";
        filters.film = filmSelect.value = "";
        renderResults();
      },
      "outline material-clear",
    );
    const searchField = node(
      "div",
      undefined,
      "material-field material-keyword",
    );
    searchField.append(label, q);
    const typeField = node("div", undefined, "material-field");
    typeField.append(typeLabel, type);
    const filmField = node(
      "div",
      undefined,
      "material-field material-film-field",
    );
    filmField.append(filmFilterLabel, filmSelect);
    form.append(searchField, typeField, filmField, clear);
    const exports = node("div", undefined, "material-exports");
    exportControls = ["csv", "json"].map((format) =>
      button(
        (lang === "zh" ? "下載 " : "Download ") + format.toUpperCase(),
        () => exportCatalogue(format),
      ),
    );
    exports.append(...exportControls);
    materials.append(form, exports);
    hubCount = node("p", undefined, "material-status");
    hubCount.setAttribute("role", "status");
    hubResults = node("div", undefined, "material-results");
    materials.append(hubCount, hubResults);
    const about = hubSection("hub-about", "aboutSection");
    about.append(
      node("p", value(content.project.title)),
      node("p", text("aboutNote")),
      node("h4", text("criteria")),
    );
    const criteria = node("ul");
    for (const item of content.selection.criteria)
      criteria.append(node("li", value(item)));
    about.append(
      criteria,
      node("h4", text("limitations")),
      node("p", value(content.selection.limitations)),
      node("p", text("evidenceNotice")),
    );
    const footer = node("footer", undefined, "archive-footer");
    for (const key of ["external", "imageNotice"])
      footer.append(node("p", text(key)));
    hubInner.append(footer);
    renderResults();
  }
  const norm = (string) =>
    String(string)
      .normalize("NFKC")
      .toLocaleLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  function materialFields(row) {
    const d = row.data,
      film = filmFor(d.film);
    return [
      ["source", sourceOf(row)],
      ["date", row.credit ? null : dateOf(row)],
      ["relation", film?.title],
      ["release", d.date?.film_release],
      ["interviewDate", d.date?.interview_recorded],
      ["creator", row.credit ? null : d.creator],
    ].filter(([, entry]) => publicText(entry));
  }
  function renderMaterialDetail(host, row, onMap) {
    const d = row.data,
      exact = verifiedImages[d.id],
      special = cinemaLinks[d.id];
    if (row.image?.src) host.append(picture(row.image));
    const desc = publicText(d.description);
    if (desc && desc !== titleOf(row)) host.append(node("p", desc));
    if (d.edition)
      host.append(
        node(
          "small",
          lang === "zh"
            ? "資料整理 · 香港電影數字記憶檔案 v12"
            : "Source compilation · Hong Kong Cinema Memory Archive v12",
        ),
      );
    const fields = materialFields(row);
    if (d.type && (row.group === "cinemas" || row.group === "research"))
      fields.unshift(["type", d.type]);
    if (exact?.[2]) fields.push(["sourceDate", exact[2]]);
    if (exact?.[3]) fields.push(["articleAuthor", exact[3]]);
    if (fields.length) host.append(facts(fields));
    if (row.credit) host.append(window.HKPhotoCredit(row.credit));
    const refs = node("div", undefined, "material-citations");
    const seenURLs = new Set();
    const addURL = (label, raw) => {
      const url = core.safeURL(raw);
      if (!url || seenURLs.has(url)) return;
      seenURLs.add(url);
      refs.append(node("strong", label), link(url, url));
    };
    const sourceLabel = lang === "zh" ? "來源網址" : "Source URL";
    const assetURL = (path) => new URL(path, document.baseURI).href;
    if (special) {
      for (const [zh, en, url] of special) addURL(lang === "zh" ? zh : en, url);
    } else if (d.id === "site-background-music") {
      addURL(
        lang === "zh" ? "原站背景音樂" : "Background music on the original site",
        "https://hk-cinema-memory-tour-replica.rita-zheng.chatgpt.site/",
      );
    } else if (row.group === "research" || row.group === "music") {
      addURL(sourceLabel, d.sourceUrl);
    } else {
      const file = row.image?.src?.split("/").at(-1);
      const imageURL = directImageURLs[file?.split(".")[0]];
      const sourceURL =
        exact?.[1] ||
        d.source?.url ||
        row.image?.source?.url ||
        row.credit?.url ||
        row.credit?.source;
      addURL(lang === "zh" ? "圖片直達網址" : "Direct image URL", imageURL);
      addURL(
        lang === "zh" ? "圖片刊載頁" : "Page displaying this image",
        sourceURL,
      );
      if (!imageURL && row.image?.src) {
        addURL(
          lang === "zh" ? "本站使用的圖片檔案" : "Image file used by this site",
          assetURL(row.image.src),
        );
      }
      addURL(text("licence"), row.credit?.licenseUrl || row.image?.licenseUrl);
    }
    if (seenURLs.size === 0) {
      refs.append(
        node(
          "small",
          lang === "zh"
            ? "暫未核實此件材料的網址。"
            : "The URL for this item has not been verified.",
        ),
      );
    }
    host.append(refs);
    if (d.id === "HKC-CE-004")
      host.append(
        button(
          lang === "zh" ? "到地圖看半山扶梯" : "See the escalators on the map",
          onMap,
        ),
      );
  }
  const exhibitionTitleEn = {
    "Criterion：王菲、〈夢中人〉與《重慶森林》":
      "Criterion · Faye Wong, “Dream Person” and Chungking Express",
    "China-Underground 電影資料庫": "China-Underground · Film database",
    "釜山國際電影節 · 影片及演職員檔案":
      "Busan International Film Festival · Film and credits archive",
    "IMDb · 曲目資料": "IMDb · Soundtrack listings",
    "FilmMusic.com · 原聲帶曲目": "FilmMusic.com · Soundtrack track list",
    "香港電影發展局 · 柏林影展水晶熊獎":
      "Hong Kong Film Development Council · Berlin Film Festival Crystal Bear",
    "香港旅遊發展局 · 永利街": "Hong Kong Tourism Board · Wing Lee Street",
    "香港立法會 · 電影發展基金資料":
      "Hong Kong Legislative Council · Film Development Fund records",
    "羅苑韶 · 王家衛獲頒法盧米埃獎 榮譽獻給妻子":
      "CNA · Wong Kar-wai receives the Lumière Award and dedicates it to his wife",
    "香港電影資料館 · 歲月神偷放映資料":
      "Hong Kong Film Archive · Echoes of the Rainbow screening",
  };
  function exhibitionTitle(title) {
    if (typeof title !== "string") return title;
    const award = /^香港電影金像獎 · 第(\d+)屆(得獎名單)?$/.exec(title);
    if (award) {
      const [, edition, winners] = award;
      const label = `Hong Kong Film Awards · Edition ${edition}`;
      return { zh: title, en: winners ? `${label} winners` : label };
    }
    const en = exhibitionTitleEn[title];
    return en ? { zh: title, en } : title;
  }
  function exhibitionMaterials() {
    const extra = [];
    const sources = new Map();
    for (const row of rows) {
      const url = urlKey(row.data.sourceUrl);
      if (url) sources.set(url, row);
    }
    function addSource([title, sourceUrl], film) {
      const url = urlKey(sourceUrl);
      if (!url || !title) return;
      const existing = sources.get(url);
      if (existing) {
        if (film)
          existing.films = [...new Set([...(existing.films || []), film])];
        return;
      }
      const row = {
        group: "research",
        data: {
          id: "exhibition-source-" + extra.length,
          title: exhibitionTitle(title),
          sourceUrl,
          film,
        },
      };
      sources.set(url, row);
      extra.push(row);
    }
    for (const collection of [
      window.HKFilmMaterialReferences,
      window.HKDiscussionMaterialReferences,
    ]) {
      for (const [film, refs] of Object.entries(collection || {}))
        for (const ref of refs) addSource(ref, film);
    }
    for (const ref of window.HKExhibitionMaterialReferences || [])
      addSource(ref);
    addSource([
      {
        zh: "香港地政總署 · 香港地圖服務底圖",
        en: "Hong Kong Lands Department · Hong Kong Map Service basemap",
      },
      "https://www.landsd.gov.hk/",
    ]);
    for (const [film, profile] of Object.entries(window.HKFilmProfiles || {})) {
      profile.tracks.forEach(([title, creator, zh, en, sourceUrl], index) => {
        extra.push({
          group: "music",
          data: {
            id: "film-music-" + film + "-" + index,
            film,
            title,
            creator,
            sourceUrl,
            description: { zh, en },
          },
        });
      });
    }
    const knownImages = new Set(
      rows.map((row) => row.image?.src?.replace(/^\/+/, "")),
    );
    for (const person of DATA.people) {
      for (const story of person.stories || []) {
        for (const source of story.sources || [])
          addSource([
            source.title || source.label || source.publisher,
            source.url,
          ]);
        const image = story.image;
        const path = image?.src?.replace(/^\/+/, "");
        if (!path || knownImages.has(path)) continue;
        knownImages.add(path);
        extra.push({
          group: "images",
          data: {
            id: "story-image-" + extra.length,
            title: image.alt || person.name,
            material_type: "portrait",
            source: { name: image.sourceName, url: image.sourcePage },
          },
          image,
        });
      }
    }
    const tokens = window.HKMemoryRoutes?.records();
    for (const token of [
      ...(tokens?.person || []),
      ...(tokens?.object || []),
    ]) {
      if (!token.image) continue;
      const path = token.image.replace(/^\/+/, "");
      if (knownImages.has(path) && !token.crop) continue;
      const original = rows.find(
        (row) => row.image?.src?.replace(/^\/+/, "") === path,
      );
      if (!original && !token.imageSource) continue;
      const source = token.imageSource
        ? {
            name: { zh: "漫遊劇照來源", en: "Memory tour still source" },
            url: token.imageSource,
          }
        : {
            name: sourceEntry(original),
            url:
              verifiedImages[original.data.id]?.[1] ||
              original.data.source?.url ||
              original.image?.source?.url,
          };

      extra.push({
        group: "images",
        data: {
          id: "walk-image-" + token.id,
          film: token.films[0],
          title: token.name,
          material_type: "still",
          source,
        },
        image: { src: token.image, alt: token.name, crop: token.crop },
      });
    }
    return extra;
  }
  function renderResults() {
    const active = filters.group;
    const keyword = norm(filters.q);
    const matches = [...rows, ...exhibitionMaterials()].filter((row) => {
      const d = row.data;
      return (
        (!active || groupOf(row) === active) &&
        (!filters.film ||
          relatedFilmsOf(row).some((item) => item.id === filters.film)) &&
        (!keyword ||
          norm(
            JSON.stringify([
              d.id,
              catalogueTitle(row, "zh"),
              catalogueTitle(row, "en"),
              d.title,
              d.description,
              d.type,
              d.creator,
              row.credit?.author,
              row.credit?.license,
              sourceOf(row, "zh"),
              sourceOf(row, "en"),
              dateOf(row),
              relatedFilmsOf(row).map((film) => [film.title, film.aliases]),
            ]),
          ).includes(keyword))
      );
    });
    matches.sort((a, b) => materialOrder.compare(a.data.id, b.data.id));
    catalogueMatches = [];
    for (const control of exportControls)
      control.disabled = matches.length === 0;
    hubCount.textContent = matches.length ? "" : text("empty");
    hubResults.replaceChildren();
    for (const [key, zh, en] of groups) {
      const entries = matches.filter((row) => groupOf(row) === key);
      if (!entries.length) continue;
      catalogueMatches.push(...entries);
      const list = node("section", undefined, "material-list");
      list.append(node("h4", lang === "zh" ? zh : en, "material-group-title"));
      hubResults.append(list);
      for (const row of entries) {
        const d = row.data,
          item = node("article", undefined, "material-entry"),
          summary = node("div", undefined, "material-row-head");
        const title = catalogueTitle(row),
          copy = node("span", undefined, "material-summary-copy");
        copy.append(node("strong", title));
        const relatedFilms = relatedFilmsOf(row).filter(
          (film) =>
            !title
              .toLocaleLowerCase()
              .includes(value(film.title).toLocaleLowerCase()),
        );
        if (relatedFilms.length) {
          const label = lang === "zh" ? "相關影片" : "Related films";
          copy.append(
            node(
              "small",
              label +
                " · " +
                relatedFilms
                  .map((film) => filmLabel(film, lang))
                  .join(lang === "zh" ? "、" : ", "),
              "material-film-context",
            ),
          );
        }
        const meta = [
          publicText(dateOf(row)),
          publicText(
            sourceOf(row) ||
              row.credit?.author ||
              (row.group === "music" ? d.creator : null),
          ),
        ]
          .filter(Boolean)
          .join(" · ");
        if (meta) copy.append(node("small", meta));
        const body = node("div", undefined, "material-detail");
        body.id = "material-details-" + d.id;
        const action = button("", () => {
          if (expandedMaterials.has(d.id)) expandedMaterials.delete(d.id);
          else expandedMaterials.add(d.id);
          updateDetails();
        });
        function updateDetails() {
          const open = expandedMaterials.has(d.id);
          body.hidden = !open;
          action.setAttribute("aria-expanded", String(open));
          action.textContent = open
            ? lang === "zh"
              ? "收起"
              : "Collapse"
            : lang === "zh"
              ? "展開"
              : "Expand";
          if (open && !body.childElementCount)
            renderMaterialDetail(body, row, () =>
              window.HKOpenArchivePlace?.("escalator"),
            );
        }
        action.setAttribute("aria-controls", body.id);
        updateDetails();
        summary.append(copy, action);
        item.append(summary, body);
        list.append(item);
      }
    }
  }
  function openArchive() {
    hubBack = stage === 9 ? hubBack : stage;
    go(9);
  }
  window.openArchive = openArchive;

  // Native dialog gives keyboard trapping, Escape dismissal and focus restoration.
  const dialog = node("dialog", undefined, "archive-dialog");
  dialog.id = "archive-record-dialog";
  dialog.setAttribute("aria-labelledby", "archive-record-title");
  document.body.append(dialog);
  dialog.addEventListener("close", () => {
    activeRecord = null;
    dialogReturn?.focus();
  });

  function dialogStart(title) {
    dialog.replaceChildren(
      button(text("close"), () => dialog.close(), "outline dialog-close"),
    );
    const h = node("h2", title);
    h.id = "archive-record-title";
    dialog.append(h);
  }
  function showDialog() {
    if (!dialog.open) {
      dialogReturn = document.activeElement;
      dialog.showModal();
    }
    dialog.querySelector("button").focus();
  }
  function openRecord(id) {
    const row = rows.find((row) => row.data.id === id);
    if (!row) return;
    activeRecord = id;
    const data = row.data;
    dialogStart(titleOf(row));
    renderMaterialDetail(dialog, row, () => {
      dialog.close();
      window.HKOpenArchivePlace?.("escalator");
    });
    showDialog();
  }
  window.HKOpenMaterialRecord = openRecord;
  function openPersonStory(person, story) {
    activeRecord = { person: person.id, story: story.id || story.slug };
    dialogStart(value(story.title));
    dialog.append(node("p", value(person.name)));
    for (const key of ["lead", "introduction", "summary"])
      if (story[key]) dialog.append(node("p", value(story[key])));
    for (const paragraph of pair(story.body)
      ? value(story.body).split(/\n\s*\n/)
      : story.body || [])
      dialog.append(node("p", value(paragraph)));
    if (story.note)
      dialog.append(node("p", value(story.note), "record-notice"));
    dialog.append(node("h3", text("storySource")));
    for (const source of story.sources || []) {
      dialog.append(
        link(
          value(source.title || source.label || source.publisher),
          source.url,
        ),
      );
      if (source.note) dialog.append(node("p", value(source.note)));
    }
    showDialog();
  }

  const baseRender = render;
  render = function () {
    baseRender();
    set("coverArchive", text("archive"));
    set("headerArchive", text("archive"));
    headerArchive.setAttribute("aria-label", text("archive"));
    headerArchive.title = text("archive");
    if (stage === 9) renderHub();
    if (dialog.open && typeof activeRecord === "string")
      openRecord(activeRecord);
    else if (dialog.open && activeRecord?.person) {
      const p = DATA.people.find((p) => p.id === activeRecord.person);
      const story = p?.stories.find(
        (s) => (s.id || s.slug) === activeRecord.story,
      );
      if (p && story) openPersonStory(p, story);
    }
  };
  const baseGo = go;
  go = function (next, returning = false) {
    if (next === 6 && shot < 0) {
      baseGo(next);
      return;
    }
    if (!returning && next !== stage) {
      if (next === 0) historyStack.length = 0;
      else historyStack.push(stage);
    }
    baseGo(next);
    if (next === 9) {
      hub.scrollTop = 0;
      const heading = hub.querySelector("h2");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  };
  el("globalBack").onclick = () =>
    go(historyStack.pop() ?? (stage === 9 ? hubBack : 0), true);
  render();
})();
