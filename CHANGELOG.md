# Changelog

## 0.13.0 (26.12.2026)
- **Host dla telefonu** (Ustawienia, Społeczność, „Host dla telefonu”; tylko w programie na Windows): komputer udostępnia bibliotekę aplikacji na telefon. Serwer HTTP w procesie głównym (`host.js`) bierze dane z okna programu przez IPC (utwory są Blobami w rendererze), więc nie trzeba wskazywać żadnego folderu. Endpointy: lista biblioteki z wersją (`rev`), audio z obsługą Range (po 1 MB), okładki 160/480 px z pamięcią podręczną. Dostęp: tylko z tego komputera i z sieci Tailscale (opcjonalnie też z sieci lokalnej), zawsze z tokenem (porównanie w stałym czasie, blokada po serii błędnych prób). Link do sparowania i kod QR, nowy token, zmiana portu, „nie usypiaj komputera”, opcjonalny autostart. Token i ustawienia leżą w `host.json` w folderze danych programu, nie w localStorage i nie w eksporcie.
- **Aplikacja na Androida** (`mobile/` = klient, `mobile-app/` = powłoka Capacitor, APK buduje `.github/workflows/release-android.yml` i dołącza do wydania obok instalatora): biblioteka, playlisty z szukaniem, wykonawcy, odtwarzacz, kolejka (przeciąganie), ekran „Host i pamięć”, widok offline. Streamuje tylko odtwarzane utwory; opcjonalna pamięć podręczna z limitem (najstarsze znikają) i dociąganie następnych utworów. Kolejka, pozycja i kopia biblioteki zapisują się na telefonie. Granie w tle: własny plugin `FpMedia` (usługa pierwszoplanowa, powiadomienie z przyciskami, ekran blokady).
- Klient mobilny działa też w Chrome na telefonie: host serwuje go pod `http://adres:port/` (link do sparowania otwiera go od razu).
- Nowe testy: `tools/test_host.js` (host bez Electrona), `tools/test_host_electron.py` (prawdziwy Electron), `tools/test_mobile.py` + `tools/mock_host.js` (klient w widoku telefonu).
- Nie sprawdzono na prawdziwym telefonie ani na prawdziwym Windowsie: APK kompiluje się tylko w GitHub Actions, a granie w tle, zapora Windows i Tailscale wymagają próby na sprzęcie.

## 0.12.6 (25.12.2026)
- Wzory i Mozaika: okładka znów widoczna. Gęstość wzoru liczona jest z jasności samego obrazu (efekty rytmu dodają tylko ok. 35%), więc jasne okładki nie zamieniają się w białą plamę. Piksele wzoru mają prawdziwy kolor okładki z danego punktu (wcześniej jeden kolor na kafelek, a w 0.12.5 prawie biel), a wyłączone piksele pokazują okładkę przyciemnioną.
- Suwak „Okładka pod znakami i wzorami” działa teraz dla ASCII, Wzorów i Mozaiki (domyślnie 60%); przy Kwadratach go nie ma.
- Krzywa jasności wzorów łagodniejsza (pełne wypełnienie dopiero w najjaśniejszych miejscach).

## 0.12.5 (25.12.2026)
- ASCII: okładka widoczna pod znakami. Nowy suwak „Okładka pod znakami” (Ustawienia, Wygląd, tylko przy stylu ASCII; 0–100%, domyślnie 60%). Okładka jest próbkowana na poziomie piksela (gładko, nie komórkami), przyciemniona i dodatkowo przyciemniana pod samym znakiem, żeby znaki zostały czytelne.
- Nowy styl siatki „Mozaika” (obok Kwadratów, Wzorów i ASCII): drobne kafelki 8×8 pikseli ekranu wyrównane do siatki ekranu (mikropiksel = 1 piksel, w większych oknach 2 lub 3), te same rodziny wzorów co Wzory, ale rzadziej okres 2 (szachownice), bo przy 1 px wyglądają jak szary raster. Działa w każdym rozmiarze okna, bez powrotu do kwadratów. Domyślnie nadal Kwadraty.
- Spójność regionów wzorów liczona z pozycji w przestrzeni projektowej (a nie z numeru komórki), żeby rozmiar regionów nie zależał od rozmiaru kafelka.

