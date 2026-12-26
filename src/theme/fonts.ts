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
      {
        path: require('../../assets/fonts/Allo-ThinOblique.otf'),
        weight: 100,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-ExtraLightOblique.otf'),
        weight: 200,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-LightOblique.otf'),
        weight: 300,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-RegularOblique.otf'),
        weight: 400,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-MediumOblique.otf'),
        weight: 500,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-SemiBoldOblique.otf'),
        weight: 600,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-BoldOblique.otf'),
        weight: 700,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-ExtraBoldOblique.otf'),
        weight: 800,
        style: 'italic',
      },
      {
        path: require('../../assets/fonts/Allo-BlackOblique.otf'),
        weight: 900,
        style: 'italic',
      },
    ],
  },
];
