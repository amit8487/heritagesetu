import consumerCraftImg from '../../../assets/consumer-craft-heritage.jpg'
import woodPotteryImg from '../../../assets/craft-woodcarving-pottery.jpg'
import heroCraftImg from '../../../assets/hero-indian-artisan-heritage.jpg'
import loomCraftImg from '../../../assets/seller-artisan-loom.jpg'
import brassTerracottaImg from '../../../assets/story-brass-terracotta-craft.jpg'

const BANARASI_MEDIA = [
  {
    src: consumerCraftImg,
    alt: 'Representative craft imagery: folded Banarasi silk brocade with antique gold zari motifs and handloom spools',
    objectPosition: 'center center',
  },
  {
    src: loomCraftImg,
    alt: 'Representative craft imagery: seasoned wooden handloom shuttle over woven green and gold silk threads',
    objectPosition: 'center center',
  },
  {
    src: heroCraftImg,
    alt: 'Representative craft imagery: sunlit Uttar Pradesh handloom workshop weaving crimson and antique-gold silk brocade',
    objectPosition: '62% center',
  },
]

const CHIKANKARI_MEDIA = [
  {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: hand-embroidered Lucknow chikankari floral muslin textile beside brass atelier vessels',
    objectPosition: '18% 76%',
  },
  {
    src: consumerCraftImg,
    alt: 'Representative craft imagery: fine ivory handloom cotton and silk textile on a heritage wooden atelier table',
    objectPosition: '58% 68%',
  },
]

const BRASS_MEDIA = [
  {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: hand-engraved Moradabad heritage brass urn and nakshi metal bowl',
    objectPosition: '46% 42%',
  },
]

const POTTERY_MEDIA = [
  {
    src: brassTerracottaImg,
    alt: 'Representative craft imagery: handmade earthen pottery vessels beside traditional atelier metalwork',
    objectPosition: '76% 62%',
  },
  {
    src: woodPotteryImg,
    alt: 'Representative craft imagery: wheel-thrown ceramic and earthen pottery vessels arranged on natural linen',
    objectPosition: '72% 38%',
  },
]

const WOOD_CARVING_MEDIA = [
  {
    src: woodPotteryImg,
    alt: 'Representative craft imagery: hand-carved botanical wooden printing blocks and carved timber craftsmanship',
    objectPosition: '28% 52%',
  },
]

const CARPET_MEDIA = [
  {
    src: loomCraftImg,
    alt: 'Representative craft imagery: traditional handloom weaving warp threads and artisan wooden shuttle',
    objectPosition: 'center 62%',
  },
  {
    src: heroCraftImg,
    alt: 'Representative craft imagery: heritage loom floor-textile weaving craft workshop',
    objectPosition: '42% 55%',
  },
]

const FALLBACK_GALLERY = [
  BANARASI_MEDIA[0],
  CHIKANKARI_MEDIA[0],
  WOOD_CARVING_MEDIA[0],
  BANARASI_MEDIA[1],
]

/**
 * Select illustrative editorial craft photography matched by ODOP category, craft name, and district.
 * Always framed clearly as representative craft imagery rather than a seller's product photograph.
 */
export function getEditorialCraftContextMedia(design, index = 0) {
  const text = `${design?.craft_category || ''} ${design?.craft_name || ''} ${design?.district || ''}`.toLowerCase()

  if (text.includes('saree') || text.includes('banaras') || text.includes('varanasi')) {
    return BANARASI_MEDIA[index % BANARASI_MEDIA.length]
  }
  if (text.includes('chikan') || text.includes('lucknow') || text.includes('mulmul') || text.includes('mukaish')) {
    return CHIKANKARI_MEDIA[index % CHIKANKARI_MEDIA.length]
  }
  if (text.includes('brass') || text.includes('moradabad') || text.includes('aftaba') || text.includes('meenakari')) {
    return BRASS_MEDIA[index % BRASS_MEDIA.length]
  }
  if (text.includes('pottery') || text.includes('khurja') || text.includes('ceramic') || text.includes('clay')) {
    return POTTERY_MEDIA[index % POTTERY_MEDIA.length]
  }
  if (text.includes('carpet') || text.includes('bhadohi') || text.includes('dhurrie')) {
    return CARPET_MEDIA[index % CARPET_MEDIA.length]
  }
  if (text.includes('wood') || text.includes('carv') || text.includes('saharanpur') || text.includes('sheesham')) {
    return WOOD_CARVING_MEDIA[index % WOOD_CARVING_MEDIA.length]
  }

  return FALLBACK_GALLERY[index % FALLBACK_GALLERY.length]
}
