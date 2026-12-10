# StolarzCAD 3D (V3) — Rozkrój Kuchni, Szaf i Poddaszy (Kolankowa 100 cm), Blaty HPL CNC, Okleiny i Okucia ViyarPro

Natywna aplikacja okienkowa na Windows (Electron + React + TypeScript + Three.js, w 100% po polsku) dla stolarza meblowego do pełnego wymiarowania formatek frontów, elementów widocznych, korpusów, szuflad, pleców HDF i **blatów HPL z obróbką CNC**, projektowania na podkładzie rzutu domu z wyposażeniem AGD/RTV, podglądu przekrojów technicznych 2D oraz bezpośredniego eksportu do **ViyarPro (`viyar.pl`)** i arkuszy Excel (`.xlsx` / `.csv`).

## Co nowego w wersji V3

- **29 typów modułów meblowych (+13 nowych szafek kuchennych)**:
  - **Dolne i wyspowe**: Cargo dolne (`150–300 mm`), szafka pod płytę indukcyjną/gazową z przegrodą termiczną i szufladami, szafka narożna *Magic Corner / LeMans*, wysuwany sortownik śmieci, regał otwarty / butelczarka na wino oraz moduł wyspowy / półwyspowy z plecami meblowymi `18 / 19 mm`.
  - **Górne, narożne, witryny i antresole**: Cargo górne, szafka pod okap do zabudowy (wkład / teleskop, kanał `Ø150`), szafka z ociekarką bez pełnego dna, szafka górna narożna L, szafka górna narożna ukośna `45°`, witryna przeszklona w ramce aluminiowej **BelViso Glass** oraz głęboka antresola podsufitowa.
- **Moduł blatów kuchennych HPL (38 mm i kompakt 12 mm) + docięcie łączeń w ViyarPro**:
  - Automatyczny podział ciągów dolnych i wyspowych na odcinki blatów (*Egger / Kronospan HPL 38 mm* oraz *Kompakt HPL 12 mm Fenix / Marmur*).
  - **Docięcie łączenia blatu CNC pod ViyarPro**: zamek **Eurozłącze CNC** (automatyczny naddatek `+10 mm` / `5 / 23 mm` na blacie dochodzącym, wybór blatu przelotowego *Ściana główna* vs *Ramię boczne L*, gniazda śrub ściągających `22 mm` dla HPL `38 mm` oraz `8 mm K-TOP` dla kompaktów `12 mm`), **zacięcie narożne `45°` CNC** lub połączenie na listwę prostą + automatyczny podział odcinków `> 4100 mm`.
  - Wycięcia CNC pod płyty grzewcze (`Indukcja 60`, `Indukcja 80`, `Indukcja 90 z wyciągiem`, `Gaz na szkle 60` — montaż nakładany lub zlicowany w HPL `12 mm`) i zlewy, z kontrolą bezpiecznych marginesów od krawędzi/złącza oraz eksportem `.dxf` R12 (`CONTOUR`, `CUTOUT_AGD`, `EUROJOINT_CNC`), `.project` XML i `.xlsx`.
- **Fronty w okleinie ViyarPro (`viyar.pl`)**:
  - **BelViso Folia PVC** (Alfatherm Serica mat, dekory drewna, fronty ryflowane / lamelowe — zamawiane na wymiar gotowy `0 mm` odjęcia obrzeża), **BelViso Fornir naturalny i modyfikowany ALPI** (z obrzeżem fornirowym `1 mm` i ciągłością słoja), płyty strukturalne **Cleaf** (PUR `1 mm`) oraz witryny **BelViso Glass**.
- **Systemy prowadnic szuflad i mechanizmy drzwi przesuwnych Viyar.pl z blokadą błędów**:
  - **Prowadnice**: *Blum Merivobox*, *Blum Tandembox Antaro*, *Blum Movento* (do skrzynek drewnianych ze sprzęgłami), *Hettich AvanTech YOU*, *Hettich Quadro V6* oraz *Muller Box Profi* — z dokładnymi odjęciami dna/tyłu i automatycznym doborem długości `NL` do głębokości korpusu (także pod skosem dachu!).
  - **Drzwi przesuwne**: *Starke Slim*, *Starke Classic*, *Sevroll Concordia*, *Hettich TopLine L* — pełne zestawienie szyn dwutorowych, wózków łożyskowanych, samodomykaczy, rączek, szczotek i uszczelek, **automatyczne cofnięcie półek i przegród o `95 mm` pod tor** oraz matematyczna detekcja **strefy martwej szuflad wewnętrznych** (`SLIDING_DRAWER_DEAD_ZONE`).
