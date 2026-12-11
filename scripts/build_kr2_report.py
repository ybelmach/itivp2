from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / 'reports' / 'Отчет_ИПР2_Бельмач.docx'
OUTPUT = ROOT / 'reports' / 'Отчет_КР2_Бельмач.docx'
EVIDENCE = Path('/private/tmp/kr2-evidence')


def set_font(run, size=14, bold=False, name='Times New Roman'):
    run.font.name = name
    run._element.rPr.rFonts.set(qn('w:ascii'), name)
    run._element.rPr.rFonts.set(qn('w:hAnsi'), name)
    run._element.rPr.rFonts.set(qn('w:eastAsia'), name)
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor(0, 0, 0)


def clear_paragraph(p):
    p._element.clear_content()


def remove_paragraph(p):
    parent = p._element.getparent()
    parent.remove(p._element)


def shade(paragraph, fill='20242A'):
    props = paragraph._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:fill'), fill)
    props.append(shd)


def add_body(doc, text, indent=True):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    fmt = p.paragraph_format
    fmt.line_spacing = 1.0
    fmt.space_after = Pt(0)
    fmt.space_before = Pt(0)
    if indent:
        fmt.first_line_indent = Cm(1.25)
    r = p.add_run(text)
    set_font(r)
    return p


def add_heading(doc, text, level=1):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fmt = p.paragraph_format
    fmt.space_before = Pt(12 if level == 1 else 8)
    fmt.space_after = Pt(8)
    r = p.add_run(text.upper() if level == 1 else text)
    set_font(r, bold=True)
    return p


def add_question(doc, number, title, answer):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(f'{number}. {title}')
    set_font(r, bold=True)
    add_body(doc, answer)


def add_code(doc, title, code):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(title)
    set_font(r, size=12)
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.45)
    p.paragraph_format.right_indent = Cm(0.45)
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.keep_together = True
    shade(p)
    for i, line in enumerate(code.splitlines()):
        if i:
            p.add_run().add_break()
        r = p.add_run(line)
        set_font(r, size=8, name='Courier New')
        r.font.color.rgb = RGBColor(232, 236, 245)


def add_figure(doc, filename, caption, width_cm=15.5):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(EVIDENCE / filename), width=Cm(width_cm))
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = None
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(caption)
    set_font(r)


