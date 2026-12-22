# FluidPlayer: notatki dla Claude

Właściciel: Albert (pisze po polsku, odpowiadaj po polsku). Projekt prywatny, do użytku własnego. Oczekuje szczerego, rzeczowego mentora: bez automatycznej pochwały, z krytyką i alternatywą.

## Zasady, których nie wolno łamić
- Kod własny (clean-room). Bez ściągania audio z YouTube/Spotify itp. i bez masowego pobierania cudzej muzyki.
- Nie ukrywać ani nie zasłaniać osadzonego odtwarzacza YouTube (ToS).
- Do repozytorium nie trafia muzyka, okładki, zdjęcia profilowe, tokeny ani hasła. Tokena GitHub nigdy nie wstawiać do aplikacji.
- Bądź uczciwy co do testów: wszystko sprawdzano w symulacji (Playwright + SwiftShader, syntetyczne utwory), nie na prawdziwym GPU ani z prawdziwą muzyką.
- Ustawienia muszą zawsze odzwierciedlać aktualne funkcje aplikacji. Nie usuwaj istniejących funkcji bez prośby.

## Budowa (jeden plik `FluidPlayer.html`)
- Projektowa przestrzeń 2840×1612 (`#app`, skalowana przez `transform: scale`). `#main` to okno główne, `#bar` pasek odtwarzacza, `.ov` nakładki (`#prf` profil, `#ovlib` biblioteka, `#ovset` ustawienia). `#app.imm` = tryb immersyjny, `#app.pan` = otwarty panel.
- Stan: `S` (odtwarzanie), `TR` (utwory), `UI` (ustawienia wyglądu), `PF` (profil), `LST` (przesłuchany czas), `AUD` (dźwięk).
- localStorage: `plr.ui, plr.profile, plr.state, plr.social, plr.stats, plr.audio, plr.libview, plr.pls, plr.theme`. IndexedDB `plr-lib` (zaimportowane utwory, uchwyty folderów).
- Eksport/import (Ustawienia, Dane i wersja) obejmuje klucze z `DATA_KEYS`. Podczas importu `window.__imp` blokuje zapisy, żeby nie nadpisały zaimportowanych danych przed przeładowaniem.
- Scena WebGL: jedna kanwa `#glc`, shader `FMAT` (matryca znaków 20 px). Kształty (`sh`): 0 koło, 4 equalizer, 6 zorza, 7 szeroka, 10 płatki, 11 sześciokąt, 15 orbity, 16 galaktyka, 17 kafle, 18 krople (12 gwiazda, 13 księżyc, 14 wstęga odrzucone, kod w shaderze). Efekty (`fx`): 99 brak (domyślnie), 10–18 nowe efekty rytmiczne (stare 0–5 nieużywane, kod zostaje). Warianty zorzy (`av`): 0 klasyczna, 1 rozproszona, 2 iskry, 3 pył, 5 mgławica (4, 6, 7 odrzucone, kod zostaje w shaderze). Sceny: `profile` (zdjęcie profilowe pod maską) i `matrix` (okładka utworu).
- Maski (`UI.mask`: pixel/tiles/off): pixel = shader FMAT na `#glc`; tiles/off = kanwa 2D `#tlc` (`tlFx`, `TL`, `TPAL`, fizyka `tlPhys`); `#main[data-mask]` przełącza widoczność kanw. Ustawienia kafli: `UI.tn/tp/tk/tw`. Pola pikselowej maski (kształt, efekt, fala) widoczne tylko przy `mask=pixel`.
- Tryb nocny (`NT`): po długim słuchaniu przyciemnia i zwalnia. Głośność wpływa na wysokość fali (`SCN.vf`/`SCN.vn`).

- Rytm: `RH` (k/s/h obwiednie stopa/werbel/hi-hat, `n` licznik uderzeń, `a` czas od stopy, `iv` interwał). Analizator `ra` (fft 2048) przed kompresorem, `rhPump` na timerze 10 ms. Do shadera: `uRh`, `uRn`. `__sim.rh` nadpisuje RH w testach.
- Domyślny profil: Guest + losowe `guestNNNN`.

## Aplikacja Windows (Electron)
`main.js` (okno bez ramki, proporcje 2840:1612, jedna instancja, uprawnienie `fileSystem` dla wyboru folderu), `preload.js` wystawia `window.fpApp.minimize/close/getSize/setSize/toggleFull/onSize`. Rozmiar okna (1/3, 2/3, 3/3=pełny ekran) zapisuje `main.js` w `window.json` w `userData`; minimum 710 px szerokości. W HTML: jeśli jest `window.fpApp`, `<html>` dostaje klasę `el`, a pasek `#drag` służy do przeciągania. Instalator (NSIS) buduje `.github/workflows/release.yml` po pushu na `main` (wydanie tworzone, gdy wersja z `package.json` jest nowa; push tagów przez proxy sesji nie działa). Nie testowano na prawdziwym Windowsie. Test lokalny: Electron pod `xvfb-run` z `--remote-debugging-port` i Playwright `connect_over_cdp`.

## Układ okna (kolejka, skale, dock)
- `layApply()` liczy geometrię okna głównego, paska, suwaka, panelu `#qp` i docka z dwóch postępów: tryb immersyjny `IM.e` i panel kolejki `QK.e` (sterowane w `imTick`). Przy otwartej kolejce okno i pasek zajmują lewe 2/3 (od x=230 do 1869), panel prawą 1/3, a dock jest pionowy przy lewej ścianie (`dock.setLayout`). Szerokość sceny WebGL wynika z szerokości okna (`qw`).
- Dock (`dock`) liczy pozycje bąbli w bezwzględnych współrzędnych aplikacji; kanwa goo zmienia obszar (`REG`: A dół, V góra-lewo, T cała) zależnie od tego, gdzie są bąble.
- Skale: `fit()` ustawia `#app[data-sz]` = `xs` (<900 px szerokości aplikacji), `md`, `lg`. Reguły `xs` na końcu `<style>`.
- Program Electron: kliknięcia w pasku `#drag` (przeciąganie okna) przechwytują wszystko pod sobą, więc elementy interaktywne mają `-webkit-app-region: no-drag`, a `#drag` jest pierwszym dzieckiem `#app`.
- Discord: `discord.js` (własny klient IPC), konfiguracja i stan w `main.js` i `preload.js`, interfejs w Ustawieniach (`pg-soc`), wysyłanie stanu przez `dcPush()`. Test: atrapa serwera na gnieździe `XDG_RUNTIME_DIR/discord-ipc-0`.

## Testowanie
- `tools/stepper.py`: deterministyczny harness (podmienia `requestAnimationFrame`, `__step(n, dtms)`). Strona otwarta z `#test` udostępnia `window.__t` (S, TR, AUD, UI, SCN…) oraz `window.__sim` do wymuszania energii/beatu/trybu nocnego.
- Chrome: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Uwaga: po `__step` zrzut ekranu może pokazać stary kadr GL. Odczekaj ~300 ms i zrób jeszcze jeden `__step(1,50)` przed zrzutem.
- Po zmianach sprawdź składnię: wyciągnij ostatni `<script>` i uruchom `node --check`.

## Znane braki
Equalizer to pseudo-szum (brak prawdziwego spektrum). Statystyki Profilu (128/12/1,2K) są na sztywno. Gwiazdy tylko w kształcie Zorza. Wydajność na prawdziwym GPU niezweryfikowana.
