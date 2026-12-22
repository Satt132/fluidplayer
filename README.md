# FluidPlayer

Prywatny odtwarzacz muzyki działający w przeglądarce. **Cały program to jeden plik: `FluidPlayer.html`.** Nie ma instalacji, serwera ani bazy danych.

Projekt jest prywatny, do użytku własnego. Repozytorium nie ma licencji open source.

## Wersja na Windows (program .exe)
Gotowy instalator jest w zakładce **Releases** repozytorium (`FluidPlayer Setup ....exe`). Budują go automatycznie GitHub Actions po każdej zmianie na `main`; wydanie powstaje, gdy `version` w `package.json` jest nowa. Windows może ostrzec o nieznanym wydawcy: **Więcej informacji, Uruchom mimo to**. Dane programu są wtedy w `AppData` i zostają po aktualizacji (nowy instalator instalujesz na starym).

Nowe wydanie: podbij `APP_VERSION` w `FluidPlayer.html` i `version` w `package.json`, dopisz `CHANGELOG.md`, commit i push na `main`. Reszta dzieje się sama.

## Jak go uruchomić w przeglądarce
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
- `main.js`, `preload.js`, `package.json`, `build/`: opakowanie Electron (okno programu na Windows).
- `.github/workflows/release.yml`: budowanie instalatora.
- `tools/`: skrypty testowe (Playwright). Zostały napisane w środowisku Claude i niektóre używają plików testowych, których tu nie ma, więc mogą wymagać poprawek.

## Discord (tytuł i wykonawca przy Twoim nicku)
1. Wejdź na discord.com/developers/applications, **New Application**, nazwa np. `FluidPlayer` (ta nazwa pokaże się w Discordzie).
2. Skopiuj **Application ID** (sam numer; to nie jest hasło ani token).
3. W tej aplikacji, w zakładce **Rich Presence → Art Assets**, dodaj obrazek `build/icon.png` z tego repo pod nazwą **logo**.
4. W programie: Ustawienia, Znajomi i Discord, wklej Application ID i włącz „Status w Discordzie". Discord musi być uruchomiony.
5. W Discordzie usuń ręcznie dodaną grę „FluidPlayer" (Ustawienia użytkownika, Aktywność, Zarejestrowane gry), żeby nie dublowała statusu.
Okładek z Twoich plików nie da się pokazać, bo Discord potrzebuje publicznego adresu obrazka. Opcja „Okładka z internetu" szuka okładki w iTunes po tytule i wykonawcy (domyślnie wyłączona).

## Czego NIE wolno wrzucać do repozytorium
Muzyki, okładek, zdjęć profilowych, plików eksportu danych, haseł i tokenów. `.gitignore` blokuje większość z tych rzeczy.
