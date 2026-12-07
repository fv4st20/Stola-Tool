# StolarzCAD 3D (V2) — Wymiarowanie Kuchni, Szaf i Poddaszy, Rzut Domu, AGD/RTV i ViyarPro

Natywna aplikacja okienkowa na Windows (Electron + React + TypeScript + Three.js, w 100% po polsku) dla stolarza meblowego do pełnego wymiarowania formatek frontów, elementów widocznych, korpusów, szuflad i pleców HDF, projektowania na podkładzie rzutu domu z wyposażeniem AGD/RTV, podglądu przekrojów technicznych 2D oraz bezpośredniego eksportu do **ViyarPro (`viyar.pl`)** i arkuszy Excel (`.xlsx` / `.csv`).

## Co nowego w wersji V2

- **Wgrywanie projektu domu (rzut architektoniczny `JPG / PNG / WEBP`)**:
  - Kalibracja skali 2 kliknięciami na dowolnej linii wymiarowej rzutu (`px -> mm`), kadrowanie pomieszczenia oraz wyświetlanie podkładu 1:1 na podłodze w scenie 3D i w widoku **Rzut 2D (Plan)**.
  - Kalkulator skosu dachu z linii poddasza **`LINIA H=140 cm`** oraz **`LINIA H=220 cm`** wyliczający automatycznie wysokość ścianki kolankowej i kąt połaci `α°`.
  - Wbudowane gotowe projekty na rzucie domu: *Parter — Aneks kuchenny 421×273 cm + AGD i Viyar* oraz *Poddasze — Pokój 319×512 cm (H=140/220) + RTV 65"*.
- **Wyposażenie AGD / RTV, okna, drzwi i przeszkody budowlane**:
  - 10 obiektów 3D/2D: lodówka wolnostojąca, pralka (z kontrolą luzu wibracyjnego `min. 15 mm`), suszarka, telewizor `55"–75"`, zmywarka wolnostojąca, kuchenka z okapem, okno z parapetem, drzwi ze strefą otwierania, pion kanalizacyjny `20×20 cm` oraz grzejnik.
  - Automatyczna detekcja kolizji szafek z obiektami AGD/pionami, ostrzeżenie o zbyt małym luzie przy pralce oraz o zasłonięciu światła okna wysoką zabudową.
- **Przeciąganie szafek i sprzętów myszką (`Drag & Drop` 3D i Rzut 2D)**:
  - Swobodne przestawianie szafek i wyposażenia lewym przyciskiem myszy na podłodze w 3D oraz w ortogonalnym widoku **Rzut 2D (Plan)**.
  - Magnetyczne przyciąganie (`20 mm`) do ścian pomieszczenia, boków sąsiednich szafek oraz sprzętów AGD z uwzględnieniem wymaganych luzów (`Shift` / `Alt` — ruch swobodny `1 mm`, `R` — obrót o `90°`, pojedynczy zapis ruchu do `Ctrl+Z`).
- **Katalog płyt, obrzeży i frontów Viyar (`viyar.pl`) + własne materiały**:
  - Wbudowany katalog popularnych płyt i frontów z oferty Viyar Polska (*Egger, Kronospan, BelViso MDF lakier mat / J-Pull / ramiak Shaker, AGT Supramat, Fenix NTM*) z kodami artykułów Viyar i rzeczywistymi formatami arkuszy (`2800×2070`, `2750×1220`, `3050×1300 mm`).
  - Kreator dodawania własnych płyt, frontów i obrzeży z `viyar.pl` zapisywany trwale w aplikacji.
- **Przekroje techniczne 2D oraz bezpośredni eksport do ViyarPro**:
  - Przekrój boczny `A-A` i widok frontowy szafki oraz rysunek wykonawczy CNC wybranej formatki/frontu (wymiar gotowy vs piłowy, obrzeża `D1/D2/S1/S2`, współrzędne puszek `Ø35×13 mm`, nut pod HDF, frezowania BelViso, skosy poddasza).
  - Eksport natywnego pliku projektu **ViyarPro (`.project` XML — GibLab/Viyar)** z materiałami, obrzeżami i operacjami CNC, tabel **`.csv` pod konstruktor ViyarPro** oraz konturów 2D **`.dxf` (AutoCAD R12)** dla elementów skośnych i frezowanych frontów.

## Pełny zakres stolarski (V1 + V2)

- **Pełny rozkrój mebli**: fronty i elementy widoczne (blendy, boki nakładane, cokoły), korpusy (boki przelotowe lub na wieńcu, trawersy `100 mm` lub pełny wieniec), szuflady systemowe `16 mm` (Tandembox / Merivobox / Axis) i skrzynkowe z płyty, plecy HDF (`nakładane` lub `wpuszczane w nut`) oraz systemy drzwi przesuwnych ze szprosami i lustrem.
- **Wymiar gotowy vs wymiar cięcia**: automatyczne odejmowanie grubości obrzeży `0 / 0.8 / 1.0 / 2.0 mm` (`D1, D2` wzdłuż długości odejmowane od szerokości; `S1, S2` wzdłuż szerokości odejmowane od długości).
- **Skosy poddaszowe i kolizje 3D**: skos boczny (`L / P / obustronny`) oraz skos tylny na plecach szafy + geometryczna detekcja uderzenia otwieranego skrzydła drzwi o pochyły sufit poddasza.
- **Dwukierunkowy Excel (`.xlsx` / `.csv`)**: 7-arkuszowy skoroszyt zamówienia `.xlsx` (z kodami Viyar i bezstratnym zapisem całego projektu 3D w arkuszu `Dane Projektu`), eksport `.csv` dla *e-Rozrys* / *CutRite* oraz kreator importu zewnętrznych arkuszy z mapowaniem kolumn.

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