## 0.12.4 (25.12.2026)
- Styl siatki ASCII (Ustawienia, Wygląd, obok Kwadratów i Wzorów): obraz z prawdziwych znaków ` . : - = + * # % @ ` w wysokich komórkach 24×44 (ok. 1:2), znak wybierany z jasności. Atlas znaków rysowany systemowym fontem monospace (Cascadia/Consolas/DejaVu) z mipmapami. Kolor znaku to pastelowa wersja koloru okładki z lekkim, powoli płynącym przesunięciem barwy; tło czarne. Znaki zmieniają się z rytmem. Działa z Głębią z pierwszego planu (drobniejsze znaki na postaci). Poniżej ok. 6 px na znak wraca do kwadratów.
- Wzory przerobione: zamiast szumu uporządkowane kafelki 8×8 z krat, rombów, krzyży, ukośnych X, kółek i macierzy dithera Bayera, w twardych czarno-białych pikselach (lekki odcień okładki). Rodziny wzorów tworzą spójne obszary, które powoli się przesuwają; część komórek przelosowuje się na uderzeniach rytmu.
- Komórki sceny Piksele mają teraz rozmiar jako wektor (potrzebne dla ASCII); styl Kwadraty bez zmian.

## 0.12.3 (25.12.2026)
- Styl siatki w scenie Piksele (Ustawienia, Wygląd): obok klasycznych Kwadratów nowe Wzory. Komórka ma 32 px i jest wypełniona symetrycznym wzorem z mikropikseli 8×8 (4×4 w komórkach pierwszego planu przy włączonej głębi); gęstość wzoru niesie jasność. Wzory przelosowują się powoli, a ok. 35% komórek na każdym uderzeniu rytmu. Gdy mikropiksele wypadają poniżej ok. 1,8 px na ekranie (najmniejsze okno), styl automatycznie wraca do kwadratów. Domyślnie nadal Kwadraty.
- Optymalizacje: po wycięciu pierwszego planu okładka (zdekodowany obraz lub migawka) jest zwalniana z pamięci; w każdej klatce nie powstają już nowe tablice typowane dla pierścieni i fal.

## 0.12.2 (25.12.2026)
- Scena Piksele: opcja „Głębia z pierwszego planu” (Ustawienia, Wygląd; domyślnie wyłączona). Model wycinania (ten sam co w Półtonach i Kolumnach) znajduje pierwszy plan okładki, a siatka rysuje go dwa razy drobniej (komórki 10 zamiast 20), z lekko przyciemnionym tłem. Znaki maski zostają widoczne, ale pierwszy plan jest ostrzejszy. Wycięcie podąża za obrazem, więc działa w dowolnym miejscu okna, także przy kształcie „Okładka na całą szerokość”; nie działa przy Zorzy i tam, gdzie model nie znajdzie czytelnego pierwszego planu (wtedy zwykła siatka). Tylko w programie na Windows; wyniki wycinania są w tej samej pamięci podręcznej co dla Półtonów i Kolumn.

## 0.12.1 (25.12.2026)
- Jasność okładki w oknie głównym: automatyczne przyciemnianie jasnych okładek (Ustawienia, Wygląd; domyślnie włączone, ciemnych okładek nie rusza), wspólny suwak korekty 50–150% oraz osobna korekta dla jednego utworu w oknie „Kadr i jasność okładki" (Edytuj utwór) z podglądem na żywo. Zmiana jest natychmiastowa, bez animacji przejścia. Dotyczy masek Półtony i Kolumny oraz sceny Piksele (tu słabiej, bo scena sama przyciemnia). Zdjęcie profilowe nie jest korygowane. Model wycinania liczy się na okładce bez korekty, więc cache wycięć działa tak samo.

