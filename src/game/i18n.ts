import { LanguageCode } from './types';

export interface UiStrings {
  newGame: string;
  continueGame: string;
  multiplayer: string;
  character: string;
  settings: string;
  exit: string;
  inventory: string;
  crafting: string;
  building: string;
  map: string;
  health: string;
  hunger: string;
  thirst: string;
  stamina: string;
  day: string;
  paused: string;
  resume: string;
  saveProgress: string;
  mainMenu: string;
  useItem: string;
  equip: string;
  unequip: string;
  drop: string;
  split: string;
  craft: string;
  all: string;
  tools: string;
  weapons: string;
  food: string;
  medical: string;
  survival: string;
  done: string;
  resetAll: string;
}

const STRINGS: Record<LanguageCode, UiStrings> = {
  en: {
    newGame: 'NEW GAME',
    continueGame: 'CONTINUE',
    multiplayer: 'MULTIPLAYER',
    character: 'CHARACTER',
    settings: 'SETTINGS',
    exit: 'EXIT',
    inventory: 'Inventory',
    crafting: 'Crafting',
    building: 'Build',
    map: 'Map',
    health: 'Health',
    hunger: 'Hunger',
    thirst: 'Thirst',
    stamina: 'Stamina',
    day: 'Day',
    paused: 'GAME PAUSED',
    resume: 'RESUME',
    saveProgress: 'SAVE PROGRESS',
    mainMenu: 'MAIN MENU',
    useItem: 'USE',
    equip: 'EQUIP',
    unequip: 'UNEQUIP',
    drop: 'DROP',
    split: 'SPLIT',
    craft: 'CRAFT',
    all: 'All',
    tools: 'Tools',
    weapons: 'Weapons',
    food: 'Food',
    medical: 'Medical',
    survival: 'Survival',
    done: 'DONE',
    resetAll: 'RESET ALL',
  },
  es: {
    newGame: 'NUEVA PARTIDA',
    continueGame: 'CONTINUAR',
    multiplayer: 'MULTIJUGADOR',
    character: 'PERSONAJE',
    settings: 'AJUSTES',
    exit: 'SALIR',
    inventory: 'Inventario',
    crafting: 'Fabricar',
    building: 'Construir',
    map: 'Mapa',
    health: 'Salud',
    hunger: 'Hambre',
    thirst: 'Sed',
    stamina: 'Energía',
    day: 'Día',
    paused: 'JUEGO EN PAUSA',
    resume: 'REANUDAR',
    saveProgress: 'GUARDAR',
    mainMenu: 'MENÚ PRINCIPAL',
    useItem: 'USAR',
    equip: 'EQUIPAR',
    unequip: 'QUITAR',
    drop: 'SOLTAR',
    split: 'DIVIDIR',
    craft: 'CREAR',
    all: 'Todo',
    tools: 'Herramientas',
    weapons: 'Armas',
    food: 'Comida',
    medical: 'Médico',
    survival: 'Supervivencia',
    done: 'LISTO',
    resetAll: 'RESTABLECER',
  },
  bn: {
    newGame: 'নতুন খেলা',
    continueGame: 'চালিয়ে যান',
    multiplayer: 'মাল্টিপ্লেয়ার',
    character: 'চরিত্র',
    settings: 'সেটিংস',
    exit: 'বাহির',
    inventory: 'ব্যাগ',
    crafting: 'তৈরি',
    building: 'নির্মাণ',
    map: 'মানচিত্র',
    health: 'স্বাস্থ্য',
    hunger: 'ক্ষুধা',
    thirst: 'তৃষ্ণা',
    stamina: 'স্ট্যামিনা',
    day: 'দিন',
    paused: 'খেলা বিরতি',
    resume: 'ফিরে যান',
    saveProgress: 'সেভ করুন',
    mainMenu: 'মূল মেনু',
    useItem: 'ব্যবহার',
    equip: 'সজ্জিত',
    unequip: 'খুলুন',
    drop: 'ফেলুন',
    split: 'ভাগ',
    craft: 'তৈরি',
    all: 'সব',
    tools: 'যন্ত্রপাতি',
    weapons: 'অস্ত্র',
    food: 'খাবার',
    medical: 'চিকিৎসা',
    survival: 'বেঁচে থাকা',
    done: 'সম্পন্ন',
    resetAll: 'রিসেট',
  },
  hi: {
    newGame: 'नया खेल',
    continueGame: 'जारी रखें',
    multiplayer: 'मल्टीप्लेयर',
    character: 'पात्र',
    settings: 'सेटिंग्स',
    exit: 'बाहर निकलें',
    inventory: 'बैग',
    crafting: 'क्राफ्टिंग',
    building: 'निर्माण',
    map: 'मानचित्र',
    health: 'स्वास्थ्य',
    hunger: 'भूख',
    thirst: 'प्यास',
    stamina: 'स्टैमिना',
    day: 'दिन',
    paused: 'खेल रुका',
    resume: 'जारी रखें',
    saveProgress: 'सेव करें',
    mainMenu: 'मुख्य मेनू',
    useItem: 'उपयोग',
    equip: 'लैस करें',
    unequip: 'हटाएँ',
    drop: 'छोड़ें',
    split: 'बाँटें',
    craft: 'बनाएँ',
    all: 'सभी',
    tools: 'औज़ार',
    weapons: 'हथियार',
    food: 'भोजन',
    medical: 'चिकित्सा',
    survival: 'जीवन रक्षा',
    done: 'पूर्ण',
    resetAll: 'रीसेट',
  },
};

export function getUiStrings(lang: LanguageCode): UiStrings {
  return STRINGS[lang] ?? STRINGS.en;
}
