<!--
Bu omborda raqam o'lchovdan chiqadi, eslashdan emas. Shu sababli pastdagi
ro'yxatda har bir bandning o'zida buyruq turi bilan yozilgan.
-->

## Nima o'zgardi va nega

## Qaysi darvozalar yugurtirildi

- [ ] `npm run check` — build, test, verify:static, verify:registry, verify:mcp-registry,
      audit:schema, lint:types, verify:package, format:check
- [ ] Yangi yozilgan sonlar `npm run test:sync` / `scripts/sync-manifest.mts` /
      `scripts/dump-catalog.mts` chiqargan o'lchovdan yozildi (qo'lda emas)
- [ ] `lint:types` yozuvi yangilandi (`npm run lint:types:sync`), agar tests/scripts'da
      tip xatosi qo'shilgan yoki kamaygan bo'lsa — va yozuv shu o'zgarishning ichida

## Raqamlar, manbasi bilan

| Da'vo | O'lchash usuli | Natija |
| ----- | -------------- | ------ |
|       |                |        |

Agar biror narsa bu yerda muhitten tashqarida tekshirilmagan bo'lsa, "o'lchanmagan" deb
yozilsin — hisobotlarda "tasdiqlanmagan" deb yozish bu omborning me'yori.

## Xavfsizlik yoki politsiyaga ta'siri

Tool sxemasi, SSRF guardi, path containment, `config_set` chegarasi yoki `required`
e'loni o'zgargan bo'lsa: qaysi test uni qo'rib turadi?

## Nima qoldi

Bu PR qasddan bajarib qoldirmagan ishlari va ularning negasi. "Hammasi tayyor" yozish
shart emas; qoldirilgan narsa yozilganda u keyingi ishning manbasiga aylanadi.
