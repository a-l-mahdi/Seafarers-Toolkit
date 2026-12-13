/**
 * Desktop Profile / Career screen.
 *
 * Same data, same actions and same charts as the Android screen, laid out for a
 * landscape desktop window: a fixed profile column (photo, ranks, sea-time
 * history) and a wide analysis column (promotion progress, charts, trip detail).
 */
import { useMemo, useState } from 'react';
import { Alert, I18nManager, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { DEFAULT_AVATAR } from '@/constants/default-avatar';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, FieldRow, ProgressBar } from '@/components/ui/primitives';
import {
  useProfile,
  useRanks,
  useSeaTimeSummary,
  useContracts,
  useLeaveSettings,
  useSaveProfile,
} from '@/hooks/queries';
import { TripDetail, TripNavigator } from '@/components/trip-detail';
import { RankBadge } from '@/components/epaulette';
import { capturePhoto, pickPhoto } from '@/services/image-capture';
import { importUriFile, removeImportedFile } from '@/services/file-storage';
import {
  careerProgress,
  estimatedQualificationDate,
  isTopRank,
  promotionDaysFromMonths,
  resolveNextRankId,
} from '@/domain/career';
import { contractPhase } from '@/domain/contract';
import { useTheme } from '@/hooks/use-theme';
import { useFormattedDate } from '@/hooks/use-date-format';
import { Radius, Spacing } from '@/constants/theme';
import type { LeaveSettings, Profile } from '@/types/domain';
import { LineChart } from '@/components/line-chart';
import { buildCareerTimeline, toMonths } from '@/domain/career-timeline';
import { useTabScrollReset, withTabStrip } from '@/components/tab-strip';

const AVATAR = 104;

