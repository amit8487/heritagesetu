import consumerCraftImg from '../../../assets/consumer-craft-heritage.jpg'
import woodPotteryImg from '../../../assets/craft-woodcarving-pottery.jpg'
import heroCraftImg from '../../../assets/hero-indian-artisan-heritage.jpg'
import loomCraftImg from '../../../assets/seller-artisan-loom.jpg'
import brassTerracottaImg from '../../../assets/story-brass-terracotta-craft.jpg'

const CRAFT_DOCUMENTARIES = {
  'banarasi-saree': {
    tagline:
      'Handwoven mulberry silk brocades and antique zari motifs shaped on traditional Varanasi pit looms.',
    heroLead:
      'In the riverside mohallas of Varanasi, every Banarasi silk saree begins far before the shuttle crosses the warp. From fine silk reeling and indigo-to-vermilion dye vats to interlocking kadwa and jangla motifs, each weave becomes a distinct heirloom design.',
    heroMedia: {
      src: loomCraftImg,
      alt: 'Representative craft imagery: Varanasi handloom weaving forest-green and antique-gold Banarasi silk brocade with wooden shuttle',
      objectPosition: 'center center',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Gathering Mulberry Silk & Zari from Regional Sources',
        narrative:
          'Weavers begin with fine two-ply Katan mulberry silk or crisp un-degummed Kora yarn paired with metallic gold- and silver-toned zari threads drawn to exacting lustre.',
        iconKey: 'material',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: antique brass spools of gold zari thread and raw silk fabric resting on a carved atelier table',
        objectPosition: '70% 52%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Preparation & Drafting',
        title: 'Yarn Degumming, Dyeing & Naksha Pattern Drafting',
        narrative:
          'Raw skeins are softened, washed, and dyed in small batches while master pattern designers translate botanical creepers, paisley kairis, and temple borders onto graph paper and jacquard cards.',
        iconKey: 'pattern',
        image: heroCraftImg,
        imageAlt:
          'Representative craft imagery: sunlit handloom workshop preparing crimson silk warp threads and metallic zari brocade',
        objectPosition: '35% 45%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Pit-Loom Weaving',
        title: 'Hand-Throwing Shuttles Across Pit & Frame Looms',
        narrative:
          'Mounted warp beams meet disciplined foot-treadle rhythm as weavers throw the wooden shuttle by hand—often interlocking individual extra-weft spools in kadwa or flowing jangla repeats over many days.',
        iconKey: 'loom',
        image: loomCraftImg,
        imageAlt:
          'Representative craft imagery: traditional wooden handloom weaving ornate floral zari brocade border by hand',
        objectPosition: 'center 60%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Why Each Weave Becomes a Distinct Design',
        narrative:
          'Katan Jangla, Kadwa Butidar, Tanchoi, and Kora Organza differ in structure, drape, and motif density. On HeritageSetu, you select a specific craft design below and compare individual artisan offers side by side.',
        iconKey: 'identity',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: folded terracotta Banarasi silk brocade displaying fine zari border weave',
        objectPosition: '32% 55%',
      },
    ],
  },

  'lucknow-chikankari': {
    tagline:
      'Delicate tonal needlework and translucent shadow stitches crafted across fine muslin and handloom cottons.',
    heroLead:
      'Rooted in Lucknow’s historic embroidery quarters, chikankari turns fine cotton mulmul and chanderi through disciplined hand stitches that catch daylight cleanly. From wooden block pattern stamping to tepchi and bakhiya shadow-work, every stitch vocabulary defines a distinct craft form.',
    heroMedia: {
      src: brassTerracottaImg,
      alt: 'Representative craft imagery: hand-embroidered ivory Lucknow chikankari floral muslin textile beside atelier vessels',
      objectPosition: '18% 76%',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Sourcing Cotton Mulmul, Voile & Chanderi Blends',
        narrative:
          'Master embroiderers select breathable hand-spun cotton mulmul, fine voile, and sheer silk-cotton weaves light enough to let reverse-side shadow stitches glow delicately through the cloth face.',
        iconKey: 'material',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: soft unbleached cotton muslin cloth folded in sunlit heritage workshop',
        objectPosition: '60% 72%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Preparation & Drafting',
        title: 'Hand Block-Printing Fugitive Guidelines',
        narrative:
          'Using carved timber blocks dipped in washable natural gum and indigo pigment, printers stamp crisp floral and paisley outlines onto the fabric to guide the needleworker’s stitch geometry.',
        iconKey: 'pattern',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: carved wooden paisley printing blocks resting beside unbleached textile fabric',
        objectPosition: '30% 50%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Needlework Craftsmanship',
        title: 'Layering Tepchi, Bakhiya Shadow-Work & Phanda Knots',
        narrative:
          'Artisans execute over thirty traditional hand stitches—interlacing delicate jaali net openings, raised murri grains, reverse shadow-work, and subtle metallic badla mukaish accents before final washing.',
        iconKey: 'loom',
        image: brassTerracottaImg,
        imageAlt:
          'Representative craft imagery: fine white-on-ivory floral chikankari embroidery texture in natural light',
        objectPosition: '20% 78%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'From Stitch Tradition to Individual Designs',
        narrative:
          'Whether a shadow-work kurta, a tepchi-and-bakhiya saree, or a mukaish-dotted dupatta, each garment reflects distinct stitch combinations you can explore and compare beneath the designs below.',
        iconKey: 'identity',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: curated heritage handloom textiles folded on a carved dark timber bench',
        objectPosition: 'center center',
      },
    ],
  },

  'moradabad-brassware': {
    tagline:
      'Spun, cast, pierced, and chisel-engraved brass vessels shaped in Moradabad’s historic metalcraft clusters.',
    heroLead:
      'Along the Ramganga river, Moradabad workshops transform molten brass alloy and heavy-gauge sheets into architectural lanterns, urns, and servingware. Chisel-cut nakshi arabesques, pierced jaali filigree, and restrained enamel inlays give each vessel form its signature character.',
    heroMedia: {
      src: brassTerracottaImg,
      alt: 'Representative craft imagery: hand-engraved Moradabad heritage brass urn and nakshi metal bowl',
      objectPosition: '46% 44%',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Compounding Brass Alloy & Heavy-Gauge Sheets',
        narrative:
          'Foundry artisans proportion copper and zinc alloys cleanly for casting traditional aftabas and finials, alongside rolled brass sheets calibrated for hand spinning and piercing.',
        iconKey: 'material',
        image: brassTerracottaImg,
        imageAlt:
          'Representative craft imagery: lustrous golden-brown brass vessels crafted in warm studio daylight',
        objectPosition: '45% 42%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Shaping & Annealing',
        title: 'Sand Casting, Lathe Turning & Surface Smoothing',
        narrative:
          'Rough castings and spun shells are annealed, filed, and lathe-turned into balanced vessels and lanterns ready for detailed freehand layout lines.',
        iconKey: 'pattern',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: artisan workshop tabletop displaying classical sculptural forms and curved contours',
        objectPosition: '68% 42%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Foundry & Engraving Mastery',
        title: 'Freehand Nakshi Chiseling, Jaali Piercing & Inlay',
        narrative:
          'Engravers tap miniature steel chisels across floral vines in nakshi work, pierce geometric lantern screens, or fill carved thali recesses with restrained mineral lacquer.',
        iconKey: 'loom',
        image: brassTerracottaImg,
        imageAlt:
          'Representative craft imagery: detailed botanical engraving carved around the shoulder and bowl of Moradabad brassware',
        objectPosition: '50% 52%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Distinct Vessel Designs & Transparent Offerings',
        narrative:
          'Compare individual artisans crafting urns, pierced lanterns, and ceremonial thalis below—reviewing metal specifications alongside separate seller approval and product evidence statuses.',
        iconKey: 'identity',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: brass workshop spools and warm heritage surface study',
        objectPosition: '76% 44%',
      },
    ],
  },

  'khurja-pottery': {
    tagline:
      'Wheel-thrown stoneware and hand-painted mineral-glazed ceramics from Bulandshahr’s historic kilns.',
    heroLead:
      'For centuries, potters in Khurja have refined regional clay bodies and feldspar glazes suited to luminous brushwork and durable tableware. Every teapot and heritage vase carries freehand cobalt or earthy terracotta botanical strokes fixed under high kiln heat.',
    heroMedia: {
      src: woodPotteryImg,
      alt: 'Representative craft imagery: wheel-thrown ceramic and earthen vessels resting on raw woven cloth',
      objectPosition: '72% 38%',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Blending Refined Clay, Quartz & Feldspar Bodies',
        narrative:
          'Ceramicists prepare balanced clay and mineral slips free of coarse grit so vessels throw cleanly on the wheel and fire evenly without warping.',
        iconKey: 'material',
        image: brassTerracottaImg,
        imageAlt:
          'Representative craft imagery: shaped earthen pottery vessels cured in natural studio light',
        objectPosition: '76% 62%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Wheel & Slip Prep',
        title: 'Wheel-Throwing Symmetry & Relief Slip Piping',
        narrative:
          'Potters pull symmetrical teapots and tall vases on spinning wheels, drying them to leather-hard firmness before adding handles, spouts, or delicate raised slip borders.',
        iconKey: 'pattern',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: balanced wheel-thrown vessel and wide bowl showing crisp rim craft',
        objectPosition: '74% 36%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Brushwork & Kiln Firing',
        title: 'Hand-Painting Mineral Glazes & High-Heat Kilns',
        narrative:
          'Artisans brush floral medallions in cobalt, olive, and iron-oxide pigments over bisque ware before applying clear or crackle glazes vitrified in high-temperature kilns.',
        iconKey: 'loom',
        image: brassTerracottaImg,
        imageAlt:
          'Representative craft imagery: warm terracotta-toned vessels highlighting matte and glazed clay textures',
        objectPosition: '78% 66%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Inspecting Functional & Decorative Ceramic Designs',
        narrative:
          'Browse distinct Khurja teapots and glazed vases below and compare offerings from verified ceramic workshops with clear provenance records.',
        iconKey: 'identity',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: ceramic pottery study framed beside carved craft tools',
        objectPosition: '66% 42%',
      },
    ],
  },

  'bhadohi-carpet': {
    tagline:
      'Hand-knotted wool rugs and reversible cotton-silk flatweave dhurries woven across Uttar Pradesh loom belts.',
    heroLead:
      'Across Bhadohi and neighbouring carpet clusters, vertical looms turn natural wool and cotton warp into dense medallion rugs and nimble dhurries. Each design relies on charted talim knot choreography and patient two- or three-weaver coordination.',
    heroMedia: {
      src: heroCraftImg,
      alt: 'Representative craft imagery: traditional sunlit Uttar Pradesh loom weaving rich heritage textile geometry',
      objectPosition: '42% 55%',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Selecting Combed Wool, Cotton Warp & Silk Accents',
        narrative:
          'Spinners card long-staple wool and ply strong cotton warp cords designed to anchor thousands of individual hand-tied knots across decades of floor use.',
        iconKey: 'material',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: natural spun yarns and dyed heirloom textiles prepared for weaving',
        objectPosition: '58% 62%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Dyeing & Talim Drafting',
        title: 'Skein Dyeing & Naksha Graph Knot Plotting',
        narrative:
          'Skeins are dyed in terracotta, ivory, and deep indigo baths while pattern masters draft coded naksha graphs mapping every single knot’s colour along the weft row.',
        iconKey: 'pattern',
        image: loomCraftImg,
        imageAlt:
          'Representative craft imagery: taut loom warp threads aligned over woven geometric borders',
        objectPosition: 'center 35%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Vertical Loom Knotting',
        title: 'Hand-Tying Pile Knots & Beating Flatweave Bands',
        narrative:
          'Working side by side on upright looms, weavers tie individual wool pile knots or pass flatweave dhurrie shuttles, packing each row tight with heavy metal combs before clipping pile evenly.',
        iconKey: 'loom',
        image: heroCraftImg,
        imageAlt:
          'Representative craft imagery: vertical weaving loom framed in natural daylight inside an artisan atelier',
        objectPosition: '48% 58%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Comparing Hand-Knotted Carpets & Dhurrie Designs',
        narrative:
          'Explore medallion carpets and flatweave silk-blend dhurries below to review materials, pricing, and independent evidence notes across listed guilds.',
        iconKey: 'identity',
        image: loomCraftImg,
        imageAlt:
          'Representative craft imagery: intricate gold-and-forest woven textile finish on wooden loom',
        objectPosition: 'center 72%',
      },
    ],
  },

  'saharanpur-wood-carving': {
    tagline:
      'Seasoned rosewood jharokha arches, angoori vine relief, and brass-inlaid keepsake joinery from Saharanpur.',
    heroLead:
      'Saharanpur’s woodcraft workshops shape naturally cured Indian rosewood (sheesham) using curved chisels, fretwork saws, and fine brass-wire inlay. Deep grapevine foliage and architectural arches lend enduring warmth to heirloom frames and boxes.',
    heroMedia: {
      src: woodPotteryImg,
      alt: 'Representative craft imagery: deeply carved wooden botanical blocks showing intricate relief chiseling',
      objectPosition: '28% 52%',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Selecting & Seasoning Indian Rosewood (Sheesham)',
        narrative:
          'Joiners cure dense sheesham timber naturally so grain tension settles completely before a chisel touches the board, guarding fine carvings against future warping.',
        iconKey: 'material',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: seasoned solid timber workbench and hand-carved hardwood blocks',
        objectPosition: '22% 58%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Joinery & Sketching',
        title: 'Cutting Arched Panels & Tracing Angoori Tendrils',
        narrative:
          'Carpenters cut interlocking mortise-and-tenon frames and stencil scrolling grapevine and lotus patterns directly onto planed wooden faces.',
        iconKey: 'pattern',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: intricate paisley and botanical relief lines carved into hardwood',
        objectPosition: '32% 48%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Timber Relief & Inlay',
        title: 'Gouge-Carving Depth, Latticework & Tarkashi Brass Inlay',
        narrative:
          'Master carvers hollow background recesses cleanly around sculpted stems, pierce fretwork screens, or tap delicate brass wires flush into carved grooves before hand-waxing.',
        iconKey: 'loom',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: layered deep botanical relief carving illuminated by side sunlight',
        objectPosition: '36% 68%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Timeless Timber Designs Built by Guild Specialists',
        narrative:
          'Browse distinct Saharanpur carved mirror frames and keepsake boxes below to inspect workshop details and compare seller listings directly.',
        iconKey: 'identity',
        image: consumerCraftImg,
        imageAlt:
          'Representative craft imagery: carved hardwood apron edge and natural artisan table finish',
        objectPosition: '68% 85%',
      },
    ],
  },
}

