// Translate the HTML template and the dynamic UI before bundling. Keep
// HTML attributes, accessible names and detached text nodes in the same list.
const shell = [
  ['<html lang="ru">', '<html lang="en">'],
  ['<title>Бегом за подарком!</title>', '<title>FrostRun: Midnight Chase</title>'],
  ['Новогодний забег по зимнему городу', 'A New Year’s Eve race through a snowy town'],
  ['alt="Бегом за подарком"', 'alt="FrostRun: Midnight Chase"'],
  ['Играть', 'Play'],
  ['Трасса по коду', 'Course code'],
  ['Манёвр', 'Dodge'],
  ['Прыжок', 'Jump'],
  ['Свайп вбок — манёвр, вверх — прыжок', 'Swipe sideways to dodge, up to jump'],
  ['Сборка {{BUILD}}', 'Build {{BUILD}}'],
  ['Рекорд', 'Best'],
  ['Пауза', 'Pause'],
  ['Жизни 3 из 3', 'Lives 3 of 3'],
  [' / 600 м', ' / 600 m'],
  ['Активен магнит', 'Magnet active'],
  ['Удар битой', 'Swing bat'],
  ['Правила игры', 'Game rules'],
  ['Пробеги 600 метров до Деда Мороза и забери подарок!', 'Run 600 m to reach Santa and claim your gift!'],
  ['Обходи курьеров и горы коробок.', 'Dodge couriers and stacks of boxes.'],
  ['Перепрыгни барьер, робота или лёд.', 'Jump over barriers, robots and ice.'],
  ['Вниз — быстрое приземление.', 'Move down to land faster.'],
  ['Бита спасёт от курьера или робота один раз. Удар по F или кнопке притянет звёзды.', 'The bat blocks one hit from a courier or robot. Press F or tap the bat to swing and pull in stars.'],
  ['Магнит притягивает звёзды 6 секунд.', 'The magnet pulls in stars for 6 seconds.'],
  ['20 звёзд без урона вернут сердце.', 'Collect 20 stars without getting hit to regain a heart.'],
  ['Управляй стрелками или свайпами.', 'Use arrow keys or swipe.'],
  ['Введи код трассы', 'Enter a course code'],
  ['Нужно от 1 до 6 цифр', 'Enter 1 to 6 digits'],
  ['Последняя · ', 'Last run · '],
  ['Скопировать код трассы', 'Copy course code'],
  ['Трасса <strong', 'Course <strong'],
  ['В меню', 'Menu'],
  ['Закрыть', 'Close'],
  ['Восстанавливаем изображение', 'Restoring graphics…'],
  ['Подождите…', 'Please wait…'],
  ['Как играть', 'How to play'],
  ['Выключить звук', 'Mute'],
]

const chaseUI = [
  ["toLocaleString('ru-RU')", "toLocaleString('en-US')"],
  ["'ТЦ'", "'Mall'"],
  ["'Ярмарка'", "'Market'"],
  ["'Тоннель'", "'Tunnel'"],
  ['Frost City · Бегом за подарком', 'FrostRun: Midnight Chase'],
  ['Полночь в Фрост-Сити', 'Save Frost City’s gifts!'],
  ['Трасса дня', 'Daily run'],
  ['Тренировка', 'Practice'],
  ['Без вращения', 'No rotation'],
  ["Хватун остановил часы Фрост-Сити в 23:59. Верни подарки за '+metres+' м и встреть Новый год!", "Gripper froze Frost City’s clock at 11:59 PM. Run '+metres+' m to save the gifts and ring in the new year!"],
  ['Обходи курьеров, фургоны и коробки.', 'Dodge couriers, vans and boxes.'],
  ['Прыгай через лёд, сугроб, барьер и робота.', 'Jump over ice, snowdrifts, barriers and robots.'],
  ['Вниз — быстро на землю.', 'Press ↓ or swipe down to land faster.'],
  ['Бита спасёт один раз. Удар по F или кнопке притянет звёзды.', 'The bat blocks one hit. Press F or tap the bat to swing and pull in stars.'],
  ['20 звёзд без урона вернут жизнь.', 'Collect 20 stars without getting hit to regain a life.'],
  ['Перед развилкой займи нужную полосу. Слева — торговый центр, прямо — ярмарка, справа — спуск в тоннель. На каждой развилке путь можно поменять.', 'Pick a lane before each fork. Go left for the Mall, straight for the Market or right for the Tunnel.'],
  ['Каждые 3 циферблата дают щит на один удар.', 'Every 3 clocks give you a shield that blocks one hit.'],
  ['Прыгай через розовые волны. За каждые 4 получишь запасной снежок. При перевороте двигайся по экрану.', 'Jump over pink waves. Clear 4 to earn a spare snowball. The controls stay the same when the street flips.'],
  ['Лови снежки в кольцах. Герой бросит их сам и использует запас, когда колец не хватит.', 'Run through the rings to throw snowballs at Gripper. You’ll use your spares automatically if you need them.'],
  ['На трассе дня три цели. Дойди до финиша, собери 9 часов и перепрыгни все 8 волн. Можно за несколько попыток.', 'In the Daily run, finish the course, collect 9 clocks and jump over all 8 waves. You can complete each goal on a separate try.'],
  ['Бой с Хватуном', 'Fight Gripper'],
  ['Без записи рекорда', 'Scores won’t count toward your best'],
  ['Где тренироваться', 'Choose a practice route'],
  ["' м'", "' m'"],
  ['С Новым годом!', 'Happy New Year!'],
  ['Ещё попытка!', 'Try again!'],
  ['Все часы твои!', 'All 3 clocks!'],
  ['Участок пройден!', 'Stage clear!'],
  ["' · Часы '+n+' из 3'", "' · Clocks '+n+' of 3'"],
  ['Повторить', 'Retry'],
  ['Ещё раз', 'Run again'],
  ['С начала', 'Start over'],
  ['Пауза · ', 'Paused · '],
  ['Золотой путь', 'Golden Path'],
  ['Тайник', 'Stash'],
  [' · слева', ' · left'],
  [' · в центре', ' · center'],
  [' · справа', ' · right'],
  [' за препятствием', ' behind the obstacle'],
  ['Идеальный финиш +', 'Perfect finish +'],
  ['Финиш · ', 'Finish · '],
  ['Хватун · Бой ', 'Gripper · Round '],
  ['Последний шанс · ', 'Last chance · '],
  ["'Нужно '+left+' · Колец '+r.ringsLeft", "'Need '+left+' · Rings '+r.ringsLeft"],
  ['В полёте!', 'In flight!'],
  ["'Попадания '+r.hits+' из '+b.need", "'Hits '+r.hits+' of '+b.need"],
]

export function menuEnglish(source, file) {
  const pairs = file === 'shell.html' ? shell : file === 'chase-ui.js' ? chaseUI : null
  if (!pairs) return source
  for (const [original, english] of pairs) {
    if (!source.includes(original)) throw new Error(`${file} no longer contains “${original}”`)
    source = source.replaceAll(original, english)
  }
  const content = file === 'shell.html'
    ? source.replace(/<!--[\s\S]*?-->/g, '')
    : source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
  const leftover = content.match(/\p{Script=Cyrillic}+/u)
  if (leftover) throw new Error(`Missing English text in ${file} near “${leftover[0]}”`)
  return source
}
