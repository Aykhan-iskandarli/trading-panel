# Trading Panel — irəliləyiş

Mini TradingView: OANDA datası + ZEN indikatorunun nəticələri chart üzərində. Sonra replay / təlim oyunu.
Mənbə həqiqəti: `last-version zen indicator.pine` (dəyişdirilmir). `zen admin panel/` yalnız nümunədir.

## Qərarlar

| Tarix | Qərar |
|---|---|
| 2026-11-27 | Yeni layihə bu qovluqda qurulur. Jarvis kodu yalnız nümunədir, dəyişdirilmir və istifadə olunmur. |
| 2026-11-27 | Əsas aktivlər: XAU_USD, NAS100_USD. Partnyorlar indikatora görə: XAG_USD, XCU_USD, XAU_EUR / SPX500_USD, US30_USD. |
| 2026-11-27 | Tarix dərinliyi maksimum 2 il (730 gün). |
| 2026-12-04 | Limit 5 ilə (1825 gün) qaldırıldı. Hələlik yalnız XAU_USD və NAS100_USD ilə davam edilir; partnyorlar indikator üçün yüklənir. OANDA 7 alətin hamısı üçün 2021-12-05-dən M1 verir (yoxlanılıb). |
| 2026-11-27 | SSMT Micro 22.5 dəq rejimi indilik port olunmur, sonra əlavə ediləcək. |
| 2026-11-27 | Data: yalnız mid qiymət. `price` sütunu bid/ask üçün hazırdır (TradingView bid göstərirsə). |

## Phase 1 — Data qatı

### Görülən
- `backend/market/`: `config`, `instruments` (Pine partnyor cədvəli 1:1), `oanda` (v20 client), `store` (SQLite `backend/data/market.db`), `resample` (17:00 NY roll, DST), `sync` (CLI), `validate` (CLI).
- `backend/tests/test_resample.py`: 9 unit test (DST keçidləri, H4/D/W sərhədləri, OHLCV aqreqasiyası) — **keçir**.

### Mühit dəyişənləri (`backend/.env`, git-ignored)
```
OANDA_API_TOKEN=...
OANDA_ENVIRONMENT=practice   # və ya live
```
Alternativ: `MARKET_ENV_FILE=<mövcud .env faylının yolu>` (token kopyalanmasın deyə).

### Komandalar (`backend/` qovluğundan)
```
py -3 -m unittest discover -s tests -v
py -3 -m market.sync --tfs H1 --days 3          # sınaq
py -3 -m market.sync                            # tam: 7 alət, M1 M5 M15 H1 H4 D W, 1825 gün
py -3 -m market.validate                        # M1-dən qurulan TF-lər vs OANDA-nın öz şamları
```

### Hələ edilməyib / bloklanıb
- Real OANDA sync işə salınmayıb: agent mühitində `.env` fayllarına giriş siyasətlə bloklanıb.
- `validate` real data üzərində işlədilməyib (data yoxdur).
- TradingView ilə 5 tarixlik OHLC müqayisəsi (istifadəçi tarixləri seçəcək).

## Phase 2 — Backend (FastAPI)

### Görülən
- `backend/market/series.py`: istənilən TF-i verir — sync olunubsa OANDA-nın öz şamı, yoxsa ən böyük uyğun aşağı TF-dən resample (M3/M30 ← M1, H2 ← H1). Resample olunmuş son şam bitməyibsə `complete=false`. Sync aralığından əvvəl başlayan yarımçıq şam verilmir.
- `backend/api/`: `GET /api/health`, `/api/instruments`, `/api/candles`, `/api/indicators`. Pydantic cavab modelləri, aydın 400/404/422 xətaları, CORS (`CORS_ORIGINS`, default localhost:3100/5173).
- `backend/indicators/registry.py`: modul reyestri (hələ boşdur) və ümumi çıxış obyekti. Hər obyektdə `created_at` / `removed_at` var — replay üçün "T anında nə görünürdü" sualına cavab verir.

