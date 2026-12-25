import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { RADII } from '../theme/tokens';

interface GlassInputProps extends TextInputProps {
  iconName: keyof typeof Ionicons.glyphMap;
  error?: string;
  isPassword?: boolean;
  label?: string;
}

export function GlassInput({
  iconName,
  error,
  isPassword = false,
  label,
  style,
  ...rest
}: GlassInputProps) {
  const { colors } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const [secureVisible, setSecureVisible] = useState(false);

  return (
    <View style={styles.container}>
      {label && <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>}
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: colors.inputBg,
            borderColor: error
              ? colors.live
              : focused
              ? colors.primary
              : colors.border,
          },
        ]}>
        <Ionicons
          name={iconName}
          size={19}
          color={focused ? colors.primaryLight : colors.textSecondary}
        />
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPassword && !secureVisible}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, { color: colors.text }, style]}
          {...rest}
        />
        {isPassword && (
          <Pressable
            onPress={() => setSecureVisible((v) => !v)}
            hitSlop={10}
            accessibilityLabel={secureVisible ? 'Hide password' : 'Show password'}>
            <Ionicons
              name={secureVisible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
      </View>
      {error ? <Text style={[styles.errorText, { color: colors.live }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    height: 52,
    paddingHorizontal: 14,
    gap: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
});
