# Mascot modulu

Animasiyalı xarakter: gözləri mouse-u izləyir, qırpılır, nəfəs alır, mood-a görə üz ifadəsini dəyişir.

## Başqa layihəyə köçürmək

1. Bu qovluğu olduğu kimi kopyala.
2. Asılılıqlar: `react` (18+), `framer-motion` (11+), `classnames`, `sass`.
3. İstifadə:

```tsx
import {MascotComponent, MascotBubbleComponent} from './mascot';

<MascotComponent gender='female' mood='happy' size={220}/>
<MascotBubbleComponent text='Salam!' placement='top'/>
```

Modul store-dan, router-dən və layihənin stillərindən asılı deyil: bütün vəziyyəti prop-lardan alır.

## Prop-lar

| Prop | Tip | Default |
|---|---|---|
| `gender` | `'male' \| 'female'` | — |
| `mood` | `idle`, `greet`, `happy`, `excited`, `neutral`, `sad`, `worried`, `sleepy`, `focus` | `idle` |
| `size` | piksel eni (hündürlük = en × 1.2) | `200` |
| `trackPointer` | gözlər mouse-u izləsin | `true` |
| `label` | ekran oxuyucu üçün təsvir | mood adı |
| `weather` | `'fire'` (alov aura), `'rain'` (bulud + yağış), `'sun'` (günəş) və ya `null` | `null` |
| `accessory` | `'coffee'`, `'headphones'`, `'trophy'` və ya `null` | `null` |

Mood-lar arasında `skeptical` (bir qaş yuxarı) və `calm` (gözlər yumulu, 4+6 saniyəlik nəfəs ritmi) də var.

## Rəngləri dəyişmək

CSS dəyişənləri: `--mascot-glow` (arxadakı işıq), `--mascot-bubble-bg` (balonun fonu).
Dəri, saç, göz rəngləri `mascot.config.ts`-də `mascotLooks` obyektindədir.

## Yeni mood əlavə etmək

1. `mascot.d.ts` → `IMascotMood`-a ad əlavə et.
2. `mascot.config.ts` → `mascotFaces`-ə üz parametrləri. Ağız path-i mütləq eyni quruluşda olmalıdır (`M + 2×C + Z`), yoxsa morph işləməz.
3. `mascot.component.tsx` → `bodyMotion`-a bədən hərəkəti.
