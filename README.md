# FluidPlayer

Prywatny odtwarzacz muzyki działający w przeglądarce. **Cały program to jeden plik: `FluidPlayer.html`.** Nie ma instalacji, serwera ani bazy danych.

Projekt jest prywatny, do użytku własnego. Repozytorium nie ma licencji open source.

## Jak go uruchomić
1. Pobierz `FluidPlayer.html` (na GitHubie: otwórz plik, przycisk „Download raw file").
2. Otwórz go w Chrome lub Edge (dwuklik).
3. W Bibliotece wskaż folder z własną muzyką.

## Ważne: gdzie są Twoje dane
Profil, ustawienia i statystyki są w pamięci przeglądarki, **osobno dla każdego miejsca, z którego plik jest otwarty** (np. inny folder na dysku to inne miejsce). Zmiana lokalizacji pliku, przeglądarki albo wyczyszczenie danych przeglądarki = start od zera.
- Przed taką zmianą: Ustawienia, Dane i wersja, **Eksportuj**. Po zmianie: **Importuj**.
- Eksport nie zawiera muzyki ani okładek. Muzykę dodajesz ponownie z folderu.

## Jak aktualizować
Zmieniasz kod, podbijasz numer wersji (`APP_VERSION` w pliku) i dopisujesz wpis do `CHANGELOG.md`, potem commit. Starą wersję zawsze można odzyskać z historii gita.

## Jak wrócić do projektu bez Claude
- Plik `FluidPlayer.html` działa sam. Wystarczy go pobrać.
- Dowolny edytor tekstu pozwala go zmieniać (HTML + CSS + JS w jednym pliku).
- Aby kontynuować z Claude: wklej mu to repozytorium (połączenie GitHub) albo wyślij plik i powiedz: „to jest mój FluidPlayer, przeczytaj CLAUDE.md". Wszystkie ważne informacje o budowie są w `CLAUDE.md`.

## Co jest w repozytorium
- `FluidPlayer.html`: cały program.
- `CLAUDE.md`: opis budowy dla Claude (i dla Ciebie).
- `CHANGELOG.md`: lista zmian.
- `tools/`: skrypty testowe (Playwright). Zostały napisane w środowisku Claude i niektóre używają plików testowych, których tu nie ma, więc mogą wymagać poprawek.

## Czego NIE wolno wrzucać do repozytorium
Muzyki, okładek, zdjęć profilowych, plików eksportu danych, haseł i tokenów. `.gitignore` blokuje większość z tych rzeczy.