def main():
    doc = Document(REFERENCE)
    # The first 17 paragraphs are the reference cover and are kept as its editable slots.
    cover = doc.paragraphs[:17]
    for p in doc.paragraphs[17:][::-1]:
        remove_paragraph(p)
    clear_paragraph(cover[7]); set_font(cover[7].add_run('По контрольной работе №2'))
    cover[7].alignment = WD_ALIGN_PARAGRAPH.CENTER
    clear_paragraph(cover[8]); set_font(cover[8].add_run('«ИНТЕГРАЦИЯ И ОПТИМИЗАЦИЯ»'), bold=True)
    cover[8].alignment = WD_ALIGN_PARAGRAPH.CENTER
    # Start the report body after the cover without adding an empty intermediary page.
    first_heading = add_heading(doc, '1 ЦЕЛЬ РАБОТЫ')
    first_heading.paragraph_format.page_break_before = True
    add_body(doc, 'Целью контрольной работы является интеграция клиентской части React с серверным REST API Node.js и Express, применение оптимизаций производительности и проверка развёрнутого приложения.')
    add_body(doc, 'Объектом работы является платформа StudyShare для обмена учебными материалами. Сервер предоставляет API материалов, пользователей и избранного, а React-клиент отображает каталог, страницу материала, формы и административные сценарии. В качестве production-среды используется собственная виртуальная машина с Docker Compose, Caddy и HTTPS-доменом.')
    add_body(doc, 'Результат доступен по адресу https://itivp.ybelmach.ru, проверка работоспособности API — https://itivp.ybelmach.ru/health. На production-площадке выполнен headless-захват интерфейса и сетевых запросов 24 ноября 2026 года.')

    add_heading(doc, '2 КРАТКИЕ ТЕОРЕТИЧЕСКИЕ СВЕДЕНИЯ')
    add_body(doc, 'Интеграция клиентской и серверной частей строится вокруг HTTP-интерфейса. Клиент формирует запросы к REST API, передаёт параметры фильтрации и тело операций создания или изменения, а сервер возвращает JSON-данные и единый формат ошибок. React Router сопоставляет URL со страницей, поэтому каталог, детали и форма имеют собственные маршруты.')
    add_body(doc, 'Оптимизация интерфейса уменьшает количество запросов, размер начальной поставки JavaScript и число лишних перерисовок. Debounce объединяет серию быстрых изменений поисковой строки в один запрос. Кэширование React Query повторно использует свежие ответы и позволяет предварительно запросить данные. Route-based code splitting переносит загрузку редко используемых страниц на момент перехода к ним.')
    add_body(doc, 'Проверка оптимизаций должна опираться на наблюдаемые признаки: число запросов, время отправки запроса и набор ресурсов, полученных браузером. Для отчёта использован headless Chromium: он открывает production-сайт, фиксирует реальные API-запросы и делает снимки страниц без ручной обработки изображения.')

    add_heading(doc, '3 ХОД РАБОТЫ')
    add_heading(doc, '3.1 Интеграция React-клиента и REST API', level=2)
    add_body(doc, 'В папке client реализован SPA на Vite и React. Модуль api/endpoints.js инкапсулирует обращения к API на axios: запросы каталога, одной записи, создания, изменения, удаления и избранного. Базовый адрес берётся из VITE_API_URL; в production запросы /api проксируются через Caddy к Express, поэтому пользователь остаётся на HTTPS-домене приложения.')
    add_code(doc, 'Листинг 1 – сервис запросов к материалам', "export const materialsApi = {\n  list: (params, signal) => api.get('/materials', { params: clean(params), signal }).then(data),\n  get: (id, signal) => api.get(`/materials/${id}`, { signal }).then((r) => r.data.data),\n  create: (body) => api.post('/materials', body).then((r) => r.data.data),\n  update: (id, body) => api.put(`/materials/${id}`, body).then((r) => r.data.data),\n  remove: (id) => api.delete(`/materials/${id}`),\n};")
    add_figure(doc, '01-catalog.png', 'Рисунок 1 – Каталог учебных материалов')
    add_body(doc, 'Каталог поддерживает поиск, фильтрацию по типу, сортировку и пагинацию. Для каждой карточки показываются тип, тема, автор, описание, теги и дата добавления. Детальная страница получает материал по идентификатору и выводит полные свойства, ссылку на файл и доступные пользователю действия.')
    add_figure(doc, '02-material-details.png', 'Рисунок 2 – Страница просмотра учебного материала')

    add_heading(doc, '3.2 Состояния интерфейса и форма', level=2)
    add_body(doc, 'Компоненты States отображают индикатор загрузки, текст ошибки с повторной попыткой и пустое состояние. В форме создания и редактирования используется локальное состояние useState, валидация полей и мутация React Query. Маршруты создания и редактирования закрыты компонентом RequireAuth; неавторизованный посетитель направляется на форму входа. Снимок формы сделан после входа под тестовым администратором: поля не заполнялись, сохранение и изменение данных не выполнялись.')
    add_figure(doc, '07-new-material-form.png', 'Рисунок 3 – Форма создания учебного материала')
    add_code(doc, 'Листинг 2 – обработка пустого результата и ошибки в каталоге', "{isPending && <SkeletonList />}\n{isError && <ErrorMessage message={getErrorMessage(error)} onRetry={refetch} />}\n{data && data.data.length === 0 && (\n  <EmptyState title={hasFilters ? 'Ничего не найдено' : 'Материалов пока нет'}>\n    <button type=\"button\" onClick={resetFilters}>Сбросить фильтры</button>\n  </EmptyState>\n)}")
    add_figure(doc, '04-empty-search.png', 'Рисунок 4 – Пустое состояние каталога')
    add_figure(doc, '06-not-found-error.png', 'Рисунок 5 – Сообщение об ошибке')
    add_body(doc, 'Для воспроизводимой проверки загрузки ответ production API был задержан только в headless-браузере на 1,5 секунды. Сервер и его данные не изменялись; в этот момент отобразился штатный SkeletonList.')
    add_figure(doc, '08-loading-state.png', 'Рисунок 6 – Индикатор загрузки каталога')

    add_heading(doc, '3.3 Реализованные оптимизации', level=2)
    add_body(doc, 'Первая оптимизация – debounce поиска. Значение поля обновляется сразу, но запрос использует значение, отложенное на 400 мс. В headless Chromium были введены значения r, re и rea с интервалом 100 мс. Зафиксирован один запрос GET /api/materials с параметром search=rea через 669 мс после начала серии; запросов для промежуточных значений не было.')
    add_code(doc, 'Листинг 3 – debounce в каталоге', "const [searchInput, setSearchInput] = useState(params.get('search') || '');\nconst search = useDebouncedValue(searchInput.trim(), 400);\n\nuseEffect(() => {\n  if (search !== (params.get('search') || '')) updateParams({ search, page: 1 });\n}, [search, params, updateParams]);")
    add_figure(doc, '05-debounce-search.png', 'Рисунок 7 – Поиск с debounce')
    add_body(doc, 'Вторая оптимизация – кэширование запросов через TanStack Query. QueryClient задаёт staleTime 30 секунд, а список использует устойчивый ключ из параметров запроса. Повторный переход к свежему каталогу использует кэш, а placeholderData keepPreviousData сохраняет предыдущий список при смене страницы. Для деталей при наведении на ссылку выполняется prefetchQuery.')
    add_code(doc, 'Листинг 4 – кэш и предварительная загрузка', "const queryClient = new QueryClient({\n  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },\n});\n\nqueryClient.prefetchQuery({\n  queryKey: ['material', String(id)],\n  queryFn: ({ signal }) => materialsApi.get(id, signal),\n  staleTime: 30_000,\n});")
    add_body(doc, 'Третья оптимизация – route-based code splitting. Каталог остаётся в начальном бандле, а страница материала, форма, избранное, административные страницы и статус подключаются через React.lazy. Production-сборка создаёт отдельные JavaScript-чанки; при открытии страницы материала в сетевой трассе появляется отдельный модуль MaterialPage.')
    add_code(doc, 'Листинг 5 – ленивый маршрут', "const MaterialPage = lazy(() => import('./pages/MaterialPage'));\nconst MaterialFormPage = lazy(() => import('./pages/MaterialFormPage'));\n\n<Suspense fallback={<Spinner />}>\n  <Outlet />\n</Suspense>")

    add_heading(doc, '3.4 Проверка production-развёртывания', level=2)
    add_body(doc, 'Приложение размещено на собственной виртуальной машине, что согласовано с преподавателем. Контейнеры PostgreSQL, Express API и nginx с React-клиентом запускаются через Docker Compose. Caddy принимает HTTPS-трафик и передаёт запросы приложению. GitHub Actions выполняет линтирование, тесты, сборку и после успешного push запускает обновление на виртуальной машине по SSH. Workflow расширен для ветки kr22.')
    add_body(doc, 'Headless-проверка production-сайта подтвердила запросы GET /api/materials, GET /api/materials/stats и GET /api/materials/15. Это показывает, что клиент обращается к развёрнутому API, а не к localhost.')

    add_heading(doc, '4 ОТВЕТЫ НА КОНТРОЛЬНЫЕ ВОПРОСЫ')
    answers = [
        ('Интеграция React и REST API', 'Клиент использует axios и единый экземпляр api. Модуль endpoints группирует запросы по ресурсам, React Query вызывает эти функции, а React Router связывает URL со страницами каталога, деталей и формы. В production путь /api проксируется к Express через Caddy.'),
        ('Загрузка, ошибки и пустой список', 'Для загрузки используются SkeletonList и Spinner. Ошибки показываются компонентом ErrorMessage с текстом и повторной попыткой. При успешном ответе без записей выводится EmptyState; для поиска доступна кнопка сброса фильтров.'),
        ('Выбранные оптимизации', 'Реализованы debounce поиска, кэширование запросов TanStack Query и route-based code splitting. Они подходят каталогу материалов: уменьшают число поисковых запросов, повторно используют свежие данные и не загружают редкие страницы при первом открытии сайта.'),
        ('Проверка эффективности', 'Использован headless Chromium с подпиской на события request. При вводе r, re, rea с интервалом 100 мс получен только один поисковый запрос с итоговым значением rea. Также зафиксированы production API-запросы и отдельные файлы assets в сетевой трассе.'),
        ('Деплой фронтенда', 'Фронтенд собран Vite и запущен в nginx-контейнере на собственной виртуальной машине. Автоматизация выполнена GitHub Actions: workflow реагирует на push в kr22, затем по SSH запускает deploy/deploy.sh и docker compose up -d --build.'),
        ('Деплой бекенда и переменные', 'Express API работает отдельным контейнером и слушает PORT из окружения. Для него заданы DATABASE_URL, JWT_SECRET, CORS_ORIGINS, а также параметры логирования и интеграций. Значения секретов хранятся вне репозитория в .env на сервере и GitHub Secrets.'),
        ('Безопасность обмена', 'Внешний трафик защищён HTTPS, Caddy получает сертификат Let’s Encrypt. Сервер применяет Helmet, CORS с белым списком и rate limit. Access token передаётся в Authorization, refresh token хранится в httpOnly cookie; секреты не включаются в клиентскую сборку.'),
        ('Code splitting и React.lazy', 'Code splitting делит JavaScript на независимые чанки. В router.jsx страницы, кроме каталога, объявлены через React.lazy, а Layout оборачивает Outlet в Suspense с Spinner. Поэтому код страницы деталей загружается при переходе к ней.'),
        ('Ограничения useMemo и React.memo', 'Мемоизация имеет стоимость: сравнение зависимостей и сохранение значений могут оказаться дороже вычисления. Неверные зависимости приводят к устаревшим данным, а нестабильные объекты и функции делают React.memo бесполезным. Поэтому эти средства применяются только после измерений.'),
        ('Debounce и throttle', 'Debounce запускает действие после паузы, throttle ограничивает частоту запусков во время потока событий. В проекте выбран debounce 400 мс, потому что пользователю важен результат после завершения ввода поисковой фразы, а не запрос по каждому символу.'),
        ('Виртуальная прокрутка', 'Виртуальная прокрутка рендерит только элементы в видимой области и небольшой запас вокруг неё. Она нужна для тысяч строк или карточек. В текущем каталоге есть серверная пагинация по девять материалов, поэтому виртуализация не требуется.'),
        ('Кэширование API', 'Используется TanStack Query. Ключи кэша включают параметры списка, staleTime установлен в 30 секунд, а мутации инвалидируют связанные ключи. Для материала есть prefetchQuery при наведении на ссылку, поэтому переход на детали может использовать уже загруженный ответ.'),
        ('Переменные окружения фронтенда', 'Vite читает переменные с префиксом VITE_, в частности VITE_API_URL. В текущей схеме на собственной VM клиент обращается к относительному /api через reverse proxy, однако .env.example сохраняет VITE_API_URL для отдельного frontend-домена или локальной разработки.'),
        ('Инструменты оценки производительности', 'Для доказательства в работе применён Chromium headless и журнал сетевых запросов, а для ручной диагностики доступны Chrome DevTools Network и React DevTools Profiler. В отчёт включены production-скриншоты и измерение фактической серии поиска.'),
        ('Оптимистичное обновление', 'Для критичных операций в текущей версии выбран консервативный подход: UI меняется после успешного ответа сервера. React Query mutations уже выделяют точку для оптимистичного сценария через onMutate, отмену запросов, обновление кэша и rollback в onError; его стоит добавить для избранного при необходимости мгновенной реакции.'),
        ('Дальнейшие улучшения', 'При дальнейшем развитии можно добавить виртуализацию для больших каталогов, измерения Lighthouse в CI, image lazy-loading для обложек, устойчивое сохранение черновика формы и мониторинг cache hit ratio. Решения следует принимать после профилирования реальных пользовательских сценариев.'),
    ]
    for number, (title, answer) in enumerate(answers, 1):
        add_question(doc, number, title, answer)

    add_heading(doc, 'ВЫВОДЫ')
    add_body(doc, 'В ходе контрольной работы React-клиент StudyShare был интегрирован с REST API Node.js и Express. Реализованы каталог, детальная страница и формы, а также обработка загрузки, ошибок и пустого результата. Production-проверка подтвердила, что браузер получает данные с развёрнутого API по HTTPS.')
    add_body(doc, 'Реализованы три оптимизации: debounce поиска, кэширование и предварительная загрузка данных через TanStack Query, а также разделение кода по маршрутам. Headless-захват в production подтвердил, что серия из трёх быстрых изменений поиска приводит к одному API-запросу с итоговой строкой.')
    add_body(doc, 'Приложение развёрнуто на собственной виртуальной машине с Docker Compose, Caddy и автоматической поставкой GitHub Actions. Ссылка на репозиторий: https://github.com/ybelmach/itivp2 (ветка kr22).')
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == '__main__':
    main()
