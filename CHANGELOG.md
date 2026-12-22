# Changelog

## 0.9.8 (23.12.2026)
- Maski: w Ustawieniach, Wygląd jest wybór maski: Pikselowa (domyślna), Kafelkowa, Wyłączona (sama okładka). Każda maska ma własne ustawienia, a ustawienia pikselowej nie znikają przy zmianie.
- Nowa maska kafelkowa: matowe szklane kafelki, których kolor pochodzi z okładki (albo ze stałej palety). Każdy kafelek to sprężyna sprzężona z sąsiadami, więc uderzenie rozchodzi się falą. Światło ma masę i podąża za kursorem. Stopa, werbel i hi-hat pobudzają kafelki. Opcje: siatka 4×4 do 7×7, kolory, sprężystość, siła fal. Działa przy otwartej kolejce i w trybie immersyjnym.

## 0.9.7 (23.12.2026)
- Nowy silnik rytmu: osobny analizator przed kompresorem i głośnością, trzy pasma (stopa, werbel, hi-hat), wykrywanie narastania energii z progiem dopasowującym się do utworu, działa na własnym timerze. Stary detektor nie wykrywał nic przy stałym basie (analizator był nasycony). Testowane w symulacji na syntetycznych utworach ze znanymi uderzeniami, nie na prawdziwym sprzęcie.
- Domyślny profil: nazwa „Guest" i losowy identyfikator (np. @guest7668). Zapisany wcześniej profil zostaje bez zmian.
- Nowe kształty matrycy: Płatki, Sześciokąt, Orbity, Galaktyka, Kafle, Krople (reagują na rytm).
- Efekt ożywienia obrazu przebudowany od zera (Puls, Fala uderzeniowa, Eksplozja, Ciecz, Glitch, Aberracja, Deszcz, Skan, Mozaika), wszystkie sterowane rytmem. Domyślnie wyłączony („Brak"), do czasu nowych pomysłów. Wybór kształtu i efektu jako karty z opisem.
- Bąble Profil/Biblioteka/Ustawienia są wyraźnie widoczne, gdy panel jest otwarty (jaśniejsze tło, mocniejsze kolory), więc nie trzeba wracać Esc.

## 0.9.6 (22.12.2026)
- Panel kolejki ma teraz pełną wysokość prawej 1/3. Okno główne i pasek odtwarzacza przesuwają się i zwężają do lewych 2/3, a bąble Profil/Biblioteka/Ustawienia przechodzą w pionową kolumnę przy lewej ścianie (płynnie, z efektem „kropli"). Działa też w trybie immersyjnym.
- Skale okna: w 1/3 (poniżej 900 px) większe czcionki i przyciski, ukryte: losowo, powtarzanie, głośność, nazwa programu; ustawienia i biblioteka powiększone. 2/3 i 3/3 bez zmian układu.
- Kapsuła zmiany sceny: naprawione klikanie „lekko pod" przyciskami. W programie górny pasek do przeciągania okna przechwytywał górną część kliknięć.
- Discord: własny klient Rich Presence (tytuł, wykonawca, pasek czasu, wstrzymanie). Ustawienia, Znajomi i Discord: pole Application ID, przełącznik „Okładka z internetu" (wyszukiwarka iTunes, domyślnie wyłączone).

## 0.9.5 (22.12.2026)
- Mniejsze okno domyślnie: 2/3 szerokości ekranu (wcześniej stałe 1420 px).
- Ustawienia, Wygląd: nowa opcja „Rozmiar okna": 1/3, 2/3 albo 3/3 (pełny ekran). Wybór jest zapamiętywany. Skrót F przełącza pełny ekran i powrót do poprzedniego rozmiaru. W przeglądarce dostępny tylko pełny ekran.

## 0.9.4 (22.12.2026)
- Panel kolejki zajmuje 1/3 okna głównego, a scena zwęża się do pozostałych 2/3 i płynnie wraca po zamknięciu (jak przy edycji profilu).

## 0.9.3 (22.12.2026)
- Przycisk kolejki ma ikonę kolejki i otwiera panel wysuwany z prawej (jak edycja profilu): skąd pochodzi kolejka (playlista albo wszystkie utwory), czy jest losowa, co gra teraz i co dalej. Kliknięcie utworu w panelu odtwarza go; zamknięcie: przycisk X, ponowne kliknięcie albo Esc (skrót Q).

## 0.9.2 (22.12.2026)
- Naprawa: po zminimalizowaniu okna ostatnia sekunda utworu zaczynała grać w pętli. Przyczyna: pozycja utworu była sprawdzana tylko w pętli rysowania, która po zminimalizowaniu staje, a po wznowieniu cofała odtwarzacz do starej pozycji. Teraz źródłem prawdy jest sam odtwarzacz, a przejścia i koniec utworu pilnuje też timer.

## 0.9.1 (22.12.2026)
- Wersja na Windows (Electron): okno bez ramki z własnymi przyciskami, instalator budowany przez GitHub Actions.
- Minimalizuj i Zamknij działają w aplikacji; górny pasek służy do przeciągania okna.
- Okno trzyma proporcje projektu; zmiany tylko w opakowaniu, wygląd bez zmian.

## 0.9.0 (22.12.2026)
- Pierwsza wersja w repozytorium.
- Ustawienia: nowa strona „Dane i wersja" (numer wersji, eksport i import ustawień do pliku JSON).
- Sceny „Profil" i „Matryca", tryb immersyjny, tryb nocny, głośność widoczna w fali.
- Cząsteczki Zorzy: Rozproszona, Iskry, Pył, Mgławica; domyślne migoczące gwiazdy; przełącznik wyłączający cząsteczki.
- Licznik przesłuchanego czasu w Profilu.
- Optymalizacje zużycia zasobów.
