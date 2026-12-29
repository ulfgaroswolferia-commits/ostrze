import { getPixArtMeta } from '../../assets/pixArt';
import { resolvePainterlyPortraitUrl } from '../../assets/painterlyPortraits';
import { ostrzeAudio } from '../../audio/ostrzeAudio';
import {
  canSalvageGearItem,
  canUpgradeGear,
  formatUpgradedItemName,
  getGearUpgradeTier,
  isSmithShop,
  isUpgradeableGear,
  salvageGearItem,
  STEEL_SCRAP_ITEM_ID,
  upgradeGearItem
} from '../../rules/blacksmithing';
import { wouldExceedHardCarryLimit } from '../../rules/encumbrance';
import {
  classifyInventoryItem,
  filterAndSortInventoryEntries,
  INVENTORY_SORT_META,
  type InventoryCategoryFilter,
  type InventorySortMode
} from '../../rules/inventoryFilter';
import { isItemUpgradeForState, renderItemStatPillsHtml } from '../../rules/itemComparison';
import {
  canSellItemToShop,
  getMergedShopStock,
  getShopMerchantPortraitId,
  hasWolaShopDiscount,
  sellAllTrophiesToShop,
  sellInventoryItemToShop,
  summarizeSellableTrophies
} from '../../rules/shopEconomy';
import { getStats } from '../../rules/stats';
import type { OriginGameData, OstrzeGameState } from '../../data/originTypes';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import { INVENTORY_FILTER_META, renderSlavicIcon } from '../slavicIcons';

export interface ShopViewHost {
  state: OstrzeGameState;
  data: OriginGameData;
  root: HTMLElement;
  activeShop: { shopId: string; onClosed?: () => void } | null;
  activeShopTab: 'trade' | 'forge';
  activeShopCategoryFilter: InventoryCategoryFilter;
  activeShopSortMode: InventorySortMode;
  activeShopUpgradeFilter: boolean;
  getShopPrice: (baseValue: number, shopId: string) => number;
  getShopBoughtCount: (key: string) => number;
  incrementShopBoughtCount: (key: string) => void;
  escape: (value: string) => string;
  showToast: (text: string, kind?: 'info' | 'success' | 'danger' | 'gold') => void;
  render: () => void;
}

