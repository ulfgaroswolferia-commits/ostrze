---
trigger: always_on
---

# Ostrze — Stałe zasady projektu

- **Submoduł `engine/`:** repozytorium zawiera git submodule `engine/`. Zawsze synchronizuj commity i push obu repozytoriów jednym poleceniem:
  `node scripts/commit-sync.mjs "<komunikat>"`
- **Windows PowerShell 5.1:** przy łączeniu komend w terminalu używaj `;` (nie `&&`).
- **Weryfikacja i paczka `/dist/` przed commitem:** po zmianach w kodzie lub assetach zawsze uruchom:
  - `npx tsc --noEmit`
  - `npx vitest run`
  - przy zmianach UI/renderera/assetów również `npm run test:browser` (Playwright E2E)
  - `npm run build` — **zawsze aktualizuj gotową paczkę serwerową w `/dist/` przed każdym commitem**.
- **Skróty i konwencje Ostrza:**
  - Karta postaci to klawisz `[K]` (`[C]` to skradanie), podświetlanie interaktywnych obiektów to `[Alt]`.
  - Tryb deweloperskiego teleportu w testach przeglądarkowych: `/?devTeleport=1`.
- **Pipeline grafik 2.5D:** przy generowaniu, wypalaniu do WebP lub podpinaniu grafik używaj skilla `ostrze-asset-pipeline` (`.agents/skills/ostrze-asset-pipeline/SKILL.md`).
- **Kolejka zadań („co teraz?”):** gdy użytkownik zapyta „co teraz?” (lub o kolejne zadania), sprawdź `docs/PLAN_ROZBUDOWY_2D_I_AUDIO.md` i wskaż kolejny nieukończony etap z tego planu (oprócz osobnej kolejki modeli 3D Meshy w `AGENTS.md`).