/**
 * Resolve documentary storytelling for any ODOP craft category, providing a clean
 * factual fallback template if new backend categories are introduced later.
 */
export function getCraftDocumentary(craftName, slug, districts = []) {
  const exact = CRAFT_DOCUMENTARIES[slug]
  if (exact) {
    return exact
  }

  const regionText =
    districts.length > 0 ? districts.join(' & ') : 'Uttar Pradesh'

  return {
    tagline: `Traditional regional craftsmanship rooted in ${regionText}, connecting collectors directly with independent artisans.`,
    heroLead: `Across ${regionText}, living workshops preserve ${craftName} techniques passed through generations of material preparation, motif drafting, and disciplined handwork. Browse the specific craft designs below to compare individual artisan offerings side by side.`,
    heroMedia: {
      src: consumerCraftImg,
      alt: `Representative craft imagery illustrating ${craftName} craftsmanship from ${regionText}`,
      objectPosition: 'center center',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Gathering Regional Materials & Natural Fibres',
        narrative: `Every ${craftName} work begins with raw regional materials selected locally across ${regionText} craft clusters for durability, texture, and finish.`,
        iconKey: 'material',
        image: consumerCraftImg,
        imageAlt: `Representative craft imagery highlighting regional materials for ${craftName}`,
        objectPosition: 'center center',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Preparation & Patterning',
        title: 'Preparing Surfaces, Dyes & Traditional Motifs',
        narrative:
          'Artisans season materials, prepare mineral or natural finishes, and draft balanced regional motifs prior to primary crafting.',
        iconKey: 'pattern',
        image: brassTerracottaImg,
        imageAlt: `Representative craft imagery of traditional atelier preparation for ${craftName}`,
        objectPosition: 'center center',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Guild Craftsmanship',
        title: 'Patient Handcrafted Execution in Local Workshops',
        narrative:
          'Skilled craftspeople shape each piece by hand using time-tested tools, looms, kilns, or chisels before final finishing.',
        iconKey: 'loom',
        image: loomCraftImg,
        imageAlt: `Representative craft imagery showing traditional workshop craftsmanship`,
        objectPosition: 'center center',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Specific Craft Designs & Independent Artisan Offers',
        narrative:
          'HeritageSetu organizes crafts by shared traditional design first so you can compare offers, pricing, and separate evidence notes across approved artisans below.',
        iconKey: 'identity',
        image: woodPotteryImg,
        imageAlt: `Representative craft imagery illustrating finished heritage craft identity`,
        objectPosition: 'center center',
      },
    ],
  }
}

export const DOCUMENTARY_HERITAGE_DISCLAIMER =
  'Editorial regional heritage documentary celebrating Uttar Pradesh craft traditions; does not constitute individual product verification or official certification.'
