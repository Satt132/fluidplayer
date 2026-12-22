# Changelog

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
