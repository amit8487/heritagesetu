import catBanarasiImg from '../../../assets/crafts/cat-banarasi-saree.jpg'
import catBhadohiImg from '../../../assets/crafts/cat-bhadohi-carpet.jpg'
import catKannaujImg from '../../../assets/crafts/cat-kannauj-attar.jpg'
import catKhurjaImg from '../../../assets/crafts/cat-khurja-pottery.jpg'
import catChikankariImg from '../../../assets/crafts/cat-lucknow-chikankari.jpg'
import catMoradabadImg from '../../../assets/crafts/cat-moradabad-brassware.jpg'
import catSaharanpurImg from '../../../assets/crafts/cat-saharanpur-wood-carving.jpg'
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
      src: catBanarasiImg,
      alt: 'Representative craft imagery: crimson and antique-gold Banarasi silk brocade folded on dark teak wood',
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
      src: catChikankariImg,
      alt: 'Representative craft imagery: hand-embroidered white-on-ivory Lucknow chikankari floral muslin taut in an embroidery hoop',
      objectPosition: 'center center',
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
        objectPosition: '18% 78%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'From Stitch Tradition to Individual Designs',
        narrative:
          'Whether a shadow-work kurta, a tepchi-and-bakhiya saree, or a mukaish-dotted dupatta, each garment reflects distinct stitch combinations you can explore and compare beneath the designs below.',
        iconKey: 'identity',
        image: catChikankariImg,
        imageAlt:
          'Representative craft imagery: curated white-on-ivory chikankari needlework hoop and cotton skein study',
        objectPosition: '42% 48%',
      },
    ],
  },

  'moradabad-brassware': {
    tagline:
      'Spun, cast, pierced, and chisel-engraved brass vessels shaped in Moradabad’s historic metalcraft clusters.',
    heroLead:
      'Along the Ramganga river, Moradabad workshops transform molten brass alloy and heavy-gauge sheets into architectural lanterns, urns, and servingware. Chisel-cut nakshi arabesques, pierced jaali filigree, and restrained enamel inlays give each vessel form its signature character.',
    heroMedia: {
      src: catMoradabadImg,
      alt: 'Representative craft imagery: hand-engraved nakshi Moradabad heritage brass pitcher and bowl on dark teak',
      objectPosition: 'center center',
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
        image: catMoradabadImg,
        imageAlt:
          'Representative craft imagery: balanced spun brass pitcher silhouette resting on hardwood bench',
        objectPosition: '34% 38%',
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
        image: catMoradabadImg,
        imageAlt:
          'Representative craft imagery: engraved brass bowl and aftaba catching afternoon workshop light',
        objectPosition: '66% 62%',
      },
    ],
  },

  'khurja-pottery': {
    tagline:
      'Wheel-thrown stoneware and hand-painted mineral-glazed ceramics from Bulandshahr’s historic kilns.',
    heroLead:
      'For centuries, potters in Khurja have refined regional clay bodies and feldspar glazes suited to luminous brushwork and durable tableware. Every teapot and heritage vase carries freehand cobalt or earthy terracotta botanical strokes fixed under high kiln heat.',
    heroMedia: {
      src: catKhurjaImg,
      alt: 'Representative craft imagery: hand-painted Mughal cobalt-blue and turquoise glazed Khurja ceramic jar and cup on natural linen',
      objectPosition: 'center center',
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
        image: catKhurjaImg,
        imageAlt:
          'Representative craft imagery: cobalt-blue and turquoise botanical ceramic brushwork glazed to a crisp lustre',
        objectPosition: '36% 54%',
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
          'Representative craft imagery: ceramic pottery study framed in warm studio daylight',
        objectPosition: '66% 42%',
      },
    ],
  },

  'bhadohi-carpet': {
    tagline:
      'Hand-knotted wool rugs and reversible cotton-silk flatweave dhurries woven across Uttar Pradesh loom guilds.',
    heroLead:
      'Across Bhadohi and neighbouring carpet clusters, vertical looms turn natural wool and cotton warp into dense medallion rugs and nimble dhurries. Each design relies on charted talim knot choreography and patient two- or three-weaver coordination.',
    heroMedia: {
      src: catBhadohiImg,
      alt: 'Representative craft imagery: hand-knotted terracotta, ivory, and forest-green Bhadohi Persian medallion wool carpet draped over teak',
      objectPosition: 'center center',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Selecting Combed Wool, Cotton Warp & Silk Accents',
        narrative:
          'Spinners card long-staple wool and ply strong cotton warp cords designed to anchor thousands of individual hand-tied knots across decades of floor use.',
        iconKey: 'material',
        image: catBhadohiImg,
        imageAlt:
          'Representative craft imagery: combed wool pile and cotton warp fringes along the border of a Bhadohi medallion rug',
        objectPosition: '36% 80%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Dyeing & Talim Drafting',
        title: 'Skein Dyeing & Naksha Graph Knot Plotting',
        narrative:
          'Skeins are dyed in terracotta, ivory, and deep indigo baths while pattern masters draft coded naksha graphs mapping every single knot’s colour along the weft row.',
        iconKey: 'pattern',
        image: catBhadohiImg,
        imageAlt:
          'Representative craft imagery: terracotta, ivory, and forest-green botanical rosette symmetry charted into a carpet medallion',
        objectPosition: '56% 36%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Vertical Loom Knotting',
        title: 'Hand-Tying Pile Knots & Beating Flatweave Bands',
        narrative:
          'Working side by side on upright looms, weavers tie individual wool pile knots or pass flatweave dhurrie shuttles, packing each row tight with heavy metal combs before clipping pile evenly.',
        iconKey: 'loom',
        image: catBhadohiImg,
        imageAlt:
          'Representative craft imagery: hand-knotted wool pile texture laid across a seasoned timber bench',
        objectPosition: '62% 58%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Comparing Hand-Knotted Carpets & Dhurrie Designs',
        narrative:
          'Explore medallion carpets and flatweave silk-blend dhurries below to review materials, pricing, and independent evidence notes across listed guilds.',
        iconKey: 'identity',
        image: catBhadohiImg,
        imageAlt:
          'Representative craft imagery: full heirloom Bhadohi floral medallion carpet displayed in natural window light',
        objectPosition: 'center center',
      },
    ],
  },

  'kannauj-attar': {
    tagline:
      'Small-batch botanical perfumes distilled in copper deg-bhapka stills and condensed into aged sandalwood oil.',
    heroLead:
      'Along the sandy banks of the Ganga in Kannauj, hereditary perfumers preserve the patient hydro-distillation craft known as deg-bhapka. Fresh rose blossoms, vetiver roots, or baked river clay release pure vapour across bamboo condensers into sandalwood receivers—never synthetic alcohol.',
    heroMedia: {
      src: catKannaujImg,
      alt: 'Representative craft imagery: cut-glass Kannauj attar flacons filled with amber botanical oil beside pink Damascus roses and copper deg still',
      objectPosition: 'center center',
    },
    stages: [
      {
        stageNumber: '01',
        subtitle: 'Stage 01 — Material Origins',
        title: 'Harvesting Dawn Rose Blossoms, Khus & River Clay',
        narrative:
          'Perfumers source dew-picked Damascus rose petals, earthy vetiver roots, and sun-baked clay disks alongside pure Mysore sandalwood base oil prepared inside copper receivers.',
        iconKey: 'material',
        image: catKannaujImg,
        imageAlt:
          'Representative craft imagery: dew-kissed pink Damascus roses gathered beside glass attar bottles on sandstone',
        objectPosition: '82% 72%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Copper Deg Charging',
        title: 'Charging Copper Cauldron Stills Over Gentle Wood Fire',
        narrative:
          'Botanicals rest with measured spring water inside riveted copper deg cauldrons sealed cleanly with clay-straw lute while hollow bamboo chonga tubes carry aromatic steam.',
        iconKey: 'pattern',
        image: catKannaujImg,
        imageAlt:
          'Representative craft imagery: riveted copper deg distillation vessel resting in sunlit Kannauj workshop',
        objectPosition: '78% 24%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Hydro-Distillation & Kuppi Aging',
        title: 'Condensing Vapour in Bhapka Receivers & Settling Oil',
        narrative:
          'Gentle cold-water baths bathe the copper bhapka receiver so rising floral vapours condense slowly into aged sandalwood oil, followed by patient decanting to separate clear residual water.',
        iconKey: 'loom',
        image: catKannaujImg,
        imageAlt:
          'Representative craft imagery: amber and golden botanical oil resting inside faceted crystal ittardan stoppers',
        objectPosition: '38% 58%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Inspecting Small-Batch Kannauj Attar Offerings',
        narrative:
          'Compare distillers crafting Gulab and Mitti attars below—inspecting botanical oil bases, batch pricing, stock counts, and separate seller verification records.',
        iconKey: 'identity',
        image: catKannaujImg,
        imageAlt:
          'Representative craft imagery: curated crystal attar bottles catching daylight inside a Kannauj perfumery',
        objectPosition: '50% 56%',
      },
    ],
  },

  'saharanpur-wood-carving': {
    tagline:
      'Seasoned rosewood jharokha arches, angoori vine relief, and brass-inlaid keepsake joinery from Saharanpur.',
    heroLead:
      'Saharanpur’s woodcraft workshops shape naturally cured Indian rosewood (sheesham) using curved chisels, fretwork saws, and fine brass-wire inlay. Deep grapevine foliage and architectural arches lend enduring warmth to heirloom frames and boxes.',
    heroMedia: {
      src: catSaharanpurImg,
      alt: 'Representative craft imagery: deeply carved seasoned sheesham rosewood lattice panel beside curved woodcarving gouge chisels',
      objectPosition: 'center center',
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
          'Representative craft imagery: seasoned hardwood timber surface prepared for botanical carving',
        objectPosition: '22% 58%',
      },
      {
        stageNumber: '02',
        subtitle: 'Stage 02 — Joinery & Sketching',
        title: 'Cutting Arched Panels & Tracing Angoori Tendrils',
        narrative:
          'Carpenters cut interlocking mortise-and-tenon frames and stencil scrolling grapevine and lotus patterns directly onto planed wooden faces.',
        iconKey: 'pattern',
        image: catSaharanpurImg,
        imageAlt:
          'Representative craft imagery: pierced floral lattice geometry laid into carved Indian rosewood panel',
        objectPosition: '36% 42%',
      },
      {
        stageNumber: '03',
        subtitle: 'Stage 03 — Timber Relief & Inlay',
        title: 'Gouge-Carving Depth, Latticework & Tarkashi Brass Inlay',
        narrative:
          'Master carvers hollow background recesses cleanly around sculpted stems, pierce fretwork screens, or tap delicate brass wires flush into carved grooves before hand-waxing.',
        iconKey: 'loom',
        image: catSaharanpurImg,
        imageAlt:
          'Representative craft imagery: curved steel woodcarving chisels and curled wood shavings beside carved panel',
        objectPosition: '74% 62%',
      },
      {
        stageNumber: '04',
        subtitle: 'Stage 04 — Heritage Identity',
        title: 'Timeless Timber Designs Built by Guild Specialists',
        narrative:
          'Browse distinct Saharanpur carved mirror frames and keepsake boxes below to inspect workshop details and compare seller listings directly.',
        iconKey: 'identity',
        image: woodPotteryImg,
        imageAlt:
          'Representative craft imagery: deeply carved hardwood motif detail illuminated in studio daylight',
        objectPosition: '32% 48%',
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