### Endpoint-lər
| Endpoint | Parametrlər | Qeyd |
|---|---|---|
| `GET /api/instruments` | `price` | alətlər, partnyorlar (Pine adları ilə), indi verilə bilən TF-lər, saxlanılan seriyalar |
| `GET /api/candles` | `instrument, tf, from?, to?, limit≤5000, price` | `from` yoxdursa: `to`-dan əvvəlki son `limit` şam. Sola scroll: `to=<ən köhnə şamın vaxtı>`, `has_more` |
| `GET /api/indicators` | `instrument, tf, from, to, modules?, partners?` | modullar Phase 4-də; indi naməlum modul → 400 |

Vaxtlar hər yerdə UTC epoch saniyə (şamın açılış vaxtı); NY/Bakı göstərilməsi frontend-dədir.

### Test
- `py -3 -m unittest discover -s tests -v` → 24 test keçir (resample + API, sintetik data).
- Real HTTP smoke: uvicorn qalxır, `/docs` 200, CORS başlığı gəlir, datasız şam sorğusu 404.

### İşə salma
```
py -3 -m uvicorn api.main:app --reload --port 8001     # backend/ qovluğundan
```

## Phase 3 — Frontend (chart viewer)

### Görülən
- `frontend/`: React 18.3 + TS 5.9 + Vite 7.3, antd 5.29 (dark theme), Redux Toolkit + redux-persist, react-query 3, react-router 6, **React-JSS**, framer-motion 12, lightweight-charts **5.3.0** (Apache-2.0).
- Dizayn: tünd "trading terminal", Inter + JetBrains Mono, glass panellər, sol dock (Qrafik / Replay·tezliklə / Ssenarilər·tezliklə / dil), sürüşən seçim "pill"-ləri, yavaş hərəkət edən fon, `prefers-reduced-motion` dəstəyi.
- Qrafik səhifəsi: alət (Gold / Nasdaq 100), TF (M1…W; datası olmayan TF deaktiv), partnyor (Pine adları ilə + "Tək qrafik"), vaxt zonası (NY default / Bakı / UTC), sinxron açarı.
- İki panel yan-yana: vaxt oxu + crosshair sinxron (göstərici altında olan qrafik aparır), OHLC legend (hover və ya son şam), "formalaşır" işarəsi, mənbə nişanı (OANDA H1 / M1-dən qurulub), sola scroll → köhnə şamlar avtomatik yüklənir.
- Vaxt zonası yalnız göstərmədir: şamlar qrafikə verilərkən zona offset-i qədər sürüşdürülür, data/məntiq UTC qalır.
- Lisenziya: `attributionLogo: true` + `frontend/NOTICE` + aşağıda TradingView linki.

### Test
- `npx tsc -b` təmiz, `vite build` uğurlu (əsas bundle 817 KB — sonra bölünə bilər).
- Brauzer yoxlaması (Edge + Playwright, **sintetik** random-walk data, scratchpad DB):
  - H1/M15/M1 qrafiklər çəkilir, M1-dən resample işləyir;
  - hover zamanı hər iki legend eyni vaxtı göstərir (sinxron);
  - M1-də sola scroll → `to=` ilə səhifə-səhifə yüklənmə (hər iki panel);
  - NAS100 (data yox) → "Data hələ yoxdur" + sync komandası;
  - mobil 390px: üfüqi overflow 0, dock aşağıda;
  - konsolda yalnız gözlənilən 404 (data olmayan seriya).
- Tapılıb düzəldilən buglar: SQLite thread xətası (FastAPI dependency/endpoint ayrı thread), TF dəyişəndə legend çökməsi, legend-in görünməməsi, partnyor legend-inin sinxron olmaması, qlobal şriftin itməsi.

### İşə salma
```
cd backend;  py -3 -m uvicorn api.main:app --reload --port 8001
cd frontend; npm run dev          # http://localhost:3100 (/api → 8001 proxy)
```

## Phase 4 (1-ci hissə) — SD + SMT-F portu

