Jarvis-ə yeni bölmə əlavə edək: **ZEN indikatorunun (Pine Script) versiyaları**. Məqsəd: admin yeni indikatoru buraya yükləyir, o, bizim ayrıca trading panel layihəmizdə avtomatik yenilənir, Telegram istifadəçiləri də bir əmrlə onu yükləyə bilir.

Əvvəlcə mövcud kodu oxu və onun pattern-lərinə uy:
- `api/routers/library.py`: UploadFile ilə fayl yükləmə.
- `api/routers/auth.py`: `get_current_admin`, admin JWT.
- `db.py`: SQLite, `JARVIS_DB_PATH`.
- `main.py`: Telegram bot.
- `fly.toml` və `DEPLOY.md`: fly.io, `/data` volume.

## 1. Saxlama
- Yeni cədvəl, məsələn `indicator_versions`. Sahələr:
  - `id`
  - `version`: tam ədəd, hər yükləmədə +1
  - `name`
  - `filename`
  - `content`: Pine kodu, mətn kimi
  - `sha256`
  - `size_bytes`
  - `note`: dəyişiklik qeydi, könüllü
  - `uploaded_by`
  - `created_at`: UTC
  - `is_active`
- Hər yükləmə yeni versiyadır, köhnələr silinmir.
- Eyni anda yalnız **bir aktiv versiya** olur: hamının gördüyü və trading panelin istifadə etdiyi odur.
- Eyni `sha256` artıq varsa, təkrar versiya yaratma, mövcudunu qaytar.

## 2. Admin paneli (yalnız admin, mövcud JWT auth)
- **Yükləmə iki yolla:**
  - `.txt` (və ya `.pine`) faylı.
  - Kodu birbaşa mətn sahəsinə yapışdırmaq.
- **Yoxlama:**
  - UTF-8 olmalıdır.
  - Boş olmamalıdır.
  - Limit təxminən 2 MB.
  - İlk sətirlərdə `//@version=` olmasa, xəbərdarlıq ver, amma blok etmə.
- **Siyahı:** versiya, tarix, qeyd, ölçü, kim yüklədi, aktivdirmi.
- **Əməliyyatlar:**
  - "Aktiv et": köhnə versiyaya qayıtmaq da daxil (rollback).
  - Faylı yükləmək.
  - Kodu baxış üçün açmaq.
  - Qeyri-aktiv versiyanı silmək. Aktiv versiya silinmir.
- Yükləmədə "dərhal aktiv et" seçimi olsun (default açıq). Bir də "Telegram qrupuna elan et" seçimi olsun (default söndürülmüş).

## 3. Trading panel üçün inteqrasiya API-si (server-server)
Trading panelin backend-i (Python/FastAPI) aktiv versiyanı buradan oxuyacaq. Bu, brauzerə açıq olmamalıdır: kod qorunur.
- **Auth:**
  - Header `X-Integration-Key`.
  - Açar env-də saxlanılır, məsələn `INDICATOR_SYNC_KEY`.
  - Müqayisə constant-time olsun.
  - Səhv açar `401` qaytarır.
  - Rate limit tətbiq et, mövcud `rate_limit.py`-dan istifadə et.
- **`GET /api/integration/indicator/current/meta`:** `{version, sha256, name, size_bytes, note, created_at}`.
  - Yüngül cavabdır, hər bir neçə dəqiqədən bir yoxlanacaq.
  - `ETag` = sha256 olsun. `If-None-Match` üst-üstə düşsə, `304` qaytar.
- **`GET /api/integration/indicator/current`:** eyni sahələr üstəgəl `content`, yəni tam Pine kodu. `ETag` / `304` burada da olsun.
- **`GET /api/integration/indicator/versions/{version}`:** müəyyən bir versiya, eyni format.
- Aktiv versiya yoxdursa, `404` qaytar.
- (Könüllü) Aktiv versiya dəyişəndə konfiqurasiya olunmuş URL-ə webhook göndər:
  - `POST {version, sha256}`.
  - Header `X-Signature`: body-nin HMAC-SHA256 imzası, eyni açarla.
  - URL env-dən gəlir, məsələn `INDICATOR_WEBHOOK_URL`. Boşdursa, göndərmə.

## 4. Telegram
- **Əmr:** `/indikator` (alias `/indicator`). Bot aktiv versiyanı sənəd kimi göndərir.
  - Fayl adı: `ZEN-indicator-v{version}.txt`.
  - Caption: versiya, tarix, qeyd.
- **Kim yükləyə bilər:** mövcud bot məntiqinə uyğun et. Məsələn yalnız bizim qrupun üzvləri, həm qrupda, həm şəxsi yazışmada. Dəqiq qaydanı mənimlə (istifadəçi ilə) təsdiqlə.
- Bir istifadəçiyə təxminən dəqiqədə 1 dəfə limit qoy.
- Admin paneldə "qrupa elan et" seçilibsə, yeni versiya aktiv olanda qrupa qısa mesaj getsin: "ZEN indikatoru yeniləndi: v{version} — {qeyd}. Yükləmək üçün /indikator".

## 5. Testlər və deploy
- Testlər:
  - Yükləmə və validasiya.
  - Aktiv versiyanın dəyişməsi və rollback.
  - Dublikat sha256.
  - İnteqrasiya API-si: 401, 200, 304, 404.
  - Telegram əmri.
- `.env.example`-a yeni dəyişənləri əlavə et.
- Real açarları koda və ya commit-ə qoyma.
- fly.io-da secret kimi necə veriləcəyini `DEPLOY.md`-yə yaz.

## 6. İş bitəndə mənə bu hesabatı qaytar
Bunu trading panel tərəfinə ötürəcəyəm:
1. Prod və lokal base URL.
2. Bütün inteqrasiya endpoint-ləri: method, path, header-lər, nümunə request/response JSON (`content` qısaldılmış), status kodları.
3. Auth: header adı, açarın env dəyişəninin adı, açarın necə yaradılıb harada saxlandığı. Açarın özünü hesabata yazma.
4. `ETag` / `304` davranışı, versiya formatı, ölçü limiti, mətnin kodlaşdırması.
5. Webhook edilibsə: URL konfiqurasiyası, body, imzanın necə yoxlanacağı (nümunə Python kodu ilə).
6. Telegram əmrinin adı və kimlərin istifadə edə bildiyi.
7. Rate limit-lər və bilinən məhdudiyyətlər.
