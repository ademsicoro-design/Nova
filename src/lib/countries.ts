import type { Language } from '../types/nova';

export interface CountryInfo {
  code: string;
  isoNum: string; // matches world-atlas/countries-110m.json feature.id
  name: { ar: string; en: string; fr: string };
  region: 'mena' | 'europe' | 'asia' | 'americas' | 'africa' | 'oceania';
  coords: [number, number]; // [lon, lat] approximate capital centroid (NEVER user GPS)
  cities: string[];
  cultureNote: { ar: string; en: string; fr: string };
}

export const REGIONS = [
  { id: 'all', label: { ar: 'العالم', en: 'World', fr: 'Monde' }, center: [12, 18] as [number, number], scale: 155 },
  { id: 'mena', label: { ar: 'الشرق الأوسط وشمال أفريقيا', en: 'MENA', fr: 'MENA' }, center: [18, 27] as [number, number], scale: 420 },
  { id: 'europe', label: { ar: 'أوروبا', en: 'Europe', fr: 'Europe' }, center: [12, 50] as [number, number], scale: 480 },
  { id: 'asia', label: { ar: 'آسيا', en: 'Asia', fr: 'Asie' }, center: [100, 32] as [number, number], scale: 320 },
  { id: 'africa', label: { ar: 'أفريقيا', en: 'Africa', fr: 'Afrique' }, center: [20, 4] as [number, number], scale: 320 },
  { id: 'americas', label: { ar: 'الأمريكتان', en: 'Americas', fr: 'Amériques' }, center: [-78, 15] as [number, number], scale: 250 },
] as const;

