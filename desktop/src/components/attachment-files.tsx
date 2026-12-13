import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useDocumentFiles } from '@/hooks/queries';
import { useTheme } from '@/hooks/use-theme';
import { isImageFile, isPdfFile, openAttachedFile } from '@/services/file-open';
import { Radius, Spacing } from '@/constants/theme';
import type { DocumentFile } from '@/types/domain';

function formatSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Any non-image attachments as tappable rows (used for documents and trip files). */
export function AttachmentList({ files }: { files: DocumentFile[] }) {
  const { t } = useTranslation();
  const colors = useTheme();
  const attachments = files.filter((file) => !isImageFile(file.fileName));
  if (attachments.length === 0) return null;

  const open = async (file: DocumentFile) => {
    try {
      await openAttachedFile(file.localPath, file.fileName, file.mimeType || 'application/pdf');
    } catch {
      Alert.alert(t('documents.openFailed'), file.fileName);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <View style={[styles.headIcon, { backgroundColor: colors.primaryMuted }]}>
          <Ionicons name="attach" size={17} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{t('documents.files')}</Text>
      </View>
      {attachments.map((file) => (
        <Pressable
          key={file.id}
          accessibilityRole="button"
          accessibilityLabel={file.fileName}
          onPress={() => void open(file)}
          style={({ pressed }) => [
            styles.row,
            { borderColor: colors.border, opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <View style={[styles.fileIcon, { backgroundColor: `${colors.danger}14` }]}>
            <Ionicons
              name={isPdfFile(file.fileName) ? 'document-text' : 'document-attach'}
              size={20}
              color={isPdfFile(file.fileName) ? colors.danger : colors.primary}
            />
          </View>
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {file.fileName}
            </Text>
            <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
              {[isPdfFile(file.fileName) ? 'PDF' : file.mimeType, formatSize(file.size)].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View style={[styles.openChip, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="eye-outline" size={15} color={colors.primary} />
            <Text style={[styles.openText, { color: colors.primary }]}>{t('common.open')}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** A document's attached PDFs and other non-image files. */
export function AttachmentFiles({ documentId }: { documentId: string }) {
  const { data: files } = useDocumentFiles(documentId);
  return <AttachmentList files={files ?? []} />;
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  fileIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 13.5, fontWeight: '700' },
  meta: { fontSize: 11.5 },
  openChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
  },
  openText: { fontSize: 12, fontWeight: '700' },
});
