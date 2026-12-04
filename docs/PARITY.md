# TradingView ilə müqayisə (parity)

Məqsəd: TradingView-dakı ZEN indikatorunun çəkdiklərini bizim Python portunun nəticəsi ilə hadisə-hadisə tutuşdurmaq.

Orijinal `last-version zen indicator.pine` faylına **toxunulmur**. Müqayisə üçün ondan ayrıca **EXPORT surəti** yaradılır. Bu surət indikatorun çəkdiyi hadisələri qrafikdə görünməyən `plot()`-larla çıxarır: onlar yalnız Data Window-da və "Export chart data" CSV-sində olur.

## 1. Export surətini yarat

```
cd backend
py -3 -m parity.make_export_pine
```

Nəticə `zen-indicator-export.pine` faylıdır (kök qovluqda, git-ə düşmür).

- İndikatoru dəyişəndə bu əmri yenidən işlət.
- Əgər "edit '...': expected the text once" xətası çıxırsa, indikatorun həmin hissəsi dəyişib və `backend/parity/make_export_pine.py` yenilənməlidir.

**Surətdə nə fərqlidir:**
- Adı `ZEN-indicator EXPORT`-dur.
- SMT-Fill, SSMT və SMT (Swing) default olaraq açıqdır.
- 25 ədəd `EX ...` plot əlavə olunub:

| Plot | Nə vaxt dolur |
|---|---|
| `EX SD bear / bull`, `... mask`, `EX SD candle time` | HTF şamı bağlanandan sonrakı ilk barda — bağlanan şamın SD-si |
| `EX SMTF new / top / bottom / side / start / mask / removed` | SMT-F qutusu peyda olan barda (bir barda bir neçədirsə — birincisi + say) |
| `EX SSMT bear / bull`, `... mask`, `EX SSMT quarter` | Q bitib siqnal çəkilən barda |
| `EX SMT bear / bull`, `... mask` | Təsdiqlənmiş SMT (Swing) etiketi çəkilən barda |
| `EX SMT mirror bear / bull`, `... mask` | Güzgü (partnyor swing-inə görə) SMT etiketi |

**Mask:** hansı partnyorlarda divergensiya olub. Qiymətlər: 1 = birinci partnyor, 2 = ikinci, 4 = üçüncü (Pine-dakı `pair1/2/3` sırası). Məsələn, qızıl üçün 5 = Silver + XAUEUR.

## 2. TradingView-da

1. **Pine Editor → New → Indicator.** `zen-indicator-export.pine`-ın bütün mətnini yapışdır, Save et, sonra Add to chart.
   Əgər kompilyasiya xətası verərsə, xətanın mətnini mənə göndər. Surət lokalda kompilyasiya oluna bilmir, ilk dəfə TradingView-da yoxlanacaq.
2. **Qrafik:** `OANDA:XAUUSD` (və ya `OANDA:NAS100USD`) seç, müqayisə edəcəyin TF-i qur. Tövsiyə:
   - **M15:** dörd modulun hamısı işləyir.
   - **H1:** SD, SMT-F və SMT işləyir, SSMT yoxdur.
3. **Ayarlar** default qalsın. Dəyişsən, eyni ayarı müqayisə əmrinə də ver: `--sd-tf`, `--ssmt-mode`, `--smtf-no-fvg-as-div` və s.
4. **Bazar bağlı olanda export et** (həftəsonu) və ya Bar Replay-də. Belə olanda son şam tam olur.
5. **Export:** qrafikin menyusu → **Export chart data…** → Time format: **UNIX timestamp** → Export.
   Qeyd: bu funksiya TradingView-un ödənişli planlarında var.

## 3. Müqayisə

```
cd backend
py -3 -m parity.compare --csv "C:\...\OANDA_XAUUSD, 15.csv" --instrument XAU_USD --tf M15
```

**Şərt:** həmin aralığın OANDA datası bizim bazada olmalıdır: `py -3 -m market.sync`.

### Nəticə

**Data.** CSV-dəki hər şam bizdəki eyni şamla müqayisə olunur.
- `mean close TV-ours` təxminən −(spread/2) çıxırsa, TradingView **bid** qiymət göstərir, biz isə **mid** saxlayırıq.

**Modullar** (yalnız TradingView-un hesabladığı son 2000 bar müqayisə olunur):

| Sütun | Mənası |
|---|---|
| `match` | Eyni bar, eyni tərəf, eyni qiymət, eyni partnyorlar |
| `missing` | TradingView-da var, bizdə yox |
| `extra` | Bizdə var, TradingView-da yox |
| `price≠` | Hadisə eynidir, səviyyəsi fərqlidir. Çox vaxt səbəb datadır (mid və bid fərqi) |
| `mask≠` | Hadisə eynidir, partnyorlar fərqlidir |

Tam hesabat (hər fərqin nümunəsi ilə) `backend/data/reports/parity-*.json` faylına yazılır.

## Gözlənilən fərqlər

- Data fərqi (mid və bid) qiymət səviyyələrini dəyişir, buna görə `price≠` çıxacaq.
- Pine `ta.pivothigh` bərabər tepələrdə hansını pivot sayır? Biz soldakını götürmüşük. Bu fərziyyə SMT (Swing) nəticəsinə təsir edə bilər.
- SD: TradingView export-u yalnız bağlanmış HTF şamlarını yazır. Biz də yalnız onları müqayisə edirik.
- Sinxronizasiya etdiyimiz partnyorların datası TradingView-dakından fərqlənə bilər (məsələn, XAUEUR).
