import {
  createContext,
  useContext,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView as RNScrollViewComponent,
  StyleSheet,
  View,
  type ScrollView as RNScrollView,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text, TextInput } from '@/components/ui/text';
// Gesture-handler's ScrollView arbitrates touches natively, so a drag that
// starts on a TextInput scrolls the page (and only a tap focuses the field).
import { ScrollView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/use-theme';
import { Radius, Spacing } from '@/constants/theme';

/**
 * Lets form inputs ask the surrounding scroll view to scroll them just above
 * the keyboard when focused (works on Android edge-to-edge and iOS alike).
 */
const ScrollToInputContext = createContext<{
  scrollToInput: (inputRef: RefObject<TextInput | null>) => void;
} | null>(null);

export function FormScrollView({
  children,
  contentContainerStyle,
  ...rest
}: Omit<ComponentProps<typeof ScrollView>, 'children' | 'contentContainerStyle'> & {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const scrollRef = useRef<RNScrollView>(null);

  const scrollToInput = (inputRef: RefObject<TextInput | null>) => {
    const scrollView = scrollRef.current;
    const input = inputRef.current;
    if (!scrollView || !input) return;
    input.measureLayout(
      scrollView as unknown as View,
      (_x, y, _w, h) => {
        // Place the input ~110px from the top of the visible area so it sits
        // right above the keyboard (KeyboardAvoidingView shrinks the bottom).
        scrollView.scrollTo({ y: Math.max(y - 110, 0), animated: true });
        void h;
      },
      () => undefined,
    );
  };

  // On desktop/web, gesture-handler's ScrollView captures the pointer and
  // immediately blurs a text input that just received focus (focus → blur,
  // click lands on the scroll view). The platform ScrollView behaves natively
  // there; Android keeps the gesture-handler one for drag-from-input scrolling.
  const ScrollComponent = (
    Platform.OS === 'web' ? RNScrollViewComponent : ScrollView
  ) as typeof ScrollView;

  return (
    <ScrollToInputContext.Provider value={{ scrollToInput }}>
      <ScrollComponent
        showsVerticalScrollIndicator={false}
        ref={scrollRef}
        {...rest}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </ScrollComponent>
    </ScrollToInputContext.Provider>
  );
}

export function LabeledInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  secureTextEntry,
  error,
  ltr,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad' | 'url';
  multiline?: boolean;
  secureTextEntry?: boolean;
  error?: string | null;
  /** Left-to-right text (links, codes) even in Persian. */
  ltr?: boolean;
}) {
  const colors = useTheme();
  const inputRef = useRef<TextInput>(null);
  const scrollHelper = useContext(ScrollToInputContext);
  const isPassword = !!secureTextEntry;
  const [reveal, setReveal] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[
            styles.inputInner,
            { color: colors.text, userSelect: 'text' },
            ltr && { textAlign: 'left', writingDirection: 'ltr' },
          ]}
          autoCorrect={ltr ? false : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          multiline={multiline}
          secureTextEntry={isPassword && !reveal}
          autoCapitalize="none"
          scrollEnabled={multiline ? false : undefined}
          onFocus={() => {
            setFocused(true);
            // Keyboard-aware scrolling is a mobile concern; on desktop it can
            // fight the pointer/focus handling of the form.
            if (Platform.OS !== 'web') scrollHelper?.scrollToInput(inputRef);
          }}
          onBlur={() => setFocused(false)}
        />
        {/* Android: while the field isn't focused, a transparent Pressable covers
            it so a tap focuses the field but a drag still scrolls the page
            (a TextInput would swallow the drag — RNGH #3520).
            Desktop/web: the overlay would sit above the <input> and swallow the
            click, so it is left out there — the input focuses natively. */}
        {!focused && Platform.OS !== 'web' ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={() => inputRef.current?.focus()} />
        ) : null}
        {isPassword ? (
          <Pressable onPress={() => setReveal((r) => !r)} hitSlop={8} style={styles.eyeBtn}>
            <Ionicons name={reveal ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export interface Option {
  id: string;
  label: string;
}

export function Select({
  label,
  value,
  options,
  onSelect,
  placeholder,
}: {
  label: string;
  value: string | null;
  options: Option[];
  onSelect: (id: string) => void;
  placeholder?: string;
}) {
  const colors = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.id === value);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.input, styles.selectTrigger, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Text style={{ color: selected ? colors.text : colors.textMuted }}>
          {selected?.label ?? placeholder ?? '—'}
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: '#00000080' }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <FlatList
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              data={options}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.option, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    onSelect(item.id);
                    setOpen(false);
                  }}
                >
                  <Text style={{ color: colors.text, fontSize: 15 }}>{item.label}</Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.option} onPress={() => setOpen(false)}>
              <Text style={{ color: colors.danger, fontSize: 15, fontWeight: '600' }}>✕</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function Checkbox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (checked: boolean) => void;
}) {
  const colors = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.checkbox} hitSlop={4}>
      <View
        style={[
          styles.checkboxBox,
          {
            borderColor: value ? colors.primary : colors.border,
            backgroundColor: value ? colors.primary : colors.surface,
          },
        ]}
      >
        {value ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
      </View>
      <Text style={{ color: colors.text, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: Spacing.md },
  label: { fontSize: 13, marginBottom: 6, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: 15,
  },
  inputWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  inputInner: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    fontSize: 15,
  },
  eyeBtn: { paddingLeft: Spacing.sm, paddingVertical: Spacing.sm },
  selectTrigger: { justifyContent: 'center', minHeight: 44 },
  error: { fontSize: 12, marginTop: 4 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '70%',
    paddingBottom: Spacing.xl,
  },
  option: { padding: Spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  checkbox: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.sm },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
