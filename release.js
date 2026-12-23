var RELEASE = "soon";

/* Единственная настройка сайта: слово в первой строке. Когда игра появится в Google Play, замените там soon на out.
     soon   игра ещё не вышла: надпись «Скоро в Google Play»
     pre    открыта предварительная регистрация: кнопка ведёт на страницу игры
     out    игра вышла: кнопка «Установить из Google Play»                              */
document.documentElement.setAttribute("data-game", RELEASE);