- **4 gotowe, w 100% bezbłędne projekty pod rzut domu (ścianka kolankowa poddasza `100 cm` = `1000 mm`)**:
  1. *Parter — Kuchnia L 273×421 cm z Cargo, Indukcją 80 i Antresolami*
  2. *Parter — Kuchnia z Półwyspem, Magic Corner i Blatem Kompakt 12 mm*
  3. *Poddasze — Pokój lewy 11,23 m² (319×512 cm, Ścianka kolankowa 100 cm, Szafa przesuwna Starke + komoda pod skosem)*
  4. *Poddasze — Pokój prawy 12,93 m² (356×512 cm, Ścianka kolankowa 100 cm, Garderoba na skosach w okleinie BelViso)*

## Funkcje V2 i V1

- **Kalibracja rzutu domu (`JPG / PNG / WEBP`)**: 2-punktowa kalibracja skali z linii wymiarowej, kalkulator skosu z linii `LINIA H=140 cm` i `LINIA H=220 cm` (domyślna ścianka kolankowa `1000 mm` = `100 cm`) oraz podkład 1:1 na podłodze w 3D i w ortogonalnym widoku **Rzut 2D (Plan)**.
- **Wyposażenie AGD / RTV, okna, drzwi i piony + `Drag & Drop` 3D/2D**: 10 obiektów wyposażenia z kontrolą kolizji i luzu wibracyjnego pralki (`min. 15 mm`) oraz przeciąganie myszką z przyciąganiem magnetycznym `20 mm` (`Shift`/`Alt` ruch swobodny, `R` obrót o `90°`).
- **Przekroje 2D i dwukierunkowy eksport**: przekrój boczny `A-A`, rysunki wykonawcze CNC formatek i blatów, eksport **ViyarPro** (`.project` XML, `.csv`, `.dxf` R12) oraz wieloarkuszowy **Excel `.xlsx`** i `.csv` (*e-Rozrys* / *CutRite*).

## Szybki start

Wymagane środowisko: **Node.js 18+** (wraz z `npm`).

```bash
# 1. Instalacja zależności
npm install

# 2. Uruchomienie aplikacji w trybie deweloperskim (przeglądarka)
npm run dev
```

Na systemie Windows dostępny jest również skrypt uruchamiający serwer lokalny jednym kliknięciem:

```bat
Uruchom_Lokalnie.bat
```

## Testy i weryfikacja typów

```bash
# Ścisła kontrola typów TypeScript
npm run typecheck

# Testy jednostkowe i integracyjne (Vitest)
npm test
```

## Budowanie aplikacji Windows (`.exe`)

```bash
# Budowa katalogu aplikacji Windows (release/win-unpacked/StolarzCAD.exe)
npm run dist:dir

# Pełna budowa Windows (win-unpacked + portable .exe w release/)
npm run dist:win
```

## Skróty klawiszowe

- `Przeciągnij LPM` (w 3D lub `Rzut 2D`) — Przesuwanie szafki / sprzętu AGD z przyciąganiem magnetycznym (`Shift` lub `Alt` wyłącza przyciąganie)
- `R` — Obrót zaznaczonej szafki lub obiektu AGD/RTV o `90°`
- `Delete` — Usunięcie zaznaczonej szafki lub obiektu z możliwością cofnięcia
- `Ctrl + Z` / `Ctrl + Y` — Cofnij / Ponów zmianę (50 kroków historii)
- `Ctrl + E` — Otwórz okno Eksportu / ViyarPro / Importu Excel
- `Ctrl + S` / `Ctrl + O` — Zapisz / Wczytaj projekt (`.stolarz.json`)
