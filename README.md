# trading-panel

Qrup üçün **mini TradingView**: OANDA datası üzərində qrafik və onun üstündə ZEN indikatorunun nəticələri (SD, SMT-F, SSMT və s.). Məqsəd əvvəlcə bu nəticələrin TradingView-dakı ilə eyni olduğunu yoxlamaq, sonra layihəni strategiya üzrə təlim oyununa çevirməkdir (replay, ssenarilər).

İndikatorun Pine mənbəyi bu repoya daxil deyil: o, lokalda saxlanılır və port üçün **yeganə həqiqət mənbəyidir**.

> Ətraflı gündəlik (qərarlar, testlər, tapılan buglar): [docs/PROGRESS.md](docs/PROGRESS.md)

---

## Vəziyyət

| Phase | Nə | Status |
|---|---|---|
| 0 | Araşdırma: data, indikator, partnyorlar | ✅ |
| 1 | Data qatı: OANDA client, SQLite store, resample, sync, validate | ✅ kod hazırdır · ⏳ **real sync hələ işə salınmayıb** |
| 2 | Backend (FastAPI): instruments, candles, indicators | ✅ |
| 3 | Frontend: chart viewer | ✅ |
| 4 | İndikatorun Python portu + overlay-lər | 🟡 **SD, SMT-F, SSMT, SMT (Swing) hazırdır**; 5AM/9AM modelləri və DFR növbədədir |
| canlı | Canlı data: OANDA qiymət axını, qrafikdə formalaşan şam, hər dəqiqə avtomatik sinxron | ✅ (indikatorların canlı yenilənməsi sonra) |
| çəkmə | Çəkmə alətləri (trend, Fib, Long/Short, Gann, düzbucaqlı, Elliott ABC, mətn, xətlər) + qrafik ayarları | ✅ |
| 5 | TradingView ilə parity testləri | 🟡 alət hazırdır ([docs/PARITY.md](docs/PARITY.md)) · ⏳ real data və TradingView export-u lazımdır |
| sonra | Replay rejimi, təlim oyunu, ssenarilər | v1-dən kənar |

---

## Plan (v1)

1. **Data:** əsas aktivlər `XAU_USD` və `NAS100_USD`, partnyorlar indikatordakı kimi: `XAG_USD`, `XCU_USD`, `XAU_EUR` (qızıl) və `SPX500_USD`, `US30_USD` (Nasdaq). Ən çox 5 il tarix (2026-12-04-də 2 ildən artırıldı). Saxlanılır: M1 (əsas data) və OANDA-nın öz M5, M15, H1, H4, D, W şamları.
2. **Resample:** gün 17:00 New York-da dəyişir (DST nəzərə alınır), H4 şamları 17, 21, 01, 05, 09, 13 NY-də açılır.
3. **API:** şamlar (sola scroll üçün səhifələmə ilə) və indikator obyektləri.
4. **Viewer:** yan-yana iki qrafik (əsas aktiv və partnyor), vaxt oxu və crosshair sinxrondur, vaxt zonası NY / Bakı / UTC arasında dəyişir.
5. **İndikator portu:** Pine-ın semantikası 1:1 köçürülür (`[1]`, `request.security` lookahead qaydaları, pivotun gecikməsi). Sıra: **SD → SMT-F → SSMT → qalanlar**.
6. **Parity:** TradingView-dan referans hadisələr götürülür və Python nəticəsi ilə müqayisə olunur: uyğun gələnlər, çatışmayanlar, artıq olanlar, qiyməti fərqlənənlər.

**Replay üçün dizayn:** hər indikator obyekti `created_at` (Pine onu hansı barda çəkərdi) və `removed_at` (nə vaxt silinərdi) sahələrinə malikdir. "T anında qrafikdə nə görünürdü" sualı bunlardan hesablanır, və heç bir modul T-dən sonrakı datanı istifadə etmir.

---

## Görülən işlər