### Görülən
- `backend/indicators/sd.py` — Core HTF overlay SD (Pine `f_drawHtfGroup` 563-594). Default HTF 4H. Tooltip Pine-dakı kimi: `"4H SD — Copper"`.
- `backend/indicators/smt_fill.py` — SMT-F (Pine `f_processSmtTF` 700-889 + çağırış 1542), qrafik TF-ində bar-bar. Default-lar Pine-dakı kimi: "Cari qrafik", maxGaps 50, boxExt 10, FVG-yox söndürülüb, 15m-dən aşağıda gizli, son min(2000 bar, 90 gün).
- `backend/indicators/common.py` — `request.security(lookahead_off)` tarixi semantikası: qrafik barının sonunda BAĞLANMIŞ son bar.
- API: `/api/indicators?modules=sd,smt_fill&sd_tf=H4&smtf_tf=chart&smtf_no_fvg_as_div=false&partners=...`.
- Frontend: indikator paneli (SD + TF seçimi, SMT-F, partnyor açarları), SD → qrafik markerləri, SMT-F → qutu + 50% xətti + etiket (custom primitive), legend-də SD tooltip-i. Rənglər Pine-dakı kimi (red/green, blue/orange).
- Qrafikdə yalnız son barda hələ görünən obyektlər (`removed_at = null`) çəkilir — TradingView-un göstərdiyi kimi.

### Test
- `tests/test_indicators.py`: əl ilə qurulmuş barlar (SD: bütün partnyorlar / partnyor açarı / partnyor datası yox; SMT-F: qutunun yaranıb gizlənməsi, FVG-yox ayarı, 15m-dən aşağı). Cəmi 30 backend testi keçir.
- Brauzer (sintetik korrelyasiyalı data, native TF-lər də yazılıb): H1/M15-də SD nöqtələri və SMT-F qutuları çəkilir; indikator sorğusu H1 ~0.2s, M15 ~0.6s.
- **Real TradingView parity hələ yoxlanmayıb** (real OANDA datası yoxdur).

### Pine-dan bilərəkdən fərqlər (parity zamanı yoxlanacaq)
- SD: Pine yalnız son 4 HTF şamını sağda sintetik şamlar kimi çəkir; burada hər bağlanmış HTF şamının SD-si qrafikdə high/low-un yarandığı barda göstərilir.
- SD: formalaşan (canlı) HTF şamının SD-si hələ yoxdur (Pine onu canlı göstərir).
- SD: partnyor şamı vaxta görə (həmin anda bağlanmış son şam) götürülür; Pine massivləri mövqeyə görə düzür — yalnız partnyorda şam çatışmayanda fərqlənə bilər.
- SMT-F: qutunun sağ kənarı son vəziyyətdir (replay-də T anına görə yenidən hesablanmalıdır).

## Phase 4 (2-ci hissə) — SSMT + SMT (Swing)

### Görülən
- `backend/indicators/ssmt.py` — SSMT (Pine 897-1240): "90 Dəqiqə" (default) və "Günlük (6 saat)" rejimləri; NY 18:00-dan saniyə ilə Q indeksi; bitmiş Q əvvəlki Q ilə (ardıcıl), `ssmtCrossSess` Pine-dakı kimi sabit true (Q4→Q1 də); canlı "(canlı)" işarəsi; Q qutuları; son 10 işarə/qutu; sessiya filtri; simmetrik rejim. Yalnız 1H-dan kiçik qrafikdə, son 1500 bar. **Micro 22.5 dəq port olunmayıb** (qərar).
- `backend/indicators/smt_swing.py` — SMT (Swing) (Pine 2173-2730): təsdiqlənmiş zəncir (`zs_divergence`, ehtiyat yoxlama ilə), güzgü zəncir (`zs_divAlt`, əsas zəncir 2·zsLen+1 bar sakit olanda), canlı simmetrik cüt yoxlaması (`f_zsPair`/`f_zsLive`). Hər Pine çağırış yerinin öz state-i. Yalnız 15m/1H/4H, son 2000 bar, son 100 etiket.
- API: `ssmt_mode`, `ssmt_session`, `ssmt_symmetric`; çıxış obyektinə `price_end` və `dashed` (maili/kəsik xətlər üçün).
- Frontend: SSMT (90 dəq / Günlük seçimi) və SMT çipləri, TF məhdudiyyəti xəbərdarlıqları; Q qutuları Pine rəngləri ilə, SSMT ▲/▼ + kəsik səviyyə xətti, SMT xətləri + partnyor adı ilə etiket; ümumi overlay primitive (qutu + xətt).

