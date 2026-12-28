DiscGolf AR 2.4.0
Upload all files preserving directories. AR Pro uses a locally detected floor and compass alignment; GPS accuracy and terrain limit geographic placement. Demo local tracks physical movement; park demo uses virtual arrows. AR Lite fallback. WebXR hardware testing required.

2.0: gravity-aligned WebXR, local ground smoothing in real navigation, manual north alignment, diagnostics and explicit unknown distant terrain. No digital elevation model included. Demo ground remains fixed.

2.2: OSM tile layer on circular north-up minimap; automatic zoom and player heading. Network required for tiles.

## 2.4: управление
- Распакуйте архив в корень репозитория GitHub Pages, заменив файлы с совпадающими именами. Сохраните каталоги `courses/`, `scripts/`, `.github/`. Не загружайте сам архив вместо его содержимого.
- Откройте https://johny2308.github.io/DG/?v=240 . На экране должно быть AR 2.4.0. В настройках «Проверить обновление».
- Кнопка «Найти пол заново» есть на экране AR Pro и в настройках AR Pro. Наведите камеру на пол рядом с собой. AR Lite не имеет измеренного пола и использует приблизительную проекцию.
- Нажимайте ТИ или Корзина в нижней карточке для выбора цели; зелёное/голубое расстояние считается от текущей позиции. Свайп влево — следующая ти, вправо — предыдущая. Нажатие по номеру ти открывает сетку.
- В демо «Тест движения» → «Рядом» либо «Пионеры»; четыре стрелки перемещают игрока на 2 м. При выборе новой ти в режиме Пионеры демо телепортируется к ней, при реальном раунде позиция не меняется.
- В AR Pro точная высота дальних объектов не известна: обнаруживается локальная поверхность, а удалённым целям назначается оценка. Для точного размещения нужны корректный компас, GPS и подходящая поверхность.
- 40885 пока без координат. 42807 — ранее сохранённая выгрузка Metrix (18 лунок), не новый запрос в Metrix. Синхронизация описана в scripts/sync.mjs и .github/workflows/sync.yml.

Проверки: `npm test`, `npm run test:ui`. См. CHANGELOG.md.
