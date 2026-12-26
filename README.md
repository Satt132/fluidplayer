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

## Telefon (Android): host na komputerze
Komputer jest źródłem muzyki, telefon tylko ją odtwarza (bez pobierania całej biblioteki).
1. Zainstaluj **Tailscale** na komputerze i na telefonie (darmowy do użytku osobistego), zaloguj oba na to samo konto. Do routera nic nie otwieraj.
2. W programie na Windows: Ustawienia, Host dla telefonu, włącz. Przy pierwszym włączeniu Windows zapyta o zaporę: zezwól (sieci prywatne, a jeśli pyta też o publiczne, to i tam).
3. Na telefonie zainstaluj plik `.apk` z zakładki Releases (Android zapyta o zgodę na instalację z tego źródła; od 2026 Android może wymagać dodatkowego potwierdzenia dla aplikacji spoza sklepu). Alternatywa bez instalacji: otwórz link do sparowania w Chrome na telefonie.
4. Skopiuj w programie „Link do sparowania” i wklej go w aplikacji (albo zeskanuj kod QR aparatem i otwórz link w Chrome).
5. Na spacer: włącz hosta, wyjdź. Komputer musi być włączony i nie może spać. Po powrocie wyłącz hosta.
Aktualizacje APK instalują się na starej wersji tylko wtedy, gdy podpis jest ten sam. Najpewniej: dodaj w repozytorium cztery sekrety (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) z własnym kluczem; bez nich workflow trzyma klucz w pamięci podręcznej Actions, a gdy GitHub ją usunie, trzeba odinstalować starą aplikację przed instalacją nowej (tracisz tylko pamięć podręczną i sparowanie).

## Discord (tytuł i wykonawca przy Twoim nicku)
1. Wejdź na discord.com/developers/applications, **New Application**, nazwa np. `FluidPlayer` (ta nazwa pokaże się w Discordzie).
2. Skopiuj **Application ID** (sam numer; to nie jest hasło ani token).
3. W tej aplikacji, w zakładce **Rich Presence → Art Assets**, dodaj obrazek `build/icon.png` z tego repo pod nazwą **logo**.
4. W programie: Ustawienia, Znajomi i Discord, wklej Application ID i włącz „Status w Discordzie". Discord musi być uruchomiony.
5. W Discordzie usuń ręcznie dodaną grę „FluidPlayer" (Ustawienia użytkownika, Aktywność, Zarejestrowane gry), żeby nie dublowała statusu.
Okładek z Twoich plików nie da się pokazać, bo Discord potrzebuje publicznego adresu obrazka. Opcja „Okładka z internetu" szuka okładki w iTunes po tytule i wykonawcy (domyślnie wyłączona).

## Czego NIE wolno wrzucać do repozytorium
Muzyki, okładek, zdjęć profilowych, plików eksportu danych, haseł i tokenów. `.gitignore` blokuje większość z tych rzeczy.