### Backend (`backend/`, Python 3.12)
- **`market/`**
  - OANDA v20 client: yalnız oxuyur, səhifə-səhifə çəkir, retry edir, yalnız bağlanmış şamları götürür.
  - SQLite store və `coverage` cədvəli: sync yalnız çatışmayan hissəni çəkir.
  - Resample və sync CLI.
  - Validate CLI: resample nəticəsini OANDA-nın öz şamları ilə müqayisə edir.
  - İstənilən TF-i verən servis: native şam varsa onu, yoxsa ən uyğun aşağı TF-dən resample.
- **`api/`:** FastAPI — `GET /api/health`, `/api/instruments`, `/api/candles`, `/api/indicators`.
- **`indicators/`:**
  - `sd.py` — Core HTF overlay SD. HTF şamı əvvəlkini keçir, partnyor keçmir. Tooltip: `4H SD — Copper`.
  - `smt_fill.py` — SMT-F. Bar-bar FVG, "traded" bayraqları, divergensiya, qutunun gizlənib-yenidən görünməsi. Default-lar Pine-dakı kimidir.
- **Testlər:** 30 test (`unittest`): resample-in DST keçidlərində işləməsi, API, SD və SMT-F ssenariləri.

### Frontend (`frontend/`)
- **Stack:** React 18, TypeScript, Vite, Ant Design 5, Redux Toolkit və redux-persist, react-query 3, React-JSS, framer-motion, lightweight-charts 5.3.
- **Dizayn:** tünd "trading terminal" görünüşü, şüşə effektli panellər, sol dock, animasiyalı seçim düymələri. Əməliyyat sistemində "hərəkəti azalt" ayarı nəzərə alınır. Dillər: az, en, ru. Mobil görünüş dəstəklənir.
- **Qrafik səhifəsi:**
  - Seçimlər: alət, TF (M1-dən W-yə qədər), partnyor və ya tək qrafik, vaxt zonası.
  - Sinxronizasiya: vaxt oxu, crosshair və legend iki qrafik arasında sinxrondur.
  - OHLC legend, "formalaşır" işarəsi, sola scroll etdikcə köhnə şamların avtomatik yüklənməsi.
- **İndikator paneli:**
  - SD (TF seçimi ilə) və SMT-F modulları, hər partnyorun öz açarı.
  - SD qrafikdə marker kimi, SMT-F qutu, 50% xətti və etiketlə göstərilir.

---

## Struktur

```
backend/
  market/       config, instruments, oanda, store, resample, series, sync, validate
  api/          FastAPI app, routes, schemas
  indicators/   registry, common, sd, smt_fill, modules
  tests/
frontend/
  src/
    assets/     lang (az/en/ru), styles (abstracts, base), icons
    core/       configs, helpers, layouts (dock, animation, 404), shared (loader, pill-group)
    pages/chart actions, models, helpers (bars, chart-sync, boxes-primitive), components
    router/  store/
docs/PROGRESS.md
```

---

## İşə salma

**Tələblər:** Python 3.12, Node.js 20.19 və ya daha yeni.

### Hər şey bir əmrlə

```bash
npm start            # kök qovluqdan: API (http://127.0.0.1:8001) + qrafik (http://127.0.0.1:3100)
```

- Loqlar tək terminalda, `[api]` və `[web]` prefiksləri ilə görünür.
- `Ctrl+C` hər ikisini dayandırır. Biri yıxılsa, o biri də dayanır.
- `frontend/node_modules` yoxdursa, ilk dəfə avtomatik `npm install` edilir.
- **Ayrıca işə salmaq:** `npm run api` (yalnız backend), `npm run web` (yalnız qrafik).
- **Portlar və Python:** `API_PORT`, `WEB_PORT`, `PYTHON` dəyişənləri ilə dəyişdirilir (default: `py -3` Windows-da).

### Data yükləmə (panel)

Sol dock-da **Data** səhifəsi var:

1. **OANDA bağlantısı.** Token-i bir dəfə daxil et, demo və ya real hesabı seç. Token yalnız bu kompüterdə saxlanılır və geri göstərilmir.
2. **Datanı yüklə.** Alətləri (qızıl və Nasdaq qrupları), TF-ləri və gün sayını seç, ya da hazır presetlərdən birini götür: **Sınaq** (3 gün, H1) və ya **Tam** (5 il, bütün TF-lər). Sonra "Yükləməyə başla".
3. **İrəliləyiş.** Hər seriya üçün canlı göstərilir. "Dayandır" ilə saxlamaq olar, o ana qədər yüklənən qalır. Yükləmə yalnız çatışmayan hissəni çəkir.
4. **Saxlanılan data cədvəli.** "Qrafikdə aç" düyməsi seçilmiş seriyanı qrafikdə açır.