### Test
- `tests/test_ssmt.py` (Q indeksi 90 dəq/günlük/qış, bitmiş Q siqnalı, canlı siqnalın yaranıb silinməsi, Q qutuları, simmetrik etiket, 1H-də heç nə), `tests/test_smt_swing.py` (pivot qaydası, bearish/bullish təsdiqlənmiş, eyni istiqamət = SMT yox, çox uzaq swing-lər, TF məhdudiyyəti). Cəmi 46 backend testi keçir.
- Brauzer (sintetik data): M15-də bütün 4 modul birlikdə çəkilir, konsolda səhv yoxdur.

### Yoxlanmalı fərziyyə
- `ta.pivothigh/pivotlow` bərabər dəyərlərdə: solda ciddi, sağda bərabər icazəli götürülüb (bərabər tepələrdə soldakı pivot). Real parity-də yoxlanmalıdır.
- SMT (Swing) xətləri: Pine-da bütün skript üçün `max_lines_count=500` limiti var (köhnə xətlər avtomatik silinir) — burada tətbiq olunmayıb.

## Canlı data (2026-12-04)

### Görülən
- `backend/market/live.py`:
  - `PriceHub` — bir arxa plan thread-i, 7 alət üçün bir OANDA pricing stream (mid = (bid+ask)/2). Tiklər nömrələnir, hər qrafik axını "n-dən sonrakıları" oxuyur, heç biri itmir. Qopanda backoff ilə yenidən qoşulur; token dəyişəndə yenidən açılır.
  - `AutoSync` — hər dəqiqə + 3 s: bir dəfə sinxron edilmiş seriyalar üçün yalnız bağlanmış, çatışmayan şamlar (`sync_series`). Növbəti şam hələ bağlanmayıbsa sorğu getmir. `SYNC_LOCK` Data səhifəsindəki iş ilə toqquşmanın qarşısını alır.
  - `LiveSeries` / `fetch_recent` — qrafikin canlı şamları: OANDA-nın son şamları (formalaşan daxil), üstəgəl tiklər. M3 M1-dən qurulur. Şam bağlananda OANDA-nın rəsmi şamı 3 s sonra gətirilir.
- `backend/api/routes_live.py` — `GET /api/live/stream` (SSE). `/api/market/status` cavabına `live` əlavə olundu. Lifespan axını və avtomatik sinxronu başladır (`MARKET_LIVE=0` söndürür).
- `scripts/dev.mjs` — uvicorn `--timeout-graceful-shutdown 2`: açıq SSE bağlantıları `--reload`-u saxlamasın.
- Frontend: `useLiveFeed` (EventSource), qrafikdə şam tik-tik `series.update` ilə yenilənir (tam yenidən çəkmə yoxdur), başlıqda Canlı / Bazar bağlı / Qoşulur / Oflayn nişanı; Data səhifəsində "Canlı data" kartı.

### Test
- `tests/test_live.py`: tiklərdən şam, bağlanma və rəsmi şamın sorğusu, köhnə tik, OANDA şamı ilə birləşmə, M3 aqreqasiyası, hub ardıcıllığı, avtomatik sinxron (yazır / kilid tutulubsa keçir / token yoxdursa heç nə), SSE axını. Cəmi 75 backend testi keçir.
- Real OANDA (practice): hesab ID tapıldı, 4 saniyədə 15 tik. Brauzerdə (Edge, 3111/8011, bazanın surəti): Gold/Silver H1 və M1 "Canlı", qiymət ~1.5 s-də dəyişir; bazada M1 olmasa da M1 qrafiki axından dolur; avtomatik sinxron 4.6 saatlıq H1 boşluğunu doldurdu; konsolda səhv yoxdur.

### Sonraya
- İndikatorlar hələ yalnız bağlanmış şamlarla hesablanır. ZEN indikatoru formalaşan şamda da işləyir — canlı yenilənmə sonra ediləcək.

## Çəkmə alətləri (2026-12-04)

### Görülən
- Backend: `market/drawings.py` (`drawings` cədvəli; silmə yalnız işarələyir, ona görə undo eyni id ilə bərpa edir), `api/routes_drawings.py` (`GET /api/drawings`, `PUT/DELETE /api/drawings/{id}`, `DELETE /api/drawings`; forma pydantic ilə yoxlanılır).
- Frontend (`pages/chart/helpers/drawings/`):
  - `mapper.ts` — real UTC vaxt + qiymət ↔ piksel (bar indeksi ilə: boşluqlar və son bardan sağ tərəf düzgün), maqnit;
  - `layout.ts` — hər alətin həndəsəsi, klik yoxlaması, nöqtə və gövdə sürüşdürmə;
  - `drawings-primitive.ts` — render və qiymət oxundakı etiketlər;
  - `use-drawing-interaction.ts` — siçan, toxunma və klaviatura;
  - `use-drawings.ts` — react-query keşi, API-yə yazma, undo.
