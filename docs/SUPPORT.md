# Qo'llab-quvvatlanadigan muhitlar

Bu sahifa taxminlarni yozmaydi — har qatorda o'lchangan buyruq turibdi. Yangi Node relizi
chiqqanda yoki addon versiyasi o'zgarganda jadvalni shu buyruqlar bilan qayta to'ldiring.

## 1. Asosiy xulosa

| Muhit            | Holat                                   | Izoh                                                                                                                                                                                    |
| ---------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Node ≥ 24**    | To'liq ishlaydi                         | Barcha majburiy bo'lmagan drayverlar ishlaydi ( quyida).                                                                                                                                |
| **Node 22.13.x** | Ishlaydi, lekin 2 ta imkoniyat pasayadi | `better-sqlite3` birinchi so'rovda halok bo'ladi → server `node:sqlite`ga o'tadi; o'sha Node'dagi `node:sqlite`da **FTS5 yo'q** → lokal indeks ishlaydi, matn qidiruvi (FTS5) esa yo'q. |
| **Node < 22.13** | Rasman qo'llab-quvvatlanmaydi           | `package.json` `engines` shuni aytadi; tekshirilmagan.                                                                                                                                  |

Server Node 22.13.1'da **yiqilmaydi**: drayver tanlovi bola jarayonda sinovdan o'tadi
(`src/core/sqlite-driver.ts`), addon halok bo'lsa ikkinchi yo'lga o'tadi, imkoniyat yo'q bo'lsa
vosita ochiq aytiladi.

## 2. O'lchangan matritsa (Windows 11 26200, x64, 2026-11-28)

Har qator alohida `node -e` jarayonida bajarilgan. `exit 3221225477` = `0xC0000005` — Windows'da
hotiraga nomunosib yozish (segfault), ya'ni `try/catch` uni ushlamaydi.

| Qo'shimcha                  | Amal                             | Node 24.21    | Node 22.13.1                               |
| --------------------------- | -------------------------------- | ------------- | ------------------------------------------ |
| `better-sqlite3` 13.2.0     | `require`                        | OK            | OK                                         |
| `better-sqlite3` 13.2.0     | jadval + INSERT + SELECT         | OK            | **exit 3221225477**                        |
| `better-sqlite3` 13.2.0     | `create virtual table … fts5(a)` | FTS5 OK       | halok bo'ladi (yuqoridagi sabab)           |
| `node:sqlite` (Node ichida) | `create virtual table … fts5(a)` | FTS5 OK       | **`no such module: fts5`** (SQLite 3.47.2) |
| `sharp`                     | 8×8 rasm yaratish + resize + PNG | OK (93 bayt)  | **OK** (93 bayt)                           |
| `@napi-rs/canvas`           | canvas + fillRect + PNG          | OK (116 bayt) | **OK** (116 bayt)                          |
| `tesseract.js`              | `createWorker` eksport           | OK            | OK                                         |
| `playwright`                | `chromium.executablePath()`      | OK            | OK                                         |

**Natija:** halok bo'ladigoni faqat `better-sqlite3`. `sharp`, `@napi-rs/canvas`, `tesseract.js` va
Playwright Node 22.13.1'da ham ishlaydi — ular uchun qo'shimcha probe **yozilmadi**, chunki
o'lchov muammoni ko'rsatmadi.

## 3. Buni o'z mashinangizda tekshirish

```bash
# Node versiyangiz
node -v

# better-sqlite3 haqiqatan ishlaydimi (require yetarli emas!)
node -e "const D=require('better-sqlite3');const d=new D(':memory:');d.exec('create table t(a)');d.prepare('insert into t values (?)').run(1);console.log(d.prepare('select a from t').get());"

# node:sqlite'da FTS5 bormi
node -e "const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(':memory:');try{d.exec('create virtual table t using fts5(a)');console.log('FTS5 OK')}catch(e){console.log('FTS5: '+e.message)}"
```

Server tomonida: `pro_admin_diagnostics` va `pro_health_check` javobida `sqlite` bo'limi tanlangan
drayverni, FTS5 mavjudligini va (agar native addon rad etilgan bo'lsa) sababini ko'rsatadi.

## 4. CI bilan mos kelishi

9-noyabr 2026dan beri har qizil run'da aynan 6 ta test fayli yo'qolardi (`126 of 132`) —
`gtfs`, `gtfs-stage3`, `gtfs-live-feed`, `crawl-queue`, `local-index`, `smart-system-quality`,
ya'ni bazaga uriladiganlar. Linux, Windows va macOS'da sonlar bir xil edi, Node 24 joblari esa
yashil edi. Yuqoridagi matritsa bitta sababni ko'rsatadi: `better-sqlite3`ning birinchi so'rovi.
Drayver probesi va `node:sqlite` moslashuvidan so'ng Node 22.13.1'da lokal to'liq suite
**134/134 fayl** bilan o'tdi (avval 6 tasi yo'qolardi).

## 5. Nima hali o'lchanmagan

- Linux va macOS'da addon matritsasi (lokal mashina Windows; CI joblari yuqoridagi 6 fayl
  belgisini berdi, lekin har addon uchun alohida raqam yo'q).
- Node 23.x va 22.14+ — `better-sqlite3` tuzatilgan versiyasi qaysi; upstream WiseLibs/better-sqlite3#1515
  bilan bog'liq, ammo biz ko'rgan belgi (exit 3221225477, birinchi so'rov) u yerda tasvirlangan
  `RemoveEnvironmentCleanupHook` abortidan farq qiladi — **bir xil degan xulosa qilinmagan**.
- `tesseract.js`ning haqiqiy OCR ishga tushishi (til ma'lumotlari yuklanadi; bu sahifa faqat
  modul yuklanishini o'lchadi).

## 6. Ma'lum advisorylar (yuqoriga bog'liq, qasddan qoldirilgan)

`npm audit --omit=dev --audit-level=high` **exit 0** — ya'ni ishlab chiqarish darvozasi yashil.
Qolgan 4 ta **moderate** bitta zanjirda:

| Paket            | O'rnatilgan | Zarar dorasi                           | Tuzatilgan       |
| ---------------- | ----------- | -------------------------------------- | ---------------- |
| `cheerio`        | 1.2.0       | (transitiv orqali)                     | — (oxirgi reliz) |
| `cheerio-select` | 2.1.0       | `css-what ^6.1.0`, `css-select ^5.1.0` | — (oxirgi 2.1.0) |
| `css-select`     | 5.2.2       | 7.0.0 kerak                            | 7.0.0 (major)    |
| `css-what`       | 6.2.2       | ≥ 8.1.0                                | 8.1.0 (major)    |

Nima uchun `npm audit fix --force` ishlatilmadi: `cheerio`ning oxirgi relizi ham `css-select ^5`
ustida qurilgan, `css-select` 5 esa `css-what` 6 API'siga mos yozilgan — `overrides` bilan `css-what`
8'ni majburan qo'yish selector parserini sinab ko'rmagan holda buzadi. Bu registrda esa
`pro_fetch_css_select`, `html_to_markdown`, `readability_extract` va boshqa bir qancha tool shu
yo'lga tayanadi. **Bekor qilish narxi darvoza rangidan yuqori**, shuning uchun kutilmoqda.

Qachon tekshirish kerak: `npm view cheerio-select dependencies` ichida `css-select` `^7` bo'lsa yoki
`npm view cheerio dependencies` to'g'ridan-to'g'ri `css-select ^7`ni olasa — shunda oddiy
`npm audit fix` kifoya qiladi.