export const COUNTRIES: CountryInfo[] = [
  { code: 'DZ', isoNum: '012', name: { ar: 'الجزائر', en: 'Algeria', fr: 'Algérie' }, region: 'mena', coords: [3.05, 36.75], cities: ['Algiers', 'Oran', 'Constantine', 'Annaba'], cultureNote: { ar: 'تراث أندلسي وأمازيغي وصحراوي غني بالموسيقى والعمارة', en: 'Rich Amazigh, Andalusian, and Saharan music and architecture', fr: 'Patrimoine amazigh, andalou et saharien riche' } },
  { code: 'MA', isoNum: '504', name: { ar: 'المغرب', en: 'Morocco', fr: 'Maroc' }, region: 'mena', coords: [-6.85, 34.02], cities: ['Rabat', 'Casablanca', 'Marrakech', 'Fez'], cultureNote: { ar: 'حرف يدوية أصيلة، زليج، وتصوير معماري', en: 'Artisan crafts, zellige geometry, and architectural design', fr: 'Artisanat, zellige et architecture contemporaine' } },
  { code: 'TN', isoNum: '788', name: { ar: 'تونس', en: 'Tunisia', fr: 'Tunisie' }, region: 'mena', coords: [10.18, 36.8], cities: ['Tunis', 'Sfax', 'Sousse'], cultureNote: { ar: 'ثقافة متوسطية، سينما مستقلة، وتاريخ قرطاج', en: 'Mediterranean arts, indie cinema, and Carthaginian heritage', fr: 'Arts méditerranéens et cinéma indépendant' } },
  { code: 'EG', isoNum: '818', name: { ar: 'مصر', en: 'Egypt', fr: 'Égypte' }, region: 'mena', coords: [31.23, 30.04], cities: ['Cairo', 'Alexandria', 'Luxor'], cultureNote: { ar: 'أدب، سينما عربية، وحضارة خالدة', en: 'Literature, Arab cinema, and timeless heritage', fr: 'Littérature, cinéma arabe et patrimoine millénaire' } },
  { code: 'SA', isoNum: '682', name: { ar: 'السعودية', en: 'Saudi Arabia', fr: 'Arabie saoudite' }, region: 'mena', coords: [46.72, 24.68], cities: ['Riyadh', 'Jeddah', 'AlUla'], cultureNote: { ar: 'ابتكار تقني، فن معاصر، وتراث صحراوي', en: 'Tech innovation, contemporary art, and desert heritage', fr: 'Innovation technologique et art contemporain' } },
  { code: 'AE', isoNum: '784', name: { ar: 'الإمارات', en: 'UAE', fr: 'Émirats arabes unis' }, region: 'mena', coords: [55.27, 25.2], cities: ['Dubai', 'Abu Dhabi', 'Sharjah'], cultureNote: { ar: 'تصميم مستقبلي ومعارض فنية عالمية', en: 'Futuristic architecture and global art biennials', fr: 'Architecture futuriste et galeries internationales' } },
  { code: 'JO', isoNum: '400', name: { ar: 'الأردن', en: 'Jordan', fr: 'Jordanie' }, region: 'mena', coords: [35.93, 31.95], cities: ['Amman', 'Aqaba', 'Irbid'], cultureNote: { ar: 'موسيقى بديلة، فنون بصرية، وحسن ضيافة', en: 'Indie music, visual arts, and historic Petra', fr: 'Musique indépendante et arts visuels' } },
  { code: 'FR', isoNum: '250', name: { ar: 'فرنسا', en: 'France', fr: 'France' }, region: 'europe', coords: [2.35, 48.85], cities: ['Paris', 'Lyon', 'Marseille'], cultureNote: { ar: 'تصميم، أزياء، تصوير فوتوغرافي، ومطاعم فنية', en: 'Design, fashion, editorial photography, and ateliers', fr: 'Design, mode, photographie éditoriale et ateliers' } },
  { code: 'DE', isoNum: '276', name: { ar: 'ألمانيا', en: 'Germany', fr: 'Allemagne' }, region: 'europe', coords: [13.4, 52.52], cities: ['Berlin', 'Munich', 'Hamburg'], cultureNote: { ar: 'موسيقى إلكترونية، عمارة صناعية، وهندسة', en: 'Electronic music, Bauhaus design, and engineering', fr: 'Musique électronique, design Bauhaus et ingénierie' } },
  { code: 'ES', isoNum: '724', name: { ar: 'إسبانيا', en: 'Spain', fr: 'Espagne' }, region: 'europe', coords: [-3.7, 40.42], cities: ['Madrid', 'Barcelona', 'Seville'], cultureNote: { ar: 'فن الشارع، عمارة غاودي، ورياضة', en: 'Street culture, architecture, and vibrant sports', fr: 'Culture urbaine, architecture et sport' } },
  { code: 'IT', isoNum: '380', name: { ar: 'إيطاليا', en: 'Italy', fr: 'Italie' }, region: 'europe', coords: [12.49, 41.9], cities: ['Rome', 'Milan', 'Florence'], cultureNote: { ar: 'تصميم صناعي، تاريخ فني، ومطبخ أصيل', en: 'Industrial design, Renaissance art, and culinary craft', fr: 'Design industriel, Renaissance et gastronomie' } },
  { code: 'GB', isoNum: '826', name: { ar: 'المملكة المتحدة', en: 'United Kingdom', fr: 'Royaume-Uni' }, region: 'europe', coords: [-0.12, 51.5], cities: ['London', 'Manchester', 'Edinburgh'], cultureNote: { ar: 'ثقافة شبابية، موسيقى عالمية، وإعلام إبداعي', en: 'Creative media, music scenes, and contemporary design', fr: 'Médias créatifs, musique et design contemporain' } },
  { code: 'TR', isoNum: '792', name: { ar: 'تركيا', en: 'Turkey', fr: 'Turquie' }, region: 'europe', coords: [28.97, 41.01], cities: ['Istanbul', 'Ankara', 'Izmir'], cultureNote: { ar: 'جسر ثقافي بين آسيا وأوروبا', en: 'Cultural crossroads bridging Asia and Europe', fr: 'Carrefour culturel entre l’Asie et l’Europe' } },
  { code: 'JP', isoNum: '392', name: { ar: 'اليابان', en: 'Japan', fr: 'Japon' }, region: 'asia', coords: [139.69, 35.68], cities: ['Tokyo', 'Kyoto', 'Osaka'], cultureNote: { ar: 'تصوير ليلي، تصميم بسيط، وحرف دقيقة', en: 'Minimalist design, night photography, and precision craft', fr: 'Design minimaliste, photographie nocturne et artisanat' } },
  { code: 'KR', isoNum: '410', name: { ar: 'كوريا الجنوبية', en: 'South Korea', fr: 'Corée du Sud' }, region: 'asia', coords: [126.97, 37.56], cities: ['Seoul', 'Busan', 'Jeju'], cultureNote: { ar: 'ثقافة بصرية رقمية، موسيقى، وتصميم واجهات', en: 'Digital art, music culture, and modern visual craft', fr: 'Art numérique, musique et design visuel' } },
  { code: 'IN', isoNum: '356', name: { ar: 'الهند', en: 'India', fr: 'Inde' }, region: 'asia', coords: [77.2, 28.61], cities: ['Mumbai', 'Bengaluru', 'Delhi'], cultureNote: { ar: 'تنوع ثقافي، تقنية، وسينما عالمية', en: 'Vibrant festivals, software innovation, and cinema', fr: 'Diversité culturelle, technologie et cinéma' } },
  { code: 'CN', isoNum: '156', name: { ar: 'الصين', en: 'China', fr: 'Chine' }, region: 'asia', coords: [116.4, 39.9], cities: ['Shanghai', 'Beijing', 'Shenzhen'], cultureNote: { ar: 'ابتكار معماري، فنون رقمية، وتقاليد عريقة', en: 'Architectural ambition, digital craft, and deep tradition', fr: 'Innovation architecturale et traditions anciennes' } },
  { code: 'US', isoNum: '840', name: { ar: 'الولايات المتحدة', en: 'United States', fr: 'États-Unis' }, region: 'americas', coords: [-74.0, 40.71], cities: ['New York', 'Los Angeles', 'Chicago'], cultureNote: { ar: 'صناعة محتوى، موسيقى، وابتكار إبداعي', en: 'Creator economy, indie filmmaking, and tech communities', fr: 'Créateurs numériques, cinéma indépendant et tech' } },
  { code: 'CA', isoNum: '124', name: { ar: 'كندا', en: 'Canada', fr: 'Canada' }, region: 'americas', coords: [-79.38, 43.65], cities: ['Toronto', 'Montreal', 'Vancouver'], cultureNote: { ar: 'تعدد ثقافي، تصميم ألعاب، وفنون بصرية', en: 'Multicultural arts, design studios, and nature photography', fr: 'Arts multiculturels et photographie nature' } },
  { code: 'BR', isoNum: '076', name: { ar: 'البرازيل', en: 'Brazil', fr: 'Brésil' }, region: 'americas', coords: [-46.63, -23.55], cities: ['São Paulo', 'Rio de Janeiro', 'Salvador'], cultureNote: { ar: 'موسيقى إيقاعية، رياضة، وفن جداري مذهل', en: 'Rhythm, street murals, and community sports culture', fr: 'Musique, art urbain et culture sportive' } },
  { code: 'NG', isoNum: '566', name: { ar: 'نيجيريا', en: 'Nigeria', fr: 'Nigeria' }, region: 'africa', coords: [3.38, 6.52], cities: ['Lagos', 'Abuja'], cultureNote: { ar: 'أفروبيتس، أزياء عصرية، وابتكار شبابي', en: 'Afrobeats, bold fashion, and youth innovation', fr: 'Afrobeats, mode et innovation créative' } },
  { code: 'ZA', isoNum: '710', name: { ar: 'جنوب أفريقيا', en: 'South Africa', fr: 'Afrique du Sud' }, region: 'africa', coords: [18.42, -33.92], cities: ['Cape Town', 'Johannesburg'], cultureNote: { ar: 'تصوير طبيعي، تصميم معاصر، ومجتمعات رياضية', en: 'Landscape photography, contemporary design, and sport', fr: 'Photographie et design contemporain' } },
  { code: 'SN', isoNum: '686', name: { ar: 'السنغال', en: 'Senegal', fr: 'Sénégal' }, region: 'africa', coords: [-17.44, 14.69], cities: ['Dakar', 'Saint-Louis'], cultureNote: { ar: 'فنون تشكيلية، بينالي دكار، وموسيقى غرب أفريقيا', en: 'Dakar art biennale and West African music', fr: 'Biennale de Dakar et musique ouest-africaine' } },
  { code: 'AU', isoNum: '036', name: { ar: 'أستراليا', en: 'Australia', fr: 'Australie' }, region: 'oceania', coords: [151.21, -33.86], cities: ['Sydney', 'Melbourne'], cultureNote: { ar: 'تصوير بحري، مقاهي إبداعية، ورياضات شاطئية', en: 'Coastal photography, design cafes, and outdoor culture', fr: 'Photographie côtière et design' } },
];

export const INTEREST_OPTIONS = [
  'photography',
  'design',
  'music',
  'sports',
  'tech',
  'travel',
  'art',
  'education',
  'cinema',
  'food',
  'literature',
  'gaming',
] as const;

export function getCountryByCode(code: string): CountryInfo | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

export function getCountryByIsoNum(isoNum: string): CountryInfo | undefined {
  return COUNTRIES.find((c) => c.isoNum === isoNum || String(Number(c.isoNum)) === String(Number(isoNum)));
}

export function getCountryName(code: string, lang: Language): string {
  if (code === 'GLOBAL') {
    return lang === 'ar' ? 'عالمي' : lang === 'fr' ? 'Mondial' : 'Global';
  }
  const c = getCountryByCode(code);
  return c ? c.name[lang] : code;
}
