import type { FontFamilyDefinition } from 'expo-font';

export const FONT_FAMILY = 'Allo';

export const APP_FONTS: FontFamilyDefinition[] = [
  {
    fontFamily: FONT_FAMILY,
    fontDefinitions: [
      {
        path: require('../../assets/fonts/AlloVariable-Friendly.ttf'),
        weight: '100 900',
        style: 'normal',
      },
    ],
  },
];
