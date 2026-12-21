import { ImageSourcePropType } from 'react-native';

export type CardPatternStyle = 'waves' | 'dots' | 'glow';

export interface CardVisualTheme {
  bannerGradient: [string, string];
  bannerTextColor: string;
  bannerSubTextColor: string;
  stackGradient: [string, string];
  stackTextColor: string;
  stackSubTextColor: string;
  badgeBgColor: string;
  pattern: CardPatternStyle;
}

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  category: 'digital_bank' | 'wallet' | 'traditional_bank' | 'credit_line';
  color: string;
  logo: ImageSourcePropType;
  type: 'debit' | 'credit';
  interestRate?: number;
  description: string;
  defaultSubtitle: string;
  variants?: string[];
  cardTheme: CardVisualTheme;
}

export const INSTITUTIONS: Record<string, Institution> = {
  // E-Wallets & EMIs
  gcash: {
    id: 'gcash',
    name: 'GCash',
    shortName: 'GCash',
    category: 'wallet',
    color: '#005CE6',
    logo: require('../../assets/images/banks/gcash.webp'),
    type: 'debit',
    description: 'Everyday peer-to-peer and QR Ph payments',
    defaultSubtitle: 'E-Wallet',
    cardTheme: {
      bannerGradient: ['#1984FF', '#0052CC'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#1984FF', '#005CE6'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.85)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  maya: {
    id: 'maya',
    name: 'Maya Wallet',
    shortName: 'Maya',
    category: 'wallet',
    color: '#05EB8A',
    logo: require('../../assets/images/banks/maya.webp'),
    type: 'debit',
    description: 'Consumer wallet and virtual card payments',
    defaultSubtitle: 'Cash',
    variants: ['Maya Cash', 'Maya Black', 'E-Wallet'],
    cardTheme: {
      bannerGradient: ['#1E2228', '#0D0F12'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.72)',
      stackGradient: ['#17191D', '#0B0C0E'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: '#05EB8A',
      badgeBgColor: '#0B0D10',
      pattern: 'waves',
    },
  },
  paypal: {
    id: 'paypal',
    name: 'PayPal',
    shortName: 'PayPal',
    category: 'wallet',
    color: '#0079C1',
    logo: require('../../assets/images/banks/paypal.webp'),
    type: 'debit',
    description: 'Cross-border payments & freelance earnings',
    defaultSubtitle: 'E-Wallet',
    cardTheme: {
      bannerGradient: ['#1D6FE2', '#0A3B8E'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#1D6FE2', '#0A3B8E'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  shopeepay: {
    id: 'shopeepay',
    name: 'ShopeePay',
    shortName: 'ShopeePay',
    category: 'wallet',
    color: '#EE4D2D',
    logo: require('../../assets/images/banks/shopeepay.webp'),
    type: 'debit',
    description: 'Shopee e-commerce checkout & vouchers',
    defaultSubtitle: 'E-Wallet',
    cardTheme: {
      bannerGradient: ['#F45D3B', '#C93314'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#F45D3B', '#C93314'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  grabpay: {
    id: 'grabpay',
    name: 'GrabPay',
    shortName: 'GrabPay',
    category: 'wallet',
    color: '#00B14F',
    logo: require('../../assets/images/banks/grabpay.webp'),
    type: 'debit',
    description: 'Grab rides, food delivery, and QR Ph',
    defaultSubtitle: 'E-Wallet',
    cardTheme: {
      bannerGradient: ['#06C159', '#008238'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.84)',
      stackGradient: ['#06C159', '#008238'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.84)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  coinsph: {
    id: 'coinsph',
    name: 'Coins.ph',
    shortName: 'Coins.ph',
    category: 'wallet',
    color: '#002DFF',
    logo: require('../../assets/images/banks/coinsph.webp'),
    type: 'debit',
    description: 'Digital remittances and crypto trading',
    defaultSubtitle: 'E-Wallet',
    cardTheme: {
      bannerGradient: ['#234EFF', '#001CA8'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#234EFF', '#001CA8'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'dots',
    },
  },

  // Licensed Digital Banks
  gotyme: {
    id: 'gotyme',
    name: 'GoTyme Bank',
    shortName: 'GoTyme',
    category: 'digital_bank',
    color: '#00F5FA',
    logo: require('../../assets/images/banks/gotyme.webp'),
    type: 'debit',
    interestRate: 4.0,
    description: 'High-interest GoSave with kiosk debit card',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#1E242B', '#0D1014'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.72)',
      stackGradient: ['#26F5FF', '#00CBE3'],
      stackTextColor: '#0A1318',
      stackSubTextColor: 'rgba(10,19,24,0.72)',
      badgeBgColor: '#00E5FF',
      pattern: 'dots',
    },
  },
  maribank: {
    id: 'maribank',
    name: 'MariBank',
    shortName: 'MariBank',
    category: 'digital_bank',
    color: '#FF5722',
    logo: require('../../assets/images/banks/maribank.webp'),
    type: 'debit',
    interestRate: 4.5,
    description: 'Shopee integrated daily-interest savings',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#ED6E1E', '#B33B02'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#ED6E1E', '#B33B02'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  mayabank: {
    id: 'mayabank',
    name: 'Maya Bank',
    shortName: 'Maya Bank',
    category: 'digital_bank',
    color: '#05EB8A',
    logo: require('../../assets/images/banks/maya.webp'),
    type: 'debit',
    interestRate: 3.5,
    description: 'Tiered interest savings and personal goals',
    defaultSubtitle: 'Maya Black',
    variants: ['Maya Black', 'Maya Savings', 'Time Deposit'],
    cardTheme: {
      bannerGradient: ['#1B1E23', '#0B0D10'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.74)',
      stackGradient: ['#16181C', '#0A0B0E'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: '#05EB8A',
      badgeBgColor: '#0C0E11',
      pattern: 'waves',
    },
  },
  tonik: {
    id: 'tonik',
    name: 'Tonik Bank',
    shortName: 'Tonik',
    category: 'digital_bank',
    color: '#6C3CE9',
    logo: require('../../assets/images/banks/tonik.webp'),
    type: 'debit',
    interestRate: 4.5,
    description: 'Solo & group stashes with time deposits',
    defaultSubtitle: 'Digital Bank',
    cardTheme: {
      bannerGradient: ['#6D3BEB', '#4118A1'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#6D3BEB', '#4118A1'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'glow',
    },
  },
  unobank: {
    id: 'unobank',
    name: 'UNO Digital Bank',
    shortName: 'UNO Bank',
    category: 'digital_bank',
    color: '#00BFFF',
    logo: require('../../assets/images/banks/unobank.webp'),
    type: 'debit',
    interestRate: 4.25,
    description: 'High-yield savings & quick digital credit',
    defaultSubtitle: 'Digital Bank',
    cardTheme: {
      bannerGradient: ['#1E375C', '#0F1E36'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.78)',
      stackGradient: ['#1E375C', '#0F1E36'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.78)',
      badgeBgColor: '#FFFFFF',
      pattern: 'dots',
    },
  },
  cimb: {
    id: 'cimb',
    name: 'CIMB Bank Philippines',
    shortName: 'CIMB Bank',
    category: 'digital_bank',
    color: '#A50016',
    logo: require('../../assets/images/banks/cimb.webp'),
    type: 'debit',
    interestRate: 4.0,
    description: 'High promotional rates and GSave integration',
    defaultSubtitle: 'Digital Bank',
    cardTheme: {
      bannerGradient: ['#AE0F22', '#69000D'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#AE0F22', '#69000D'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },

  // Traditional & Government Banks
  landbank: {
    id: 'landbank',
    name: 'Landbank',
    shortName: 'Landbank',
    category: 'traditional_bank',
    color: '#1E823C',
    logo: require('../../assets/images/banks/landbank.webp'),
    type: 'debit',
    description: 'Land Bank of the Philippines',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#289549', '#115D28'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.84)',
      stackGradient: ['#289549', '#115D28'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.84)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  ofbank: {
    id: 'ofbank',
    name: 'Overseas Filipino Bank',
    shortName: 'OFBank',
    category: 'digital_bank',
    color: '#006837',
    logo: require('../../assets/images/banks/landbank.webp'),
    type: 'debit',
    description: 'LandBank digital subsidiary for OFWs',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#197E47', '#0A4B27'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#197E47', '#0A4B27'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  bpi: {
    id: 'bpi',
    name: 'BPI',
    shortName: 'BPI',
    category: 'traditional_bank',
    color: '#B91C1C',
    logo: require('../../assets/images/banks/bpi.webp'),
    type: 'debit',
    description: 'Bank of the Philippine Islands',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#B81F26', '#7A0D12'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#B81F26', '#7A0D12'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  bdo: {
    id: 'bdo',
    name: 'BDO Unibank',
    shortName: 'BDO',
    category: 'traditional_bank',
    color: '#1D4ED8',
    logo: require('../../assets/images/banks/bdo.webp'),
    type: 'debit',
    description: 'Banco de Oro',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#1A4DA8', '#0D2A6B'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#1A4DA8', '#0D2A6B'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  unionbank: {
    id: 'unionbank',
    name: 'UnionBank',
    shortName: 'UnionBank',
    category: 'traditional_bank',
    color: '#F59E0B',
    logo: require('../../assets/images/banks/unionbank.webp'),
    type: 'debit',
    description: 'Union Bank of the Philippines',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#F28B1A', '#BA5B04'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.85)',
      stackGradient: ['#F28B1A', '#BA5B04'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.85)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  metrobank: {
    id: 'metrobank',
    name: 'Metrobank',
    shortName: 'Metrobank',
    category: 'traditional_bank',
    color: '#1E3A8A',
    logo: require('../../assets/images/banks/metrobank.webp'),
    type: 'debit',
    description: 'Metropolitan Bank and Trust Company',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#1E3E94', '#0F2157'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#1E3E94', '#0F2157'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'glow',
    },
  },
  securitybank: {
    id: 'securitybank',
    name: 'Security Bank',
    shortName: 'Security Bank',
    category: 'traditional_bank',
    color: '#059669',
    logo: require('../../assets/images/banks/securitybank.webp'),
    type: 'debit',
    description: 'BetterBanking savings and credit',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#0D6C9A', '#073F5C'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#0D6C9A', '#073F5C'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'waves',
    },
  },
  rcbc: {
    id: 'rcbc',
    name: 'RCBC',
    shortName: 'RCBC',
    category: 'traditional_bank',
    color: '#2563EB',
    logo: require('../../assets/images/banks/rcbc.webp'),
    type: 'debit',
    description: 'Rizal Commercial Banking Corporation',
    defaultSubtitle: 'Bank',
    cardTheme: {
      bannerGradient: ['#1E67D6', '#0D3885'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.82)',
      stackGradient: ['#1E67D6', '#0D3885'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: 'rgba(255,255,255,0.82)',
      badgeBgColor: '#FFFFFF',
      pattern: 'glow',
    },
  },

  // Credit Lines & Cards
  atome: {
    id: 'atome',
    name: 'Atome',
    shortName: 'Atome',
    category: 'credit_line',
    color: '#EAFE3B',
    logo: require('../../assets/images/banks/atome.webp'),
    type: 'credit',
    description: 'Atome Card & Buy Now Pay Later',
    defaultSubtitle: 'Pearl',
    variants: ['Pearl', 'Atome Card', 'PayLater'],
    cardTheme: {
      bannerGradient: ['#ECEFF6', '#D4DCE8'],
      bannerTextColor: '#12151C',
      bannerSubTextColor: 'rgba(18,21,28,0.68)',
      stackGradient: ['#F2F5FB', '#D7DFEC'],
      stackTextColor: '#12151C',
      stackSubTextColor: 'rgba(18,21,28,0.68)',
      badgeBgColor: '#ECFA3B',
      pattern: 'glow',
    },
  },
};

export const INSTITUTIONS_LIST = Object.values(INSTITUTIONS);

export function getInstitution(idOrName?: string | null): Institution | undefined {
  if (!idOrName) return undefined;
  const key = idOrName.toLowerCase().replace(/[\s\-_]/g, '');
  // Pass 1: exact match on id, name, or shortName
  for (const inst of INSTITUTIONS_LIST) {
    const instKey = inst.id.toLowerCase().replace(/[\s\-_]/g, '');
    const instName = inst.name.toLowerCase().replace(/[\s\-_]/g, '');
    const instShort = inst.shortName.toLowerCase().replace(/[\s\-_]/g, '');
    if (key === instKey || key === instName || key === instShort) {
      return inst;
    }
  }
  // Pass 2: substring fallback
  for (const inst of INSTITUTIONS_LIST) {
    const instKey = inst.id.toLowerCase().replace(/[\s\-_]/g, '');
    const instName = inst.name.toLowerCase().replace(/[\s\-_]/g, '');
    if (key.includes(instKey) || instName.includes(key)) {
      return inst;
    }
  }
  return undefined;
}

export function getFallbackCardTheme(color?: string, type?: string): CardVisualTheme {
  if (type === 'credit') {
    return {
      bannerGradient: ['#30241A', '#1B140E'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.72)',
      stackGradient: ['#3A2B1E', '#1F1710'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: '#FBBF24',
      badgeBgColor: '#2A2018',
      pattern: 'glow',
    };
  }
  if (type === 'stocks' || type === 'crypto' || type === 'assets') {
    return {
      bannerGradient: ['#2B2145', '#171128'],
      bannerTextColor: '#FFFFFF',
      bannerSubTextColor: 'rgba(255,255,255,0.75)',
      stackGradient: ['#332752', '#19122B'],
      stackTextColor: '#FFFFFF',
      stackSubTextColor: '#C4B5FD',
      badgeBgColor: '#241B3B',
      pattern: 'dots',
    };
  }
  return {
    bannerGradient: [color ? '#25392C' : '#223328', '#141E17'],
    bannerTextColor: '#FFFFFF',
    bannerSubTextColor: 'rgba(255,255,255,0.75)',
    stackGradient: ['#283E30', '#16231B'],
    stackTextColor: '#FFFFFF',
    stackSubTextColor: 'rgba(255,255,255,0.78)',
    badgeBgColor: '#1B2B21',
    pattern: 'glow',
  };
}