Yükləmə bitəndə qrafik avtomatik yenilənir.

### Çəkmə alətləri

Qrafikin solunda TradingView tipli alət paneli:

- **Xətlər qrupu** (▸ işarəsi menyunu açır): trend xətti, şüa, uzadılmış xətt, horizontal xətt, horizontal şüa, vertikal xətt.
- **Fibonacci retracement:** səviyyələr redaktorda hər Fib üçün ayrıca dəyişir, yenilərin default-u ayarlardadır.
- **Long / Short pozisiya:** bir kliklə qoyulur (2R). Entry, stop, hədəf və eni dartılır. Hədəf/stop faizi və RR göstərilir.
- **Gann box:** default olaraq yuxarı (0), orta (0.5) və aşağı (1) xətt. Səviyyələr, vaxt xətləri, fon və diaqonallar redaktorda hər Gann üçün ayrıca, yenilərin default-u isə ayarlarda dəyişir.
- **Düzbucaqlı**, **Elliott korreksiya dalğası (A-B-C)**, **mətn**.
- **Maqnit:** nöqtələr şamın O/H/L/C-sinə yapışır. Həmçinin gizlət/göstər, geri al, hamısını sil.
- **Seçilmiş obyekt üçün redaktor:** rəng, qalınlıq, xətt stili, mətn, Fib səviyyələri, kilid, sil.
- **Klavişlər:**
  - `Delete` — sil, `Esc` — ləğv et, `Ctrl+Z` — geri al;
  - `Alt+T` trend, `Alt+H` horizontal, `Alt+V` vertikal, `Alt+F` Fib, `Alt+R` düzbucaqlı.
- 2 nöqtəli alətlər həm klik-klik, həm də basıb-dartıb-burax ilə çəkilir.
- Çəkilənlər bazada saxlanılır (`/api/drawings`), hər alət üçün ayrıdır. Nöqtələr real UTC vaxt + qiymətdir, ona görə bütün TF-lərdə və vaxt zonalarında yerində qalır.
- **Qrafik ayarları** (⚙): fon (panel, TradingView, qara, tünd göy, ağ, ya da istənilən rəng), grid, şam rəngləri (hazır dəstlər və ya öz rəngin), default Fib səviyyələri.

### Canlı data

`npm start` ilə backend qalxan kimi özü işə düşür, heç nə basmaq lazım deyil:

- **Qiymət axını.** Backend OANDA-nın pricing stream-inə bir bağlantı açır (7 alətin hamısı). Hesab ID token-dən avtomatik tapılır (`OANDA_ACCOUNT_ID` ilə dəyişmək olar). Bağlantı qopsa, özü yenidən qoşulur.
- **Qrafikdə formalaşan şam.** Hər qrafik `GET /api/live/stream` (SSE) ilə qoşulur: əvvəlcə OANDA-dan bazadakı son şamdan sonrakı şamlar gəlir, sonra hər tik son şamı yeniləyir. Şam bağlananda 3 saniyə sonra OANDA-nın rəsmi şamı tik-dən qurulmuş şamı əvəz edir. Başlıqda status: **Canlı** / **Bazar bağlı** / **Oflayn**.
- **Avtomatik sinxron.** Hər dəqiqə (saniyə 3-də) ən azı bir dəfə sinxron edilmiş bütün seriyalar üçün bağlanmış şamlar bazaya yazılır. Panel bağlı qalıbsa, açılanda boşluğu özü doldurur. Data səhifəsindəki yükləmə ilə eyni vaxtda yazmırlar (ortaq kilid).
- Data səhifəsində **Canlı data** kartı axının və avtomatik sinxronun vəziyyətini göstərir.
- `MARKET_LIVE=0` hamısını söndürür.

### İlk quraşdırma və data (komanda sətri)

