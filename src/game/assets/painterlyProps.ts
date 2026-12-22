import {
  registerCustomPropSprite,
  type CustomPropSpriteSpec
} from '@ulf/renderer/isoSceneView';
import barykadaPalisadaUrl from './props/barykada_palisada.webp';
import beczkaDrewnianaUrl from './props/beczka_drewniana.webp';
import beczkaWybuchowaUrl from './props/beczka_wybuchowa.webp';
import belkaWspornikUrl from './props/belka_wspornik.webp';
import bramaPalacowaUrl from './props/brama_palacowa.webp';
import bramaSzlakuUrl from './props/brama_szlaku.webp';
import brzezinaBramaUrl from './props/brzezina_brama.webp';
import brzezinaDworUrl from './props/brzezina_dwor.webp';
import brzezinaKuzniaUrl from './props/brzezina_kuznia.webp';
import celaLochuUrl from './props/cela_lochu.webp';
import chataLesnaUrl from './props/chata_lesna.webp';
import drogowskazUrl from './props/drogowskaz.webp';
import drzewoBrzozaUrl from './props/drzewo_brzoza.webp';
import drzewoMartweUrl from './props/drzewo_martwe.webp';
import drzewoSosnaUrl from './props/drzewo_sosna.webp';
import filarKamiennyUrl from './props/filar_kamienny.webp';
import gwiezdneKowadloUrl from './props/gwiezdne_kowadlo.webp';
import kadlubStoczniaUrl from './props/kadlub_stocznia.webp';
import kamienicaUlfgrodUrl from './props/kamienica_ulfgrod.webp';
import karczmaUrl from './props/karczma.webp';
import konsoletaRdzeniaUrl from './props/konsoleta_rdzenia.webp';
import koszaryDrewnianeUrl from './props/koszary_drewniane.webp';
import kotwicaWrakUrl from './props/kotwica_wrak.webp';
import kramStolicaUrl from './props/kram_stolica.webp';
import krataWodociagowUrl from './props/krata_wodociagow.webp';
import kraterMeteorytuUrl from './props/krater_meteorytu.webp';
import krysztalRunicznyUrl from './props/krysztal_runiczny.webp';
import krzakJagodUrl from './props/krzak_jagod.webp';
import kuzniaRagnaraUrl from './props/kuznia_ragnara.webp';
import latarniaMiejskaUrl from './props/latarnia_miejska.webp';
import manekinTreningowyUrl from './props/manekin_treningowy.webp';
import menhirRunicznyUrl from './props/menhir_runiczny.webp';
import monolitCzarnegoSzklaUrl from './props/monolit_czarnego_szkla.webp';
import namiotCesarskiUrl from './props/namiot_cesarski.webp';
import namiotHetmanaUrl from './props/namiot_hetmana.webp';
import namiotJarnowianUrl from './props/namiot_jarnowian.webp';
import namiotZwiadowcowUrl from './props/namiot_zwiadowcow.webp';
import obserwatoriumKopulaUrl from './props/obserwatorium_kopula.webp';
import ogniskoUrl from './props/ognisko.webp';
import oltarzCiszyUrl from './props/oltarz_ciszy.webp';
import oltarzRunicznyUrl from './props/oltarz_runiczny.webp';
import pienDrzewaUrl from './props/pien_drzewa.webp';
import plotCmentarnyUrl from './props/plot_cmentarny.webp';
import plotPlecionyUrl from './props/plot_pleciony.webp';
import pochodniaSlupUrl from './props/pochodnia_slup.webp';
import pomostPortowyUrl from './props/pomost_portowy.webp';
import ruinySpaloneUrl from './props/ruiny_spalone.webp';
import sakwaLupUrl from './props/sakwa_lup.webp';
import sarkofagUrl from './props/sarkofag.webp';
import skalaKlifUrl from './props/skala_klif.webp';
import skrzyniaOtwartaUrl from './props/skrzynia_otwarta.webp';
import skrzyniaZamknietaUrl from './props/skrzynia_zamknieta.webp';
import skrzynkiDrewnianeUrl from './props/skrzynki_drewniane.webp';
import staryMlynUrl from './props/stary_mlyn.webp';
import stolDrewnianyUrl from './props/stol_drewniany.webp';
import straganKupieckiUrl from './props/stragan_kupiecki.webp';
import studniaSlowianskaUrl from './props/studnia_slowianska.webp';
import szczatkiKabliUrl from './props/szczatki_kabli.webp';
import szklanaIglicaUrl from './props/szklana_iglica.webp';
import szpitalPolowyUrl from './props/szpital_polowy.webp';
import sztandarSzkolyUrl from './props/sztandar_szkoly.webp';
import szubienicaUrl from './props/szubienica.webp';
import traktKapliczkaUrl from './props/trakt_kapliczka.webp';
import traktWozUrl from './props/trakt_woz.webp';
import wejscieKopalniUrl from './props/wejscie_kopalni.webp';
import wiezaStrazniczaUrl from './props/wieza_straznicza.webp';
import wirObeliskUrl from './props/wir_obelisk.webp';
import wozAmunicyjnyUrl from './props/woz_amunicyjny.webp';
import wozKupieckiUrl from './props/woz_kupiecki.webp';
import wrakFlotyUrl from './props/wrak_floty.webp';
import wrakKapsulyUrl from './props/wrak_kapsuly.webp';
import zatrutaStudniaUrl from './props/zatruta_studnia.webp';
import zerwanyMostFilarUrl from './props/zerwany_most_filar.webp';
import zurawPortowyUrl from './props/zuraw_portowy.webp';
import zwalonyPienUrl from './props/zwalony_pien.webp';

