export type Text = readonly [ru:string,en:string];
export const rounds = [
  { title: ["Склад Деда Мороза","Santa's warehouse"], rule:["Отправляйте всё по адресу: на стол, в бокал или на ёлку.","Sort everything into food, drinks or ornaments."], categories: [["На стол","Food"],["В бокал","Drinks"],["На ёлку","Ornaments"]], art: ["sweets","goblet","ornament"] },
  { title: ["Зимний гардероб","Winter wardrobe"], rule:["Разбирайте вещи по тому, куда их надевают.","Put clothes where they belong."], categories: [["На голову","Head"],["На руки","Hands"],["На ноги","Feet"]], art: ["snowman","gift","penguin"] },
  { title: ["Мандариновый шифр","Mandarin cipher"], rule:["Считайте буквы в слове по отдельности. Мягкий знак — тоже буква.","Count the letters in each word."], categories: [["3 буквы","3 letters"],["4 буквы","4 letters"],["5 букв","5 letters"]], art: ["book","clock","magic"] },
] as const;
type CardText = {text:Text; correct:number};
function group(ru:string[],en:string[],correct:number): CardText[] { return ru.map((word,i)=>({text:[word,en[i]??word],correct})); }
export const decks: CardText[][] = [
  [
    ...group(["Оливье","Холодец","Мандарины","Бутерброд с икрой","Пельмени","Селёдка под шубой","Медовик","Винегрет","Канапе","Тарталетка","Буженина","Пряник"],["Olivier salad","Aspic","Tangerines","Caviar toast","Dumplings","Herring salad","Honey cake","Beet salad","Canapé","Tartlet","Roast pork","Gingerbread"],0),
    ...group(["Морс","Компот","Лимонад","Шампанское","Глинтвейн","Квас","Сок","Коктейль","Чай","Сбитень","Пунш","Какао"],["Berry drink","Compote","Lemonade","Champagne","Mulled wine","Kvass","Juice","Cocktail","Tea","Honey drink","Punch","Cocoa"],1),
    ...group(["Ёлочный шар","Стеклянная сосулька","Гирлянда","Мишура","Ёлочная звезда","Игрушечный колокольчик","Серебряный дождик","Стеклянная шишка","Игрушечный снеговик","Бумажный фонарик","Декоративная снежинка","Бант с петелькой"],["Bauble","Glass icicle","Fairy lights","Tinsel","Tree topper","Toy bell","Silver tinsel","Glass pine cone","Toy snowman","Paper lantern","Snowflake ornament","Hanging bow"],2),
  ],
  [
    ...group(["Ушанка","Шлем","Берет","Капюшон","Шапка","Панама","Кепка","Каска","Тюбетейка","Пилотка","Колпак","Цилиндр"],["Fur hat","Helmet","Beret","Hood","Beanie","Bucket hat","Cap","Hard hat","Skullcap","Side cap","Santa hat","Top hat"],0),
    ...group(["Варежка","Перчатка","Митенка","Муфта","Напульсник","Крага сварщика","Вратарская перчатка","Прихватка","Лыжная рукавица","Боксёрская перчатка","Наручный браслет","Кольцо на палец"],["Mitten","Glove","Fingerless glove","Hand muff","Wristband","Welding glove","Goalkeeper glove","Oven mitt","Ski mitten","Boxing glove","Bracelet","Finger ring"],1),
    ...group(["Валенки","Сапоги","Лапти","Носки","Ботинки","Сандалии","Тапочки","Кеды","Коньки","Галоши","Снегоступы","Гетры"],["Felt boots","Boots","Bast shoes","Socks","Ankle boots","Sandals","Slippers","Trainers","Ice skates","Overshoes","Snowshoes","Leg warmers"],2),
  ],
  [
    ...group(["лёд","кот","дым","сыр","чай","дом","лук","шар","сок","нос","ель","сон"],["ice","cat","fog","ham","tea","hut","yam","orb","sip","toe","fir","nap"],0),
    ...group(["снег","ёлка","гусь","плед","меха","угли","сани","шуба","шарф","торт","киви","хлеб"],["snow","tree","bird","wrap","furs","coal","sled","coat","silk","cake","kiwi","loaf"],1),
    ...group(["мороз","мечта","конёк","бокал","огонь","камин","олень","зайка","печка","свеча","салют","санки"],["frost","dream","skate","glass","flame","ember","moose","bunny","stove","light","cheer","sugar"],2),
  ],
];