function ProfileScreen() {
  const { t } = useTranslation();
  const colors = useTheme();
  const scrollRef = useTabScrollReset<ScrollView>();
  const formatDate = useFormattedDate();
  const { width } = useWindowDimensions();
  // Small laptops and narrow windows: stack the two columns instead of
  // squeezing the charts into a few hundred pixels.
  const stacked = width < 980;

  const { data: profile } = useProfile();
  const { data: ranks } = useRanks();
  const { data: seaTime } = useSeaTimeSummary();
  const { data: contracts } = useContracts();
  const { data: leaveSettings } = useLeaveSettings();

  const rankName = (id: string | null) => ranks?.find((r) => r.id === id)?.name ?? null;
  const currentRank = ranks?.find((r) => r.id === profile?.currentRankId) ?? null;
  const atTopRank = isTopRank(profile?.currentRankId ?? null, ranks ?? []);
  const nextId = resolveNextRankId(profile?.currentRankId ?? null, profile?.nextRankId ?? null, ranks ?? []);
  const requiredDays = promotionDaysFromMonths(currentRank?.promotionMonths ?? null);
  const currentRankSeaTime =
    seaTime?.byRank.find((r) => r.rankId && r.rankId === profile?.currentRankId)?.days ?? 0;
  const progress = careerProgress(currentRankSeaTime, requiredDays);

  const activeContract =
    contracts?.find((c) => contractPhase(c) === 'active') ??
    [...(contracts ?? [])].reverse().find((c) => contractPhase(c) === 'upcoming') ??
    null;
  const estimated = estimatedQualificationDate(
    progress.remaining,
    activeContract?.joinDate ?? null,
    activeContract?.expectedSignOff ?? null,
  );

  const timeline = useMemo(() => buildCareerTimeline(contracts ?? []), [contracts]);
  const [chartRankId, setChartRankId] = useState<string | null>(null);
  const chartStage = timeline.find((s) => s.rankId === chartRankId) ?? null;
  const [tripId, setTripId] = useState<string | null>(null);
  const tripIndex = chartStage ? chartStage.trips.findIndex((trip) => trip.contractId === tripId) : -1;
  const selectedTrip = chartStage && tripIndex >= 0 ? chartStage.trips[tripIndex] : null;
  const selectedTripContract = selectedTrip
    ? (contracts ?? []).find((c) => c.id === selectedTrip.contractId) ?? null
    : null;

  return (
    <Animated.ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      style={{ backgroundColor: colors.background }}
    >
      <View style={[styles.page, stacked && styles.pageStacked]}>
        <View style={[styles.left, stacked && styles.leftStacked]}>
          <ProfileCard profile={profile ?? null} rankName={currentRank?.name ?? null} />

          <Card>
            {atTopRank ? (
              <View style={styles.rankTop}>
                <RankBadge insignia={currentRank?.insignia ?? null} size={64} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={2}>
                    {currentRank?.name ?? t('common.notSet')}
                  </Text>
                  <View style={styles.inline}>
                    <Ionicons name="trophy" size={15} color={colors.success} />
                    <Text style={{ color: colors.success, fontWeight: '600' }}>{t('career.topRank')}</Text>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.rankPath}>
                <View style={styles.rankStep}>
                  <RankBadge insignia={currentRank?.insignia ?? null} size={64} />
                  <Text style={[styles.caption, { color: colors.textMuted }]}>{t('career.currentRank')}</Text>
                  <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={2}>
                    {currentRank?.name ?? t('common.notSet')}
                  </Text>
                </View>
                <View style={[styles.rankArrow, { backgroundColor: colors.primaryMuted }]}>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={colors.primary}
                    style={{ transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }}
                  />
                </View>
                <View style={styles.rankStep}>
                  <RankBadge insignia={ranks?.find((r) => r.id === nextId)?.insignia ?? null} size={64} />
                  <Text style={[styles.caption, { color: colors.textMuted }]}>{t('career.nextRank')}</Text>
                  <Text style={[styles.rankName, { color: colors.text }]} numberOfLines={2}>
                    {rankName(nextId) ?? t('common.notSet')}
                  </Text>
                </View>
              </View>
            )}
          </Card>

          <Card>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('career.history')}</Text>
            {(seaTime?.byRank.length ?? 0) === 0 ? (
              <EmptyState title={t('seaTime.noRecords')} />
            ) : (
              seaTime!.byRank.map((row) => (
                <FieldRow
                  key={row.rankId ?? 'none'}
                  label={row.rankName}
                  value={`${row.days} ${t('common.days')}${row.hours ? ` ${row.hours}h` : ''}`}
                />
              ))
            )}
          </Card>
        </View>

        <View style={styles.right}>
          {!atTopRank ? (
            <Card>
              <View style={styles.cardHead}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('career.progress')}</Text>
                <View style={[styles.percentPill, { backgroundColor: colors.primaryMuted }]}>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>
                    {Math.round(progress.progress * 100)}%
                  </Text>
                </View>
              </View>
              <View style={styles.figures}>
                <FieldRow label={t('career.requiredSeaTime')} value={`${requiredDays} ${t('common.days')}`} />
                <FieldRow label={t('career.completed')} value={`${currentRankSeaTime} ${t('common.days')}`} />
                <FieldRow label={t('career.remaining')} value={`${progress.remaining} ${t('common.days')}`} />
              </View>
              <ProgressBar progress={progress.progress} tone={progress.complete ? 'success' : 'primary'} />
              {progress.complete ? (
                <Text style={{ color: colors.success, fontWeight: '600' }}>{t('career.complete')}</Text>
              ) : (
                <FieldRow
                  label={t('career.estimatedDate')}
                  value={estimated ? formatDate(estimated) : t('career.notPredictable')}
                />
              )}
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: Spacing.sm }}>
                {t('career.requirementInRanks')}
              </Text>
            </Card>
          ) : null}

          {timeline.length > 0 ? (
            <Card>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('profile.seaTimeChart')}</Text>
              <LineChart
                unit={t('common.month')}
                labels="selected"
                selectedKey={chartRankId}
                onSelect={(key) => {
                  setChartRankId((prev) => (prev === key ? null : key));
                  setTripId(null);
                }}
                points={timeline.map((s) => ({
                  key: s.rankId,
                  value: toMonths(s.cumulativeDays),
                  above: rankName(s.rankId) ?? '—',
                  below: `${toMonths(s.days)} ${t('common.month')}`,
                }))}
              />
            </Card>
          ) : null}

          {chartStage ? (
            <Animated.View key={chartStage.rankId} entering={FadeInDown.duration(260)} exiting={FadeOut.duration(150)}>
              <Card>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  {t('profile.rankTrips', { rank: rankName(chartStage.rankId) ?? '—' })}
                </Text>
                <LineChart
                  unit={t('common.days')}
                  color={colors.success}
                  focusSelected
                  selectedKey={tripId}
                  onSelect={(key) => setTripId((prev) => (prev === key ? null : key))}
                  points={chartStage.trips.map((trip) => ({
                    key: trip.contractId,
                    value: trip.days,
                    above: `${trip.days} ${t('common.days')}`,
                    below: trip.vesselName ?? '—',
                  }))}
                />
                {selectedTrip && chartStage.trips.length > 1 ? (
                  <Animated.View key="trip-nav" entering={FadeInDown.duration(240)}>
                    <TripNavigator
                      index={tripIndex}
                      total={chartStage.trips.length}
                      onChange={(i) => setTripId(chartStage.trips[i]?.contractId ?? null)}
                    />
                  </Animated.View>
                ) : null}
                {selectedTrip && selectedTripContract ? (
                  <Animated.View key={selectedTrip.contractId} entering={FadeInDown.duration(240)}>
                    <TripDetail
                      contract={selectedTripContract}
                      days={selectedTrip.days}
                      leaveSettings={leaveSettings ?? DEFAULT_LEAVE}
                    />
                  </Animated.View>
                ) : null}
              </Card>
            </Animated.View>
          ) : null}
        </View>
      </View>
    </Animated.ScrollView>
  );
}

