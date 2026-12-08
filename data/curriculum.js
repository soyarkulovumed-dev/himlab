/* curriculum.js — основные темы по классам. Каждая плитка на главной ведёт сразу к нужной модели или опыту.
   kind: '3d' (3D-модель), 'lab' (опыт), 'table' (таблица), 'show' (шоу опытов), 'micro' (микроскоп), 'eq' (уравнивание). */
window.CURRICULUM = {
  8: [
    { kind: 'table', title: 'Строение атома', desc: 'Ядро, электроны, ионы и изотопы в 3D', href: 'pages/periodic.html#Na' },
    { kind: 'table', title: 'Периодическая система', desc: 'Периоды, группы, металлы и неметаллы', href: 'pages/periodic.html' },
    { kind: '3d', title: 'Молекулы воды и углекислого газа', desc: 'Форма молекул, полярность связи', href: 'pages/models.html#H2O' },
    { kind: '3d', title: 'Простые вещества', desc: 'Кислород, водород, азот, озон', href: 'pages/models.html#O2' },
    { kind: '3d', title: 'Кристаллические решётки', desc: 'Ионная решётка поваренной соли', href: 'pages/models.html#nacl' },
    { kind: 'lab', title: 'Кислород и катализ', desc: 'Разложение пероксида водорода', href: 'pages/lab.html#peroxide' },
    { kind: 'lab', title: 'Кислоты, основания, индикаторы', desc: 'Фенолфталеин, лакмус, метилоранж', href: 'pages/lab.html#neutral' },
    { kind: 'lab', title: 'Активные металлы и вода', desc: 'Натрий и вода, гашение извести', href: 'pages/lab.html#na-water' },
    { kind: 'show', title: 'Гремучий газ', desc: 'Хлопок водорода с кислородом — со звуком', href: 'pages/show.html#hydrogen' },
    { kind: 'micro', title: 'Соль под микроскопом', desc: 'От кубиков до ионов Na⁺ и Cl⁻', href: 'pages/micro.html#salt' },
    { kind: 'micro', title: 'Кристаллогидраты', desc: 'Нагрейте медный купорос под стеклом', href: 'pages/micro.html#cuso4' },
    { kind: 'eq', title: 'Закон сохранения массы', desc: 'Введите уравнение и уравняйте', href: 'pages/balancer.html' }
  ],
  9: [
    { kind: 'lab', title: 'Реакции ионного обмена', desc: 'Качественная реакция на хлорид-ион', href: 'pages/lab.html#chloride' },
    { kind: 'lab', title: 'Качественные реакции на ионы', desc: 'Сульфат, карбонат, Fe³⁺, ион аммония', href: 'pages/lab.html#sulfate' },
    { kind: 'lab', title: 'Ряд активности металлов', desc: 'Железо вытесняет медь, цинк и кислота', href: 'pages/lab.html#iron-copper' },
    { kind: 'lab', title: 'Углекислый газ и карбонаты', desc: 'Помутнение известковой воды', href: 'pages/lab.html#limewater' },
    { kind: 'lab', title: 'Амфотерные гидроксиды', desc: 'Растворяется в кислоте и в щёлочи', href: 'pages/lab.html#amphoteric' },
    { kind: '3d', title: 'Аммиак и хлороводород', desc: 'Пирамида NH₃ и полярная молекула HCl', href: 'pages/models.html#NH3' },
    { kind: 'lab', title: 'Галогены', desc: 'Бром вытесняет иод из раствора иодида', href: 'pages/lab.html#halogens' },
    { kind: '3d', title: 'Аллотропия', desc: 'Алмаз, графит, C₆₀, озон, фосфор', href: 'pages/models.html#diamond' },
    { kind: 'show', title: 'Разноцветное пламя', desc: 'Какой металл каким цветом горит', href: 'pages/show.html#flame' },
    { kind: 'micro', title: 'Мел под микроскопом', desc: 'Древние панцири и реакция с кислотой', href: 'pages/micro.html#chalk' },
    { kind: 'micro', title: 'Серебряное дерево', desc: 'Медь вытесняет серебро из раствора', href: 'pages/micro.html#silver' },
    { kind: 'eq', title: 'Уравнивание реакций', desc: 'Обмен, замещение, ОВР', href: 'pages/balancer.html' }
  ],
  10: [
    { kind: '3d', title: 'Алканы', desc: 'Метан, этан, пропан: форма молекул', href: 'pages/models.html#CH4' },
    { kind: '3d', title: 'Алкены и алкины', desc: 'Этилен и ацетилен: кратные связи', href: 'pages/models.html#C2H4' },
    { kind: '3d', title: 'Бензол', desc: 'Плоское кольцо, единое π-облако', href: 'pages/models.html#C6H6' },
    { kind: '3d', title: 'Спирты и кислоты', desc: 'Этанол, уксусная кислота, глицерин', href: 'pages/models.html#C2H5OH' },
    { kind: 'lab', title: 'Непредельные углеводороды', desc: 'Бромная вода и KMnO₄ + этилен', href: 'pages/lab.html#bromine' },
    { kind: 'lab', title: 'Многоатомные спирты', desc: 'Глицерин и гидроксид меди(II)', href: 'pages/lab.html#glycerol' },
    { kind: 'lab', title: 'Альдегиды', desc: 'Серебряное зеркало, осадок Cu₂O', href: 'pages/lab.html#mirror' },
    { kind: 'lab', title: 'Углеводы', desc: 'Иод и крахмал', href: 'pages/lab.html#iodine-starch' },
    { kind: 'show', title: 'Сахарная змея', desc: 'Серная кислота обугливает сахар', href: 'pages/show.html#sugar' },
    { kind: 'micro', title: 'Зёрна крахмала', desc: 'Капните йод и увидите, как они синеют', href: 'pages/micro.html#starch' },
    { kind: 'micro', title: 'Дрожжи и брожение', desc: 'Как глюкоза превращается в спирт', href: 'pages/micro.html#yeast' },
    { kind: 'eq', title: 'Горение органических веществ', desc: 'Уравнивание на весах', href: 'pages/balancer.html' }
  ],
  11: [
    { kind: 'table', title: 'Строение атома', desc: 'Слои, формула, ионы Fe²⁺/Fe³⁺, изотопы', href: 'pages/periodic.html#Fe' },
    { kind: '3d', title: 'Форма молекул и полярность', desc: 'Вода, углекислый газ, аммиак, метан', href: 'pages/models.html#H2O' },
    { kind: '3d', title: 'Гибридизация', desc: 'sp³ (метан), sp² (этилен), sp (ацетилен)', href: 'pages/models.html#C2H2' },
    { kind: '3d', title: 'Типы кристаллических решёток', desc: 'Ионные, атомные, металлические', href: 'pages/models.html#nacl' },
    { kind: '3d', title: 'Металлические решётки', desc: 'ОЦК (железо), ГЦК (медь), ГПУ (магний)', href: 'pages/models.html#fe' },
    { kind: '3d', title: 'Аллотропия углерода', desc: 'Алмаз, графит и фуллерен C₆₀', href: 'pages/models.html#C60' },
    { kind: 'lab', title: 'ОВР: окисление и восстановление', desc: 'Fe³⁺ и H₂O₂ окисляют иодид', href: 'pages/lab.html#redox-iodide' },
    { kind: '3d', title: 'Электронные облака', desc: 's-, p-, d-орбитали: форма облаков', href: 'pages/models.html#orb-p' },
    { kind: 'show', title: 'Золотой дождь', desc: 'Блестящие кристаллы иодида свинца', href: 'pages/show.html#golden' },
    { kind: 'micro', title: 'Эмульсии: молоко', desc: 'Капли жира и броуновское движение', href: 'pages/micro.html#milk' },
    { kind: 'micro', title: 'Слои графита', desc: 'Почему карандаш пишет', href: 'pages/micro.html#graphite' },
    { kind: 'eq', title: 'Уравнивание ОВР', desc: 'Сложные уравнения на весах', href: 'pages/balancer.html' }
  ]
};