## 0.12.0 (25.12.2026)
- Usunięta maska „Burza" (kod, ustawienia i opis). Zapisana w ustawieniach wraca do domyślnej maski Piksele.
- Edycja utworu: po wybraniu obrazka otwiera się okno „Kadr okładki w oknie głównym". Ramka ma proporcje okna głównego i mieści się w obrazie: można ją przesuwać (przeciąganie, strzałki) i przybliżać (suwak, kółko, plus i minus), a zbyt mały obraz nie pozwala na duże przybliżenie. Wybrany wycinek trafia na okno główne (maski Półtony i Kolumny oraz kształt „Szeroka" w masce Piksele); miniatury i pasek odtwarzacza dalej pokazują środek okładki. Przycisk „Kadr w oknie głównym" w formularzu pozwala poprawić kadr później, „Bez wycinka" przywraca domyślny wygląd. Oryginał obrazka (do 1600 px) zapisuje się razem z kadrem tylko wtedy, gdy kadr został wybrany.
- Tryb kompaktowy: osobny przycisk w prawym górnym rogu, z dala od minimalizacji i zamknięcia (skrót K, także w Ustawieniach, Odtwarzanie). Program zwija się do wąskiego odtwarzacza (okno 2288:292, w Electronie około 1100 px szerokości, rozmiar da się zmieniać z zachowaniem proporcji) z okładką, tytułem, przyciskami, głośnością i paskiem postępu. Wyłącza scenę WebGL, dock, kolejkę, wyszukiwarkę i Ożywienie obrazu, zmniejsza bufory GL do 1×1 i od razu kończy proces wycinania. Poprzedni rozmiar i położenie okna wracają po wyjściu z trybu; tryb jest zapamiętywany.

## 0.11.2 (24.12.2026)
- Wyszukiwarka biblioteki: przycisk z lupą na lewo od suwaka głośności (w skali 1/3 ukryty) i skrót „/". Okienko z polem szukania przeszukuje tytuły i wykonawców utworów z biblioteki, ignoruje wielkość liter i polskie znaki, a cyrylicę dopasowuje po łacinie (np. „matriarhat" znajdzie „МАТРИАРХАТ"). Toleruje literówki i przestawione litery (podpowiada „Czy chodziło o:"). Strzałki i Enter wybierają wynik, Esc zamyka. Lista ostatnich wyszukiwań (do 8, z Wyczyść i usuwaniem pojedynczych) jest w danych eksportu.
- Poprawka: numer wersji w Ustawieniach (Dane i wersja) pokazywał 0.9.9.

## 0.11.1 (23.12.2026)
- Biblioteka: prawy przycisk myszy na utworze (gdziekolwiek w wierszu, na liście utworów i w playliście) otwiera krótkie menu z dwiema opcjami: „Edytuj utwór" i „Usuń z biblioteki". Trzy kropki przy utworze działają jak dotąd (pełne menu).

## 0.11.0 (23.12.2026)
- Nowa maska obrazu „Burza" (Ustawienia, Wygląd, Maska obrazu): trójwymiarowa spirala ok. 160 do 260 tys. cząsteczek wokół postaci z okładki i widza. Kolory, punkt światła i tło bierze z okładki. Stopa i werbel przyspieszają obrót i pompują spiralę, silne uderzenia ją rozszerzają. Przy starcie cząsteczki odrywają się od zewnątrz do środka, po pauzie wygasają, a zmiana utworu płynnie przechodzi do nowej okładki.
- Postać wycięta przez model (Ożywienie obrazu, tylko program na Windows) stoi w środku z jasną obwódką i postrzępionym konturem; przed jej twarzą cząsteczki są wygaszane. Okładki, których model nie wytnie, a także przeglądarka i skala 1/3, dostają burzę bez postaci.
- Na wierzchu leży maska pikseli (siatka komórek 19 px). Suwak „Maska pikseli": 0 bez maski, 1 Lekka, 2 Średnia (domyślna), 3 Pełna. Suwak „Gęstość burzy". Liczba cząsteczek sama się zmniejsza, gdy klatki trwają dłużej niż 24 ms (w skali 1/3 maksymalnie 25 tys.).
- Wzory ruchu spirali oparte na dokumencie „burza z okładki". Nie ma jeszcze: trybu OverDrive, plakietki w bibliotece, analizy biblioteki w tle, orbit i smug.
- Testowane tylko w symulacji (SwiftShader na procesorze, prawdziwe okładki i maski z modelu); wydajność na prawdziwej karcie graficznej nie jest zmierzona.

