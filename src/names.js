// Nombres en castellano para aerolíneas (por prefijo OACI del indicativo) y países de matrícula.
export const AIRLINES = {
  IBE: 'Iberia', IBS: 'Iberia Express', VLG: 'Vueling', AEA: 'Air Europa', ANE: 'Air Nostrum', VOE: 'Volotea',
  RYR: 'Ryanair', EZY: 'easyJet', EJU: 'easyJet Europe', EZS: 'easyJet Suiza', WZZ: 'Wizz Air', TVF: 'Transavia',
  BAW: 'British Airways', AFR: 'Air France', DLH: 'Lufthansa', KLM: 'KLM', SWR: 'Swiss', AUA: 'Austrian',
  BEL: 'Brussels Airlines', EIN: 'Aer Lingus', TAP: 'TAP Air Portugal', ITY: 'ITA Airways', SAS: 'SAS',
  NAX: 'Norwegian', FIN: 'Finnair', LOT: 'LOT', CFG: 'Condor', EWG: 'Eurowings', BTI: 'airBaltic',
  SXS: 'SunExpress', PGT: 'Pegasus', THY: 'Turkish Airlines', UAE: 'Emirates', QTR: 'Qatar Airways',
  ETD: 'Etihad', SVA: 'Saudia', ELY: 'El Al', MSR: 'EgyptAir', RAM: 'Royal Air Maroc', ETH: 'Ethiopian',
  AAL: 'American Airlines', DAL: 'Delta', UAL: 'United', SWA: 'Southwest', JBU: 'JetBlue', ASA: 'Alaska Airlines',
  SKW: 'SkyWest', ENY: 'Envoy', RPA: 'Republic', EDV: 'Endeavor Air', NKS: 'Spirit', FFT: 'Frontier',
  ACA: 'Air Canada', WJA: 'WestJet', AMX: 'Aeroméxico', VOI: 'Volaris', LAN: 'LATAM', TAM: 'LATAM Brasil',
  AVA: 'Avianca', CMP: 'Copa Airlines', ARG: 'Aerolíneas Argentinas', GLO: 'GOL', AZU: 'Azul',
  CCA: 'Air China', CES: 'China Eastern', CSN: 'China Southern', CHH: 'Hainan Airlines', KAL: 'Korean Air',
  AAR: 'Asiana', JAL: 'Japan Airlines', ANA: 'All Nippon Airways', SIA: 'Singapore Airlines', CPA: 'Cathay Pacific',
  THA: 'Thai Airways', MAS: 'Malaysia Airlines', GIA: 'Garuda Indonesia', AIC: 'Air India', IGO: 'IndiGo',
  QFA: 'Qantas', VOZ: 'Virgin Australia', ANZ: 'Air New Zealand', FDX: 'FedEx', UPS: 'UPS', GTI: 'Atlas Air',
  CLX: 'Cargolux', DHK: 'DHL', BCS: 'DHL', ABW: 'AirBridgeCargo', SAA: 'South African Airways', KQA: 'Kenya Airways',
};

const COUNTRIES = {
  'United States': 'Estados Unidos', Spain: 'España', 'United Kingdom': 'Reino Unido', Germany: 'Alemania',
  France: 'Francia', Italy: 'Italia', Ireland: 'Irlanda', Netherlands: 'Países Bajos',
  'Kingdom of the Netherlands': 'Países Bajos', Switzerland: 'Suiza', Japan: 'Japón', Canada: 'Canadá',
  Mexico: 'México', Brazil: 'Brasil', Turkey: 'Turquía', 'Türkiye': 'Turquía', 'United Arab Emirates': 'Emiratos Árabes Unidos',
  Qatar: 'Catar', 'Russian Federation': 'Rusia', Belgium: 'Bélgica', Denmark: 'Dinamarca', Sweden: 'Suecia',
  Norway: 'Noruega', Finland: 'Finlandia', Poland: 'Polonia', 'Republic of Korea': 'Corea del Sur',
  'Saudi Arabia': 'Arabia Saudí', Singapore: 'Singapur', Hungary: 'Hungría', Greece: 'Grecia', Peru: 'Perú',
  'South Africa': 'Sudáfrica', 'New Zealand': 'Nueva Zelanda', Luxembourg: 'Luxemburgo', 'Czech Republic': 'Chequia',
  Czechia: 'Chequia', Romania: 'Rumanía', Iceland: 'Islandia', Egypt: 'Egipto', Morocco: 'Marruecos',
  Thailand: 'Tailandia', Philippines: 'Filipinas', Malaysia: 'Malasia', Lithuania: 'Lituania', Latvia: 'Letonia',
  Estonia: 'Estonia', Ukraine: 'Ucrania', Croatia: 'Croacia', Slovenia: 'Eslovenia', Slovakia: 'Eslovaquia',
  Bulgaria: 'Bulgaria', Cyprus: 'Chipre', Ethiopia: 'Etiopía', Kenya: 'Kenia', 'Viet Nam': 'Vietnam',
  'Islamic Republic of Iran': 'Irán', Pakistan: 'Pakistán', Kazakhstan: 'Kazajistán', Jordan: 'Jordania',
  Lebanon: 'Líbano', Bahrain: 'Baréin', Kuwait: 'Kuwait', Oman: 'Omán', Tunisia: 'Túnez', Algeria: 'Argelia',
};

export const countryEs = (c) => COUNTRIES[c] || c;

const DIR = { N: 'N', S: 'S', E: 'E', W: 'O' };
// "12 km SW of Ridgecrest, CA" -> "A 12 km al SO de Ridgecrest, CA"
export function placeEs(place = '') {
  const m = /^(\d+(?:\.\d+)?) km ([NSEW]{1,3}) of (.+)$/.exec(place);
  if (m) return `A ${m[1]} km al ${m[2].split('').map((c) => DIR[c]).join('')} de ${m[3]}`;
  return place.replace(/^near the coast of /i, 'Cerca de la costa de ').replace(/ region$/i, ' (región)');
}
