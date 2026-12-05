import { StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useMemo, useState } from 'react';
import { typography, useTheme } from '../theme';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  helper?: string;
  wrapperStyle?: ViewStyle;
};

export function Input({ label, error, helper, style, wrapperStyle, onFocus, onBlur, ...props }: Props) {
  const { colors } = useTheme();
  const t = typography(colors);
  const styles = useMemo(() => createStyles(colors, t), [colors, t]);
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View style={[styles.wrapper, wrapperStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error && styles.inputError, enfocado && styles.inputFocused, style]}
        onFocus={(e) => { setEnfocado(true); onFocus?.(e); }}
        onBlur={(e) => { setEnfocado(false); onBlur?.(e); }}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

function createStyles(colors: any, t: any) {
  return StyleSheet.create({
    wrapper: { marginBottom: 12 },
    label: { ...t.caption, fontWeight: '700', color: colors.textSecondary, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 12,
      color: colors.text,
      fontSize: 15,
    },
    inputError: { borderColor: colors.danger },
    inputFocused: { borderColor: colors.primary },
    error: { color: colors.danger, fontSize: 12, marginTop: 4 },
    helper: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  });
}