## 0.10.0 (23.12.2026)
- Ożywienie obrazu (tylko program na Windows, maski Półtony i Kolumny): model IS-Net wycina pierwszy plan okładki. Postać lub obiekt pulsuje i odpycha kulki w rytm stopy, werbla i hi-hatu, tło ciemnieje i powoli dryfuje, krawędź postaci błyska na hi-hacie. W Kolumnach postać wyłania się zza słupków i rozjaśnia na stopie. Suwak „Ożywienie obrazu" w ustawieniach maski (0 wyłącza), pod nim komunikat o stanie.
- Okładka nieczytelna dla modelu (rozmyty lub rozlany pierwszy plan, brak wyraźnej postaci) jest wykrywana automatycznie: efektu nie ma, zostają same maski. Na 20 okładkach testowych czytelnych było 7, a 13 odrzucono.
- Liczenie dzieje się w osobnym procesie, raz dla każdej okładki (ok. 2 do 4 s na procesorze, bez GPU), a wynik trafia do pamięci podręcznej (IndexedDB, do 500 okładek, cały album liczy się raz). Po 30 s bezczynności proces z modelem się kończy i oddaje pamięć (w trakcie pracy ok. 500 MB).
- Model (170 MB) nie leży w repozytorium: pobiera go Actions podczas budowy i dołącza do instalatora. W przeglądarce i w najmniejszym oknie (1/3) ożywienie jest wyłączone.
- Skala 1/3: ukryty tytuł i wykonawca utworu (przysłaniały przyciski), w pasku zostaje większa okładka (nazwa utworu w podpowiedzi po najechaniu).
- Optymalizacja: timer analizatora rytmu (co 10 ms) wyłącza się po 1,5 s pauzy; nieruchoma scena przy pauzie liczy co trzecią klatkę zamiast co drugiej.
- Ustawienia, Wygląd: nowa „Maska obrazu": Piksele (dotychczasowa siatka znaków, domyślna), Półtony i Kolumny. Każda z nowych masek ma własną fizykę, własne ustawienia (rozmiar, wielkość lub czułość, siła, zasięg kursora, widoczność okładki w tle, reakcja na dźwięk, prędkość) i własną animację przejścia przy zmianie utworu. Wybór jest zapamiętywany i wchodzi do eksportu danych.
- Półtony: okładka z kulek na sprężynach. Stopa wysyła pierścień uderzeniowy, werbel nadyma pas i ślizga go na boki, hi-hat błyska punktami, widmo pompuje wielkość kulek, kursor robi okno, kliknięcie jest uderzeniem. Przejście: fala od środka kurczy kulki, więc widać je osobno z przerwami, i odsłania nową okładkę.
- Kolumny: equalizer z segmentów, z kolorami okładki. Wysokość to pasmo widma (bas pośrodku), nasadki spadają na grawitacji. Przejście: kolumny zapadają się od środka na boki, na dnie zmieniają okładkę i odrastają.
- Widmo dla masek pochodzi z analizatora rytmu (prawdziwy dźwięk); bez analizatora (np. YouTube) jest syntetyczne z obwiedni rytmu.
- Półtony: każda okładka ma własną normalizację jasności (jasne okładki nie zlewają się w białą plamę, kulki mają mniejszy zakres promienia).
- Nowy suwak „Kadr okładki" (maski Półtony i Kolumny): 1 = okładka na całą szerokość (przycina górę i dół), mniej = widać całą okładkę na środku, a boki wygasają.
- Maski działają z kolejką, trybem immersyjnym, trybem nocnym i we wszystkich skalach okna. Opcje kształtu i efektu matrycy są ukryte, gdy wybrana jest maska Półtony lub Kolumny.
- Usunięta maska kafelkowa z 0.9.8 (zastąpiona nowymi maskami).
- Testowane w symulacji (Electron pod xvfb z prawdziwym modelem i 20 prawdziwymi okładkami, SwiftShader, syntetyczny rytm), nie na prawdziwym Windowsie ani GPU.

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