/**
 * Painterly 2.5D isometric dark Slavic fantasy prop sprites covering Prologue, Act I, and Act II.
 * Pre-baked via `npm run bake:props` into Retina 2x transparent WebP assets (~0.86 MB total),
 * bundled via Vite asset URLs with Sobel luminance PBR normal maps (no runtime white-keying overhead).
 */
export const PAINTERLY_PROP_SPECS: readonly CustomPropSpriteSpec[] = [
  // === ACT III (Gwiazdy — Obserwatorium, Pole Szkła, Menhiry, Wrak) ===
  {
    id: 'obs_wieza_hieronima',
    url: obserwatoriumKopulaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 255,
    keyOutWhiteBackground: false
  },
  {
    id: 'rl_kadlub',
    url: wrakKapsulyUrl,
    anchorX: 0.5,
    anchorY: 0.82,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    id: 'wrak_panel',
    url: konsoletaRdzeniaUrl,
    anchorX: 0.5,
    anchorY: 0.87,
    targetWidthPx: 148,
    keyOutWhiteBackground: false
  },
  {
    id: 'rs_rdzen',
    url: konsoletaRdzeniaUrl,
    anchorX: 0.5,
    anchorY: 0.87,
    targetWidthPx: 166,
    keyOutWhiteBackground: false
  },
  {
    id: 'obs_altar_kuznia',
    url: gwiezdneKowadloUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 146,
    keyOutWhiteBackground: false
  },
  {
    id: 'kg_rdzen',
    url: kraterMeteorytuUrl,
    anchorX: 0.5,
    anchorY: 0.72,
    targetWidthPx: 235,
    keyOutWhiteBackground: false
  },
  {
    id: 'men_altar',
    url: menhirRunicznyUrl,
    anchorX: 0.5,
    anchorY: 0.89,
    targetWidthPx: 162,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'men_p',
    url: menhirRunicznyUrl,
    anchorX: 0.5,
    anchorY: 0.89,
    targetWidthPx: 132,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'wrak_rib',
    url: szczatkiKabliUrl,
    anchorX: 0.5,
    anchorY: 0.82,
    targetWidthPx: 128,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    id: 'rl_szkielet',
    url: szczatkiKabliUrl,
    anchorX: 0.5,
    anchorY: 0.82,
    targetWidthPx: 112,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'obs_krysztal',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 118,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'ps_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 124,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'kg_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 120,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'wrak_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 118,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'zap_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 118,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'rl_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 116,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'rs_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 122,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'szo_crys',
    url: szklanaIglicaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 122,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  ...['ka_crys', 'psz_crys'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: szklanaIglicaUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 122,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),

  // === ACT IVa (Front — Obóz na Wroniej Górze, Przeprawa, Pobojowisko, Skjeldowo, Fort, Okopy) ===
  {
    id: 'wr_namiot_kapitana',
    url: namiotCesarskiUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 235,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'ocp_tent',
    url: namiotCesarskiUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 210,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    id: 'psza_tent',
    url: namiotCesarskiUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 205,
    keyOutWhiteBackground: false
  },
  {
    id: 'ojp_tent_hauk',
    url: namiotJarnowianUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'jd_tent',
    url: namiotJarnowianUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 205,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'wr_barykada',
    url: barykadaPalisadaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 142,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'psza_barykada',
    url: barykadaPalisadaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 142,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    id: 'ocp_barykada',
    url: barykadaPalisadaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 146,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'ojp_barykada',
    url: barykadaPalisadaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 142,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'osap_b',
    url: barykadaPalisadaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 142,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    id: 'pb_woz',
    url: wozAmunicyjnyUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 215,
    keyOutWhiteBackground: false
  },
  {
    id: 'ww_dead_1',
    url: szubienicaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 185,
    keyOutWhiteBackground: false
  },
  {
    id: 'wr_szpital',
    url: szpitalPolowyUrl,
    anchorX: 0.5,
    anchorY: 0.83,
    targetWidthPx: 260,
    keyOutWhiteBackground: false
  },
  {
    id: 'sk_studnia',
    url: zatrutaStudniaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 138,
    keyOutWhiteBackground: false
  },
  {
    id: 'osap_well',
    url: zatrutaStudniaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 134,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'rf_p',
    url: zerwanyMostFilarUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 172,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },

  // === ACT IVb–c (Stolica Ulfgród & Loch pod Pałacem — Stage 3A) ===
  ...['ulf_karczma', 'ulf_kancelaria', 'zs_warsztat'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: kamienicaUlfgrodUrl,
      anchorX: 0.5,
      anchorY: 0.86,
      targetWidthPx: 265,
      keyOutWhiteBackground: false
    })
  ),
  ...['ulf_baszta_1', 'pal_tron'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: bramaPalacowaUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 255,
      keyOutWhiteBackground: false
    })
  ),
  ...['pr_magazyn', 'jar_magazyn'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: zurawPortowyUrl,
      anchorX: 0.5,
      anchorY: 0.87,
      targetWidthPx: 245,
      keyOutWhiteBackground: false
    })
  ),
  ...['sw_sup_1', 'sw_sup_2', 'ksl_p1', 'ksl_p2'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: krataWodociagowUrl,
      anchorX: 0.5,
      anchorY: 0.86,
      targetWidthPx: 158,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  ...['loch_p1', 'loch_p2', 'loch_p3', 'loch_p4'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: celaLochuUrl,
      anchorX: 0.5,
      anchorY: 0.86,
      targetWidthPx: 176,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  ...['dc_shrine', 'loch_tron_ciszy'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: oltarzCiszyUrl,
      anchorX: 0.5,
      anchorY: 0.86,
      targetWidthPx: 162,
      keyOutWhiteBackground: false
    })
  ),
  ...['ulf_latarnia_1', 'ulf_latarnia_2'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: latarniaMiejskaUrl,
      anchorX: 0.5,
      anchorY: 0.9,
      targetWidthPx: 92,
      keyOutWhiteBackground: false
    })
  ),
  ...['ulf_stragan_1', 'ulf_stragan_2', 'tpm_k1', 'tpm_k2'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: kramStolicaUrl,
      anchorX: 0.5,
      anchorY: 0.85,
      targetWidthPx: 172,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),

  // === ACT V–VI (Jarnowo & Wir na Łysej Skale — Stage 3A & 3B) ===
  {
    id: 'st_warsztat',
    url: kadlubStoczniaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 270,
    keyOutWhiteBackground: false
  },
  ...['pr_pomost', 'jar_pomost'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: pomostPortowyUrl,
      anchorX: 0.5,
      anchorY: 0.83,
      targetWidthPx: 185,
      keyOutWhiteBackground: false
    })
  ),
  ...['cl_wrak', 'wf_log', 'rw_log_1'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: wrakFlotyUrl,
      anchorX: 0.5,
      anchorY: 0.83,
      targetWidthPx: 245,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  {
    id: 'rw_log_2',
    url: kotwicaWrakUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 175,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    id: 'kuz_budynek',
    url: kuzniaRagnaraUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 265,
    keyOutWhiteBackground: false
  },
  {
    id: 'oh_namiot',
    url: namiotHetmanaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 245,
    keyOutWhiteBackground: false
  },
  ...['oh_namiot_2', 'oh_namiot_3'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: namiotHetmanaUrl,
      anchorX: 0.5,
      anchorY: 0.84,
      targetWidthPx: 205,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  {
    id: 'dcs_monolit',
    url: monolitCzarnegoSzklaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 196,
    keyOutWhiteBackground: false
  },
  ...['dcs_p1', 'dcs_p2', 'ls_p1', 'ls_p2'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: monolitCzarnegoSzklaUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 168,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  {
    idPrefix: 'dcs_crys',
    url: monolitCzarnegoSzklaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 128,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  ...['rw_crys', 'zs_crys'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: monolitCzarnegoSzklaUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 132,
      keyOutWhiteBackground: false,
      allowMirrorX: true
    })
  ),
  ...['wir_serce_bramy', 'ls_brama'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: wirObeliskUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 205,
      keyOutWhiteBackground: false
    })
  ),
  {
    idPrefix: 'wir_p',
    url: wirObeliskUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 172,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  ...['wir_galeria_lustr', 'wir_hala_cewek', 'wir_pomost_wiru'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: wirObeliskUrl,
      anchorX: 0.5,
      anchorY: 0.88,
      targetWidthPx: 152,
      keyOutWhiteBackground: false
    })
  ),
  {
    idPrefix: 'wir_crys',
    url: wirObeliskUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 136,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    idPrefix: 'ls_crys',
    url: wirObeliskUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 134,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },

  // === PROLOGUE (Brzezina + Trakt) ===
  {
    id: 'brzezina_dwor_szkoly',
    url: brzezinaDworUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 295,
    keyOutWhiteBackground: false
  },
  {
    id: 'brzezina_dormitorium_1',
    url: koszaryDrewnianeUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 235,
    keyOutWhiteBackground: false
  },
  {
    id: 'brzezina_dormitorium_2',
    url: koszaryDrewnianeUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 230,
    keyOutWhiteBackground: false
  },
  {
    id: 'brzezina_zbrojownia_szkoly',
    url: brzezinaKuzniaUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    id: 'brzezina_chata',
    url: chataLesnaUrl,
    anchorX: 0.5,
    anchorY: 0.79,
    targetWidthPx: 215,
    keyOutWhiteBackground: false
  },
  {
    id: 'brzezina_baszta_szkoly',
    url: brzezinaBramaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    id: 'trakt_barykada_skrzynie',
    url: traktWozUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'trakt_woz',
    url: traktWozUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },

  // === ACT I & ACT II — TAVERNS, HALLS, SMITHIES, WATERMILL ===
  {
    id: 'wb_karczma',
    url: karczmaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 275,
    keyOutWhiteBackground: false
  },
  {
    id: 'gluszec_karczma',
    url: karczmaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 275,
    keyOutWhiteBackground: false
  },
  {
    id: 'wb_koszary_straznicy',
    url: koszaryDrewnianeUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 265,
    keyOutWhiteBackground: false
  },
  {
    id: 'gluszec_dom_soltysa',
    url: brzezinaDworUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 275,
    keyOutWhiteBackground: false
  },
  {
    id: 'wb_kuznia',
    url: brzezinaKuzniaUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 215,
    keyOutWhiteBackground: false
  },
  {
    id: 'wb_szkarad_warsztat',
    url: brzezinaKuzniaUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 210,
    keyOutWhiteBackground: false
  },
  {
    id: 'gluszec_kuznia',
    url: brzezinaKuzniaUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 215,
    keyOutWhiteBackground: false
  },
  {
    id: 'obs_kuznia_brygidy',
    url: brzezinaKuzniaUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    id: 'mlyn_budynek',
    url: staryMlynUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 285,
    keyOutWhiteBackground: false
  },
  {
    id: 'lesniczowka_chata',
    url: chataLesnaUrl,
    anchorX: 0.5,
    anchorY: 0.79,
    targetWidthPx: 240,
    keyOutWhiteBackground: false
  },
  {
    id: 'lesniczowka_szopa',
    url: chataLesnaUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 165,
    keyOutWhiteBackground: false
  },
  {
    id: 'mlyn_spichlerz',
    url: chataLesnaUrl,
    anchorX: 0.5,
    anchorY: 0.79,
    targetWidthPx: 230,
    keyOutWhiteBackground: false
  },

  // === ACT I & ACT II — WAGONS, SHRINES, RUINS, MINE PORTALS ===
  {
    id: 'wb_woz_ostromira',
    url: wozKupieckiUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    id: 'przelecz_woz_ostromira',
    url: wozKupieckiUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    id: 're_car_wagon',
    url: wozKupieckiUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    id: 'trakt_k_woz',
    url: traktWozUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    id: 'stary_trakt_rozbity_woz',
    url: traktWozUrl,
    anchorX: 0.5,
    anchorY: 0.8,
    targetWidthPx: 195,
    keyOutWhiteBackground: false
  },
  {
    id: 'kapliczka_oltarz',
    url: traktKapliczkaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 155,
    keyOutWhiteBackground: false
  },
  {
    id: 'gluszec_kapliczka_cmentarz',
    url: traktKapliczkaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 150,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'spalona_chata',
    url: ruinySpaloneUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 235,
    keyOutWhiteBackground: false
  },
  {
    id: 'sk_chata_2',
    url: ruinySpaloneUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 235,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'ruiny_zgliszcza',
    url: ruinySpaloneUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 220,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'kopalnia_wejscie',
    url: wejscieKopalniUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 245,
    keyOutWhiteBackground: false
  },
  {
    idPrefix: 'kamieniolom_wejscie',
    url: wejscieKopalniUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 240,
    keyOutWhiteBackground: false
  },

  // === GLOBAL KIND FALLBACKS (ACT I & ACT II LANDMARKS) ===
  {
    kind: 'slavic_cottage',
    url: chataLesnaUrl,
    anchorX: 0.5,
    anchorY: 0.79,
    targetWidthPx: 215,
    keyOutWhiteBackground: false
  },
  {
    kind: 'watchtower',
    url: wiezaStrazniczaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 225,
    keyOutWhiteBackground: false
  },
  {
    kind: 'market_stall',
    url: straganKupieckiUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 180,
    keyOutWhiteBackground: false
  },
  {
    kind: 'ranger_tent',
    url: namiotZwiadowcowUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 175,
    keyOutWhiteBackground: false
  },
  {
    kind: 'slavic_well',
    url: studniaSlowianskaUrl,
    anchorX: 0.5,
    anchorY: 0.87,
    targetWidthPx: 130,
    keyOutWhiteBackground: false
  },
  {
    kind: 'slavic_shrine',
    url: traktKapliczkaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 145,
    keyOutWhiteBackground: false
  },
  {
    kind: 'travel_signpost',
    url: drogowskazUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 135,
    keyOutWhiteBackground: false
  },
  {
    kind: 'runic_altar',
    url: oltarzRunicznyUrl,
    anchorX: 0.5,
    anchorY: 0.87,
    targetWidthPx: 165,
    keyOutWhiteBackground: false
  },
  {
    kind: 'sarcophagus',
    url: sarkofagUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 175,
    keyOutWhiteBackground: false
  },
  {
    kind: 'ancient_oak',
    url: drzewoBrzozaUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 220,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'dead_tree',
    url: drzewoMartweUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 220,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'pine_tree',
    url: drzewoSosnaUrl,
    anchorX: 0.5,
    anchorY: 0.89,
    targetWidthPx: 215,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'rock_cliff',
    url: skalaKlifUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 165,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'wattle_fence',
    url: plotPlecionyUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 120,
    keyOutWhiteBackground: false
  },

  // === PHASE 2 — CAMP, SCHOOL, NATURE, ARCANE & CEMETERY PROPS ===
  {
    kind: 'campfire',
    url: ogniskoUrl,
    anchorX: 0.5,
    anchorY: 0.68,
    targetWidthPx: 96,
    keyOutWhiteBackground: false
  },
  {
    kind: 'chest',
    isOpen: false,
    url: skrzyniaZamknietaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 88,
    keyOutWhiteBackground: false
  },
  {
    kind: 'chest',
    isOpen: true,
    url: skrzyniaOtwartaUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 88,
    keyOutWhiteBackground: false
  },
  {
    kind: 'training_dummy',
    url: manekinTreningowyUrl,
    anchorX: 0.5,
    anchorY: 0.89,
    targetWidthPx: 108,
    keyOutWhiteBackground: false
  },
  {
    kind: 'school_banner',
    url: sztandarSzkolyUrl,
    anchorX: 0.5,
    anchorY: 0.91,
    targetWidthPx: 135,
    keyOutWhiteBackground: false
  },
  {
    kind: 'tree_stump',
    url: pienDrzewaUrl,
    anchorX: 0.5,
    anchorY: 0.82,
    targetWidthPx: 98,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'fallen_log',
    url: zwalonyPienUrl,
    anchorX: 0.5,
    anchorY: 0.78,
    targetWidthPx: 145,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'berry_bush',
    url: krzakJagodUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 94,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'arcane_crystal',
    url: krysztalRunicznyUrl,
    anchorX: 0.5,
    anchorY: 0.88,
    targetWidthPx: 112,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'graveyard_fence',
    url: plotCmentarnyUrl,
    anchorX: 0.5,
    anchorY: 0.84,
    targetWidthPx: 130,
    keyOutWhiteBackground: false
  },

  // === PHASE 3 — TRAIL GATEWAYS, CRATES, BARRELS & EXPLOSIVE HAZARDS ===
  {
    idPrefix: 'oil_barrel',
    url: beczkaWybuchowaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 74,
    keyOutWhiteBackground: false
  },
  ...['psza_oil', 'pb_oil', 'sk_oil', 'rf_oil', 'ocp_oil', 'ojp_oil', 'ww_oil', 'jd_oil', 'osap_oil', 'kch_oil', 'wir_oil', 'wr_beczka_proch_1', 'jar_beczki', 'st_proch', 're_car_oil'].map(
    (id): CustomPropSpriteSpec => ({
      id,
      url: beczkaWybuchowaUrl,
      anchorX: 0.5,
      anchorY: 0.86,
      targetWidthPx: 74,
      keyOutWhiteBackground: false
    })
  ),
  {
    kind: 'exit_path',
    url: bramaSzlakuUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 190,
    keyOutWhiteBackground: false
  },
  {
    kind: 'dungeon_crate',
    url: skrzynkiDrewnianeUrl,
    anchorX: 0.5,
    anchorY: 0.85,
    targetWidthPx: 88,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'dungeon_barrel',
    url: beczkaDrewnianaUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 72,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'dungeon_table',
    url: stolDrewnianyUrl,
    anchorX: 0.5,
    anchorY: 0.76,
    targetWidthPx: 112,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'pillar',
    url: filarKamiennyUrl,
    anchorX: 0.5,
    anchorY: 0.86,
    targetWidthPx: 148,
    keyOutWhiteBackground: false
  },
  {
    kind: 'torch_sconce',
    url: pochodniaSlupUrl,
    anchorX: 0.5,
    anchorY: 0.89,
    targetWidthPx: 96,
    keyOutWhiteBackground: false
  },
  {
    kind: 'dungeon_support',
    url: belkaWspornikUrl,
    anchorX: 0.41,
    anchorY: 0.89,
    targetWidthPx: 126,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  },
  {
    kind: 'ground_loot',
    url: sakwaLupUrl,
    anchorX: 0.5,
    anchorY: 0.78,
    targetWidthPx: 64,
    keyOutWhiteBackground: false,
    allowMirrorX: true
  }
];

export function registerOstrzePainterlyProps(): void {
  for (const spec of PAINTERLY_PROP_SPECS) {
    registerCustomPropSprite(spec);
  }
}