const DEFAULT_LEAVE: LeaveSettings = {
  mode: 'ratio',
  onboardDays: 120,
  leaveDays: 60,
  manualLeaveStartDate: null,
  manualLeaveEndDate: null,
};

const EMPTY_PROFILE: Profile = {
  id: '',
  firstName: '',
  lastName: '',
  dateOfBirth: null,
  nationality: null,
  email: null,
  phone: null,
  seamanBookNumber: null,
  passportNumber: null,
  address: null,
  city: null,
  state: null,
  country: null,
  zipCode: null,
  landline: null,
  department: null,
  currentRankId: null,
  nextRankId: null,
  photoPath: null,
  updatedAt: '',
};

/** Identity card: photo, name, rank and the two profile actions. */
function ProfileCard({ profile, rankName }: { profile: Profile | null; rankName: string | null }) {
  const { t } = useTranslation();
  const colors = useTheme();
  const router = useRouter();
  const save = useSaveProfile();

  const fullName = [profile?.firstName, profile?.lastName].filter((p) => p && p.trim()).join(' ');
  const photoPath = profile?.photoPath ?? null;

  const savePhoto = (next: string | null) => {
    const { id: _id, updatedAt: _updatedAt, ...rest } = profile ?? EMPTY_PROFILE;
    save.mutate({ ...rest, photoPath: next });
  };

  const setPhoto = async (source: 'camera' | 'gallery') => {
    const uri = source === 'camera' ? await capturePhoto() : await pickPhoto();
    if (!uri) return;
    const localPath = await importUriFile('profile', uri, `photo_${Date.now()}.jpg`);
    if (photoPath && photoPath !== localPath) void removeImportedFile(photoPath);
    savePhoto(localPath);
  };

  const removePhoto = () => {
    if (photoPath) void removeImportedFile(photoPath);
    savePhoto(null);
  };

  const choosePhotoSource = () => {
    Alert.alert(
      t('profile.setPhoto'),
      undefined,
      [
        photoPath
          ? { text: t('profile.photoRemove'), style: 'destructive', onPress: removePhoto }
          : { text: t('common.cancel'), style: 'cancel' },
        { text: t('profile.photoCamera'), onPress: () => void setPhoto('camera') },
        { text: t('profile.photoGallery'), onPress: () => void setPhoto('gallery') },
      ],
      { cancelable: true },
    );
  };

  return (
    <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable onPress={choosePhotoSource} style={styles.avatarWrap}>
        <Image
          source={photoPath ? { uri: photoPath } : DEFAULT_AVATAR}
          style={styles.avatar}
          contentFit="cover"
        />
        <View style={[styles.avatarBadge, { backgroundColor: colors.primary }]}>
          <Ionicons name="camera" size={13} color="#FFFFFF" />
        </View>
      </Pressable>
      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
        {fullName || t('common.notSet')}
      </Text>
      <Text style={[styles.rankUnderName, { color: colors.textMuted }]} numberOfLines={1}>
        {rankName ?? t('common.notSet')}
      </Text>

      <View style={styles.profileActions}>
        <Pressable
          onPress={choosePhotoSource}
          accessibilityRole="button"
          accessibilityLabel={t('profile.setPhoto')}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.primaryMuted, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Ionicons name="camera-outline" size={17} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.primary }]} numberOfLines={1}>
            {t('profile.setPhoto')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/profile-form')}
          accessibilityRole="button"
          accessibilityLabel={t('profile.edit')}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Ionicons name="pencil" size={16} color={colors.text} />
          <Text style={[styles.actionText, { color: colors.text }]} numberOfLines={1}>
            {t('profile.edit')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 32 },
  page: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  pageStacked: { flexDirection: 'column' },
  left: { width: 380, gap: Spacing.md },
  leftStacked: { width: '100%' },
  right: { flex: 1, gap: Spacing.md, minWidth: 0 },
  profileCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 2,
  },
  avatarWrap: { marginBottom: Spacing.md },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    insetInlineEnd: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  name: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  rankUnderName: { fontSize: 13.5, fontWeight: '600', marginBottom: Spacing.md },
  profileActions: { flexDirection: 'row', gap: Spacing.sm, alignSelf: 'stretch' },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 40,
    borderRadius: 11,
  },
  actionText: { fontSize: 12.5, fontWeight: '700' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  percentPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: Radius.full },
  figures: { marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rankPath: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rankStep: { flex: 1, alignItems: 'center', gap: 4 },
  rankArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  caption: { fontSize: 11.5, fontWeight: '600', marginTop: Spacing.sm },
  rankName: { fontSize: 14.5, fontWeight: '700', textAlign: 'center' },
  rankTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
});

export default withTabStrip(ProfileScreen, 3);
