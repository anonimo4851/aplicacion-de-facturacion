import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRef } from 'react';
import { Animated } from 'react-native';
import { radius, spacing, typography, useTheme } from '../theme';

type Variant = 'primary' | 'secondary' | 'success' | 'danger' | 'outline' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  style?: any;
};

export function Button({ title, onPress, variant = 'primary', size = 'md', disabled, icon, fullWidth, style }: Props) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const backgroundColor =
    variant === 'primary' ? colors.primary :
    variant === 'secondary' ? colors.surfaceAlt :
    variant === 'success' ? colors.success :
    variant === 'danger' ? colors.danger :
    variant === 'outline' ? 'transparent' :
    'transparent';
  const textColor =
    variant === 'primary' || variant === 'success' || variant === 'danger' ? colors.white :
    variant === 'secondary' ? colors.text :
    variant === 'outline' ? colors.primary :
    colors.primary;
  const borderColor = variant === 'outline' ? colors.primary : 'transparent';
  const paddingVertical = size === 'sm' ? spacing.sm : size === 'lg' ? spacing.lg : spacing.md;
  const paddingHorizontal = size === 'sm' ? spacing.md : size === 'lg' ? spacing.xl : spacing.lg;

  const animateIn = () => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 30 }).start();
  const animateOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30 }).start();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={animateIn}
      onPressOut={animateOut}
      style={({ pressed }) => [
        { borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor, borderColor, paddingVertical, paddingHorizontal },
        fullWidth && { width: '100%' },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <Animated.View style={{ transform: [{ scale }], flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        {icon}
        <Text style={[typography(colors).button, { color: textColor, fontSize: size === 'sm' ? 13 : 15 }]}>{title}</Text>
      </Animated.View>
    </Pressable>
  );
}

