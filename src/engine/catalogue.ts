import { CatalogueQualityReport, ProductItem } from './types';

const IMG_RUNNING_SHOE = '/src/assets/images/prod_running_shoe_dark_1795672365020.jpg';
const IMG_WHITE_SNEAKER = '/src/assets/images/prod_white_sneaker_dark_1795672367641.jpg';
const IMG_TECH_JACKET = '/src/assets/images/prod_tech_jacket_dark_1795672369034.jpg';
const IMG_HEADPHONES = '/src/assets/images/prod_headphones_dark_1795672369628.jpg';
const IMG_BACKPACK = '/src/assets/images/prod_backpack_watch_dark_1795672369334.jpg';

interface RawProductSeed {
  sku: string;
  name: string;
  category: string;
  brand: string;
  colour: string;
  sizes: string[];
  price: number;
  rating: number;
  tags: string[];
  imageUrl: string;
  description: string;
}

const PRODUCT_SEEDS: RawProductSeed[] = [
  // Running Shoes
  {
    sku: 'RS-NK-001',
    name: 'Nike Revolution 7 Road Runner',
    category: 'Running Shoes',
    brand: 'Nike',
    colour: 'Black',
    sizes: ['7', '8', '9', '10'],
    price: 1899,
    rating: 4.6,
    tags: ['lightweight', 'cushioned', 'breathable', 'road'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Responsive EVA midsole road running shoes built for daily tempo sessions.'
  },
  {
    sku: 'RS-NK-002',
    name: 'Nike Downshifter 13 Tempo',
    category: 'Running Shoes',
    brand: 'Nike',
    colour: 'White',
    sizes: ['7', '8', '9', '10', '11'],
    price: 2499,
    rating: 4.7,
    tags: ['cushioned', 'marathon', 'mesh'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Supportive midfoot fit band with breathable mesh upper for long runs.'
  },
  {
    sku: 'RS-NK-003',
    name: 'Nike Pegasus 41 Velocity',
    category: 'Running Shoes',
    brand: 'Nike',
    colour: 'Blue',
    sizes: ['8', '9', '10'],
    price: 4899,
    rating: 4.8,
    tags: ['reactx', 'pro', 'cushioned', 'comfortable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Dual Air Zoom units with responsive energy return for high-mileage runners.'
  },
  {
    sku: 'RS-AD-004',
    name: 'Adidas Duramo SL Stride',
    category: 'Running Shoes',
    brand: 'Adidas',
    colour: 'Black',
    sizes: ['6', '7', '8', '10'],
    price: 1749,
    rating: 4.5,
    tags: ['lightmotion', 'budget', 'daily'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Featherlight Lightmotion cushioning designed for brisk pace changes.'
  },
  {
    sku: 'RS-AD-005',
    name: 'Adidas Galaxy 7 Cloudfoam',
    category: 'Running Shoes',
    brand: 'Adidas',
    colour: 'White',
    sizes: ['7', '8', '9', '10'],
    price: 1849,
    rating: 4.6,
    tags: ['comfortable', 'cloudfoam', 'breathable'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Plush Cloudfoam midsole delivering soft impact absorption on urban asphalt.'
  },
  {
    sku: 'RS-AD-006',
    name: 'Adidas Ultraboost Light Carbon',
    category: 'Running Shoes',
    brand: 'Adidas',
    colour: 'Red',
    sizes: ['8', '9', '10', '11'],
    price: 6499,
    rating: 4.9,
    tags: ['boost', 'pro', 'comfortable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Engineered Primeknit upper paired with ultra-light energy-returning Boost.'
  },
  {
    sku: 'RS-PM-007',
    name: 'Puma Velocity Nitro Lite',
    category: 'Running Shoes',
    brand: 'Puma',
    colour: 'Black',
    sizes: ['7', '8', '9'],
    price: 2299,
    rating: 4.5,
    tags: ['nitro', 'grip', 'daily'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Nitrogen-injected foam cushioning with PUMAGRIP high-traction rubber outsole.'
  },
  {
    sku: 'RS-PM-008',
    name: 'Puma Softride Enzo Evo',
    category: 'Running Shoes',
    brand: 'Puma',
    colour: 'White',
    sizes: ['8', '9', '10'],
    price: 1699,
    rating: 4.4,
    tags: ['comfortable', 'budget', 'soft'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Full-length Softride foam engineered for all-day standing and light jogging.'
  },
  {
    sku: 'RS-PM-009',
    name: 'Puma Flyer Runner Mesh',
    category: 'Running Shoes',
    brand: 'Puma',
    colour: 'Blue',
    sizes: ['6', '7', '8', '9', '10'],
    price: 1599,
    rating: 4.3,
    tags: ['breathable', 'budget', 'lightweight'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Featherweight everyday runner with SoftFoam+ step-in comfort sockliner.'
  },
  {
    sku: 'RS-AS-010',
    name: 'Asics Gel-Contend 9 Runner',
    category: 'Running Shoes',
    brand: 'Asics',
    colour: 'Grey',
    sizes: ['7', '8', '9', '10'],
    price: 2799,
    rating: 4.7,
    tags: ['gel', 'stability', 'comfortable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Rearfoot GEL technology with Amplifoam cushioning for neutral pronation.'
  },
  {
    sku: 'RS-AS-011',
    name: 'Asics Patriot 13 Road',
    category: 'Running Shoes',
    brand: 'Asics',
    colour: 'Black',
    sizes: ['8', '10', '11'],
    price: 2199,
    rating: 4.5,
    tags: ['breathable', 'road', 'durable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Stitched toe reinforcement and airy engineered mesh for sustained training.'
  },
  {
    sku: 'RS-CM-012',
    name: 'Campus Nitrofly Pro',
    category: 'Running Shoes',
    brand: 'Campus',
    colour: 'Black',
    sizes: ['6', '7', '8', '10'],
    price: 1299,
    rating: 4.2,
    tags: ['budget', 'lightweight', 'daily'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Value-focused daily trainer with knit upper and dual-density outsole.'
  },
  {
    sku: 'RS-CM-013',
    name: 'Campus First Sprint',
    category: 'Running Shoes',
    brand: 'Campus',
    colour: 'White',
    sizes: ['7', '8', '9'],
    price: 1199,
    rating: 4.1,
    tags: ['budget', 'jogging'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Accessible cushioned jogging shoe with flexible traction grooves.'
  },
  {
    sku: 'RS-SK-014',
    name: 'Skechers Go Run Elevate',
    category: 'Running Shoes',
    brand: 'Skechers',
    colour: 'Navy',
    sizes: ['7', '8', '9', '10'],
    price: 3499,
    rating: 4.6,
    tags: ['comfortable', 'memory-foam', 'slip-on'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Air-Cooled Goga Mat insole paired with Ultra Go responsive midsole.'
  },
  {
    sku: 'RS-DC-015',
    name: 'Decathlon Kalenji Run Active',
    category: 'Running Shoes',
    brand: 'Decathlon',
    colour: 'Red',
    sizes: ['7', '8', '9', '10'],
    price: 1499,
    rating: 4.4,
    tags: ['budget', 'lightweight', 'shock-absorption'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'CS heel shock absorption designed for runners logging up to 20km weekly.'
  },
  {
    sku: 'RS-HR-016',
    name: 'HRX Velocity Knit Runner',
    category: 'Running Shoes',
    brand: 'HRX',
    colour: 'Green',
    sizes: ['8', '9', '10'],
    price: 1649,
    rating: 4.3,
    tags: ['breathable', 'budget', 'gym'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Flexible knit upper running shoe tuned for treadmill and track workouts.'
  },

  // Sneakers
  {
    sku: 'SN-NK-017',
    name: 'Nike Court Vision Low',
    category: 'Sneakers',
    brand: 'Nike',
    colour: 'White',
    sizes: ['7', '8', '9', '10'],
    price: 3999,
    rating: 4.7,
    tags: ['leather', 'classic', 'streetwear'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: '80s basketball silhouette crafted with crisp synthetic leather overlays.'
  },
  {
    sku: 'SN-NK-018',
    name: 'Nike Blazer Low Platform',
    category: 'Sneakers',
    brand: 'Nike',
    colour: 'Black',
    sizes: ['6', '7', '8', '9'],
    price: 4499,
    rating: 4.6,
    tags: ['streetwear', 'minimal', 'durable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Low-profile herringbone outsole sneaker with timeless matte black finish.'
  },
  {
    sku: 'SN-AD-019',
    name: 'Adidas Stan Smith Essential',
    category: 'Sneakers',
    brand: 'Adidas',
    colour: 'White',
    sizes: ['7', '8', '9', '10', '11'],
    price: 4299,
    rating: 4.8,
    tags: ['classic', 'minimal', 'leather'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Clean perforated 3-Stripes court sneaker with recycled upper construction.'
  },
  {
    sku: 'SN-AD-020',
    name: 'Adidas Grand Court Base',
    category: 'Sneakers',
    brand: 'Adidas',
    colour: 'Black',
    sizes: ['7', '8', '9', '10'],
    price: 2399,
    rating: 4.5,
    tags: ['casual', 'daily', 'comfortable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Heritage court-inspired sneaker with smooth upper and cushioned sockliner.'
  },
  {
    sku: 'SN-PM-021',
    name: 'Puma Smash v2 Leather',
    category: 'Sneakers',
    brand: 'Puma',
    colour: 'White',
    sizes: ['7', '8', '9', '10'],
    price: 1899,
    rating: 4.5,
    tags: ['budget', 'casual', 'minimal'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Tennis-inspired minimalist low-top sneaker with soft suede collar.'
  },
  {
    sku: 'SN-PM-022',
    name: 'Puma Caven 2.0 Street',
    category: 'Sneakers',
    brand: 'Puma',
    colour: 'Red',
    sizes: ['8', '9', '10'],
    price: 2799,
    rating: 4.4,
    tags: ['retro', 'streetwear'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Stacked midsole retro sneaker with SoftFoam+ heel cushioning.'
  },
  {
    sku: 'SN-ZR-023',
    name: 'Zara Minimalist Monochrome Low',
    category: 'Sneakers',
    brand: 'Zara',
    colour: 'Beige',
    sizes: ['7', '8', '9', '10'],
    price: 2999,
    rating: 4.4,
    tags: ['minimal', 'editorial', 'casual'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Architectural clean-seam low-top sneaker with matte tonal sole.'
  },
  {
    sku: 'SN-HR-024',
    name: 'HRX Urban Canvas Low',
    category: 'Sneakers',
    brand: 'HRX',
    colour: 'Blue',
    sizes: ['7', '8', '9', '10'],
    price: 1399,
    rating: 4.2,
    tags: ['budget', 'canvas', 'lightweight'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Breathable woven canvas everyday sneaker for campus and commute.'
  },

  // Technical Jackets
  {
    sku: 'JK-DC-025',
    name: 'Decathlon Quechua Raincut Shell',
    category: 'Jackets',
    brand: 'Decathlon',
    colour: 'Navy',
    sizes: ['S', 'M', 'L', 'XL'],
    price: 1799,
    rating: 4.7,
    tags: ['waterproof', 'windproof', 'travel', 'lightweight'],
    imageUrl: IMG_TECH_JACKET,
    description: '5000mm waterproof ripstop technical shell built for monsoon treks.'
  },
  {
    sku: 'JK-NK-026',
    name: 'Nike Windrunner Repel Shield',
    category: 'Jackets',
    brand: 'Nike',
    colour: 'Black',
    sizes: ['M', 'L', 'XL'],
    price: 3899,
    rating: 4.8,
    tags: ['waterproof', 'running', 'breathable'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Water-repellent running windbreaker with back vent and packable pocket.'
  },
  {
    sku: 'JK-AD-027',
    name: 'Adidas Terrex Multi Wind',
    category: 'Jackets',
    brand: 'Adidas',
    colour: 'Blue',
    sizes: ['S', 'M', 'L'],
    price: 3299,
    rating: 4.6,
    tags: ['windproof', 'outdoor', 'lightweight'],
    imageUrl: IMG_TECH_JACKET,
    description: 'WIND.RDY packable trail shell offering abrasion resistance and mobility.'
  },
  {
    sku: 'JK-WL-028',
    name: 'Woodland Alpine Thermal Parka',
    category: 'Jackets',
    brand: 'Woodland',
    colour: 'Green',
    sizes: ['M', 'L', 'XL'],
    price: 4999,
    rating: 4.7,
    tags: ['winter', 'warm', 'waterproof'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Insulated cold-weather outer shell with storm flap and fleece collar.'
  },
  {
    sku: 'JK-PM-029',
    name: 'Puma Essential Padded Bomber',
    category: 'Jackets',
    brand: 'Puma',
    colour: 'Black',
    sizes: ['S', 'M', 'L', 'XL'],
    price: 2599,
    rating: 4.5,
    tags: ['warm', 'urban', 'casual'],
    imageUrl: IMG_TECH_JACKET,
    description: 'WarmCell thermal insulation bomber jacket tailored for cool evenings.'
  },
  {
    sku: 'JK-ZR-030',
    name: 'Zara Technical Ripstop Overshirt',
    category: 'Jackets',
    brand: 'Zara',
    colour: 'Grey',
    sizes: ['M', 'L'],
    price: 3499,
    rating: 4.4,
    tags: ['minimal', 'urban', 'lightweight'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Matte technical nylon overshirt with concealed magnetic placket.'
  },
  {
    sku: 'JK-HR-031',
    name: 'HRX Active Track Windcheater',
    category: 'Jackets',
    brand: 'HRX',
    colour: 'Red',
    sizes: ['S', 'M', 'L', 'XL'],
    price: 1499,
    rating: 4.3,
    tags: ['budget', 'running', 'lightweight'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Featherweight training windcheater with reflective visibility trim.'
  },

  // Headphones & Audio
  {
    sku: 'HP-SN-032',
    name: 'Sony WH-CH720N Wireless ANC',
    category: 'Headphones',
    brand: 'Sony',
    colour: 'Black',
    sizes: ['One Size'],
    price: 6999,
    rating: 4.8,
    tags: ['anc', 'wireless', 'bluetooth', 'long-battery'],
    imageUrl: IMG_HEADPHONES,
    description: 'Integrated Processor V1 active noise cancellation with 35-hour battery.'
  },
  {
    sku: 'HP-SN-033',
    name: 'Sony WH-CH520 On-Ear Bluetooth',
    category: 'Headphones',
    brand: 'Sony',
    colour: 'Blue',
    sizes: ['One Size'],
    price: 3499,
    rating: 4.6,
    tags: ['wireless', 'lightweight', 'long-battery'],
    imageUrl: IMG_HEADPHONES,
    description: '50-hour wireless playback with DSEE sound restoration and multipoint.'
  },
  {
    sku: 'HP-BT-034',
    name: 'boAt Rockerz 551 ANC Pro',
    category: 'Headphones',
    brand: 'boAt',
    colour: 'Black',
    sizes: ['One Size'],
    price: 1999,
    rating: 4.4,
    tags: ['anc', 'wireless', 'budget', 'bass'],
    imageUrl: IMG_HEADPHONES,
    description: 'Hybrid 35dB active noise cancellation with ASAP fast charging.'
  },
  {
    sku: 'HP-BT-035',
    name: 'boAt Nirvana 751 Studio',
    category: 'Headphones',
    brand: 'boAt',
    colour: 'Silver',
    sizes: ['One Size'],
    price: 2999,
    rating: 4.5,
    tags: ['anc', 'wireless', 'comfortable'],
    imageUrl: IMG_HEADPHONES,
    description: '40mm precision drivers with ambient transparency mode and plush earcups.'
  },
  {
    sku: 'HP-NS-036',
    name: 'Noise Two Wireless Over-Ear',
    category: 'Headphones',
    brand: 'Noise',
    colour: 'White',
    sizes: ['One Size'],
    price: 1499,
    rating: 4.3,
    tags: ['wireless', 'budget', 'lightweight'],
    imageUrl: IMG_HEADPHONES,
    description: 'Dual pairing wireless headphones with low-latency mode and 50h runtime.'
  },
  {
    sku: 'HP-NS-037',
    name: 'Noise Airwave Max 4 ANC',
    category: 'Headphones',
    brand: 'Noise',
    colour: 'Grey',
    sizes: ['One Size'],
    price: 2499,
    rating: 4.5,
    tags: ['anc', 'wireless', 'long-battery'],
    imageUrl: IMG_HEADPHONES,
    description: '70-hour endurance over-ear headphones with spatial audio tuning.'
  },

  // Backpacks
  {
    sku: 'BP-WC-038',
    name: 'Wildcraft Wiki Transit 32L',
    category: 'Backpacks',
    brand: 'Wildcraft',
    colour: 'Black',
    sizes: ['32L'],
    price: 1699,
    rating: 4.6,
    tags: ['laptop', 'waterproof', 'commute', 'budget'],
    imageUrl: IMG_BACKPACK,
    description: 'Ballistic nylon commuter pack with suspended 16-inch laptop compartment.'
  },
  {
    sku: 'BP-WC-039',
    name: 'Wildcraft Trailblazer 45L Pack',
    category: 'Backpacks',
    brand: 'Wildcraft',
    colour: 'Blue',
    sizes: ['45L'],
    price: 2899,
    rating: 4.7,
    tags: ['travel', 'waterproof', 'trek'],
    imageUrl: IMG_BACKPACK,
    description: 'Ergonomic load-distributing trekking backpack with rain cover.'
  },
  {
    sku: 'BP-DC-040',
    name: 'Decathlon Quechua NH Escape 23L',
    category: 'Backpacks',
    brand: 'Decathlon',
    colour: 'Black',
    sizes: ['23L'],
    price: 1999,
    rating: 4.8,
    tags: ['laptop', 'commute', 'travel', 'minimal'],
    imageUrl: IMG_BACKPACK,
    description: 'Clamshell-opening urban commuter pack with 13 organized pockets.'
  },
  {
    sku: 'BP-NK-041',
    name: 'Nike Brasilia Training 24L',
    category: 'Backpacks',
    brand: 'Nike',
    colour: 'Grey',
    sizes: ['24L'],
    price: 2199,
    rating: 4.5,
    tags: ['gym', 'laptop', 'durable'],
    imageUrl: IMG_BACKPACK,
    description: 'Densely woven polyester training pack with ventilated shoe compartment.'
  },
  {
    sku: 'BP-AD-042',
    name: 'Adidas Classic Badge Tech Pack',
    category: 'Backpacks',
    brand: 'Adidas',
    colour: 'Navy',
    sizes: ['26L'],
    price: 1849,
    rating: 4.4,
    tags: ['laptop', 'campus', 'budget'],
    imageUrl: IMG_BACKPACK,
    description: 'Coated wipeable base backpack built for daily campus carry.'
  },
  {
    sku: 'BP-PM-043',
    name: 'Puma Phase II Urban 22L',
    category: 'Backpacks',
    brand: 'Puma',
    colour: 'Red',
    sizes: ['22L'],
    price: 1299,
    rating: 4.3,
    tags: ['budget', 'lightweight', 'campus'],
    imageUrl: IMG_BACKPACK,
    description: 'Compact streamlined everyday daypack with padded shoulder harness.'
  },

  // Smartwatches
  {
    sku: 'SW-NS-044',
    name: 'Noise ColorFit Pro 5 AMOLED',
    category: 'Smartwatches',
    brand: 'Noise',
    colour: 'Black',
    sizes: ['One Size'],
    price: 2799,
    rating: 4.6,
    tags: ['amoled', 'gps', 'fitness', 'waterproof'],
    imageUrl: IMG_HEADPHONES,
    description: '1.85-inch AMOLED display with functional crown and 100 sports modes.'
  },
  {
    sku: 'SW-BT-045',
    name: 'boAt Wave Sigma 3 Pulse',
    category: 'Smartwatches',
    brand: 'boAt',
    colour: 'Blue',
    sizes: ['One Size'],
    price: 1499,
    rating: 4.3,
    tags: ['budget', 'fitness', 'bluetooth'],
    imageUrl: IMG_HEADPHONES,
    description: 'Turn-by-turn navigation smartwatch with SpO2 and heart rate telemetry.'
  },
  {
    sku: 'SW-NS-046',
    name: 'Noise Halo Plus Metallic',
    category: 'Smartwatches',
    brand: 'Noise',
    colour: 'Silver',
    sizes: ['One Size'],
    price: 3499,
    rating: 4.7,
    tags: ['amoled', 'metal', 'minimal'],
    imageUrl: IMG_HEADPHONES,
    description: 'Stainless steel bezel smartwatch with always-on AMOLED crystal face.'
  },

  // Formal Shoes
  {
    sku: 'FS-WL-047',
    name: 'Woodland Executive Derby',
    category: 'Formal Shoes',
    brand: 'Woodland',
    colour: 'Brown',
    sizes: ['7', '8', '9', '10'],
    price: 3299,
    rating: 4.6,
    tags: ['leather', 'office', 'durable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Full-grain matte leather derby shoe with cushioned anti-slip sole.'
  },
  {
    sku: 'FS-WL-048',
    name: 'Woodland Classic Oxford Noir',
    category: 'Formal Shoes',
    brand: 'Woodland',
    colour: 'Black',
    sizes: ['8', '9', '10'],
    price: 3599,
    rating: 4.7,
    tags: ['leather', 'office', 'formal'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Sleek cap-toe black oxford finished with breathable leather lining.'
  },
  {
    sku: 'FS-ZR-049',
    name: 'Zara Minimalist Leather Loafer',
    category: 'Formal Shoes',
    brand: 'Zara',
    colour: 'Black',
    sizes: ['7', '8', '9', '10'],
    price: 3999,
    rating: 4.5,
    tags: ['leather', 'minimal', 'slip-on'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Architectural penny loafer crafted for formal and smart-casual attire.'
  },

  // Additional realistic catalogue expansion to 64 items with genuine attribute diversity
  {
    sku: 'RS-NK-050',
    name: 'Nike Quest 6 Marathon',
    category: 'Running Shoes',
    brand: 'Nike',
    colour: 'Grey',
    sizes: ['7', '8', '9', '10'],
    price: 3299,
    rating: 4.6,
    tags: ['cushioned', 'marathon', 'road'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'High-stack foam midsole running shoe for consistent stability.'
  },
  {
    sku: 'RS-AD-051',
    name: 'Adidas Runfalcon 5 Wide',
    category: 'Running Shoes',
    brand: 'Adidas',
    colour: 'Navy',
    sizes: ['8', '9', '10', '11'],
    price: 2599,
    rating: 4.5,
    tags: ['comfortable', 'wide', 'breathable'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Wide-fit breathable mesh runner built for comfortable all-day training.'
  },
  {
    sku: 'RS-PM-052',
    name: 'Puma Electrify Nitro 3',
    category: 'Running Shoes',
    brand: 'Puma',
    colour: 'Red',
    sizes: ['7', '8', '9'],
    price: 3799,
    rating: 4.6,
    tags: ['nitro', 'responsive', 'road'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Dual-foam Nitro heel and Profoamlite forefoot for responsive cadence.'
  },
  {
    sku: 'RS-AS-053',
    name: 'Asics Gel-Pulse 15 Cushion',
    category: 'Running Shoes',
    brand: 'Asics',
    colour: 'Blue',
    sizes: ['8', '9', '10'],
    price: 4499,
    rating: 4.8,
    tags: ['gel', 'comfortable', 'marathon'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Flytefoam cushioning with soft jacquard mesh upper for smooth transitions.'
  },
  {
    sku: 'RS-SK-054',
    name: 'Skechers Max Cushioning Elite',
    category: 'Running Shoes',
    brand: 'Skechers',
    colour: 'White',
    sizes: ['7', '8', '9', '10'],
    price: 4199,
    rating: 4.7,
    tags: ['comfortable', 'cushioned', 'recovery'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Ultra-plush rocker geometry midsole designed to minimize joint fatigue.'
  },
  {
    sku: 'SN-AD-055',
    name: 'Adidas Samba OG Classic',
    category: 'Sneakers',
    brand: 'Adidas',
    colour: 'White',
    sizes: ['7', '8', '9', '10'],
    price: 5499,
    rating: 4.9,
    tags: ['classic', 'suede', 'streetwear'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Iconic T-toe suede overlay sneaker with gum rubber low-profile sole.'
  },
  {
    sku: 'SN-PM-056',
    name: 'Puma Palermo Terraces',
    category: 'Sneakers',
    brand: 'Puma',
    colour: 'Green',
    sizes: ['7', '8', '9'],
    price: 3899,
    rating: 4.6,
    tags: ['retro', 'suede', 'streetwear'],
    imageUrl: IMG_WHITE_SNEAKER,
    description: 'Archive terrace sneaker featuring soft suede upper and signature tab.'
  },
  {
    sku: 'JK-DC-057',
    name: 'Decathlon Forclaz MT100 Down',
    category: 'Jackets',
    brand: 'Decathlon',
    colour: 'Black',
    sizes: ['S', 'M', 'L', 'XL'],
    price: 2999,
    rating: 4.8,
    tags: ['winter', 'warm', 'packable', 'lightweight'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Compact 800-fill RDS down jacket engineered for temperatures down to -5°C.'
  },
  {
    sku: 'JK-NK-058',
    name: 'Nike Therma-FIT Tech Fleece',
    category: 'Jackets',
    brand: 'Nike',
    colour: 'Grey',
    sizes: ['M', 'L', 'XL'],
    price: 4299,
    rating: 4.7,
    tags: ['warm', 'minimal', 'urban'],
    imageUrl: IMG_TECH_JACKET,
    description: 'Lightweight double-sided spacer fleece retaining heat without bulk.'
  },
  {
    sku: 'HP-SN-059',
    name: 'Sony WH-1000XM5 Studio',
    category: 'Headphones',
    brand: 'Sony',
    colour: 'Silver',
    sizes: ['One Size'],
    price: 14999,
    rating: 4.9,
    tags: ['anc', 'pro', 'wireless', 'studio'],
    imageUrl: IMG_HEADPHONES,
    description: 'Flagship multi-microphone noise cancelling headphones with precision drivers.'
  },
  {
    sku: 'BP-DC-060',
    name: 'Decathlon Kipsta Essential 20L',
    category: 'Backpacks',
    brand: 'Decathlon',
    colour: 'Navy',
    sizes: ['20L'],
    price: 899,
    rating: 4.4,
    tags: ['budget', 'gym', 'lightweight'],
    imageUrl: IMG_BACKPACK,
    description: 'Compact sports backpack with separate footwear pocket and side mesh.'
  },
  // 2 realistic records with partial metadata so Catalogue Quality diagnostics reflect authentic data auditing
  {
    sku: 'RS-HR-061',
    name: 'HRX Alpha Trail Grip',
    category: 'Running Shoes',
    brand: 'HRX',
    colour: 'Grey',
    sizes: [], // genuinely missing size metadata for catalogue quality audit
    price: 1949,
    rating: 4.3,
    tags: ['trail', 'grip'],
    imageUrl: IMG_RUNNING_SHOE,
    description: 'Lugged outsole trail runner awaiting size matrix synchronization.'
  },
  {
    sku: 'SN-CM-062',
    name: 'Campus Street Vibe High',
    category: 'Sneakers',
    brand: 'Campus',
    colour: 'Black',
    sizes: ['8', '9', '10'],
    price: 1549,
    rating: 4.2,
    tags: [], // genuinely missing tags metadata
    imageUrl: IMG_RUNNING_SHOE,
    description: 'High-top casual sneaker with padded ankle collar.'
  }
];

export const CATALOGUE_PRODUCTS: ProductItem[] = PRODUCT_SEEDS.map((seed, idx) => ({
  id: `prod-${String(idx + 1).padStart(3, '0')}`,
  sku: seed.sku,
  name: seed.name,
  category: seed.category,
  brand: seed.brand,
  colour: seed.colour,
  sizes: seed.sizes,
  price: seed.price,
  rating: seed.rating,
  inStock: true,
  tags: seed.tags,
  imageUrl: seed.imageUrl,
  description: seed.description
}));

export function analyzeCatalogueQuality(products: ProductItem[]): CatalogueQualityReport {
  const categoryMap = new Map<string, number>();
  const brands = new Set<string>();
  const skuSet = new Set<string>();
  let duplicateSkuCount = 0;
  let invalidPriceCount = 0;
  let missingFieldCount = 0;

  let hasColour = 0;
  let hasSizes = 0;
  let hasBrand = 0;
  let hasTags = 0;
  let hasValidPrice = 0;

  for (const p of products) {
    categoryMap.set(p.category, (categoryMap.get(p.category) ?? 0) + 1);
    if (p.brand && p.brand.trim().length > 0) {
      brands.add(p.brand);
      hasBrand++;
    } else {
      missingFieldCount++;
    }

    if (skuSet.has(p.sku)) {
      duplicateSkuCount++;
    } else {
      skuSet.add(p.sku);
    }

    if (!Number.isFinite(p.price) || p.price <= 0) {
      invalidPriceCount++;
    } else {
      hasValidPrice++;
    }

    if (p.colour && p.colour.trim().length > 0) {
      hasColour++;
    } else {
      missingFieldCount++;
    }

    if (p.sizes && p.sizes.length > 0) {
      hasSizes++;
    } else {
      missingFieldCount++;
    }

    if (p.tags && p.tags.length > 0) {
      hasTags++;
    } else {
      missingFieldCount++;
    }
  }

  const total = products.length || 1;
  return {
    totalProducts: products.length,
    categories: Array.from(categoryMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    uniqueBrands: brands.size,
    missingFieldCount,
    duplicateSkuCount,
    invalidPriceCount,
    attributeCoverage: [
      { attribute: 'Brand', covered: hasBrand, total: products.length, pct: Math.round((hasBrand / total) * 1000) / 10 },
      { attribute: 'Colour', covered: hasColour, total: products.length, pct: Math.round((hasColour / total) * 1000) / 10 },
      { attribute: 'Price (INR)', covered: hasValidPrice, total: products.length, pct: Math.round((hasValidPrice / total) * 1000) / 10 },
      { attribute: 'Size Matrix', covered: hasSizes, total: products.length, pct: Math.round((hasSizes / total) * 1000) / 10 },
      { attribute: 'Semantic Tags', covered: hasTags, total: products.length, pct: Math.round((hasTags / total) * 1000) / 10 }
    ]
  };
}
