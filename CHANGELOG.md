# Changelog

Barcha muhim o'zgarishlar shu faylda. Format: [Keep a Changelog](https://keepachangelog.com/),
versiya semver bo'yicha.

## [Unreleased]

### Added

- **Coverage ratcheti: `scripts/coverage-ratchet.mjs` + `npm run coverage:check` / `coverage:sync`.**
  `vitest.config.ts`dagi bo'sag'alarning (statements 65, branches 55, functions 44, lines 65)
  yonish nuqsoni bor: ular pasayishdan asraydi, siljishdan yo'q. O'lchangan haqiqat (v8, to'liq
  suite — 136 fayl / 2139 test): **statements 77.9 / branches 74.4 / functions 75.8 / lines 77.9**.
  Ya'ni functions bo'sag'asi bugungi holatdan 31 punkt pastda — uni pasaytirsa ham, o'stirsa ham
  hech kim sezmays. Ratchet buni yo'nalishli qiladi: yozilgandan **0.5 punktdan ko'p pastga tushsa
  xato**, yuqorisi o'tadi va qayta yozishga chaqiruvchi note chiqadi. Dastlabki versiya ikkala
  tomonga tenglik talab qilib, birinchi kunda o'zini buzdi: yozuv Windows'da o'lchangan, Linux CI jobi
  esa platformaga bog'liq skip'lar tufayli bir necha punkt farq qildi (run #205). Shuning uchun
  `json-summary` reporteri qo'shildi va CI coverage jobiga `coverage:check` qadami ulandi.
- **`executionStats().slowest`** — eng sekin 5 tool p95 bo'yicha, `samples` va `calls` bilan.
  `byTool` 771 qatorli jadval va "nima sekin" degan savolga javob uchun uni chaqiruvchi tomonda
  saralash kerak edi.
- **`scripts/ci-step.mjs` — qadam yiqilganda nomini annotatsiyaga yozadi.** Ikki run ~3 daqiqada
  qizil bo'ldi, annotatsiyalarda esa "qaysi qadam" yo'q edi: Actions logini o'qish uchun turgan
  sessiya kerak, check-run annotatsiyasi uchun kerak emas. Endi qadam `::error title=<step>::qadam
yiqildi (exit N / signal X)` chiqaradi — keyingi qizil run o'zini aytadi. Ikkala yo'l tekshirildi:
  muvaffaqiyatda exit 0, qasddan yiqitilganda exit 3 + annotatsiya.
- **`docs/SUPPORT.md` — o'lchangan Node × addon matritsasi.** Windows x64, Node 24.21 va 22.13.1
  (CI'dagi quyi chegara) da har bir majburiy bo'lmagan addon alohida jarayonda sinondi:
  `better-sqlite3` — 24'da OK, 22.13.1'da `require` OK lekin **birinchi so'rovda exit 3221225477
  (0xC0000005)**; `node:sqlite` FTS5 — 24'da bor, 22.13.1'da **`no such module: fts5`**;
  `sharp` (93 bayt PNG), `@napi-rs/canvas` (116 bayt), `tesseract.js`, Playwright — **ikkala Node'da
  ham ishlaydi**. Shu o'lchov tufayli boshqa addonlar uchun probe YOZILMADI: muammo ko'rsatilmagan
  narsaga davo yozish edi.
- **Diagnostika endi drayver tanlovini aytadi.** `pro_admin_diagnostics` va `pro_health_check`
  javobiga `sqlite: {driver, fts5}` qo'shildi — server qaysi yo'lga tushgani foydalanuvchi so'rovsiz
  ko'rinishi kerak. Shu yerda yana bir drift tuzatildi: `health_check` `configuredConcurrency`da
  32/8/32/4 deb yozardi, kodning haqiqiy defaultlari esa 64/16/64/8 (`execution-engine.ts`,
  `network-gate.ts`da o'qildi) — sog'lik hisoboti kod bilan kelishmasligi hisobotsizidan yomonroq.
- **`scripts/vitest-summary.d.mts`** — test darvoza qarorini qaytaruvchi modul endi tiplangan; bu
  `operator-policy-regressions.test.ts`dagi bitta untyped-import qarzini ham olib tashladi
  (type-debt 91/30 → **90/29**).
- **GTFS toifasi — 10 ta tool.** `pro_gtfs_load`, `pro_gtfs_feeds`, `pro_gtfs_stops`,
  `pro_gtfs_validate`, `pro_gtfs_routes`, `pro_gtfs_trip`, `pro_gtfs_service_dates`,
  `pro_gtfs_arrivals`, `pro_gtfs_journey`, `pro_gtfs_shapes`. Feed bir marta SQLite'ga o'qiladi, keyingi
  savollar shu bazadan javob oladi (GTFS'da jadval yo'q — u beshta jadvalning join'i). O'lchangan:
  Entur Norvegiya fayli 13 623 064 bayt → 9 196 beka, 236 yo'l, 5 760 reys, 98 584 `stop_times`,
  953 314 shape nuqtasi, 18 ogohlantirish; yuklash 22–27 s, hajmi 218 MB. `frequencies.txt` ochiladi
  (08:00–09:00, 600 s → 7 qatnov), `transfers.txt` `transfer_type: 3` bo'lgan ko'chish rad etiladi,
  25:10 kabi yarim tundan keyingi vaqtlar absolyut daqiqaga aylantiriladi. Registr: 761/46 → 771/47.
- **`core/shutdown.ts` — bitta "tugatish" ta'rifi.** Avval server faqat brauzerlarni yopardi; endi
  brauzer + HTTP pool bitta joyda, hech qachon otmaydi, `scripts/{measure-latency,search-bench}.mts`,
  `blockprobe.mjs`, `loadtest.mjs` chaqiradi va `verify:static` endi yangi skript tarmoqqa chiqib,
  runtime'ni yopmasa qizil bo'ladi (guard qizil chiqarishi tekshirildi).
- **`core/sqlite-driver.ts`** — majburiy bo'lmagan drayverni yuklashning to'rt joyi bitta yerga jamlandi.
- **`jsonBlock` size-guard va `scripts/typecheck-ratchet.mjs`.** Biri — 30 KB'dan oshgan javobni JSON
  bo'lib qoladigan qilib siqadi, ikkinchisi tests+scripts'te typecheck qiladi va o'lchangan son
  (91 xato / 30 fayl) bilan yozilgan sonning tengligini talab qiladi.
- **`docs/DISTRIBUTION.md`, `server.json`, `mcpName`.** Qayerga joylash topilishni oshiradi — har
  qatorda manbasi yozilgan; registry'da hozircha yo'qiz (`servers: []`).

### Fixed

- **CI'dagi ~3 daqiqalik qizillikning sababi — ishlab chiqarish auditiga tushgan yangi zarbalar.**
  `npm audit --omit=dev --audit-level=high` 9 advisory qaytardi: **`ws` ≤ 8.23.0 (high, bevosita
  bog'liqligimiz — avtomatik pong javoblari orqali xotira tugatish DoS)**, `cross-spawn` (critical),
  `hono` (moderate, MCP SDK orqali), `semver` (moderate) va cheerio zanjiri. `package.json`'dagi
  `ws: ^8.18.0` oralig'i tuzatilgan versiyani allaqachon ruxsat etgandi, shuning uchun
  **manifest o'zgarmadi — faqat lockfile yangilandi**: ws 8.22.0 → **8.23.4**, hono 4.13.13 →
  **4.13.27**, semver 7.8.5 → **7.8.6**, cross-spawn → **7.1.2**, cheerio → 1.2.0. `--force`
  ishlatilmadi (u major sakrash kiritar edi); qolgan **4 moderate** (cheerio → css-select →
  css-what) `--audit-level=high` darvozasidan pastda qoldi va yashirilmadi.
  Tekshirildi: `npm audit --omit=dev --audit-level=high` exit 0, va to'liq `npm run check` yangi
  versiyalar bilan yashil (136 fayl / 2139 test; cheerio ishlatadigan ekstraksiya testlari shu
  jamoa ichida).
- **Test darvozasi "hammasi o'tdi, lekin jarayon yiqildi" holatini qizil deb yopib qo'yardi.**
  Node 22/24'da vitest ba'zan **barcha fayllar va testlar tugagach** worker teardown aborti bilan
  nomuto'g'ri exit qaytaradi; `run-tests.mjs` 3 marta qayta urinishga majburlab, oxirida
  `TEST_RUN_INCONCLUSIVE` bilan chiqardi — noyabr ketma-ketligidagi qolgan qizil joblar aynan shu
  (annotatsiyalarda `only N of M` qatori yo'q, ya'ni hech narsa tushib qolmagan). Endi
  `teardownFaultVerdict` faqat **uch shart birga kelganda** yashil deydi: `failures` bo'sh (bu
  tugallanlik tekshiruvlarini ham o'z ichiga oladi), chiqishda ma'lum abort imzosi bor, va vitest
  yakuniy xulosani chiqargan. Holat nomlanadi (`TEST_RUN_PASS_WITH_TEARDOWN_FAULT`) va CI'ga
  `::warning::` tushadi — yashirin emas. 6 ta test ikkala yo'nalishni qo'yadi: truncated run hamon
  qizil, imzasiz exit hamon qizil. Yolda topilgan xato: `run-tests.mjs` funksiyani chaqirar, lekin
  modildan faqat `evaluateSummary`ni import qilgandi — `node --check` buni ushlamas, lekin darvoza
  tushunarsiz holatda ReferenceError bilan yonardi.
- **`tests/browser-use-session.test.ts` ning budgeti o'z izohidagi raqamdan past edi (180 000 ms).**
  Izoh "to'liq parallel run'da ~184 s" deb yozgan — budget kuzatilgan eng sekin holdan pastga
  qo'yilgandi. CI o'lchovlari: macOS **126 335 ms**, Windows **197 074 ms** (Linux yashil) — aynan
  shu uch qizil jobning sababi edi (`- 1 test file(s) failed`, ammo yiqilgan test nomi annotatsiyada
  yo'q edi, chunki qidiruv `×` qatorini faqat bitta bo'shliq bilan kutardi, vitest ichki test
  nomlarini 3-6 bo'shliq bilan chiqaradi). Budget **420 000 ms** ga ko'tarildi (eng sekin kuzatilgan
  holdan ancha yuqori, baribir chegarali) va annotatsiya qidiruvi kengaytirildi. Lokal qayta
  tekshirildi: 15/15 yashil.
- **E'lonlanmagan skip'lar CI'ni qizil qilayotgan edi (macOS/Windows joblari).** Qolgan uch muvaffaqiyatsiz
  jobning annotatsiyasi `TEST_RUN_FAIL` edi, ammo `only N of M` yoki `×` qatori yo'q — demak fayllar
  yo'qolmagan, testlar yiqilmagan. Sabab: tarmoqqa bog'liq bloklar `describe.skipIf` bilan skip qilsa-da
  `ENV_SKIP` e'lonini chiqarmaydi, runner esa e'lonlanmagan skipni ataylab xato deb hisoblaydi.
  Tuzatilgan joylar: `opendata-socrata` (portal probe `LIVE SKIPPED` matnini yozar edi, runner boshqa
  qatorni qidiradi), `provider-failures` (ikkita gate + to'rtta in-test skip), `tls-probe` (ikki
  `context.skip()`), `evidence` (host yetib barmasa va host bu safar bloklamasa), `live-gate` (OpenSSL
  bo'lmasa). `skipIfUnreachable` endi to'rtinchi argument sifatida fayl nomini oladi va haqiqatan skip
  bo'lgandagina `ENV_SKIP` chiqaradi.
- **Shu sinfni yopuvchi lint: `tests/skip-declarations.test.ts`.** `skipIf` / `ctx.skip` /
  `context.skip` ishlata oladigan har bir fayl e'lon yordamchisini import qilishi shart. Lintning o'zi
  ham tekshirildi: vaqtincha qo'shilgan `describe.skipIf` fayli `expected [ 'tests/zz-lint-probe.test.ts' ]
to deeply equal []` bilan yiqildi, so'ng u fayl chiqarib tashlandi.
- **CI'da yiqilgan qadam endi o'zini aytadi.** `Unit tests` qadami verdict satrlarini qidiruv ro'yxati
  bo'yicha ajratardi va uch marta bo'sh qaytdi. Endi verdict satridan oxirigacha (20 qator), agar verdict
  umuman bo'lmasa logning 12 qatori `(no verdict)` bilan annotatsiya qilinadi. Ikkala yo'l lokal
  tekshirildi: bitta fayl bilan ishga tushirilganda to'liq bullet ro'yxati chiqdi.
  - Keyingi run yana yonib qoldi va sabab tushunarli: qidiruv `^TEST_RUN_FAIL` deb bog'langan edi,
    vitest esa ANSI bilan `\033[31mTEST_RUN_FAIL\033[39m` chiqaradi — anchor hech qachon
    moslashmagan. Xuddi shu xato bir necha soat oldin "fayllarni nomlash"da ham bo'lgan edi, demak
    bu sinfni butun log bo'yicha bir marta hal qilish kerak: avval ANSI o'chiriladi
    (`ESC=$(printf '\033')` — BSD `sed` `\x1b`ni tushunmaydi, macOS runnerlari shu sababli
    sinadi), keyin qidiriladi. Ikkala holat (ANSI'li logda verdict chiqishi, verdict bo'lmasa
    `(no verdict)` qatorlari) lokal tekshirildi.
- **CI qizilligining haqiqiy sababi topildi: Node 22.13.1'da `better-sqlite3` birinchi SO'ROVDA
  segfault qiladi.** 9-noyabrdan beri har yugurishda 6 ta test fayli yo'qolardi (`126 of 132`,
  `2003 of 2115`) — Linux, Windows va macOS'da bir xil sonlar, Node 24 joblari esa yashil. Lokalda
  Node **v22.13.1** olib kelib tekshirildi: `require('better-sqlite3')` → "REQUIRE OK", lekin
  `new D(':memory:').prepare('select 1').get()` → **exit 139 (SIGSEGV)**. `try/catch` buni ushlay
  olmaydi, shuning uchun endi drayver **bola jarayonda sinovdan o'tkaziladi** (jadval ochish + qator
  o'qish + yozish), sinov yutilsa `node:sqlite` bir xil konstruktor shakli bilan ishlatiladi
  (`NodeSqliteCompat`): `readonly → readOnly`, `fileMustExist` JS'da tekshiriladi, tashqi kalitlar
  better-sqlite3'dagidek `pragma foreign_keys = ON` gacha yopiq, booleanlar 1/0, `undefined` → null,
  `@named` parametrlar oddiy obyekt bilan. Lokal natija: Node 22.13.1'da fayllar yo'qolmaydi (avval
  6 tasi butunlay yo'q edi).
  - Bitta cheklov halol yozildi: Node 22.13.1'ning `node:sqlite`'i SQLite 3.47.2 **FTS5'siz**
    (`no such module: fts5`). Shuning uchun `sqliteFts5Support()` qo'shildi, `openIndex()` bu
    imkoniyat yo'qda vositani aytdi, test bloki esa `ENV_SKIP` bilan e'lon qildi — xato emas, lekin
    jim ham emas. Node 24/better-sqlite3'da FTS5 bor (tekshirildi), normal holatda skip bo'lmaydi.
  - Sinovda yana bir o'lchangan tuzatish: `create virtual table t(a) using fts5(a)` SQLite'da ham
    sintaksis xatosi — to'g'ri shakl `create virtual table t using fts5(a)`. Birinchi versiya
    imkoniyatni hamma joyda "yo'q" deb ko'rsatar edi.
  - Qolgan bitta fayl ham shu xatodan edi: `smart-system-quality.test.ts` own `beforeAll`'ida
    `await import('better-sqlite3')` qilar edi — ya'ni testning o'zi segfault qilib, 49 testning
    hammasi bilan yo'qolardi (Node 22.13.1'da 2/2 urinishda tasdiqlandi). Endi u ham drayver
    qatlamidan o'tadi va gate ham shu qatlam so'roviga qarab skip e'lon qiladi. Natija:
    Node 22.13.1'da fayl 49/49 o'tdi.
- **Tool'larning ko'rsatiladigan ismi yo'q edi: 0/771 → 771/771.** MCP `annotations.title`ni mijoz
  odamga ko'rsatadi; bu registrdagi barcha tool machine nomini (`pro_fetch_css_select`) olar edi.
  Endi title mavjud tavsifning birinchi bandidan kesiladi (hech narsa ixtiro qilinmaydi — tavsifni
  kimdir ko'rib chiqqan bo'lsa, title ham shu dalilga suyansadi). Ikki jihat o'lchov bilan tuzatildi:
  to'rtta storage tooli `google_drive: List Drive files` bilan boshlangani uchun birinchi band
  `Google_drive` berardi — endi underscore'siz band tanlanadi; va provesi `fileURLToPath` o'rniga
  `URL.pathname` ishlatgani uchun (repoda allaqachon hujjatlashtirilgan ASCII bo'lmagan yo'l xatosi)
  Node 24'da ham drayverni "buzilgan" deb e'lon qilardi.
- **Red-team hisoboti (2026-11-26, `arena/9cc02642-profetch`) bo'yicha to'qqiz tuzatish.** Har biri
  reproduksiya bilan tekshirildi; hisobotda "tasdiqlanmagan" deyilgan joylar shunday yozildi.
  - **D-1/D-2 — WebSocket.** `websocket_listen` guardga `URL.host`dan yig'ilgan manzilni berardi,
    `parsed.host` esa userinfo'ni tashlab qo'yadi: `ws://foydalanuvchi:parol@host/` guard'dan
    "kredentialsiz" o'tib, parol tool natijasida ochiq chiqardi. Endi asl `ws://` manzili guardga
    beriladi (userinfo har qanday sxemada rad etiladi) va socket guard tasdiqlagan IP'ga **pin**
    qilinadi (`pinnedLookup`) — uchinchi DNS javobi umuman so'ralmas ekan, rebinding oynasi qolmaydi.
    O'lchangan: `pin-probe.invalid.test` (DNS'da yo'q) nomi bilan `ws` 8.22.0 ulanib xabar oladi;
    `lookup` berilmasa — ENOTFOUND. Test: `websocket-pinning.test.ts` (8 ta).
  - **D-4 — `anyOf` branch'i yarim talab qilinardi.** Branch ichidagi `required` `.some()` bilan
    tekshirilardi, JSON-Schema esa `.every()` deydi: `pro_repo_audit({owner:'x'})` o'tib ketardi.
    O'lchangan: 771 tool, 120 tasida `anyOf`, **5 tasida bir nechta kalitli branch** (`pro_repo_audit`,
    `pro_color_contrast`, `pro_pdf_watermark`, `pro_pdf_remove_pages`, `pro_pdf_reorder`). Xato xabar
    endi guruhi ko'rsatadi: `(owner va repo)`. Test: 7 ta.
  - **D-12 — TLS rad etilishi "tarmoq xatosi" deb tanilmasdi.** `tests/helpers/liveGate.ts`da birorta
    TLS imzosi yo'q edi, shuning uchun TLS-interceptsiyada `hostReachable('https://github.com/')`
    **true** qaytib, test skip o'rniga qizil bo'lardi. Jonli o'lchov (shu mashinada): lokal
    self-signed HTTPS serverga qarshi `hostReachable` endi `false`; yordamchi `cause` zanjirini
    uch qatlamga o'qiydi. Qo'shimcha topilma: `UND_ERR_CONNECT_TIMEOUT` ("Connect Timeout Error")
    umuman tanilmas edi — endi taniladi. Test: `live-gate.test.ts` 10 ta (bittasi haqiqiy TLS rad
    etishini lokal sertifikat bilan tekshiradi).
  - **D-3 — navbat byudjetsiz kutardi.** `executeTool` deadline'ni chaqiruv kelganda olardi, lekin
    semaphore uni tekshirmasdi: permit kelgachgina "vaqt tugdi" deyilardi. Hisobot o'lchovi: 1000 ms
    byudjet ~2382 ms da javob bergan. Endi `acquire(deadline)` navbatdanoq rad etadi (o'lchangan
    javob: **1009 ms**), navbat chuqurligi cheklangan (`PRO_FETCH_MAX_QUEUE`, default 512 →
    `OVERLOADED`), `executionStats()` `queued`/`queueByCategory`ni ko'rsatadi va navbatda rad etilgan
    chaqiruv **retryable: true** (handler umuman boshlanmagan — yozuv takrorlanmaydi). Test:
    `queue-deadline.test.ts` 4 ta.
  - **D-5 — `batch_schedule` idi `sched:` + `Date.now()`.** Bir millisekunddagi ikki chaqiruv bitta id
    oladi, ikkinchisi birinchi holatini ustiga yozadi. Endi seq + 4 tasodifiy hex; reja faqat shu
    jarayonda yashashi natija matnida aytiladi va tayma unref qilinadi.
  - **D-6 — `tag_create` xabarini hech kim bera olmas edi.** Handler `-m` uchun `message`ni o'qiydi,
    sxema uni e'lon qilmagani uchun default-deny politsiyasi rad etardi va teg jimgina tayyor xabar
    bilan yaratilardi. `message` sxemaga qo'shildi (`stash_push`da allaqachon bor edi — shuning uchun
    ko'rinmasdi).
  - **D-7 — `browser_type` matn argumenti e'lon qilinmagan edi.** Bundan yomoni: handler `input.text`ni
    o'qiydi, fayl sxemasida esa faqat `url` va `selector` bor — `additionalProperties: false` bilan
    chaqiruvchi matnni hech qanday nomda bera olmas, `fill('')` bo'sh maydon qo'yib "Matn kiritildi"
    deb qaytardi. Endi `text`/`value`/`timeout_ms`/`session_id` e'lon qilingan, matn umuman berilmasa
    **xato** qaytadi (`typeText()`), `timeout_ms` `fill()`ga yetkaziladi.
  - **D-9 — keshda faqat yozuv soni cheklangan edi.** `maxEntries=5000` kalitlarni sanaydi, qiymatlar
    esa javob jismi: 5000 × qancha chiqsa. Endi ikkinchi shift bor — bitta yozuv 4 000 000 belgidan
    oshsa keshlanmaydi (eski yozuv saqlanadi, o'chirilmaydi), jami 64 000 000 belgidan oshsa
    eski-avval chiqariladi, `cache.stats()` `chars`ni qaytaradi, `pro_fetch_cache_tune` `max_chars`ni
    qabul qiladi. Bu ikki raqam tanlangan, o'lchanmagan — `stats` ko'rsatguncha shunday deyiladi.
  - **D-11 — typecheck ratcheti bola jarayon chiqish kodiga qaramasdi.** `npx` topilmasa yoki `tsc`
    o'zi yiqilsa stdout bo'sh bo'ladi → "0 xato" → yozilgan son ham 0 bo'lsa darvoza jimgina yashil
    bo'lardi. Endi `run.error`, `status === null`, kutilmagan status va "exit 2, lekin hisoblanadigan
    qator yo'q" holatlari o'lchovni rad etadi.
  - **D-8 (hujjatlashtirildi, tuzatilmadi):** `withNetworkConcurrency` permitni **header** kelganda
    qaytaradi — tana oqib turganda slot bo'sh. Bu tanlov kod yoniga yozildi: permitni tana tugaguncha
    ushlab turish yo `Response` obyektini almashtirishni (`url`/`redirected`/`type` yo'qoladi) yo
    undici interceptorini talab qiladi, sekin mijozga slotni ushlab turishga ruxsat berish esa limit
    emas, DoS. Per-stream hajm chegarasi boshqa joyda: `downloadToFile` 512 MB, `stream_fetch`
    `maxBytes`. Bu yozuv dastlab "`format.ts` 30 000 belgi"ni ham qo'shgan edi — o'lchash uni rad etdi:
    ceiling `jsonBlock`ga qo'llanadi, `result()` yo'lida esa bitta `pro_fetch_readability_extract`
    javobi **59 008 belgi** bo'ldi (2026-11-28). Matn javoblariga yagona chegara — alohida o'lchov va
    belgi talab qiladigan o'zgarish, shuning uchun bu yerda qilinmagan deb yozildi.
- **Brauzer paketi sxemalari kodga mos keltirildi.** Kategoriya lug'ati 42 ta `pro_browser_*` sxemasiga
  tarmoq o'qimaydigan kalitlarni (masalan `url`) ulab berardi; aksincha, o'qilgan kalitlar hech joyda
  e'lon qilinmagan: `browser_wait` `input.state`ni, `browser_extract_after_action` `input.attribute`ni,
  `browser_open` `input.user_agent`ni o'qiydi — `additionalProperties: false` bilan bu "kutilayotgan
  holatni ayta olmaysiz", "href o'qiy olmaysiz", "user-agent o'zgartira olmaysiz" degani edi. Endi
  `BROWSER_TOOL_CONTRACTS` 15 ta toolga o'z shoxi o'qiydigan kalitlarini beradi. Uchinchi yillik
  `required = []` qoidasi ham olib tashlandi: u to'qqiz toolning o'z e'lonini o'chirib tashlardi
  (o'lchangan: `pro_browser_browser_press_key` faylda `['key']`, publik sxemada `[]`), natijada
  kalitsiz chaqiruv "argument kerak" emas, "Brauzer sessiyasi yo'q" deb javob berardi. Test:
  `browser-schema.test.ts` 6 ta. `source-resolver.ts`da `runBrowserAction` preamble'i endi
  `switch`gacha o'qiladi: `const selector = string(input, 'selector')` switch'dan oldin turadi,
  hisoblovchi esa uni ko'rmay `pro_browser_browser_hover: selector`ni "o'lik xususiyat" deb
  ko'rsatar edi (yolg'on positive). `schema-narrowing.test.ts`dagi eski kutish ham tuzatildi — u
  `browser_screenshot`da `max_chars` bo'lishini talab qilardi, bu o'lik xususiyatni qo'rib qo'yish edi
  (screenshot fayl yo'lini qaytaradi; `runBrowserTool`da `max_chars` faqat `extract_after_action`
  branch'ida o'qiladi — `browser-tools.ts:438`).
- **O'lik xususiyatlar hisoblagichi o'zi adashayotgan edi: 22 → 7 → 0.** `readsProperty()` izsiz
  qidiradi (`format` so'zini matnning istalgan joyida ko'rsa "o'qilgan" deydi) va har bir tool fayli
  `../../core/format.js`ni import qiladi, ustiga izohda "`format.md` pass it from tool" deb yozilgan —
  demak `format` hech qachon qisqartirila olmas edi, handler uni o'qisin yoki o'qimasin. Tekshirildi:
  `src/tools/extract` va `core/source-from.ts`da `input.format`/`p.format`/`'format'` uchraydi
  umuman. Endi izohlar (`//`, `/* */`), `import` qatorlari va modul yo'llari chiqarib tashlanib
  qidiriladi; so'ralgan kalitlar (`string(input, 'format')`) o'rnida qoladi. O'lchangan ta'sir:
  `npm run audit:schema`da butun registr bo'yicha **53 ta** e'lon yo'qoldi (`format` 25, `owner` 12,
  `schema` 12, `pages`/`data`/`query`/`results` bittadan) va `with_dead_properties` **0** ga tushdi
  (avval: hisobot 22, bu o'zgarishdan keyin 7). Har bir o'chirish xavfsizligi alohida tekshirildi:
  53 tasining birortasida ham aniq o'qish (`input.X`, `p.X`, `'X'`) topilmadi, va to'liq suite
  (132 fayl / 2114 test) shu sxemalar bilan yashil — ya'ni hech bir chaqiruv endi rad etilmaydi.
- **`closeRuntime` sekinligi: socketlarda emas, brauzer yopilishida ekan.** Ketma-ket uch xato bitta
  o'lchov bilan tuzatildi. (1) Chegara avval 6 000 ms edi — bu mashinadagi 3-4 sga qarab yozilgan, CI'da
  esa bir xil commit **8 337 ms** va **14 708 ms** oldi. (2) Hisobot fazalarga bo'lindi
  (`timings.browsersMs` / `dispatchersMs`) va keyingi CI yugurishi javobni berdi: **25 390 ms —
  brauzer yo'ri 25 389 ms, HTTP pool 1 ms**. Ya'ni socket qismi allaqachon tuzatilgan, sekinlik
  `browser.close()` Playwrightning 30 soniyalik standart kutishida o'tirganidan. (3) Playwright API'sida
  `close({ timeout })` yo'q (`{ reason }` qabul qiladi) — shuning uchun muddat so'ralmay, **poyga**
  qilinadi: `closeBrowserWithin()` 5 000 ms (`PRO_FETCH_BROWSER_CLOSE_MS`) beradi, javob bermasa
  `stuck` deb sanaladi, `closeRuntime` hisobotiga yoziladi va note qo'shiladi; yutilgan `close()`
  keyinroq chetdan yiqilmasligi uchun uning rad etilishi ham yutiladi. Shundan keyin chegara 10 000 ms'ga
  tushirildi — u ham asl 33 296 ms'ni, ham 25 389 ms'ni ushlaydi (kengaytirib bo'lmaydigan chegara
  chegar emas). Muhitga bog'liq bo'lmagan ikkita da'vo qo'shildi: `dispatchersMs < 2 000` va ikkinchi
  chaqiruv < 4 000 ms; `closeBrowserWithin`ning o'zi esa javob bermaydigan soxta brauzer bilan sinovdan
  o'tkazildi (308 msda `false`, javob berganda `true`).
- **Yugurtiruvchi "qaysi fayllar tugamadi"ni ANSI kodlari tufayli yozmas edi.** Birinchi versiya
  fayl yo'lini chiqishda uchragan-uchramaganiga qaradi — bu ham CI'da 132 nomning o'rniga bo'sh
  ro'yxat berdi (haloq worker o'lishini yozgan stderr faylni ham tilga olgani uchun), ham teskarisi.
  Endi ANSI o'chiriladi va faqat fayl natija qatori (`✓ tests/x.test.ts (18 tests)`) sanaladi.
  Majburiy sinov: bitta fayl bilan ishga tushirilganda "131 fayl hech narsa hisobot qilmadi" + nomlar.
- **Node 24 aborti: `better-sqlite3` 11.10.0 → 13.2.0.** Drayver 11'da prepared statement chirandiga
  tushganda `RemoveEnvironmentCleanupHook: Assertion (env) != nullptr` bilan jarayon o'lar edi
  (upstream WiseLibs/better-sqlite3#1515). O'lchangan: tirik feed'ni yuklash 6 martadan 6 tasida
  uzildi, har safar boshqa qatorda; bitta uzoq yashovchi statement bilan 6/6 toza. Ustiga so'rovlar
  ombori qo'shildi. Keyin CI'da yana noma'lum sabab bilan drayver topilmadi — endi `createRequire`
  va dinamik import ikkalasi sinoladi, `ci.yml` esa yetishmasa lock'dagi versiyani ochiq o'rnatadi.
- **`error.code` string bo'lmasligi mumkin edi.** `pro_fetch_download_file` GitHub release'ida
  `AbortError` + `code = 20` qaytadi; outputSchema `string` talab qilgani uchun mijoz "xato" o'rniga
  `Structured content does not match the tool's output schema` ko'rardi. `errorCodeOf()` sonni nom bilan
  almashtiradi ("20" hech narsa demaydi), envelope va metadata bitta ifodadan yoziladi.
- **Katta javob kesilganda JSON buzilardi.** `renderJsonBlock` 30 000 belgida matnni tilib
  `...qisqartirildi` qo'shardi — hech kim parse qila olmas edi. Endi eng katta massiv siqiladi,
  hisoblar (`matched`, `total`) saqlanadi va nimasi tushirib qoldirilgani yoziladi.
- **Radius so'rovi jadvalning birinchi 5000 bekisini skanerlardi.** Norvegiya feed'da Osloga yaqin
  bekalari o'sha 5000 ichiga tushmas, javob "hech narsa yo'q" bo'lardi. Endi chegara doirasi SQL'da,
  indeks bilan; `matched`/`scanned`/`box` javobda ko'rsatiladi.
- **`closeRuntime` 33 soniya kutardi.** `agent.close()` keep-alive socketining o'z taymautiga qadar
  kutashtiradi — Windows CI'da o'lchangan 33 296 ms. Endi 500 ms grace, so'ng `destroy()`.
- **ENV_SKIP e'lon qilinib, skip qilinmay qolgan bloklar.** `crawl-queue` (5 blok) va `local-index`
  (1 blok) drayver yo'qda ham ishlab, qizil natija berardi; gtfs suite'larida gate umuman yo'q edi.
- **Eski raqamli izohlar:** `publish.yml`da "1980 test", `ci.yml`da "prebuilt binarlar ubuntu va
  Windows uchun mavjud" (o'lchangan: Windows runner'da drayver yo'q edi), README'da yashil
  "passing" badge (CI qizil turganida) va diagrammadagi "default profile" — kod defaulti `standard`,
  tavsiya etilgani `smart`.

### Changed

- **Matn javoblariga xavfsizlik chopari qo'shildi: `MAX_TEXT_CHARS` = 120 000 belgi.** O'lchangan
  asos: `jsonBlock` 30 000 belgida siqilardi, `result()` yo'li umuman chegaralanmagan edi — lokal
  kiritmalar bilan sakkizta convert chaqiruvi **39 389 … 300 002 belgi** qaytardi va hech qaysiida
  "bu butun hujjatmi yoki parchami" deyiluvchi belgi yo'q edi. Endi chegara qo'llansa, javob oxiriga
  `[CEHRA: to'liq javob N belgi edi, M belgisi qaytarildi …]` qatori qo'shiladi (yashirin kesish — bu
  omborda bir necha marta tuzatilgan sinfning o'zi). Qator **chegara**, maqsad emas: 120 000 belgi
  ≈ 30 000 token; `PRO_FETCH_MAX_TEXT_CHARS` ko'tariladi, pastgi chegara 5 000 belgi (himoya uchun).
  Yangilanishdan keyin to'liq suite **137/137 fayl** yashil — demak birorta test 120 ming belgidan
  katta javobga tayanmaydi; 5 ta yangi test kesishni, belgini, hisob raqamlarini va muhit
  o'zgaruvchisini tekshiradi.

- **`executionStats().byTool` endi `p50Ms` / `p95Ms` / `p99Ms` / `samples` ham qaytaradi.** Avval
  faqat o'rtacha va maximum bor edi: 40 ms'lik 9 chaqiruv bilan 90 s'lik 1 chaqiruv o'rtasida o'rtacha
  ~9 s chiqadi — bu ne oddiy, ne patalogik tajriba. Percentile'lar oxirgi 200 chaqiruv oynasi
  bo'yicha (nearest-rank) va `samples` soni bilan birga beriladi: 1 namunalik p95 — raqam emas. Oyna
  cheklangan, chunki 771 tool uchun cheklanmagan massiv uzoq yashovchi serverning o'z muammosi
  bo'lardi. `pro_admin_usage_stats` va `pro_health_check` yangi maydonlarni o'zgartirishsiz ko'rsatadi.
  Test: `latency-stats.test.ts` (4 ta) — tartib (`p50 ≤ p95 ≤ p99 ≤ max`), quyidan pas bo'lmasligi va
  240 chaqiruvdan keyin `samples ≤ 200`.
- README birinchi ekranidan bitta va'da va bitta haqiqiy input→output namunasi boshlanadi
  (`pro_repo_audit`: 15 ichki chaqiruv, hammasi ok, 10,4 s, 5,2 KB — 2026-11-22 o'lchangan);
  "771 tool" esa ikkinchi o'rinda.
- **O'lik xususiyatlar soni kamaydi: 22 tool → 7 tool.** `npm run audit:schema` o'lchovi (shu o'zgarishdan
  keyin): `extract` 5 tool/5 xususiyat, `archive` 1 tool/3 xususiyat, `crawl` 1 tool/1 xususiyat,
  `browser` 0. Hisobotdagi 22 soni asosan browser paketiga tegishli edi va u shu sababli tuzatildi.
- **MCP Registry nashri darvozaga qo'shildi.** `scripts/mcp-registry-metadata.mjs` (sof modul) +
  `scripts/verify-mcp-registry.mjs` (CLI) endi `package.json`/`server.json`/npm'dagi nusxani bir-biri
  bilan solishtiradi; `npm run check` buni tarmoqsiz tekshiradi, `publish.yml`ning yangi `registry` jobi
  esa `--published` bilan nashrdan keyin qayta tekshirib, `mcp-publisher` (pin: v1.8.16, cosign bilan
  tasdiqlangan) orqali yuboradi va ro'yxatdan qaytarib o'qiydi. Sabab: nashr qilingan 1.2.0'da
  "761 tool" yozilgan, registr esa 771 ni hisoblaydi — bunday farqni release jobidan keyin emas,
  oldidan bilish kerak.

### Changed

- **`publish.yml` avval OIDC'ni sinaydi, token — faqat zaxira.** Oldin qadam `NPM_TOKEN` secret yo'qligiga
  qarab tanlanardi: secret turgan ekan, token yo'li tanlanib, provenance hech qachon sinovdan o'tmasdi. Endi
  birinchi urinish `npm publish --provenance` (token umuman ko'rinmaydi), npm rad etsagina granular token
  bilan ikkinchi urinish. Ikki yon ta'sir ham tuzatildi: sertifikatni tekshiruvchi qadam tokenni ish
  jarayonidagi `NPM_CONFIG_USERCONFIG` fayliga yozib qo'yardi — aynan shu yozuv keyingi OIDC urinishini
  o'ldirardi — endi u fayl atigi bir qadamga yetadigan vaqtinchalik npmrc'ga yoziladi; va zaxira token
  publish'i rad etilsa, qadam baribir yashil bo'lib qolardi (yakunida `echo` turardi) — endi aniq xato bilan
  yopiladi. Uch holat sho'ba (`npm` o'rniga soxta buyruq) bilan jonli sinovdan o'tkazildi: OIDC yutsa →
  provenance, OIDC yutqaza token yutsa → token, ikkalasi ham yutqaza → xato, versiyalla registry'da bo'lsa →
  takrorlamaydi.
- **Chiqarish mashinasi endi Node 24'da ishlaydi.** npm hujjati trusted publishing uchun **npm CLI 11.5.1+
  va Node 22.14+** so'raydi; `publish.yml` esa Node `22.13` ni qotirib qo'ygan edi — unda npm 10.x keladi va
  OIDC umuman ishlamaydi, xato esa «npm rad etdi» ko'rinishida chiqib, ayb bizning eski CLI'mizda bo'lardi.
  Endi runner Node 24, oldin esa alohida qadam `npm --version` ni o'lchaydi: 11.5.1 dan past bo'lsa
  `npm install -g npm@11` qiladi, baribir past bo'lsa ishni ochiq xato bilan to'xtatadi. Taqqoslash 8 ta
  versiya satrida (`10.9.2`, `11.0.0`, `11.5.0`, `11.5.1`, `11.6.0`, `11.19.0`, `12.0.0`, `9.0.0`) sinovdan
  o'tkazildi. Iste'molchi uchun `engines.node` (≥22.13) o'zgarmadi — bu faqat chiqaruvchi mashinta talabi.
- **`publish.yml` endi ikkita ishga bo'lingan: `build` va `publish`.** `build` GitHub'ning toza Ubuntu
  mashinasida `npm ci` + `npm run check` + `npm pack` + GitHub attestatsiyani bajaradi va tarballni artifact
  qilib beradi; `publish` uni oladi va faqat bitta tarmoq so'rovini yuboradi. Ajratishning sababi o'lchangan
  fakt: granular token bu kompyuterdan ishlaydi, lekin GitHub-hosted runner'dan E401 oladi. Chiqarishni
  qaysi mashina qilishini repodagi **`PUBLISH_RUNNER`** variabili belgilaydi (o'rnatilmagan — `ubuntu-latest`).
  Mashina chegarasidan o'tgan fayl attestatsiya tasvirlagan baytlar bilan bir xil ekanini `build` chiqargan
  sha256 orqali tekshiramiz; farq bo'lsa publish to'xtaydi. Chegaramalarini ham yozib qo'ydim: npm OIDC'ni
  faqat GitHub-hosted runner'lar uchun hujjatlashtirgan — self-hosted chiqarish token yo'liga tushadi va npm
  provenance belgisini bermaydi; hamda public repoda o'z runner'ini ushlash PR kodini shu kompyuterda
  yugurtirish xavfini ochadi. Darvoza 3 holatda (baytlar bir xil → o'tadi, o'zgargan → to'xtaydi, fayl
  kelmasa → to'xtaydi) va 5 ta publish yo'li soxta `npm` bilan lokal sinovdan o'tdi.
- **`npm test` endi ishga tushirganda hech narsa yozmaydi.** Avval har yashil run uchta kuzatilayotgan
  faylni o'zgartirardi: `scripts/tool-counts.json`, `README.md`, `docs/ARCHITECTURE.md`. Endi standart
  rejim **tekshiradi** — o'lchangan son yozilgan songa mos bo'lmasa, qaysi fayl qaysi raqamni da'vo
  qilayotganini aytib qizil bo'ladi va «`npm run test:sync`» deydi; yozuvchi faqat shu buyruq. Solishtirish
  va yozish mantig'i `scripts/count-sites.mjs` ga ko'chirildi (runner'ni test import qila olmaydi — ichida
  butun suite qayta ishga tushadi) va ikkalasi **bitta** pattern ro'yxatini ishlatadi. 11 ta test yozildi.
  Ulari orasida yozuvchi → tekshiruvchi **round-trip** testi ham bor — u shu yerda paydo bo'ldi: birinchi
  yozuvchi `String.replace` callback'iga match ARRAYS emas, butun match SATRINI bergani uchun README'dagi
  badge `r1988=-success?logo=vitest"` ga, jadval `*198891180` ga, ARCHITECTURE'da `t1988s` ga aylandi.
  Alohida test bundan xabarsiz o'tib ketardi — chunki u funksionni to'g'ri qo'l bilan chaqirayotgan edi,
  chaqiruv joyi esa boshqacha. Xato `verify:static` darvozasi bilan ushlandi, fayllar tiklandi. Suite
  hozir **118 fayl / 1988 test** — sonlar shu run bilan yozib qo'yildi.
- **Oddiy `pro_fetch_web_search` endi faqat kalit bilan ishlaydi.** Sabab o'lchangan: eski zanjir avval
  kalitli engine'lardan, keyin kalitsiz umumiy engine'lardan (duckduckgo — hujjatlashtirilmagan endpoint,
  2026-11-06'da HTTP 202 + bo'sh sahifa javob bergan), keyin tor engine'lardan o'tib ketardi. Bitta
  so'rovda shu zanjir Serper, DuckDuckGo, Hacker News, Wikipedia, npm, iTunes va OpenAlex'dan o'tib
  **Crossref**'da to'xtadi — hosting savoliga DOI bilan javob, **10 145 ms**. Bunday "javob" xatodan yomon.
  Endi: kalit bo'lmasa **1 ms** da rad etadi va qaysi kalitlar yaroqli ekanini, urinish qilinmaganini,
  bepul vertikal yo'llarni aytadi. Kalit bo'lsa yo'l o'zgarmagan — Serper 1 186 ms, 4 o'rinli natija.
  Hech narsa olib tashlanmadi: `engine='duckduckgo'`, `kind='academic'` va vertikal tool'lar barcha
  engine'larga yetib boradi (kalitsiz OpenAlex 1 641 ms ishlab ko'rsatildi). `combine=true` ham shu
  qoidani oladi. 6 ta yangi test: zanjir tarkibi, kalitsiz rad javob matni, vertikal ishlashi.
- **16 ta qidiruv tooliga timeout qo'yildi.** Ular `fetchWithOptions`ni `timeoutMs`siz chaqirib, yordamchining
  **30 000 ms** standart kutishida o'tirardi. O'lchangan sabab: `pro_fetch_news_search` bir so'rovda
  **14 118 ms** da so'rovga aloqasiz 4 ta maqola qaytardi. Endi umumiy `SEARCH_TOOL_TIMEOUT_MS = 10 000`
  bor (sog'lom kalitsiz indexlar 0,6–2,0 s: HN 696ms, iTunes 783ms, arXiv 804ms, npm 1,3s, Crossref 1,1s,
  OpenAlex 2,0s — ya'ni eng sekin sog'lom indexdan besh baravar keng). Engine'lar reyestridagi 25 s o'zgarmadi:
  u yo'lda har engine'ga ustida alohida budget qo'yilgan va `www.ebi.ac.uk` 15 s'dan oshgani o'lchangan.
  Natija o'lcham bilan: `news_search` endi **10 030 ms** da to'xtaydi va aniq aytadi —
  `HTTP_TIMEOUT: request 10000 ms ichida tugamadi`; `wiki_search` 789 ms, `forum_search` 798 ms.
  `tests/search-tool-timeouts.test.ts` manba fayllarni o'qiydi: kelajakda timeout'siz qidiruv tooli
  qo'shilsa suite yig'ilmaydi. `site_search` va `date_filter_search`ga `engine` parametri qo'shildi —
  e'lon qilish yetmaskani ham chiqdi: qidiruv toifasi sxemasi `src/core/tool.ts`dagi qattiq ro'yxatdan
  quriladi, ro'yxatda bo'lmagan parametr jimsiz kesib tashlanardi.
- **Ikki tezlik tuzatishi — o'lcham bilan.**
  - `pro_fetch_answer_packet` manba sahifalarini **ketma-ket** o'qiyotgan edi. Endi `fetchBatch` orqali
    birga. O'lchangan (5 sahifa, kesh o'chirilgan): **5413 ms → 694 ms, 7,8 marta tez**. Natijalar tartibi
    saqlanadi, chunki `fetchBatch` yozuvlarni kirish indeksida qaytaradi — iqtibos tartibi o'zgarmadi.
  - **Qidiruv javoblari keshlandi.** Serper o'z saytida "hech narsani keshlamaymiz" deydi, ya'ni takroriy
    so'rov ikki marta to'lanadi: kredit va 1,2–1,5 sekund. O'lchangan: **tirik 1316 ms → keshdan 1 ms**,
    ikkinchi so'rov tashqariga chiqmadi. Kalit **engine bo'yica** (`search:<engine>:<limit>:<query>`) —
    aks holda `engine='tavily'` deb so'raganga Serper javobi chiqardi. Bo'sh javob keshlanmaydi (keshlangan
    bo'shlik TTL davomida "internetda yo'q" deb qaytadi). Read-only rejim yozuvni o'tkazib yuboradi, javob
    baribir keladi. `PRO_FETCH_SEARCH_CACHE_MS` — noldi "o'chirilgan" degani (`boundedEnv` buni ifodalay olmaydi:
    nolni "sozlanmagan" deb hisoblaydi), noto'g'ri qiymat esa standartga qaytadi, chunki keshning
    o'chirilishi xato emas, hisob-kitob.
  - Javob endi aynan shuni yozadi: `cached`, `cached_age_ms`, `cache_ttl_ms` — to'lovchi kim ekanini
    bilishi uchun.
  - 9 ta yangi test. Shulardan uchta xatti-harakat testi avval **o'z fixture'im tufayli** yiqildi:
    so'rovga `Date.now()` qo'shgandim, Wikipedia'da unda maqola yo'q — zanjir esa to'g'ri javob berib,
    `Wikipedia=empty_answer` dedi. Test noto'g'ri edi, kod emas.

### Fixed

- **SERP qo'riqchisi hujjatlarni ham "natija sahifasi" deb rad qilayotgani chiqdi.** Brave narx sahifasini
  o'qishda `https://brave.com/search/api/` javob berdi: «Brave qidiruv natijalari sahifasi o'qilmaydi».
  Qoida host`ni kompaniya domeni bilan va path'ni `/search`prefiksi bilan solishtirar, natijada hujjat
indeks deb hisoblanardi. Google tomonida ham xuddi shu ziddiyat bor edi:`google.com/search/about`va`/search/howsearchworks`rad etilardi, g'olibki Google'ning robots.txt (bugun o'qildi) bu ikki yo'lni`Allow`deb belgilagan. Endi qoida **natija sahifasi so'rovi bilan manzilga tushini** talab qiladi
(so'rovsiz natija sahifasi yo'q — demun qilishning hojati yo'q) va provayder o'zi hujjat deb belgilagan
yo'llar alohida ro'yxatdan o'tadi. Haqiqiy natija URL'lari avvalgidek rad etiladi — buni`still refuses
  the same hosts once a query makes them an index`testi tekshiradi. Ikkita yangi test bilan crawl-policy
13 → 15 ta; jonli qayta tekshirish:`brave.com/search/api/` endi 200 va o'qiladi (1 590 ms).

## [1.2.0] - 2026-11-08

### Changed

- **Chiqarish zanjiri o'zgardi.** `publish.yml` endi tarballni bir marta `npm pack` qiladi, o'sha faylni
  GitHub artifact attestation bilan tasdiqlaydi va **aynan shu faylni** publish qiladi — attestatsiya
  yuborilmagan baytlarni tasdiqlamasligi uchun. Sertifikat ikki xil bo'ladi va run qaysi birini tanlaganini
  o'zi aytadi: `NPM_TOKEN` secret bo'lsa granular token bilan (`--provenance` siz, chunki npm OIDC'siz
  attestatsiya tuzolmaydi), bo'lmasa OIDC trusted publishing bilan (npm sahifasidagi provenance belgisi
  shundadir). Hujjadagi `637 files` eskirgan raqami ham bugungi o'lchangan `687` ga almashtirildi.

### Security

- **browser-use sessiyalarida qiyin resurslar endi tekshiriladi va bizning proksimizdan o'tadi.**
  `src/core/browser-use-network-guard.ts`. Oldin `pro_browser_use_session_open` **so'ralgan manzilni**
  tekshirardi (`goto`dan oldin `assertSafeUrl`), keyin Chromium sahifaning istagan manzilini o'zi tortardi:
  skript, xhr, websocket, redirect. Hech kim ularni tekshirmasdi — ya'ni ochiq saytga kirgan deb o'ylagan
  sessiya ichida `<script src="http://169.254.169.254/latest/meta-data/…">` cloud ma'lumotini o'qib
  berardiy. O'quvchi yo'l (`browser-tools.ts`)da bu himoya allaqachon bor edi; browser-use yo'lida route
  umuman qo'yilmagandi — bitta mahsulot, ikki eshik, bittasi ochiq.
  Qopatilgan qism: **qiyin resurslar** (script, xhr, fetch, websocket qo'l berishish) tekshiriladi va
  tasdiqlangan manzilga biriktirilgan aloqadan o'tadi. **Navigatsiyalar ataylab Chromium'da qoldi** — ular
  `goto`dan oldin tekshirilgan, ularni proksi orqali o'tkazish download, cookie, HTTP auth va streaming'ni
  buzardi; vositani o'chirib qo'yadigan «himoya» himoya emas, yorliqdan iborat xatolikdir.
  O'chirish: `PRO_FETCH_BROWSER_USE_NETWORK_GUARD=0`. Holat taxminga qoldirilmadi: har bir sessiya
  `network_guard: on` (yoki `off` + sababi) deb hisobot beradi va jonli test shu `on` ni tekshiradi.
  Dalil: 9 ta offline guard testi (169.254.169.254 va 127.0.0.1:6379 → `abort`, navigatsiya → `continue`,
  `data:` → `continue`, o'chirilgan holat → `off` deb aytiladi) + `browser-use-session` jonli testi
  `network_guard: "on"` ni tasdiqlaydi; sessiya to'plami (15 test) guard bilan ham o'tdi.

## [1.1.0] - 2026-11-08

### Added

- **Saqlanadigan crawl navbati: `pro_fetch_crawl_job` va `pro_fetch_crawl_job_status` (760-tool).**
  `src/core/crawl-queue.ts` — navbat SQLite'da yashaydi (`PRO_FETCH_CRAWL_DB`, standart
  `~/.pro-fetch/crawl-queue.sqlite`). Jarayon o'lsa ish yo'qolmaydi: daʼvo — bu o'zgaruvchi emas, holat
  (`fetching` + vaqt), `reclaim` esa choradan chiqqan ishchini ortida qoldirgan daʼvoni qaytaradi.
  **URL — hujjat emas:** `mark` `pro_fetch_document`ning `document_id`'ini oladi va bir xil kontent ikkinchi
  manzildan kelisa qator `skipped_duplicate` bo'ladi, `first_url` esa kontent birinchi qayerda o'qilganini
  ko'rsatadi. `stats` jami/holat bo'yicha/ chuqurlik bo'yicha sonlar, `distinct_documents` va
  `duplicate_rate`ni beradi — "5000 URL ko'rdik" bilan "5000 hujjat o'qidik" endi farqlanadi.
  O'qish yarimi alohida tool qilingan, chunki read-only rejim qarori action NOMI bilan beriladi: bitta
  tool'ga `stats`/`list`/`path` qo'shish bu so'zlarning ma'nosini BUTUN server bo'yicha kengaytirardi.
  Endi `PRO_FETCH_READ_ONLY=true`da holat so'rasa bo'ladi, ish taqsimlash esa rad etiladi. Har yozuv
  `assertWritable`dan o'tadi.
- **Hujjat konverti: `pro_fetch_document` (760-tool reyestrida).**
  `src/core/document.ts` — bir o'qish endi nafaqat
  matn, balki identifikatorlarni ham oladi: `document_id` (bo'shliqlar siqilgan matn content-hash'ida
  quriladi — qayta o'qilgan, faqat satrlarga bo'linishi o'zgargan sahifa ESKI id bilan qaytadi) va
  `revision` (qaytarilgan matunning aniq sha256'i — "bir xil" "bayt-baytga bir xil" deganda kerak).
  Koordinatalar (title, headings, words, characters, links, tables, code_blocks) matndan sanaladi;
  provensiya maydonlari (`method`, `escalation_reason`, `browser_ms`, `resources_blocked`, `blocked_kind`)
  faqat fetch ularni haqiqatan xabar qilganda yoziladi — doim `browser_ms: 0` chiqarish brauzer ishlaganini
  aytilmagan gap bo'lardi. `include_body: false` — yo'naltirish uchun konvert yetadi, matn ikki marta
  to'lanmaydi. Konvertda ataylab YO'Q narsalar: author, published_at, summary, sentiment — sahifa buni
  markup'ida aytmagan bo'lsa, so'rash halol emas. `document_id` qaytarilgan matndan qayta hisoblab bo'ladi
  (test buni tekshiradi), ya'ni unga ishonish shart emas.
- **Ikki bosqichli o'qish (HTML shell → brauzer).** `src/core/browser-escalation.ts`: 200 javob hujjat
  bo'lmagan holatda sahifa headless brauzerda qayta o'qiladi. Javob endi kim beraganini aytadi —
  `method: http` (server yuborgan baytlar) yoki `method: browser` (skriptlar chizgan rasm), yoni
  `escalation_reason` va `browser_ms`. Qaror hostname ro'yxatidan emas, javobning o'zidan chiqadi:
  manba qoldirilgan bo'sh mount elementi (`<div id="root"></div>`, `<app-root>`, bo'sh `<body>`) yoki
  12 so'zdan ham kam matn + skript. O'lchangan dalil: `quotes.toscrape.com/js/` — HTTP 4 so'z, brauzer
  247 so'z (2229 ms); `example.com` — 24 so'z va 1 skript, `method: http` bo'lib qoladi (504 ms;
  brauzerda 1218 ms edi va hech narsa qo'shmaydi). Rad javob (`blocked`) brauzerda qayta o'qilmaydi —
  host "yo'q" degan joyga brauzer bilan borilmaydi. Playwright bo'lmasa HTTP hujjati sababi bilan
  qaytadi, chaqiruv ochilib qolmaydi. `PRO_FETCH_BROWSER_ESCALATION=0` — server bo'ylab o'chirish;
  `escalate` argumenti — chaqiruv bo'yicha.
- **Brauzer jarayonlari uchun havza.** `src/core/browser-pool.ts`: chizilgan o'qishlar endi sahifa boshiga
  Chromium ochib-yopmaydi, bir necha jarayonni qayta ishlatadi. O'lchangan (3 ta JS bilan chizilgan sahifa,
  ketma-ket, bir mashinada): birinchi o'qish 2380 ms (ochilish 331 ms), ikkinchi 1501 ms, uchinchi 1496 ms —
  barchasi uchun **bitta** jarayon, ya'ni har o'qishda ~880 ms ochilish narxi to'lanmaydi. Qayta ishlatiladigan
  narsa — jarayon; **kontekst emas**: har o'qish o'z kontekstini ochadi va qaytarib bo'lgach yopadi, shuning
  uchun cookie, `localStorage` va service-worker holati bir saytdan ikkinchisiga yurib bora olmaydi.
  `PRO_FETCH_BROWSER_POOL_SIZE` (2), `PRO_FETCH_BROWSER_POOL_MAX_PAGES` (50), `PRO_FETCH_BROWSER_POOL_IDLE_MS`
  (60000), `PRO_FETCH_BROWSER_POOL_WAIT_MS` (30000). O'lcham va sahifa chegaralari MAX rejim ko'tarmaydigan
  chegaralarga qo'shildi (`HELD_IN_MAX_MODE`): bu yerda ular tezlikni emas, mashina egallaydigan xotirani
  belgilaydi. To'zalash taymer bilan emas, o'qish olish paytida bo'ladi — ishlatilmayotgan havza o'zini
  tirik ushlab turmaydi; ichida o'qish ketayotgan jarayon umuman tozalanmaydi.
- **Matn o'quvchi keraksiz resursni tortmaydi.** `src/core/resource-policy.ts`: renderlangan o'qish endi
  `image, media, font` so'rovlarini bekor qiladi (`PRO_FETCH_BLOCK_RESOURCES`, `none` — o'chirish).
  `document` hech qachon bloklanmaydi (bloklangan freym — javobning yo'qolgan qismi), `script`/`xhr`/`fetch`
  esa himoyalangan: ular sahifaning ma'lumot keladigan yo'li, ularni kesish ikkinchi bosqich mavjud bo'lgan
  bo'sh shell'ni qaytarib beradi. `stylesheet` ham shu sababli o'chilmaydi — `innerText` layout'ga bog'liq.
  O'lchangan (shu mashina, tartib almashtirib): `wikipedia.org` 2 rasm → 1688 ms o'rniga 1141 ms;
  `quotes.toscrape.com/js/` 1 shrift → 1827 ms o'rniga 1492 ms; `github.com` 18–20 rasm → 3467 vs 3550 ms,
  ya'ni bu sahifada foyda yo'q. Uchala holatda ham qaytgan matn bir xil (259 / 247 / 2501 so'z) — siyosat
  baytni oladi, kontentni emas. Javobda `resources blocked: N` **son** sifatida beriladi: Playwright bekor
  qilingan so'rov qancha bayt olib kelarini aytmaydi, o'lchab bo'lmagan son esa yozilmaydi.
- **Blok probe'i: `npm run probe:block`.** `scripts/blockprobe.mjs` — ro'yxatdagi har bir hostga bitta so'rov;
  proxy rotatsiyasi, CAPTCHA yechish yoki rad javobni aylanib o'tish YO'Q, rad etish hisoblanadi. 500 hostlik
  Tranco ro'yxatida shu mashinadan o'lchangan natija: 182 host transportda yiqildi (128 tasi DNS yechilmadi —
  ro'yxatdagi o'lik/CDN domenlar), 318 host ulandi; bot UA bilan 257 muvaffaqiyat (81%) va 40 blok sahifasi
  (12.6%), brauzer UA bilan 266 (83.6%) va 33 blok (10.4%); p50 1365 ms → 1123 ms. Xulosa: top-500 bosh
  sahifalarida UA almashtirish ozgina narx beradi — asosiy chegara DNS o'lik va timeout. Bizning SSRF guardi
  tirik ro'yxatda ham ishladi (internal IPga ishora qiluvchi DNS va HTTPS→HTTP downgrade hostlari bloklandi).
- **Crawl siyosati: `src/core/crawl-policy.ts`.** Uchta qoida, bitta fayl:
  1. **Qidiruv natijalari sahifasi — hujjat emas.** 12 engine'ning (Google, Bing, DuckDuckGo html/lite,
     Brave, Startpage, Ecosia, Mojeek, Qwant, Yandex, Baidu, Seznam, Naver) natija URL'i `fetchUrl`da
     so'rov yuborilmasdan rad etiladi; rad javob qaysi indeks o'qilayotganini va halol yo'lni
     (`pro_fetch_web_search` — 23 engine reyestri) aytadi. Saytning o'zi bloklanmagan:
     `news.google.com/rss/topstories` va `github.com/...` o'qiladi. Test ikki tomondan tekshiradi: 13 ta
     rad etiladigan va 6 ta teginmaydigan manzil.
  2. **Auth-wall — rad javob sifatida.** `BlockKind`ga `auth_wall` qo'shildi: kirish/obuna yo'liga
     yo'naltirilgan yoki qisqa matnida «Sign in to continue» / «Subscribe to read» degan sahifa endi
     «bo'sh sahifa» bo'lib qaytmaydi — sababi bilan. Bu brauzer bosqichidan OLDIN belgilanadi, ya'ni to'lov
     devori brauzerda «ochib ko'rish»ga urilmaydi. Uzun maqolada «log in» so'zi uchun devor deb xato
     qilinmaydi (300 so'z chegarasi).
  3. **User-Agent kimga yozishni aytadi.** `src/core/version.ts` endi
     `pro-fetch-mcp/<versiya> (+https://github.com/Pro-Fetch/ProFetch)` yuboradi;
     `PRO_FETCH_USER_AGENT_CONTACT` bilan o'z sahifangizga almashtiriladi.
     Bu yerda hech qanday aylanib o'tish yo'q: hisob ma'lumotlari yuborilmaydi, CAPTCHA yechilmaydi, proxy
     rotatsiyasi qilinmaydi.
- **Chiqarish endi token talab qilmaydi.** `.github/workflows/publish.yml` — npm **Trusted Publishing
  (OIDC)** orqali: GitHub Actions o'z identifikatsiyasini npm'ga ko'rsatadi va publish bo'ladi. Repozitoriyada,
  sekratlarda yoki `~/.npmrc`da npm token YO'Q — o'g'irlanadigan narsa qolmaydi. Ishga tushirish GitHub
  **release** ochilganda bo'ladi; workflow avval tag (`v1.1.0`) bilan `package.json` (`1.1.0`) bir xil ekanini
  tekshiradi, keyin to'liq `npm run check`'ni o'zi ichida yurgizadi, so'ng `npm publish --access public
--provenance` — pre-release versiyalar `next` tagiga, barqaror versiyalar `latest`ga. Ikki nozik narsa
  hujjatda yozilgan: job `environment: npm` deb belgilashi shart (aks holda OIDC tokenda environment claim'i
  bo'lmaydi va npm rad etadi) va `NODE_AUTH_TOKEN` HECH QACHON qo'yilmaydi (u bo'lsa npm OIDC'ga umuman
  urinmaydi).
  `docs/RELEASE.md` qayta yozildi: bugun o'lchangan faktlar (repo 1.1.0, npm'da hali 1.0.0, 1971 test / 116
  fayl, tarball 676 fayl, eski `pro-fetch-mcp` 0.3.0 — uni deprecate qilish kerak). Tekshirilgan qism: workflow
  YAML parse qilindi (environment, permissions, 8 qadam, NODE_AUTH_TOKEN yo'qligi). Tekshirilmagan qism:
  npm.org'dagi trust qoidasi — uni faqat hisob egasi brauzerda yaratadi.
- **Host bo'ylab circuit breaker: `src/core/circuit-breaker.ts`.** Ketma-ket **transport** xatolari
  (DNS yechilmadi, ulanish rad etildi/reset bo'ldi, timeout, TLS) sanaladi — 3 tasida host "open" bo'ladi va
  keyingi so'rov tarmoqqa chiqmaydi, rad javob qancha kutishni aytadi. **Javoblar sanalmaydi**: 404, blok
  sahifasi, auth-wall va rate-limit — bular host gaplashayotganini bildiradi, ularga circuit ochish eng
  kerakli signalni yo'qotadi. Cooldown'dan so'ng bitta so'rov "probe" bo'lib o'tadi; muvaffaqiyat
  yopadi, xato darhol qayta ochadi. `fetchUrl`da tekshiruv keshdan KEYIN va rate-limit slotidan OLDIN
  turadi: keshlangan hujjat hostga hech narsa bermaydi, ochilgan host esa boshqa hostning budgetini
  yeymaydi. Xato sinovi `classifyFetchError` — 12 ta transport sinfi + `http_error`, `blocked`, `auth_wall`,
  `rate_limited`, `policy_refused`, `too_large`, `browser_unavailable`, `unknown`; noma'lum narsa
  taxmin qilinmaydi. Sozlamalar: `PRO_FETCH_BREAKER_THRESHOLD` (3), `PRO_FETCH_BREAKER_COOLDOWN_MS` (30000),
  `PRO_FETCH_BREAKER_ENABLED`.
- **`pro_fetch_browser_metrics` (761-tool), yuk testi va `docs/BROWSER.md`.** Metrika tool'i havza
  hisobini (launches/reads/restarts/swept/waited), breaker holatini va o'quvchi siyosatini beradi —
  bularni o'lchab bo'lmaganida "tez" degan gap hikoya bo'lib qolardi. `npm run bench:load` (`scripts/loadtest.mjs`)
  real URL'lar oqimida p50/p95/p99, tezkorlik, bosqichlar taqsimoti va xato sinflarini yig'adi; har hostga
  bittadan so'rov, per-host limiter o'chirilmagan. `docs/BROWSER.md` butun brauzer qatlamini yozadi:
  ikki bosqichga kirish jadvali, o'lchangan raqamlar, havza chegaralari, resurs siyosati, breaker qoidasi.
  `Dockerfile` yozildi, lekin **bu mashinada Docker yo'q** (`docker: command not found`) — u build
  qilinmagan va ishga tushirilmagan; faylning oxirida tekshirish buyruqlari yozilgan va u yerda holat
  ochiq aytilgan.

### Security

- **Sertifikat tekshiruvi endi muhitdan meros bo'lib o'chmaydi.** `src/env.ts`: agar
  `NODE_TLS_REJECT_UNAUTHORIZED=0` (yoki `false`) bo'lsa, server uni yuklanishda `1` qilib qaytaradi va
  buni stderr'da yozadi — chunki bu belgi tanlanmagan holda keladi: shu mashinadagi desktop ilova MCP
  serverlarini shu muhitda ochadi, ya'ni pro-fetch'ning har bir HTTPS so'rovi sertifikatni tekshirmasligi
  mumkin edi. Hech qanday tool javobida buni ko'rib bo'lmas edi. Ataylab o'chirish:
  `PRO_FETCH_ALLOW_INSECURE_TLS=true` — u holda qiymat saqlanadi, lekin har bir ochilishda ogohlantirish
  chiqadi. Bu kuzatib qo'yilgan holat, taxmin emas: probe va test ishga tushganda Node o'zi ogohlantirdi.

### Fixed

- **Jonli brauzer testlarining "timeout" flake'i — sabab: over-subscription.** To'liq suite yugurganda
  `tests/browser-use-session.test.ts` 15 testni 184 soniyada bajaradi (yolg'iz 35 s), `prohuman-driver` esa
  150 s byudjetidan chiqardi: 12 yadroli mashinada vitest har faylga bitta fork beradi, har fork butun
  reyestrni yuklaydi, jonli fayllar esa Chromium ochadi — ya'ni bir vaqtda bir nechta brauzer ishlardi.
  Asosiy tuzatish `vitest.config.ts`da `maxTicksLimit: 6` (bir yadroga bir fork emas), chunki muammo
  sekinlik emas, kontensiya. Ikkita jonli suite'ga o'z byudjeti berildi (180 s va 240 s) — bu raqamlar
  faqat devorni to'g'ri holatda "mahina band edi" deb yozadi; assert xatosi baribir build'ni qizil qiladi.
  Dalil: o'zgartirishdan keyin ketma-ket **ikki** to'liq yugurish — 116 fayl / 1971 test, exit 0.
- **SIGTERM/SIGINT endi brauzerlarini yopadi.** stdio serveri ko'pincha iltimos bilan to'xtatilmaydi, kill
  bilan to'xtatiladi; oldin Chromium bolasi ota jarayon bilan birga ketmas edi — yetim `chrome.exe` profil
  papkasini va yuzlab megabaytni ushlab qolardi. `closeBrowsers()` nechta session va nechta havza jarayoni
  yopilganini stderr'a yozadi, chunki hisobotsiz yopilgan shutdown hech narsa qilmagan shutdown'dan
  ajratilmaydi.
- **Fetch cache kaliti endi o'qiladigan formatda.** Kalit `fetch:t<limit>|e<mode>|<url>` ko'rinishiga
  keldi (URL eng oxirida — URL'ning o'zida `|` bo'lishi mumkin) va `fetchCacheKey` / `fetchCacheKeyUrl`
  deb tashqariga chiqarildi. Ikki xato shu yerda yashirin edi: brauzerda o'qilgan javob HTTP javobi bilan
  bitta slotga yozilardi, ya'ni birinchi so'rovning qisqa javobi ikkinchisiga "hujjat" bo'lib
  qaytarilishi mumkin edi; `pro_fetch_offline_browse` esa `fetch:<url>` deb qidirgani uchun fetcher
  saqlagan sahifani hech qachon topa olmas edi — "yo'q" deb javob berardi, ro'yxat rejimida esa URL
  oxiriga `|t8000` yopishib yurardi. Endi manzil bo'yicha oila qidiriladi, so'nggi o'qish tanlanadi va
  qaysi bosqich bergani aytiladi.
- **Opendata: bo'sh agregatning ikki xili.** Tirik test portaldan o'z qatorlar sonini so'rovida aniq `0`
  kutardi — to'liq suite bosib turganda portal ikkinchi so'rovga javob bermadi va `dataset_rows: null`
  qaytdi. Test endi bizning garovimizni tekshiradi: son yo'q bo'lsa ham maydon bo'lishi va matn qaysi
  xil bo'shlik ekanini ataylab aytishi (`portal javobi to‘liq emas` bilan `Bu portal xatosi emas`
  — bir-biriga almashtirilmaydi). Matn tanlovi `emptyAggregateNote` deb alohida chiqarildi, chunki
  `null` tugmasini jonli portalda ataylab qo'lga kiritib bo'lmaydi: portal o'zi bilan o'zi ziddiyatga
  kirishi kerak.

## [1.1.0] - 2026-11-06

### Added

- **Brend: chayon.** `docs/assets/` ichida tanlangan belgi — toza siluet
  (`pro-fetch-scorpion-white.png` va `pro-fetch-scorpion-black.png`, shaffof fonli) va README sarlavhasi
  uchun tayyorlangan chip (`pro-fetch-chip.png`: qora yumaloq plastinka + oq chayon). Chip qasddan
  PNG: yalang'och qora belgi GitHub va npm'ning qorong'i rejimida ko'rinmay qoladi, plastinka esa
  ikkala rejimda ham o'qiladi. Hozir README `cover-light.png` / `cover-dark.png` ishlatadi.
- **23 ta qidiruv engine.** `src/core/search-engines.ts` — bitta reyestr, har qatorda o'z dalili bilan.
  14 tasi kalitsiz va tirik tekshirilgan (Hacker News, Wikipedia, npm, iTunes, OpenAlex, Crossref,
  arXiv, PubMed, Europe PMC, DOAJ, Google News, DuckDuckGo; Marginalia brauzer UA talab qiladi,
  SearXNG operator URL'i talab qiladi), 9 tasi kalit bilan (Serper, Brave, Tavily, Exa, SerpAPI,
  Linkup, DataForSEO, Google CSE, Perplexity) — ularning holati `endpoint`: provider o'z rad javobini
  bergan (URL, metod va kalit sarlavhasi tasdiqlangan), natijali yo'l esa kalitsiz kuzatilmagan.
  Qo'llab-quvvatlanmaydiganlar yozilmagan: SearchAPI.io va Kagi 404 berdi, Yandex ulanishni rad etdi,
  dev.to qidiruv yo'li o'chirilgan.
- **`pro_fetch_search_engines`** (757-tool) — qaysi engine hozir ishlatishga tayyor, qaysi biri qaysi
  kalitni kutayotgani va har biri haqidagi dalil. Kalit qiymatlari chiqarilmaydi.
- **`pro_fetch_web_search` uchta rejim:** `engine` (bitta indeksni majburiy), `kind` (indeks turi
  bo'yicha cheklash), `combine` (barcha ishlaydigan indekslarni so'rab, URL bo'yicha birlashtirish).
  Javobda `failedProviders` (sabab bilan), `enginesConfigured` va `enginesSkipped` (kerakli o'zgaruvchi
  nomlari bilan). O'lchangan: 12 engine'dan 6 tasi javob berdi, 27 ta dublikat olib tashlandi.
- **ProHuman: `dispatch_latency_ms`.** `drift()` endi `pointerMove` davomiyligini ham o'lchaydi
  (max/sum/samples). Sabab: macOS CI runner'da `worstMs 804.1` / `ceilingMs 320` / scheduler lag `3 ms`
  o'lchandi — driver harakatni deyarli o'z vaqtida boshlagan, qolgan vaqt brauzer uni tashishiga
  ketgan. `status` va `verify` endi ikkala sonni beradi va breach atributsiyasi `lag + carry`.
  Bu mashinada 3 s ichida: 15 drift, lag max 13 ms, carry max 6 ms, eng yomon gap 261.7 ms.
- **Brauzer ochilishini qayta urinish.** `launchManaged` endi transient ochilish muvaffaqatsizligida
  3 martagacha uradi, har biri alohida profil papkasida (`launch-retry-2`, `launch-retry-3`). Belgini
  `isTransientLaunchFailure` ajratadi — Windows runner'dagi matn (`Target page, context or browser has
been closed` + pid'ini topolmagan `taskkill`) testda so'zma-so'z qaydlangan. Rad etish (browser
  o'rnatilmagan, adapter yo'q, argument rad etilgan) qayta urilmaydi.

### Changed

- **Ochiq ma'lumot rad javoblari endi nomlanadi.** `pro_opendata_*` tool'lari portal rad etganini
  `failJson` bilan qaytaradi (`dispatch` shundan `structuredContent.ok` hisoblaydi), 429 esa
  `rate_limited: true` va portalning o'z `Retry-After` soni bilan chiqadi. Guruhlash bo'sh qaytса,
  javob `empty: true` bilan birga **shu filtrlarda** portalning o'z qator sonini so'raydi va
  `dataset_rows` ni yozadi — `0` (filtrga mos qator yo'q), aniq son (portal agregatsiyani bajarmagan)
  yoki `null` (son ham kelmagan).
- **`pro_fetch_json_path` o'z tavsifidagi grammatikani ishlatadi.** Boshidagi `$` root marker qabul
  qilinadi, `[n]` va `.n` indeks, `[*]` massiv ustidan xarita (maydoni bo'lmagan element `null`
  bo'ladi), to'xtagan bo'lim nomlanadi, `{a,b}` esa "qo'llab-quvvatlanmaydi" deb grammatika ko'rsatib
  rad etiladi. Eski xatti-harakat git'dan olib qayta ishga tushirilib tekshirildi:
  `$.repository.owner.login` → "Path topilmadi", `repository.owner.login` → ishlaydi edi.
- **HTTP gateway repodan olindi.** `src/http/`, `src/core/dispatch-guard.ts`, gateway testlari,
  `deploy/`, `Dockerfile`, `fly.toml`, `site/`, gateway dokumentatsiyasi va usage-eksport skripti
  chiqarib tashlandi; paket endi bitta stdio MCP serverini chiqaradi. Kod tarixda ham qoldirmasligi
  uchun commit'lar qayta yozildi (`git filter-repo`), ishchi nusxa fayllari o'zgarmadi — daraxt
  hashi `de579307662d6b2ed2528178cb0cf45927f52d0d` qayta yozishdan oldin va keyin bir xil.

### Fixed

- Nomi bilan talab qilingan engine'ning kaliti bo'lmasa, endi o'sha kalitni aytadi. Oldin
  `engine: 'google-cse'` kalitsiz `"Hech bir qidiruv engine javob bermadi (0 urinish): ."` deb
  javob berardi — urilmagan zanjir uchun "0 urinish" va bo'sh ro'yxat. Endi: `"Google Custom Search"
sozlanmagan — kerak: GOOGLE_API_KEY + GOOGLE_CSE_ID (hech narsa urinishi qilinmadi)`.
- RSS/Atom feedlari HTML rejimida o'qilganda `<link>` void element hisoblanadi — Google News'dagi 50
  ta itemning URL'i bo'sh deb tashlab yuborilayotgan edi; endi XML rejimida.
- Qidiruv so'rovlari sahifa-fetch 15 s limitini meros olmasligi: 25 s alohida byudjet (Europe PMC
  yuklangan mashinada 15 s dan oshib, engine buzuq deb hisoblangan edi).
- ProHuman hisobi: lateness namunasi brauzer round trip'dan **oldin**, drift esa keyin yozilardi —
  bitta `status` o'qishida 3 namuna / 2 drift (macOS) va 7 / 6 (Windows). Ikkalasi endi harakat
  yetib kelgach, bitta sinkron blokda. `lastPointerAtMs` ham yetkazib berish vaqti bilan belgilanadi,
  `status`ga `tick_running_ms` qo'shildi.

## [1.0.0] - 2026-10-31

Birinchi barqaror release: nom, kontrakt va tekshirilganlik darajasi o'zgarmas deb e'lon qilinadi.

### Added

- **Bigfoot — majburiy ish oqimi.** `pro_fetch_workflow` bitta holatli lifecycle: plan → blind audit →
  risk dispositions → writes uchun tasdiq → execute → verify → final audit → finish. Rejalashtirilgan
  talabdan tashqaridagi vazifa, ro'yxatga olingan-lekin yo'nalishsiz qolgan xavf, da'voga nisbatan
  kuchsiz tekshiruv va dalilsiz "bajarildi" endi rad etiladi; har rad etish sanaladi va hisobda chiqadi.
  Xavf darajasi registry'dan hisoblanadi — qo'ng'iroqchi o'zi e'lon qilgan `writes`dan emas.
- **Host adapterlari.** `adapters/` ichida Claude Code, Codex, Gemini CLI, Copilot CLI va umumiy MCP
  uchun yo'riqnoma bloki — `introduce` action'i beradigan matndan generatsiya qilinadi va diskdagi
  fayl bilan shu matn farq qilsa test yiqiladi. `introduce` endi `host_instruction`, `enforced` va
  `not_guaranteed`ni alohida beradi: server hostning fikrini boshqara olmaydi (§15.4), shuning uchun
  chegara yashirilmay, yozib qo'yiladi.
- **Belgilangan korpus va o'lchanadigan sifat.** `tests/fixtures/bigfootCorpus.ts` — 11 nuqsonli reja,
  4 toza reja, 5 "bajarildi" da'vosi. Natija: recall 1.00, precision 1.00, fake_completion_rate 0.00.
  Korpus yozilganida birinchi haqiqiy bo'shliq topildi: `covers` bo'sh vazifa darvozadan o'tib
  ketayotgan edi — endi `task_out_of_scope` bilan rad etiladi.
- **Jonli tarmoq uchun nomli skip.** `tests/helpers/liveGate.ts` Node `fetch failed` cause zanjirini
  o'qiydi: tarmoq yo'q bo'lsa test nom bilan `skip` bo'ladi, 403/500/HTML/noto'g'ri kalit bo'lsa
  baribir FAIL bo'ladi. Tarmoq holati mahsulot xatosi sifatida yozilmaydi, aksincha ham.
- **README category guard.** `verify:static` endi 42 kategoriyaning har birini manifestdagi soni bilan
  README'da topishini talab qiladi. Eski jadval ikki tomonga chetlashgan edi: sarlavha "42 kategoriya"
  deb, jadval 25 tasini sanar, `admin`ni esa 24 deb yozgandi.
- **`smart` profili uchun to'liq ro'yxat guardi.** `pro_fetch_workflow` va `pro_synthesize` majburiy
  12 tasiga qo'shildi — avval 10 tasi tekshirilardi, ya'ni profil ikkitasini tashlab yuborsa guard
  jim qolardi.

### Fixed

- **Jonli test uchinchi toanning sozlamasini bizning xulq deb o'qiyotgandi.**
  `tests/opendata-socrata.test.ts` Fort Worth portalining `portal_without_data_api: true` qaytarishini
  talab qilardi; portal ArcGIS'ga ko'chgan (`/resource/…json` endi `hub.arcgis.com/legacy`ga 302
  beradi) va CI bir kuni MAHSULOT to'g'ri turganda qizil bo'ldi. HTML qarori `htmlInsteadOfJson()` deb
  alohida funksiya qilib, uchta tarmoqsiz test bilan bog'landi; jonli test endi istalgan javobda
  o'rinli bo'lgan kafolatni tekshiradi: qatori bor dataset "0 ta topilmadi" deb yozilmasligi kerak.
  Mutation bilan tasdiqlangan — funksiyani `false` qilsangiz ikki test darhol yiqiladi.

### Changed

- **Repozitoriý `Pro-Fetch` organizatsiyasiga ko'chirildi**, butun tarix (177 commit) `pro-fetch`
  muallifi bilan qayta yozildi. `package.json` `repository`/`homepage`/`bugs` yangi manzilda.
- **README 0-dan yozildi.** Markazlashgan hero, emoji sarlavhalar va "nega zo'r" bo'limlari o'rniga:
  ish → javob beradigan tool jadvali, profil/ruhsat/javob boshqaruvining o'zi va o'lchangan raqamlar.
- **Paket nomi: `pro-fetch-mcp` → `pro-fetch`.** Repozitoriý `Pro-Fetch` organizatsiyasiga o'tkazildi
  va npm sahifasi shu nomni oladi (`pro-fetch` registry'da bo'sh; `pro-fetch-mcp` band). `package.json`
  `name` va `bin`, `mcp.example.json`, besh ta host adapteri va `docs/RELEASE.md` shu nomda.
- **Nom va User-Agent endi bitta manbadan.** `src/core/version.ts` oldin `pro-fetch-mcp`ni ikki
  joyda qattiq yozgan edi: versiya qo'rqinchli `unknown`ga tushmasligi uchun nom tekshiruvida va
  User-Agent satrida. Endi `PACKAGE_NAME`, `VERSION` va `USER_AGENT` uchala `package.json`dan
  o'qiladi — nomni o'zgartirish bir qatorlik ish, tuzoq emas.
- **Overpass User-Agenti to'g'irlandi.** `_osm.ts` eski defaultda **begona** loyiha manzilini
  (`github.com/mtth/avsc`) va qo'lda yozilgan `0.3` versiyasini yuborardi; Overpass o'zini taniyi
  deb so'raydigan sarlavha yolg'on edi. Endi nom+versiya manifestdan, aloqa havolasi esa npm
  sahifasidan olinadi. Shuningdek `PGAPPNAME` va opendata User-Agenti yangi nomga o'tdi.

### Security

Ushbu audit qator xavf/nuqsonni o'lchab, sinov bilan tasdiqlab yopdi (suite: 52 fayl / 999 test):

- **ReDoS:** foydalanuvchi/remote regex'lari katastruk backtracking jihatdan tekshiriladi (`safe-regex2`)
  va xavfli pattern rad etiladi — `pro_fetch_regex_extract`, `crawl_filter` include/exclude, robots.txt
  wildcard va `pro_schema_validate` string `pattern`. Single-threaded stdio event loop'da bir muzlagan
  so'rov hamma parallel so'rovni qotirardi.
- **isError:** `units`/`phonetics` haqiqiy operator xatolari (`jsonBlock({error})` orqali emas) endi
  `failJson` bilan `isError:true` qaytaradi — avval MCP klientlari muvaffaqiyatsiz konversiyani
  "muvaffaqiyat" deb o'qiyardi. "Resurs topilmadi" natijalari ataylab non-error holicha qoldirildi.
- **Tool annotatsiyalari:** diskka yozadigan yoki ixtiyoriy tool bajaradigan `tool_execute`,
  `download_file`, `media_download`, screenshot tool'lari endi `readOnlyHint:true` deb aldov
  bermaydi — ular `PRO_FETCH_READ_ONLY` darvozasi bilan bir manbadan sinflansadi.
- **num() tuzoqlari:** `min=1` va floor qilish `perft_depth:0`, sub-pixel `blur` va
  `pr_number:0`ni jimgina buzardi — uchala holat ham to'g'irlandi.
- **JWT verify:** har algoritm uchun to'g'ri hash (ES384/HS384/HS512 → SHA-384/512), Ed25519 hash'siz,
  ECDSA `namedCurve` import bilan — avval valid ES/EdDSA/HS384 tokenlari "noto'g'ri" deyilardi.
- **Fuel:** `mpg ↔ L/100km` resiprok ekanini hisobga oladi (avval chiziqli ko'paytirib 30 mpg → 33.7
  deb noto'g'ri va teskari yo'nalishda qaytarardi).
- **DoS/memory:** SQL lexer `sql.slice(index)` O(n²) naqshi sticky regex bilan O(n) ga tushirildi va
  kirish uzunligi cheklandi; `ratelimit.buckets` va `network-gate.hostGates` xaritalari endi
  chegaralanadi (yuqori kartinaklik hostlarda cheksiz o'smaslik uchun).
- **dev/prod paritet:** schema-narrowing `src/` manbasini CWD o'rniga modul joylashuvidan topadi —
  `dist/` bilan ishga tushganda (paketda `src/` yo'q) endi ham xuddi dev'dagideq tor sxema ochadi,
  avval esa jimgina no-op bo'lib, prod kengroq sxema ko'rsatardi.

### Changed

- **Kompozitlar ichki parallel.** Bog'liq bo'lmagan qadamlar `runParallel()` bilan bir vaqtda
  bajariladi (fan-out 8). Konkurrentlik chegaralari o'zgarmagan — ular execution engine'da qoladi;
  composite faqat o'z navbatida nechta promise ushlashini cheklaydi. Asosiy foyda tarmoq
  bosqichlarida: `research_deep` uchta qidiruvni va N ta sahifa o'qishni parallel qiladi.
- **`detail` byudjeti.** Har bir kompozit `detail: "summary" | "full"` oladi. Summary rejimi bo'sh
  natija bergan qadamlarni yashiradi va matnlarni qisqartiradi — 17-qadamli auditda 43 KB → 3.8 KB
  (**91% kamayish**). To'liq rejim ham 120,000 belgi chegarasini hurmat qiladi: avvalgi halqa
  har bir katta matnni faqat bir marta qisqartirib, 750 KB natija qoldirardi (o'lchilgan muammo).
- **Semantik qidiruv** (`src/core/intent-search.ts`): BM25 + morfologik kengaytirish + 55 so'zli
  sinon jadvali. Kalit so'z mosligi "papers about retrieval augmented generation" so'rovida arxiv
  tool'ini **topa olmasdi**; endi u birinchi o'rinda. Nonsense so'z endi bo'sh natija beradi
  (`MIN_RELEVANCE` chegarasi). Kompozitlar kengaytirilgan so'zlarda maxsus tool'larni bosib
  ketmasligi uchun jazolangan.

### Added

- `src/core/composite-budget.ts` — `detailMode`, `renderBudgeted`, `isInformative`.
- `tests/smart-system-quality.test.ts` — 25 ta test: semantik qidiruv, byudjet, parallel izolyatsiya.

- **Smart System** — MCP klientlar modelga ~10 tagacha tool yubora olishi muammosini hal qiladi.
  569 tool'ni 10 ta kuchli tool'ga yig'adi, shunda imkoniyat saqlanadi:
  - `pro_capability_call` — `{ tool, arguments }` ro'yxatini **bir chaqiruvda** bajaradi (batch).
    Birinchi xato qolganlarini to'xtatmaydi; har bir natija alohida `ok`/`error` bilan qaytadi.
    50 tagacha cheklangan.
  - `pro_capability_map` — tabiiy tilidagi vazifani aniq tool nomlari va input schema'lariga
    bog'laydi.
  - `pro_research_deep` — qidiruv → sahifalarni o'qish → faktalar → cross-check → evidence baholash →
    taqdimot, to'liq tadqiqot bitta chaqiruvda.
  - `pro_fetch_ingest` — formatni avtomatik aniqlab har qanday URLni toza ma'lumotga aylantiradi.
  - `pro_audit_page` — bitta sahifani 15+ ekstraksiya bilan bir vaqtda tahlil qiladi.
  - `pro_repo_audit` — repository uchun 15+ GitHub tool'ini bitta chaqiruvda ishga tushiradi.
  - `pro_pr_review` — PR uchun diff, checks, review va inline izohlarni yig'adi.
  - `pro_site_scan` — robots + sitemap + crawl + metadata + link grafigi.
  - `pro_data_pipeline` — datasetni yuklash, profillash va qayta ishlash.
  - `src/core/composite.ts` — pipeline yordamchilari (`runStep`, `renderPipeline`, `urlsFrom`).
  - `tests/smart-system.test.ts` — 17 ta test, jumladan allowlist va xato izolyatsiyasi.

  **O'lchangan foyda:** eski `smart` profilida uch bosqichli tadqiqot uchun 9 round trip kerak edi,
  har biri oldingisining to'g'ri tool nomini taxmin qilishiga bog'liq edi. Endi bir chaqiruv yetadi.

  **Xavfsizlik o'zgarmadi:** har bir ichki chaqiruv `dispatch()` orqali o'tadi, shuning uchun
  `PRO_FETCH_ALLOWED_TOOLS`, `PRO_FETCH_READ_ONLY`, SSRF, output sandbox va timeout qo'llaniladi.

- `PRO_FETCH_ENFORCE_PROFILE` — profilni qat'iy allowlistga aylantiradi. `smart` profil bilan
  birga ishlatilganda aniq konfiguratsiya xatosi beriladi, chunki `smart` meta-executor orqali
  o'z ko'rinmaydigan tool'larni chaqirishga bog'liq.
- `src/core/input.ts` — typed input accessors (`str`, `num`, `bool`, `arr`, `obj`, `pathStr`,
  `pathNum`, `asRecordArray`). `const p = input as any` o'rniga ishlatiladi.
- `src/core/tool-classification.ts` — mutation tasnifining yagona manbai.
- `src/core/profile.ts` — profil qoidalari, import siklisiz modulga ko'chirildi.
- `src/core/version.ts` — versiya `package.json` dan o'qiladi; User-Agent va `serverInfo` endi
  bir manbadan keladi.
- `npm run verify:package` — tarball uchun shebang, `files` allowlist va credential tekshiruvi.
- `npm run format` / `npm run format:check` — Prettier (`.prettierrc.json`).
- `vitest.config.ts` — v8 coverage va minimal chegaralar.
- `.github/workflows/ci.yml` — Node 22.13/24, Ubuntu/Windows matritasi **va Alpine (musl) job'i**:
  native binary'lar olib tashlanganda server boot qilishi, testlar va registry tekshiruvi o'tishi
  majburiy shart.
- `mcp.example.json` — mashinasiz, nisbiy konfiguratsiya namunasi.
- `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`.

### Changed

- `any` ishlatilishi 254 → 54 (79% kamaydi). GitHub va extract handler'lari `JsonRow` va
  cheerio `AnyNode` bilan typed bo'ldi; migratsiya paytida 10 ta haqiqiy tip xatosi topildi va
  tuzatildi (`max_pages` raqam emas, `soapaction` string emas, chuqur API field'lari).
- `src/core/max-platform-tools.ts` formatlandi: eng uzun qator 4916 → 310 belgi, 320 → 3294 qator.
- `src/core/research-tools.ts`, `tool.ts`, `config_get.ts`, `health_check.ts`, `repo_info.ts`
  formatlandi.
- `package.json` ga `files` allowlist qo'shildi: tarball 1.9 MB → 868 KB, `.d.ts` 413 → 0.
- `.env.example` ga `PRO_FETCH_BROWSER_CHANNEL`, `PRO_FETCH_BROWSER_TZ` va `<NAME>_FILE` hujjati
  qo'shildi.
- `verify:registry` endi barcha 4 profil o'lchamini ham tekshiradi.
- `.gitignore` kengaytirildi: `.secrets/`, `*.pem`, `*.key`, `mcp.json` va boshqalar.

### Fixed

- **Boshqa OS da server ishga tushmasdi.** `sharp`, `@napi-rs/canvas` va `tesseract.js` statik
  import qilingan edi, ya'ni ular butun registry'ning modul grafigiga kirgan edi. Platformaga
  bog'liq binary qurilmaganda (Alpine/musl, qo'llab-quvvatlanmaydigan glibc, container) `dist/server.js`
  `ERR_MODULE_NOT_FOUND` bilan **butunlay** ishga tushmasdi — 559 tool'idan biri ham ishlamasdi.
  Endi uchala modul ham `await import()` bilan lazy yuklanadi va muvaffaqiyatsiz bo'lsa faqat
  tegishli tool xato beradi. `pro_fetch_diagnostics` endi platforma va binary mavjudligini
  ko'rsatadi. Regressiya testlari: statik import'ni qayta qo'yish `npm test` ni va
  `npm run verify:static` ni fail qiladi.
- **Paket POSIX'da ishga tushmasdi.** `dist/server.js` da shebang yo'q edi; `npx pro-fetch-mcp`
  Linux/macOS'da crash bo'lardi. Endi `#!/usr/bin/env node` qo'shildi va `verify:package` buni
  tekshiradi.
- **User-Agent versiyasi eskirgan edi** (`pro-fetch-mcp/0.2` paket 0.3.0 bo'lganda).
- **Annotatsiya va read-only siyosati mos kelmasdi.** 44 tool yozuvchi deb belgilangan, lekin
  `PRO_FETCH_READ_ONLY` uni bloklamagan; aksincha `cache_tune` va `knowledge_rebuild` read-only
  deb ko'rsatilgan, garchi ular holatni o'zgartiradi — `readOnlyHint` ga ishonadigan klient
  ularni avtomatik tasdiqlagan bo'lardi. Ikkala yo'nalish ham 0 ga tushirildi.
- **Import sikli.** `security-policy` → `loader` → tool index → `core/tool` → `execution-engine` →
  `security-policy`. ESM siklning bir qismini `undefined` ga baholaydi; `boundedEnv is not a
function` va `defineTool is not a function` xatolari shundan edi. `boundedEnv` va profil qoidalari
  alohida leaf modullarga ko'chirildi.
- **`<NAME>_FILE` nisbiy yo'llari ishlamasdi** — server har qanday papkadan ishga tushishi
  mumkin. Endi `package.json` ga nisbatan resolve qilinadi.
- **`.env.example` chetlashuvi** — 3 ta ishlaydigan kalit hujjatlantirilmagan edi.
- **CLI konfiguratsiyasi sizib chiqayotdi** — `mcp.json` da mashina-specifik yo'l va to'liq
  Windows PATH (shaxsiy kataloqlar) bor edi.

### Security

- `.env` dagi inline secretlar endi `verify:static` da tekshirilmaydi (u ataylab API kalitlari
  bilan ishlaydi), lekin `.gitignore`, `files` allowlist va `verify:package` uch qatlamali
  himoya qo'llandi.
- `verify:static` secret patternlari kengaytirildi: Atlassian (`ATATT3`), GitLab (`glpat-`),
  Serper/SerpAPI shakllari qo'shildi.
- Qo'shimcha: qo'lda kiritilgan `mcp.json` endi absolute yo'l yoki host PATH saqlamasligi
  tekshiriladi.

### Known limitations

- `any` ning qolgan 54 ta ishlatilishi tool ichki mantigida (JSON boshqaruvi, cheerio
  selektorlari, `docs` parser'lari) — ular `unknown` ga o'tkazilishi mumkin, lekin alohida
  ishlov talab qiladi.
- `npm audit` da dev-dependency zaxiralari (`vitest<=4.1.10`, `esbuild<=0.24.2`, `tinypool`)
  moderate darajada; faqat test muhitiga taalluqli, `vitest@5` ga o'tish breaking change.
- MAX packlarning live provider integratsiyalari credential va o'rnatilgan CLI talab qiladi.
