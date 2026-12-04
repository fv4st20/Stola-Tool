# StolarzCAD 3D — Wymiarowanie Kuchni, Szaf Wnękowych i Poddaszy

Natywna aplikacja okienkowa na Windows (Electron + React + TypeScript + Three.js, w 100% po polsku) dla stolarza meblowego do pełnego wymiarowania formatek frontów, elementów widocznych, korpusów, szuflad i pleców HDF, z interaktywną wizualizacją 3D oraz dwukierunkowym importem/eksportem arkuszy Excel (`.xlsx` / `.csv`).

## Główne możliwości

- **Pełny rozkrój mebli na wymiar**:
  - **Fronty i elementy widoczne**: fronty drzwi, szuflad i klap, blendy montażowe (lewa, prawa, górna, narożna), boki widoczne nakładane oraz cokoły.
  - **Korpusy i szuflady**: boki przelotowe lub stojące na wieńcu dolnym, wieńce pełne lub trawersy `100 mm` w szafkach dolnych, półki (ze skróceniem pod nut), przegrody pionowe, listwy dystansowe pod zawiasy oraz szuflady systemowe `16 mm` (Tandembox / Merivobox / Axis) i pełne skrzynki z płyty.
  - **Plecy HDF (`3 / 4 mm`)**: nakładane (`-2 mm` od krawędzi) lub wpuszczane w nut.
- **Wymiar gotowy vs wymiar cięcia i obrzeża ABS**:
  - Jednoczesne wyliczanie wymiaru gotowego (z okleiną) oraz wymiaru cięcia (bez okleiny) dla obrzeży `0 / 0.8 / 1.0 / 2.0 mm` na krawędziach `D1, D2, S1, S2` (`D1/D2` wzdłuż długości odejmowane od szerokości; `S1/S2` wzdłuż szerokości odejmowane od długości).
- **Zabudowy kuchenne (w tym w kształcie L)**:
  - 13 typów modułów kuchennych: szafki dolne drzwiowe, szufladowe (równe i własne podziały, ciągłość słoja), pod zlew, front zmywarki w zabudowie (bez korpusu), pod piekarnik, narożna ślepa i narożna L (front łamany), górne uchylne, klapy pojedyncze (HK) i podwójnie łamane (Aventos HF), opuszczany front bezuchwytowy oraz słupki wysokie (lodówka, piekarnik + mikrofala, cargo/spiżarnia).
  - Obsługa systemów bezuchwytowych Gola (`L` pod blatem, `C` między szufladami, Gola pionowa) oraz Tip-On.
- **Szafy wnękowe, drzwi przesuwne i skosy na poddaszu**:
  - **Skos boczny na froncie** (`lewy`, `prawy`, `obustronny`): ścianka kolankowa, szerokość pozioma skosu, automatyczny kąt `α°`, fronty trapezowe/trójkątne, wieniec skośny lub moduły schodkowe oraz niska strefa szuflad zewnętrznych.
  - **Skos tylny na plecach**: pionowa ścianka kolankowa z tyłu, zredukowana głębokość górna, boki i przegrody trapezowe (`β°`), automatyczne skracanie górnych półek i dwuczęściowe plecy HDF.
  - **Drzwi przesuwne aluminiowe (`2–5` skrzydeł)**: zakładki rączek pionowych, odjęcia torów i profili oraz podziały szprosami poziomymi (płyta `18 / 10 mm`, lustro `4 mm`, szkło Lacobel `4 mm`).
  - **Okucia i wiercenia Ø35 mm**: automatyczna liczba i rozstaw puszek zawiasów Ø35 mm z kontrolą wypadania puszki na krawędzi skośnej oraz zestawienie wszystkich okuć i arkuszy płyt `2800×2070 mm`.
- **Interaktywna scena 3D (Three.js) z detekcją kolizji**:
  - Widok z frontami, wnętrze korpusów i widok rozstrzelony z symbolami formatek, płynne otwieranie frontów/klap/szuflad/skrzydeł przesuwnych kliknięciem i suwakiem `0–100%`, linie wymiarowe `mm`, zapis rzutu `PNG` oraz geometryczna detekcja kolizji otwieranych drzwi uchylnych z pochyłym sufitem poddasza.
- **Dwukierunkowy Excel (`.xlsx` / `.csv`)**:
  - Eksport 7-arkuszowego skoroszytu zamówienia `.xlsx` (`Podsumowanie i Okucia`, `Fronty i Widoczne`, `Korpusy i Szuflady`, `Plecy HDF`, `Skosy i Przesuwne`, `Hurtownia e-Rozrys`, `Dane Projektu`) oraz plików `.csv` (`UTF-8 BOM`, średnik `;`) pod systemy *e-Rozrys* i *CutRite*.
  - Bezstratne ponowne wczytanie pełnego projektu 3D z pliku `.xlsx` oraz kreator importu zewnętrznych tabel `.xlsx` / `.csv` z mapowaniem kolumn.

## Szybki start

Wymagane środowisko: **Node.js 18+** (wraz z `npm`).

```bash
# 1. Instalacja zależności
npm install

# 2. Uruchomienie aplikacji w trybie deweloperskim (przeglądarka)
npm run dev
```

Na systemie Windows możesz również uruchomić aplikację jednym kliknięciem przez plik startowy:

```bat
Uruchom_Lokalnie.bat
```

Uruchomienie w oknie desktopowym Electron (po zbudowaniu `npm run build`):

```bash
npm run electron:dev
```

## Testy i weryfikacja typów

```bash
# Sprawdzenie ścisłych typów TypeScript
npm run typecheck

# Uruchomienie testów jednostkowych i integracyjnych (Vitest)
npm test
```

## Budowanie aplikacji Windows (`.exe`)

```bash
# Budowa rozpakowanego katalogu aplikacji (release/win-unpacked/StolarzCAD.exe)
npm run dist:dir

# Pełna budowa Windows (katalog win-unpacked + wersja portable .exe w release/)
npm run dist:win
```

## Skróty klawiszowe w aplikacji

- `Ctrl + Z` / `Ctrl + Y` — Cofnij / Ponów zmianę (historia 50 kroków)
- `Ctrl + E` — Otwórz okno Import / Eksport Excel (`.xlsx` / `.csv`)
- `Ctrl + S` / `Ctrl + O` — Zapisz / Wczytaj projekt (`.stolarz.json`)
- `Delete` — Usuń zaznaczony moduł z możliwością natychmiastowego cofnięcia