- Komponentlər: `drawing-toolbar`, `drawing-editor`, `chart-settings`. Store: `magnet`, `appearance` (yadda saxlanılır).
- Alətlər istifadəçinin sırası ilə: xətlər (trend + şüa, uzadılmış, horizontal, horizontal şüa, vertikal), Fibonacci, Long/Short, Gann box, düzbucaqlı, Elliott ABC; əlavə olaraq mətn, maqnit, gizlət, undo, hamısını sil, qrafik ayarları (fon, grid, şam rəngləri, Fib default-ları).

### Test
- `tests/test_drawings.py`: yazmaq, siyahı, yeniləmə, silmə və bərpa, hamısını silmə, validasiya. Cəmi 77 backend testi keçir.
- Brauzer (Edge, real OANDA datası): bütün alətlər siçanla çəkildi (9 obyekt bazaya yazıldı). Trend xətti sürüşdürüldü, Delete ilə silindi, Ctrl+Z ilə qaytarıldı. Səhifə yeniləndikdən sonra hamısı yerindədir. Ağ fon və TradingView şam rəngləri tətbiq olundu. M15-ə keçəndə obyektlər eyni vaxt/qiymətdə qaldı. Konsolda xəta yoxdur.

## Replay (2026-12-04) — kod hazırdır, brauzerdə hələ yoxlanmayıb

### Görülən
- Backend: `market/replay.py` + `GET /api/replay/frames`. Şam həmişə M1-dən qurulur; hər addımdan sonra formalaşan şam (`frames`), başlanğıcda artıq formalaşan şam (`base`) və gələcəyin başladığı yer (`bucket`) qaytarılır. Səhifə-səhifə (20 000 dəqiqə).
- İndikator portu (`indicators/common.py::load_bars`): `end`-dən əvvəl açılıb sonra bağlanan şam artıq istifadə olunmur (məs. M15 qrafikdə formalaşan H4). Pine faylına toxunulmayıb.
- Frontend: toolbar və dock-da Replay düyməsi; başlanğıc qrafikdə kliklə, tarix/saat ilə və ya təsadüfi seçilir. Panel: oynat/dayandır (Shift+↓), addım (Shift+→), sürət 1/3/10/30x, addım ölçüsü M1/M5/M15/H1/H4/şam. TF dəyişəndə replay anı qorunur. Partnyor qrafiki də eyni anda gedir. İndikatorlar yalnız bağlanmış şamlarla hesablanır (oynayarkən ən çoxu 0.8 saniyədə bir sorğu). Replay zamanı canlı axın söndürülür.
- Ticarət simulyasiyası ayrıca mərhələdir (istifadəçinin qərarı).

### Test
- `tests/test_replay.py` (4 test). Cəmi 81 backend testi keçir. `tsc -b` təmizdir.
- Brauzerdə yoxlama hələ aparılmayıb.

## Data: 5 il (2026-12-04)
- `MAX_DAYS = 1825`. 7 alət × 7 TF yükləndi (2021-12-05-dən). Baza təxminən 1.0 GB-dır.
- XAG_USD M1 OANDA 504 xətası ilə yarımçıq qaldı (1.26 mln şam, digərlərində ~1.76 mln). Yenidən yüklənməlidir.

## Açıq suallar
- TradingView-dakı OANDA qrafiki mid, yoxsa bid göstərir?
- NAS100/SPX500/US30 üçün TradingView H4 sərhədləri: 17:00 NY roll, yoxsa başqa?
- Pine forex partnyorlarını prefikssiz yazır (`GBPUSD`) — v1-ə aid deyil (yalnız metal/index).

## Bilinən uyğunsuzluqlar
- (real data ilə parity aparılmayıb)

## Qeyd
- Frontend dev portu 3100-dür (3000-də kompüterdə başqa tətbiq işləyir).
