import React from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { FONT_FAMILY } from '../theme/fonts';

const defaultFontStyles = StyleSheet.create({
  text: {
    fontFamily: FONT_FAMILY,
  },
});

export type Text = React.ComponentRef<typeof RNText>;
export const Text = React.forwardRef<Text, TextProps>(function Text(
  { style, ...props },
  ref
) {
  return <RNText ref={ref} {...props} style={[defaultFontStyles.text, style]} />;
});

export type TextInput = React.ComponentRef<typeof RNTextInput>;
export const TextInput = React.forwardRef<TextInput, TextInputProps>(function TextInput(
  { style, ...props },
  ref
) {
  return <RNTextInput ref={ref} {...props} style={[defaultFontStyles.text, style]} />;
});
