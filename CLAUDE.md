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
- Maski obrazu (`UI.mask`: `pixel` domyślna | `halftone` Półtony | `columns` Kolumny, ustawienia w `UI.mk`, zakresy `MKR`, domyślne `MKD`): Półtony i Kolumny rysuje osobna kanwa WebGL2 `#mkc` (moduł `MK`, funkcje `mk*`, `mkFx` wołane z `scFx`; `#main[data-mk]` ukrywa `#glc`). Siatka komórek ma stały rozmiar w przestrzeni 2792×1564, a okładka jest mapowana na widoczny prostokąt `MW*qw` × `IM.mh`, więc kolejka i tryb immersyjny zmieniają tylko mapowanie. Fizyka na CPU (sprężyny, pierścienie od stopy), stan komórek w teksturze RGBA32F, okładka próbkowana w vertex shaderze. Każda maska ma własne przejście okładek (uMode: fala od środka dla Półtonów, od osi pionowej dla Kolumn). Widmo z `rdat` (analizator rytmu), bez niego syntetyczne z `RH`. Gdy maska jest aktywna, `matFx`/`glScene` nie są wołane.
- Ożywienie obrazu (moduł `CO` w `FluidPlayer.html`, `cutout.js` + `cutout-worker.js` w Electronie): model IS-Net (`models/isnet-general-use.onnx`, 170 MB, NIE w repozytorium, pobiera go `.github/workflows/release.yml` i `extraResources` dołącza do instalatora; lokalnie wrzuć plik do `models/`) wycina pierwszy plan okładki. Renderer skaluje okładkę do 1024², normalizuje jak rembg (`x/max - 0.5`) i wysyła `Float32Array` przez `fpApp.cutout`; `cutout.js` w procesie głównym uruchamia `utilityProcess` z `onnxruntime-node` (CPU, 2 wątki), który kończy się po 30 s bezczynności (oddaje pamięć). Wynik: maska 256×256 (R8) + statystyki (`fg`, `rt` = półprzezroczystość względem pierwszego planu, środek ciężkości). `coStrength` decyduje o czytelności (poza 0,8%..62% pierwszego planu lub `rt` ≥ 0,6 = nieczytelna, siła 0, zostają same maski). Cache: pamięć (24) i IndexedDB `plr-cut` (do 500), klucz = skrót 16×16 okładki, wersja `CO.ver`. Shader masek (`liv()` w `MKCV`) dostaje maski w jednostkach 3 i 4 (`MK.mt`), siłę `uCo`, środek `uCeA/uCeB` i rytm `uBt`. Wyłączone w skali `xs`, w przeglądarce (brak `window.fpApp.cutout`), dla maski Piksele i gdy `UI.mk.liv` = 0. Test: `python3 tools/test_cutout.py 6 9 3` (Electron pod xvfb; `FP_BIN` = spakowana wersja). Nie testowano na prawdziwym Windowsie (DLL onnxruntime, DirectML, antywirus).
- Kadr okładki dla okna głównego: `T.crop` = [x, y, w, h] (ułamki obrazu), `T.orig` = oryginał do 1600 px (tylko gdy kadr wybrany; bez `orig` kadr dotyczy `T.cover`). Okno `#wdlg` (`wcOpen/wcOk`, ramka o proporcjach `MW:MH`, zakres przybliżenia z rozmiaru obrazu). `paintWide` wkłada wycinek na pasmo pośrodku kwadratowej tekstury (tam, gdzie okno pokazuje okładkę przy `fit`=1), reszta to dalszy ciąg obrazu; używane w maskach Półtony/Kolumny i dla kształtu `wide` w Pikselach; miniatury (`coverBg`) bez zmian. Cutout dostaje migawkę `MK.cv` (`coSnap`), więc maska zgadza się z kadrem.
- Tryb kompaktowy (`SAFE`, `safeSet`): `#app.safe` ma przestrzeń projektową 2288×292 (`SW×SH`, `W`/`H` są zmienne), układ paska z CSS (bez `layApply`), `data-sz` zawsze `lg`; `frame()` nic nie rysuje, `glcResize`/`dock.resize` ustawiają kanwy 1×1, `coWanted()` = false, Electron: `fpApp.setSafe/getSafe/cutoutRelease`, okno z proporcjami 2288:292, poprzednie granice wracają po wyjściu. Nie niszczymy kontekstów GL (tekstury i programy zostają), więc zysk dotyczy głównie GPU/CPU od renderowania i procesu wycinania, nie całej pamięci.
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
- `tools/test_safe.py`: tryb kompaktowy w Electronie pod xvfb (rozmiar okna, proporcje, bufory GL, powrót). `WIDE=1 python3 tools/test_cutout.py` sprawdza wycinanie z kadrem okładki.
- `tools/stepper.py`: deterministyczny harness (podmienia `requestAnimationFrame`, `__step(n, dtms)`). Strona otwarta z `#test` udostępnia `window.__t` (S, TR, AUD, UI, SCN…) oraz `window.__sim` do wymuszania energii/beatu/trybu nocnego.
- Chrome: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- Uwaga: po `__step` zrzut ekranu może pokazać stary kadr GL. Odczekaj ~300 ms i zrób jeszcze jeden `__step(1,50)` przed zrzutem.
- Po zmianach sprawdź składnię: wyciągnij ostatni `<script>` i uruchom `node --check`.

## Znane braki
- Ożywienie obrazu działa tylko dla masek Półtony i Kolumny, nie dla Pikseli. Na 20 okładkach testowych model dawał czytelny pierwszy plan w ok. 1/3 przypadków. Licencja wag IS-Net nie jest wprost opisana w repozytorium DIS (kod Apache-2.0), więc nie rozpowszechniać instalatora publicznie bez sprawdzenia.
Equalizer to pseudo-szum (brak prawdziwego spektrum). Statystyki Profilu (128/12/1,2K) są na sztywno. Gwiazdy tylko w kształcie Zorza. Wydajność na prawdziwym GPU niezweryfikowana.
