import { combineLocalDateTime, toLocalDateInput, toLocalTimeInput } from '@futly/shared';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { FlatList, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert } from '@/components/ui';
import { colors } from '@/theme/colors';
import { Chip } from './components';
import { useCities } from './hooks';

// ---------------------------------------------------------------------------
// Cidade
// ---------------------------------------------------------------------------
export function CityPickerModal({
  visible,
  selectedId,
  allowAll,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedId: string | null;
  allowAll: boolean;
  onSelect: (cityId: string | null) => void;
  onClose: () => void;
}) {
  const cities = useCities();
  const items = [
    ...(allowAll ? [{ id: null as string | null, name: 'Todas as cidades de Rondônia' }] : []),
    ...(cities.data ?? []),
  ];
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.sheet} edges={['bottom']}>
          <View style={styles.sheetHeader}>
            <Text style={styles.h2}>Cidade</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
              <Text style={styles.link}>Fechar</Text>
            </Pressable>
          </View>
          {cities.isError ? (
            <Alert tone="error">Não foi possível carregar as cidades.</Alert>
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.id ?? 'all'}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedId === item.id }}
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                  style={styles.row}
                >
                  <Text
                    style={[styles.rowText, selectedId === item.id && { color: colors.primary }]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              )}
            />
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Campo que abre o seletor de cidade. */
export function CitySelect({
  label,
  cityId,
  onPress,
}: {
  label: string;
  cityId: string;
  onPress: () => void;
}) {
  const cities = useCities();
  const name = cities.data?.find((c) => c.id === cityId)?.name;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={styles.input}
      >
        <Text style={name ? styles.inputText : styles.placeholder}>
          {name ?? 'Escolha a cidade'}
        </Text>
        <Text style={styles.placeholder}>▾</Text>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Data e hora (valores como texto local: "YYYY-MM-DD" e "HH:mm")
// ---------------------------------------------------------------------------
const dateLabel = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function DateTimeField({
  label,
  mode,
  date,
  time,
  onChange,
  error,
}: {
  label: string;
  mode: 'date' | 'time';
  date: string;
  time: string;
  onChange: (value: string) => void;
  error?: string | undefined;
}) {
  const current = combineLocalDateTime(date, time);
  const value = Number.isNaN(current.getTime()) ? new Date() : current;
  const text =
    mode === 'date' ? dateLabel.format(value) : `${toLocalTimeInput(value.toISOString())}`;

  const handle = (picked: Date) => {
    const iso = picked.toISOString();
    onChange(mode === 'date' ? toLocalDateInput(iso) : toLocalTimeInput(iso));
  };

  return (
    <View style={[styles.field, { flex: 1 }]}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={[styles.input, { justifyContent: 'flex-start' }]}>
          <DateTimePicker
            value={value}
            mode={mode}
            display="compact"
            locale="pt-BR"
            minuteInterval={5}
            {...(mode === 'date' ? { minimumDate: new Date() } : {})}
            onValueChange={(_event, picked) => handle(picked)}
            accessibilityLabel={label}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${text}`}
          style={[styles.input, error ? { borderColor: colors.danger } : null]}
          onPress={() =>
            DateTimePickerAndroid.open({
              value,
              mode,
              is24Hour: true,
              ...(mode === 'date' ? { minimumDate: new Date() } : {}),
              onValueChange: (_event, picked) => handle(picked),
            })
          }
        >
          <Text style={styles.inputText}>{text}</Text>
        </Pressable>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Opções em chips
// ---------------------------------------------------------------------------
export function ChoiceField<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  error?: string | undefined;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export const formStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 16,
  },
  h2: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13 },
  row: { flexDirection: 'row', gap: 12 },
  error: { color: colors.danger, fontSize: 12, fontWeight: '500' },
});

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '75%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  h2: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  row: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { color: colors.textPrimary, fontSize: 16 },
  field: { gap: 6 },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputText: { color: colors.textPrimary, fontSize: 15 },
  placeholder: { color: colors.textSecondary, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { color: colors.danger, fontSize: 12, fontWeight: '500' },
});
