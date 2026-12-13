import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { DocTypeIcon } from '@/components/doc-icon';
import { TelegramHeader, useFloatingHeaderPadding } from '@/components/telegram-header';
import { useArchivedDocuments, useUnarchiveDocument } from '@/hooks/queries';
import { useFormattedDate } from '@/hooks/use-date-format';
import { useTheme } from '@/hooks/use-theme';
import { resolveDocIcon } from '@/domain/document-icons';
import { Radius, Spacing } from '@/constants/theme';
import type { DocumentListRow } from '@/hooks/queries';

const STATUS_TONE = {
  valid: 'success',
  expiring_soon: 'warning',
  not_valid: 'warning',
  expired: 'danger',
  no_expiry: 'muted',
} as const;

function ArchiveScreen() {
  const { t } = useTranslation();
  const colors = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerPad = useFloatingHeaderPadding();
  const { data: documents, isLoading } = useArchivedDocuments();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TelegramHeader
        title={t('documents.archiveTitle')}
        onBack={() => router.back()}
        actions={[
          {
            id: 'documents',
            icon: 'document-text-outline',
            label: t('documents.title'),
            onPress: () => router.navigate('/documents'),
          },
        ]}
      />
      <FlatList
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.list,
          { paddingTop: headerPad, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
        data={documents ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ArchiveRow item={item} />}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text style={[styles.hint, { color: colors.textMuted }]}>{t('documents.archiveHint')}</Text>
          </View>
        }
        ListEmptyComponent={
          isLoading ? null : <EmptyState title={t('documents.archiveEmpty')} />
        }
      />
    </View>
  );
}

function ArchiveRow({ item }: { item: DocumentListRow }) {
  const { t } = useTranslation();
  const colors = useTheme();
  const formatDate = useFormattedDate();
  const restore = useUnarchiveDocument();

  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <DocTypeIcon value={resolveDocIcon(item.typeId, item.typeIcon, item.typeColor)} size={48} />
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Badge label={t(`documents.status.${item.status}`)} tone={STATUS_TONE[item.status]} />
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {item.expiryDate ? formatDate(item.expiryDate) : t('documents.noExpiry')}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('documents.unarchive')}
        onPress={() => restore.mutate(item.id)}
        hitSlop={6}
        style={({ pressed }) => [
          styles.restore,
          { backgroundColor: colors.primaryMuted, opacity: pressed ? 0.65 : 1 },
        ]}
      >
        <Ionicons name="arrow-undo" size={16} color={colors.primary} />
        <Text style={[styles.restoreText, { color: colors.primary }]}>{t('documents.unarchive')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: Spacing.lg, gap: Spacing.sm },
  intro: { paddingBottom: Spacing.xs },
  hint: { fontSize: 13, lineHeight: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  info: { flex: 1, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  name: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontSize: 13, flexShrink: 1 },
  restore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    flexShrink: 0,
  },
  restoreText: { fontSize: 12.5, fontWeight: '700' },
});

export default ArchiveScreen;