```bash
# 1) Backend paketləri (bir dəfə)
cd backend
py -3 -m pip install -r requirements.txt

# 2) OANDA tokeni: backend/.env (git-ignored)
#    OANDA_API_TOKEN=...
#    OANDA_ENVIRONMENT=practice      # və ya live
#    (alternativ: MARKET_ENV_FILE=<mövcud .env-in yolu>)

# 3) Data
py -3 -m market.sync --tfs H1 --days 3      # sınaq
py -3 -m market.sync                         # tam: 7 alət, M1 M5 M15 H1 H4 D W, 1825 gün
py -3 -m market.validate                     # resample vs OANDA-nın öz şamları

# Testlər
npm test                                     # backend unittest-ləri
npm run build                                # frontend type-check + build
```

---

## API

| Endpoint | Parametrlər | Qeyd |
|---|---|---|
| `GET /api/instruments` | `price` | Alətlər, partnyorlar (Pine adları ilə), hazırda verilə bilən TF-lər, saxlanılan seriyalar |
| `GET /api/candles` | `instrument, tf, from?, to?, limit≤5000` | `from` verilməyibsə, `to`-dan əvvəlki son `limit` şam qaytarılır. Sola scroll üçün `to=<ən köhnə şamın vaxtı>` göndərilir, cavabda `has_more` var |
| `GET /api/drawings` · `PUT/DELETE /api/drawings/{id}` · `DELETE /api/drawings` | `instrument` | Çəkilənlər: siyahı, yaz/yenilə, sil (silinən yalnız işarələnir, undo ilə qayıdır) |
| `GET /api/live/stream` | `instrument, tf, since?` | SSE: `bars` (OANDA-nın son şamları), `bar` (dəyişən şam), `status` (axının vəziyyəti, hər 5 s) |
| `GET /api/market/status` | — | Token, yükləmə işi və `live` (axın + avtomatik sinxron) |
| `GET /api/indicators` | `instrument, tf, from, to, modules, partners, sd_tf, smtf_tf, smtf_no_fvg_as_div` | `modules=sd,smt_fill`. `partners=none` heç bir partnyoru nəzərə almır |

Vaxtlar hər yerdə **UTC epoch saniyə**dir və şamın açılış vaxtını göstərir.

---

## Qərarlar

- **Partnyorlar** yalnız indikatordan götürülür. Məsələn, qızıl üçün Silver, Copper və XAUEUR, Nasdaq üçün SPX500 və US30. EURUSD üçün DXY yoxdur.
- **Pine skill qeydlərindən üstündür.** Məsələn, `ssmtCrossSess` Pine-da sabit `true`-dur, `smtNoFvgAsDiv` isə default olaraq `false`.
- **SSMT Micro 22.5 dəq rejimi** indilik kənarda qalır, sonra əlavə olunacaq.
- **Yalnız mid qiymət çəkilir.** `price` sütunu bid və ask üçün hazırdır, əgər TradingView bid göstərirsə.
- **Stil:** React-JSS.
- **Frontend portu:** 3100.

---

## Açıq məsələlər

- **Real OANDA sync hələ işə salınmayıb.** Bu, parity testlərinin (Phase 5) ilkin şərtidir.
- TradingView-dakı OANDA qrafiki mid, yoxsa bid qiymət göstərir?
- NAS100, SPX500 və US30 üçün TradingView-da H4 sərhədləri hansıdır?
- **SD-nin Pine-dan bilərəkdən fərqləri:**
  - Hər bağlanmış HTF şamı üçün SD göstərilir. Pine yalnız son 4 şamı sağ tərəfdə sintetik şamlar kimi çəkir.
  - Hələ formalaşan (canlı) şamın SD-si hələ göstərilmir.
- **Növbəti:** SSMT (90 dəq və Günlük), SMT (Swing), sonra qalan modullar. Ardınca parity harness.

---

## Lisenziya qeydi

Qrafiklər **TradingView Lightweight Charts™** ilə çəkilir (Apache-2.0). Lisenziyanın tələbinə uyğun olaraq qrafikdə TradingView attribution loqosu göstərilir, notice mətni isə [frontend/NOTICE](frontend/NOTICE) faylındadır.