export function renderShopView(host: ShopViewHost, shopId: string): void {
  const shop = host.data.shops.find((s) => s.id === shopId);
  const money = host.state.character?.money ?? 0;
  const handel = host.state.character ? getStats(host.state, host.data).skills.handel : 0;
  const merchantPortraitId = getShopMerchantPortraitId(shopId);
  const painterlyMerchantUrl = resolvePainterlyPortraitUrl(
    shop?.name ?? shopId,
    merchantPortraitId
  );
  const merchantMeta = painterlyMerchantUrl ? null : getPixArtMeta(merchantPortraitId);

  const stockEntries = getMergedShopStock(shopId, host.state, host.data);
  const invEntries = host.state.inventory.items;

  const categoryCounts: Record<InventoryCategoryFilter, number> = {
    all: stockEntries.length + invEntries.length,
    weapon: 0,
    armor: 0,
    consumable: 0,
    other: 0
  };
  for (const e of stockEntries) {
    const cat = classifyInventoryItem(host.data.items.find((i) => i.id === e.id));
    categoryCounts[cat] += 1;
  }
  for (const e of invEntries) {
    const cat = classifyInventoryItem(host.data.items.find((i) => i.id === e.id));
    categoryCounts[cat] += 1;
  }
  if (
    host.activeShopCategoryFilter !== 'all' &&
    categoryCounts[host.activeShopCategoryFilter] === 0
  ) {
    host.activeShopCategoryFilter = 'all';
  }

  const shopFiltersHtml = `
    <div class="ostrze-gear-filters ostrze-shop-filters" role="tablist" aria-label="Filtr kategorii w kramie" data-shop-filters="true">
      ${INVENTORY_FILTER_META
        .map(
          (f) => `
          <button
            type="button"
            class="ostrze-gear-filter-btn ${host.activeShopCategoryFilter === f.id ? 'is-active' : ''}"
            data-shop-filter="${f.id}"
            ${f.id !== 'all' && categoryCounts[f.id] === 0 ? 'disabled' : ''}
          >
            ${renderSlavicIcon(f.icon)}<span>${f.label}</span> <span class="ostrze-gear-filter-count">${categoryCounts[f.id]}</span>
          </button>
        `
        )
        .join('')}
    </div>
    <div class="ostrze-sort-bar" aria-label="Sortowanie w kramie">
      <span class="ostrze-sort-label">Sortuj:</span>
      ${INVENTORY_SORT_META.map(
        (s) => `
        <button
          type="button"
          class="ostrze-sort-btn ${host.activeShopSortMode === s.id ? 'is-active' : ''}"
          data-shop-sort="${s.id}"
        >${s.label}</button>
      `
      ).join('')}
    </div>
  `;

  const sortedStockEntries = filterAndSortInventoryEntries(
    stockEntries,
    {},
    host.data,
    host.activeShopCategoryFilter,
    host.activeShopSortMode,
    host.state
  );
  const buyRows = sortedStockEntries
    .map((entry) => {
      const item = host.data.items.find((i) => i.id === entry.id);
      const boughtKey = `${shopId}:${entry.id}`;
      const remainingQty = Math.max(0, entry.qty - host.getShopBoughtCount(boughtKey));
      const price = host.getShopPrice(item?.value ?? 10, shopId);
      const canBuy = money >= price && remainingQty > 0;
      const isUpgrade = isItemUpgradeForState(item, host.state, host.data);
      const desc = item?.description
        ? `<div class="ostrze-shop-desc">${host.escape(item.description)}</div>`
        : '';
      const statPills = renderItemStatPillsHtml(item, host.state, host.data);
      return `
        <div class="ostrze-row ostrze-shop-row${isUpgrade ? ' is-upgrade' : ''}">
          <div style="flex:1;min-width:0;">
            <div class="ostrze-gear-item-line">
              <strong>${host.escape(item?.name ?? entry.id)}</strong>
              <span class="ostrze-shop-qty ostrze-num">(szt: ${remainingQty})</span>
              ${isUpgrade ? '<span class="ostrze-upgrade-tag">▲ Ulepszenie</span>' : ''}
            </div>
            ${statPills}
            ${desc}
          </div>
          <button type="button" class="ostrze-btn ostrze-shop-btn" data-buy="${host.escape(entry.id)}" ${canBuy ? '' : 'disabled'}>
            Kup (${price} gr)
          </button>
        </div>
      `;
    })
    .join('');

  const equippedValues = new Set(Object.values(host.state.inventory.equipped));
  const sortedInvEntries = filterAndSortInventoryEntries(
    invEntries,
    host.state.inventory.equipped,
    host.data,
    host.activeShopCategoryFilter,
    host.activeShopSortMode,
    host.state
  );
  const sellRows = sortedInvEntries
    .map((entry) => {
      const item = host.data.items.find((i) => i.id === entry.id);
      const check = canSellItemToShop(entry.id, shopId, host.state, host.data);
      const isEquipped = equippedValues.has(entry.id);
      const upgradeTier = getGearUpgradeTier(host.state, entry.id);
      const sellDisplayName = formatUpgradedItemName(item?.name ?? entry.id, upgradeTier);
      const statPills = renderItemStatPillsHtml(item, host.state, host.data);
      return `
        <div class="ostrze-row ostrze-shop-row">
          <div style="flex:1;min-width:0;">
            <div class="ostrze-gear-item-line">
              <strong>${host.escape(sellDisplayName)}</strong>
              <span class="ostrze-shop-qty ostrze-num">×${entry.qty}</span>
              ${isEquipped ? '<span class="ostrze-gear-equipped-tag">Założono</span>' : ''}
            </div>
            ${statPills}
          </div>
          ${
            check.ok
              ? `<button type="button" class="ostrze-hub-btn" data-sell="${host.escape(entry.id)}">Sprzedaj (+${check.price} gr)</button>`
              : `<span class="ostrze-shop-tag">${host.escape(check.reason ?? 'Niedostępne')}</span>`
          }
        </div>
      `;
    })
    .join('');

  const portraitHtml = painterlyMerchantUrl
    ? `
      <div class="ostrze-shop-portrait-frame is-painterly">
        <img
          class="ostrze-shop-portrait is-painterly"
          src="${host.escape(painterlyMerchantUrl)}"
          width="96"
          height="96"
          alt="${host.escape(shop?.name ?? 'Kram')}"
        />
      </div>
    `
    : merchantMeta
      ? `
      <div class="ostrze-shop-portrait-frame ${merchantMeta.width > merchantMeta.height ? 'is-wide' : ''}">
        <img
          class="ostrze-shop-portrait ostrze-pix-art"
          src="${host.escape(merchantMeta.dataUri)}"
          width="${merchantMeta.width}"
          height="${merchantMeta.height}"
          alt="${host.escape(shop?.name ?? 'Kram')}"
        />
      </div>
    `
      : '';

  const trophySummary = summarizeSellableTrophies(shopId, host.state, host.data);
  const sellAllTrophiesHtml =
    trophySummary.totalQty > 0
      ? `<button type="button" class="ostrze-hub-btn" data-sell-all-trophies="true" title="Sprzedaje wyłącznie czyste łupy — chroni materiały Kuźni, składniki obozowe, relikty, zestawy i pas bojowy" style="font-size:0.76rem;padding:4px 9px;">🪙 Sprzedaj łupy (${trophySummary.totalQty} szt. · +${trophySummary.totalGold} gr)</button>`
      : '';

  const closeShop = (): void => {
    const cb = host.activeShop?.onClosed;
    host.activeShop = null;
    host.render();
    cb?.();
  };

  const isForgeAvailable = isSmithShop(shopId);
  if (!isForgeAvailable && host.activeShopTab === 'forge') {
    host.activeShopTab = 'trade';
  }
  const steelScrapQty =
    host.state.inventory.items.find((i) => i.id === STEEL_SCRAP_ITEM_ID)?.qty ?? 0;

  const shopModeTabsHtml = isForgeAvailable
    ? `
      <div class="ostrze-shop-mode-tabs" role="tablist" aria-label="Tryb kramu i kuźni">
        <button type="button" class="ostrze-gear-filter-btn ${host.activeShopTab === 'trade' ? 'is-active' : ''}" data-shop-mode="trade">
          ${renderSlavicIcon('shop')}<span>Handel</span>
        </button>
        <button type="button" class="ostrze-gear-filter-btn ${host.activeShopTab === 'forge' ? 'is-active' : ''}" data-shop-mode="forge">
          <span>⚒️ Kuźnia (+1/+2/+3)</span>
          <span class="ostrze-gear-filter-count" title="Posiadany Złom stalowy">Złom: ${steelScrapQty}</span>
        </button>
      </div>
    `
    : '';

  let forgeGridHtml = '';
  if (isForgeAvailable && host.activeShopTab === 'forge') {
    const ownedGearIds = Array.from(
      new Set<string>([
        ...Object.values(host.state.inventory.equipped).filter((id): id is string => Boolean(id)),
        ...host.state.inventory.items.filter((e) => e.qty > 0).map((e) => e.id)
      ])
    ).filter((id) => isUpgradeableGear(host.data.items.find((i) => i.id === id)));

    const upgradeRows = ownedGearIds
      .map((itemId) => {
        const item = host.data.items.find((i) => i.id === itemId)!;
        const tier = getGearUpgradeTier(host.state, itemId);
        const check = canUpgradeGear(itemId, host.state, host.data, 'smith');
        const req = check.requirement;
        const trophyNames =
          req && req.acceptedTrophyIds.length > 0
            ? req.acceptedTrophyIds
                .map((tid) => host.data.items.find((i) => i.id === tid)?.name ?? tid)
                .join(' / ')
            : '';
        const reqLine = req
          ? `Koszt: <strong>${req.goldCost} gr</strong> · Złom ×${req.scrapQty}${trophyNames ? ` · ${host.escape(trophyNames)}` : ''}`
          : 'Osiągnięto maksymalny poziom (+3 Runiczny).';
        const btnLabel = req ? `⚒️ Wykuj +${req.nextTier}` : 'Maks. +3';
        const forgeStatPillsHtml = renderItemStatPillsHtml(item, host.state, host.data, false);
        return `
          <div class="ostrze-row ostrze-shop-row">
            <div style="flex:1;min-width:0;">
              <div class="ostrze-gear-item-line">
                <strong>${host.escape(formatUpgradedItemName(item.name, tier))}</strong>
              </div>
              ${forgeStatPillsHtml}
              <div class="ostrze-shop-desc">${reqLine}</div>
              ${!check.ok && check.reason && req ? `<div class="ostrze-shop-desc" style="color:#f59e0b;">${host.escape(check.reason)}</div>` : ''}
            </div>
            <button type="button" class="ostrze-btn ostrze-shop-btn" data-forge-upgrade="${host.escape(itemId)}" ${check.ok ? '' : 'disabled'}>
              ${btnLabel}
            </button>
          </div>
        `;
      })
      .join('');

    const salvageRows = host.state.inventory.items
      .filter((e) => e.qty > 0 && isUpgradeableGear(host.data.items.find((i) => i.id === e.id)))
      .map((entry) => {
        const item = host.data.items.find((i) => i.id === entry.id)!;
        const check = canSalvageGearItem(entry.id, host.state, host.data);
        return `
          <div class="ostrze-row ostrze-shop-row">
            <div style="flex:1;min-width:0;">
              <div class="ostrze-gear-item-line">
                <strong>${host.escape(formatUpgradedItemName(item.name, getGearUpgradeTier(host.state, entry.id)))}</strong>
                <span class="ostrze-shop-qty ostrze-num">×${entry.qty}</span>
              </div>
              <div class="ostrze-shop-desc">${
                check.ok
                  ? `Odzysk: Złom stalowy ×${check.scrapYield}`
                  : host.escape(check.reason ?? 'Niedostępne')
              }</div>
            </div>
            <button type="button" class="ostrze-btn ostrze-shop-btn" data-forge-salvage="${host.escape(entry.id)}" ${check.ok ? '' : 'disabled'}>
              🔧 Rozłóż (+${check.scrapYield})
            </button>
          </div>
        `;
      })
      .join('');

    forgeGridHtml = `
      <div class="ostrze-shop-grid" data-forge-panel="true">
        <div class="ostrze-panel ostrze-shop-col">
          <h3>⚒️ Hartowanie i kucie (+1 / +2 / +3)</h3>
          ${upgradeRows || '<p class="ostrze-subtitle" style="margin-bottom:0;">Brak broni ani pancerza do przekucia.</p>'}
        </div>
        <div class="ostrze-panel ostrze-shop-col">
          <h3>🔧 Rozkładanie na Złom stalowy</h3>
          ${salvageRows || '<p class="ostrze-subtitle" style="margin-bottom:0;">Brak zbędnego sprzętu do rozłożenia.</p>'}
        </div>
      </div>
    `;
  }

  mountModalCard(
    host.root,
    'ostrze-card ostrze-shop-card',
    `
        <div class="ostrze-shop-header">
          ${portraitHtml}
          <div style="flex:1;min-width:0;">
            <h2 class="ostrze-title ostrze-ico-title" style="margin-bottom:4px;">${renderSlavicIcon('shop')}<span>${host.escape(shop?.name ?? 'Kram')}</span></h2>
            <div class="ostrze-shop-meta">
              <span class="ostrze-purse-pill ostrze-ico-pill">${renderSlavicIcon('coin')}<span>Sakiewka:</span> <strong class="ostrze-num">${money} gr</strong></span>
              <span class="ostrze-shop-tag">Handel: ${handel}%</span>
              ${(() => {
                if (!host.state.character) return '';
                const st = getStats(host.state, host.data).derived;
                const statusTxt =
                  st.encumbranceStatus === 'immobile'
                    ? ' · 🚫 Limit!'
                    : st.encumbranceStatus === 'overburdened'
                      ? ' · ⚠️ Przeciążony'
                      : '';
                return `<span class="ostrze-shop-carry-pill is-${st.encumbranceStatus}" data-shop-carry-pill="true" title="Obecny udźwig / maksimum (limit twardy zakupów: ${st.hardCarryLimit} kg)">⚖️ <strong class="ostrze-num">${st.carryWeight.toFixed(1)} / ${st.carry} kg</strong>${statusTxt}</span>`;
              })()}
              ${
                hasWolaShopDiscount(host.state)
                  ? '<span class="ostrze-shop-tag" style="border-color:rgba(214,179,106,0.55);color:#f3d796;" title="Wysoka Wola budzi szacunek kupców: -5% od cen zakupu">⚖️ Szacunek Woli: -5%</span>'
                  : ''
              }
              ${isForgeAvailable ? `<span class="ostrze-shop-tag">⚒️ Złom stalowy: ${steelScrapQty}</span>` : ''}
            </div>
          </div>
          <button type="button" class="ostrze-modal-close-x" data-action="shop-close-top" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
        </div>

        ${shopModeTabsHtml}
        ${host.activeShopTab === 'forge' && isForgeAvailable ? forgeGridHtml : `
        ${shopFiltersHtml}

        <div class="ostrze-shop-grid">
          <div class="ostrze-panel ostrze-shop-col">
            <h3>Towar kramarza</h3>
            ${buyRows || '<p class="ostrze-subtitle" style="margin-bottom:0;">Brak towaru w tej kategorii.</p>'}
          </div>
          <div class="ostrze-panel ostrze-shop-col">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <h3 style="margin:0;">Twój plecak (sprzedaż)</h3>
              ${sellAllTrophiesHtml}
            </div>
            ${sellRows || '<p class="ostrze-subtitle" style="margin-bottom:0;">Brak przedmiotów w tej kategorii.</p>'}
          </div>
        </div>
        `}

        <div class="ostrze-modal-footer">
          <span class="ostrze-modal-footer-hint">${
            host.activeShopTab === 'forge' && isForgeAvailable
              ? 'Kucie w Kuźni jest w 100% pewne. Złom stalowy uzyskasz z rozkładania niepotrzebnej broni i pancerzy.'
              : 'Wyższy poziom umiejętności Handel obniża ceny zakupu i podnosi wycenę sprzedaży.'
          }</span>
          <button type="button" class="ostrze-btn ostrze-modal-close-btn" data-action="shop-close">Zamknij kram <kbd class="ostrze-kbd">ESC</kbd></button>
        </div>
    `,
    { onOverlayBackdropClick: closeShop }
  );

  host.root.querySelectorAll<HTMLElement>('[data-shop-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.shopMode as 'trade' | 'forge' | undefined;
      if (nextMode && nextMode !== host.activeShopTab) {
        ostrzeAudio.playUiClick();
        host.activeShopTab = nextMode;
        host.render();
      }
    });
  });

  host.root.querySelectorAll<HTMLElement>('[data-forge-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.forgeUpgrade ?? '';
      const res = upgradeGearItem(itemId, host.state, host.data, 'smith');
      if (res.ok) {
        host.showToast(`⚒️ ${res.message}`, 'gold');
        ostrzeAudio.playShopCoin();
        host.render();
      } else {
        host.showToast(res.message, 'info');
      }
    });
  });

  host.root.querySelectorAll<HTMLElement>('[data-forge-salvage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.forgeSalvage ?? '';
      const res = salvageGearItem(itemId, host.state, host.data);
      if (res.ok) {
        host.showToast(`🔧 ${res.message}`, 'success');
        ostrzeAudio.playUiClick();
        host.render();
      } else {
        host.showToast(res.message, 'info');
      }
    });
  });

  host.root.querySelectorAll<HTMLElement>('[data-shop-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.dataset.shopFilter as InventoryCategoryFilter | undefined;
      if (nextFilter && nextFilter !== host.activeShopCategoryFilter) {
        ostrzeAudio.playUiClick();
        host.activeShopCategoryFilter = nextFilter;
        host.render();
      }
    });
  });

  host.root.querySelectorAll<HTMLElement>('[data-shop-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSort = btn.dataset.shopSort as InventorySortMode | undefined;
      if (nextSort && nextSort !== host.activeShopSortMode) {
        ostrzeAudio.playUiClick();
        host.activeShopSortMode = nextSort;
        host.render();
      }
    });
  });

  host.root.querySelectorAll<HTMLElement>('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.buy ?? '';
      const mergedStock = getMergedShopStock(shopId, host.state, host.data);
      const stockEntry = mergedStock.find((s) => s.id === itemId);
      const item = host.data.items.find((i) => i.id === itemId);
      const boughtKey = `${shopId}:${itemId}`;
      const remainingQty = stockEntry ? Math.max(0, stockEntry.qty - host.getShopBoughtCount(boughtKey)) : 0;
      const price = host.getShopPrice(item?.value ?? 10, shopId);
      if (stockEntry && remainingQty > 0 && host.state.character && host.state.character.money >= price) {
        const maxCarry = getStats(host.state, host.data).derived.carry;
        if (wouldExceedHardCarryLimit(host.state, host.data, maxCarry, itemId, 1)) {
          host.showToast(
            'Jesteś zbyt przeciążony (>150% udźwigu) — sprzedaj lub porzuć część sprzętu przed zakupem!',
            'info'
          );
          return;
        }
        host.state.character.money -= price;
        host.incrementShopBoughtCount(boughtKey);
        const invEntry = host.state.inventory.items.find((i) => i.id === itemId);
        if (invEntry) invEntry.qty += 1;
        else host.state.inventory.items.push({ id: itemId, qty: 1 });
        host.showToast(`Kupiono: ${item?.name ?? itemId} (-${price} gr)`, 'gold');
        ostrzeAudio.playShopCoin();
        host.render();
      }
    });
  });

  host.root.querySelector<HTMLElement>('[data-sell-all-trophies]')?.addEventListener('click', () => {
    const res = sellAllTrophiesToShop(shopId, host.state, host.data);
    if (res.soldCount > 0) {
      host.showToast(`Sprzedano trofea (${res.soldCount} szt. · +${res.totalGold} gr)`, 'success');
      ostrzeAudio.playShopCoin();
      host.render();
    }
  });

  host.root.querySelectorAll<HTMLElement>('[data-sell]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.sell ?? '';
      const res = sellInventoryItemToShop(itemId, shopId, host.state, host.data);
      if (res.sold) {
        host.showToast(`Sprzedano: ${res.itemName} (+${res.price} gr)`, 'success');
        ostrzeAudio.playShopCoin();
        host.render();
      }
    });
  });

  host.root.querySelector('[data-action="shop-close"]')?.addEventListener('click', closeShop);
  host.root.querySelector('[data-action="shop-close-top"]')?.addEventListener('click', closeShop);
}

