import { View, Text, StyleSheet, Image, TouchableOpacity, Modal, TextInput, Pressable, Alert, ActivityIndicator, ScrollView } from 'react-native'
import React, { useState, useEffect, useCallback } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import { MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { getMe, getSessions, getSession, updateProfile, Session, SessionAnalysis } from '@/services/api';
import { CartesianChart, Line } from 'victory-native';

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(ts: string): string {
    return new Date(ts).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatTime(ts: string): string {
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function exerciseLabel(session: Session): string {
    const ex = (session.barbell_motion as any)?.exercise;
    if (typeof ex === 'string' && ex.length > 0) {
        return ex.charAt(0).toUpperCase() + ex.slice(1).replace(/-/g, ' ');
    }
    return 'Workout Session';
}

// ── Session Detail Modal ──────────────────────────────────────────────────────

function SessionDetailModal({ session, onClose }: { session: Session | null; onClose: () => void }) {
    const [analysis, setAnalysis] = useState<SessionAnalysis | null>(null);
    const [analysisLoading, setAnalysisLoading] = useState(false);

    useEffect(() => {
        if (!session) { setAnalysis(null); return; }
        setAnalysisLoading(true);
        getSession(session.id)
            .then(s => setAnalysis(s.analysis_results ?? null))
            .catch(() => setAnalysis(null))
            .finally(() => setAnalysisLoading(false));
    }, [session?.id]);

    if (!session) return null;

    // EMG — new format: { ch1: number[], ch2: number[], ... }
    // Only keep channels that have at least one non-zero sample
    const emgRaw = session.emg_signals as any;
    type EMGChannel = { label: string; data: { i: number; emg: number }[] };
    const emgChannels: EMGChannel[] = [];

    if (emgRaw && typeof emgRaw === 'object' && !Array.isArray(emgRaw)) {
        const channelKeys = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6'];
        const hasNewFormat = channelKeys.some(k => Array.isArray(emgRaw[k]));

        if (hasNewFormat) {
            channelKeys.forEach((key, idx) => {
                const samples: number[] = Array.isArray(emgRaw[key]) ? emgRaw[key] : [];
                if (samples.some(v => v !== 0)) {
                    emgChannels.push({
                        label: `CH ${idx + 1}`,
                        data: samples.slice(0, 200).map((emg, i) => ({ i, emg })),
                    });
                }
            });
        } else {
            // legacy fallback: first key that isn't a timestamp
            const signalKey = Object.keys(emgRaw).find(k => !k.toLowerCase().includes('time'));
            if (signalKey) {
                const samples: number[] = Array.isArray(emgRaw[signalKey]) ? emgRaw[signalKey] : [];
                if (samples.some(v => v !== 0)) {
                    emgChannels.push({ label: 'EMG', data: samples.slice(0, 200).map((emg, i) => ({ i, emg })) });
                }
            }
        }
    } else if (Array.isArray(emgRaw) && emgRaw.some((v: number) => v !== 0)) {
        emgChannels.push({ label: 'EMG', data: emgRaw.slice(0, 200).map((emg: number, i: number) => ({ i, emg })) });
    }

    const emgData = emgChannels[0]?.data ?? []; // kept for hasEMG check

    // Barbell — new format: { exercise, cap1: { verticalAcc, barTilt, ... }, cap2: { ... } }
    const bm = (session.barbell_motion ?? {}) as Record<string, unknown>;
    const cap1 = bm['cap1'] as Record<string, unknown> | undefined;

    // Primary IMU signal: cap1 vertical acceleration (bar up/down movement)
    const accRaw = Array.isArray(cap1?.['verticalAcc'])
        ? cap1!['verticalAcc'] as number[]
        : (Array.isArray(bm['accelerometer']) ? bm['accelerometer'] as number[] : []); // legacy
    // Secondary: bar tilt
    const gyrRaw = Array.isArray(cap1?.['barTilt'])
        ? cap1!['barTilt'] as number[]
        : (Array.isArray(bm['gyroscope']) ? bm['gyroscope'] as number[] : []); // legacy

    const accData = accRaw.slice(0, 200).map((acc, i) => ({ i, acc }));
    const gyrData = gyrRaw.slice(0, 200).map((gyr, i) => ({ i, gyr }));

    const hasEMG = emgData.length > 0;
    const hasIMU = accData.length > 0 || gyrData.length > 0;
    const hasScalars = Object.keys(bm).length > 0 && !hasIMU && !hasEMG;

    return (
        <Modal
            visible={!!session}
            animationType="slide"
            presentationStyle="formSheet"
            allowSwipeDismissal={true}
            onRequestClose={onClose}
        >
            <View style={detail.sheet}>
                <ScrollView contentContainerStyle={detail.scroll} showsVerticalScrollIndicator={false}>
                    <View style={detail.handle} />

                    <Text style={detail.title}>{exerciseLabel(session)}</Text>
                    <Text style={detail.subtitle}>{formatDate(session.timestamp)}  ·  {formatTime(session.timestamp)}</Text>

                    <View style={detail.badgeRow}>
                        {hasEMG && <View style={detail.badge}><Text style={detail.badgeText}>WPU</Text></View>}
                        {hasIMU && <View style={detail.badge}><Text style={detail.badgeText}>BSU</Text></View>}
                    </View>

                    {/* WPU — EMG (one card per active channel) */}
                    {emgChannels.map(ch => (
                        <View key={ch.label} style={detail.card}>
                            <Text style={detail.cardLabel}>WPU — MUSCLE ACTIVITY  ·  {ch.label}</Text>
                            <View style={detail.chartWrap}>
                                <CartesianChart data={ch.data} xKey="i" yKeys={["emg"]}>
                                    {({ points }) => (
                                        <Line points={points.emg} color="#0A6BCC" strokeWidth={2} />
                                    )}
                                </CartesianChart>
                            </View>
                            <Text style={detail.cardSub}>{ch.data.length} samples</Text>
                        </View>
                    ))}

                    {/* BSU — Accelerometer */}
                    {accData.length > 0 && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>BSU — VERTICAL ACCELERATION (m/s²)</Text>
                            <View style={detail.chartWrap}>
                                <CartesianChart data={accData} xKey="i" yKeys={["acc"]}>
                                    {({ points }) => (
                                        <Line points={points.acc} color="#0A6BCC" strokeWidth={2} />
                                    )}
                                </CartesianChart>
                            </View>
                            <Text style={detail.cardSub}>{accData.length} samples</Text>
                        </View>
                    )}

                    {/* BSU — Gyroscope */}
                    {gyrData.length > 0 && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>BSU — BAR TILT (rad)</Text>
                            <View style={detail.chartWrap}>
                                <CartesianChart data={gyrData} xKey="i" yKeys={["gyr"]}>
                                    {({ points }) => (
                                        <Line points={points.gyr} color="#22C55E" strokeWidth={2} />
                                    )}
                                </CartesianChart>
                            </View>
                            <Text style={detail.cardSub}>{gyrData.length} samples</Text>
                        </View>
                    )}

                    {/* BSU — scalar fallback */}
                    {hasScalars && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>BSU — BARBELL MOTION</Text>
                            {Object.entries(bm)
                                .filter(([, v]) => typeof v === 'number' || typeof v === 'string')
                                .map(([k, v]) => (
                                    <View key={k} style={detail.kvRow}>
                                        <Text style={detail.kvKey}>{k}</Text>
                                        <Text style={detail.kvVal}>{String(v)}</Text>
                                    </View>
                                ))}
                        </View>
                    )}

                    {!hasEMG && !hasIMU && (
                        <Text style={detail.empty}>No sensor data recorded for this session.</Text>
                    )}

                    {/* Backend analysis charts */}
                    {analysisLoading && (
                        <ActivityIndicator size="small" color="#8AA6B5" style={{ marginVertical: 16 }} />
                    )}
                    {!analysisLoading && analysis?.chart_emg_b64 && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>EMG SIGNAL</Text>
                            <Image
                                source={{ uri: `data:image/png;base64,${analysis.chart_emg_b64}` }}
                                style={detail.analysisChart}
                                resizeMode="contain"
                            />
                        </View>
                    )}
                    {!analysisLoading && analysis?.chart_rms_b64 && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>EMG RMS</Text>
                            <Image
                                source={{ uri: `data:image/png;base64,${analysis.chart_rms_b64}` }}
                                style={detail.analysisChart}
                                resizeMode="contain"
                            />
                        </View>
                    )}
                    {!analysisLoading && analysis?.chart_variance_b64 && (
                        <View style={detail.card}>
                            <Text style={detail.cardLabel}>EMG VARIANCE</Text>
                            <Image
                                source={{ uri: `data:image/png;base64,${analysis.chart_variance_b64}` }}
                                style={detail.analysisChart}
                                resizeMode="contain"
                            />
                        </View>
                    )}

                    <Pressable style={detail.closeBtn} onPress={onClose}>
                        <Text style={detail.closeBtnText}>Done</Text>
                    </Pressable>
                </ScrollView>
            </View>
        </Modal>
    );
}

// ── Session card ─────────────────────────────────────────────────────────────

function SessionCard({ session, index, total, onPress }: {
    session: Session;
    index: number;
    total: number;
    onPress: () => void;
}) {
    const hasEMG = session.emg_signals && Object.keys(session.emg_signals).length > 0;
    const hasIMU = session.barbell_motion && Object.keys(session.barbell_motion).length > 0;
    const isLast = index === total - 1;

    return (
        <TouchableOpacity
            style={[styles.sessionCard, isLast && styles.sessionCardLast]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            {/* Icon */}
            <View style={styles.sessionIconWrap}>
                <MaterialCommunityIcons name="weight-lifter" size={28} color="#8AA6B5" />
            </View>

            {/* Info */}
            <View style={styles.sessionInfo}>
                <Text style={styles.sessionExercise}>{exerciseLabel(session)}</Text>
                <Text style={styles.sessionDate}>{formatDate(session.timestamp)}  ·  {formatTime(session.timestamp)}</Text>
                <View style={styles.badgeRow}>
                    {hasEMG && <View style={styles.badge}><Text style={styles.badgeText}>WPU</Text></View>}
                    {hasIMU && <View style={styles.badge}><Text style={styles.badgeText}>BSU</Text></View>}
                </View>
            </View>

            {/* Chevron */}
            <FontAwesome name="angle-right" size={18} color="#8AA6B5" style={styles.chevron} />
        </TouchableOpacity>
    );
}

// ── Index ─────────────────────────────────────────────────────────────────────

const Index = () => {
    const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
    const [displayName, setDisplayName]         = useState('');
    const [showProfile, setShowProfile]         = useState(false);
    const [sessions, setSessions]               = useState<Session[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(true);
    const [selectedSession, setSelectedSession] = useState<Session | null>(null);

    // Modal edit state
    const [editName, setEditName]         = useState('');
    const [editImageUri, setEditImageUri] = useState<string | null>(null);
    const [saving, setSaving]             = useState(false);

    useEffect(() => {
        getMe().then(user => {
            setDisplayName(user.name ?? user.username);
            setProfileImageUrl(user.profile_image_url ?? null);
        }).catch(err => console.log('Failed to load user:', err));
    }, []);

    useFocusEffect(useCallback(() => {
        setSessionsLoading(true);
        getSessions()
            .then(s => setSessions([...s].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())))
            .catch(err => console.log('Failed to load sessions:', err))
            .finally(() => setSessionsLoading(false));
    }, []));

    const openModal = () => {
        setEditName(displayName);
        setEditImageUri(profileImageUrl);
        setShowProfile(true);
    };

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission needed', 'Allow photo library access in Settings to change your profile picture.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.4,
            base64: true,
        });
        if (!result.canceled && result.assets.length > 0) {
            const asset = result.assets[0];
            setEditImageUri(`data:image/jpeg;base64,${asset.base64}`);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const updates: Parameters<typeof updateProfile>[0] = {};
            const trimmedName = editName.trim();
            if (trimmedName && trimmedName !== displayName) updates.name = trimmedName;
            if (editImageUri !== profileImageUrl)           updates.profile_image_url = editImageUri ?? undefined;
            if (Object.keys(updates).length > 0) {
                await updateProfile(updates);
                if (updates.name !== undefined)              setDisplayName(updates.name);
                if (updates.profile_image_url !== undefined) setProfileImageUrl(updates.profile_image_url ?? null);
            }
            setShowProfile(false);
        } catch (err) {
            console.log('Save error:', err);
            Alert.alert('Save Failed', String((err as any)?.message ?? err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <View className="flex-1">
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={openModal}>
                    <View style={styles.profileRow}>
                        {profileImageUrl ? (
                            <Image source={{ uri: profileImageUrl }} style={styles.avatar} />
                        ) : (
                            <View style={styles.avatarPlaceholder}>
                                <MaterialCommunityIcons name="account" size={28} color="#8AA6B5" />
                            </View>
                        )}
                        <Text style={styles.name}>{displayName}</Text>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Sessions list */}
            <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
            >
                <Text style={styles.sectionHeader}>MY SESSIONS</Text>

                <View style={styles.sessionList}>
                    {sessionsLoading ? (
                        <ActivityIndicator size="small" color="#8AA6B5" style={{ marginVertical: 30 }} />
                    ) : sessions.length === 0 ? (
                        <Text style={styles.emptyText}>No sessions recorded yet.{'\n'}Start a lift to see your history here.</Text>
                    ) : (
                        sessions.map((s, i) => (
                            <SessionCard
                                key={s.id}
                                session={s}
                                index={i}
                                total={sessions.length}
                                onPress={() => setSelectedSession(s)}
                            />
                        ))
                    )}
                </View>
            </ScrollView>

            {/* Session Detail Modal */}
            <SessionDetailModal
                session={selectedSession}
                onClose={() => setSelectedSession(null)}
            />

            {/* Profile Edit Sheet */}
            <Modal
                visible={showProfile}
                animationType="slide"
                presentationStyle="formSheet"
                allowSwipeDismissal={true}
                onRequestClose={() => setShowProfile(false)}
            >
                <View style={styles.sheet}>
                    <ScrollView
                        contentContainerStyle={styles.sheetScroll}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.handle} />
                        <Text style={styles.sheetTitle}>Edit Profile</Text>

                        <TouchableOpacity style={styles.avatarEditWrapper} onPress={pickImage} activeOpacity={0.8}>
                            {editImageUri ? (
                                <Image source={{ uri: editImageUri }} style={styles.sheetAvatar} />
                            ) : (
                                <View style={[styles.sheetAvatar, styles.sheetAvatarPlaceholder]}>
                                    <MaterialCommunityIcons name="account" size={52} color="#8AA6B5" />
                                </View>
                            )}
                            <View style={styles.cameraBadge}>
                                <MaterialCommunityIcons name="camera" size={16} color="#F8FCFF" />
                            </View>
                        </TouchableOpacity>

                        <Text style={styles.avatarHint}>Tap to change photo</Text>

                        <View style={styles.fieldCard}>
                            <Text style={styles.fieldLabel}>PREFERRED NAME</Text>
                            <TextInput
                                style={styles.fieldInput}
                                value={editName}
                                onChangeText={setEditName}
                                placeholder="Your name"
                                placeholderTextColor="#aaa"
                                autoCapitalize="words"
                            />
                        </View>

                        <Pressable
                            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                            onPress={handleSave}
                            disabled={saving}
                        >
                            {saving
                                ? <ActivityIndicator size="small" color="#F8FCFF" />
                                : <Text style={styles.saveText}>Save</Text>
                            }
                        </Pressable>
                    </ScrollView>
                </View>
            </Modal>
        </View>
    );
};
export default Index;

const styles = StyleSheet.create({
    header: {
        flexDirection: 'column',
        justifyContent: 'flex-end',
        width: '100%',
        height: "13%",
        backgroundColor: '#DFE9EF',
    },
    profileRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        marginLeft: 20,
    },
    avatar: { width: 40, height: 40, borderRadius: 20 },
    avatarPlaceholder: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
    },
    name: {
        marginLeft: 10, fontSize: 17, fontWeight: 'bold',
        fontFamily: 'Avenir', color: "#121F38",
    },

    // Sessions
    scroll: { flex: 1, backgroundColor: '#f2f2f2' },
    sectionHeader: {
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        fontSize: 15,
        marginLeft: 25,
        marginTop: 25,
        marginBottom: 8,
    },
    sessionList: {
        backgroundColor: '#FFFFFF',
        borderColor: '#8AA6B5',
    },
    sessionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        width: '100%',
        minHeight: 70,
        borderBottomWidth: 0.25,
        borderColor: '#8AA6B5',
        paddingVertical: 10,
        borderTopWidth: 0,
    },
    sessionCardLast: {
        borderBottomWidth: 0,
    },
    sessionIconWrap: {
        width: 60,
        alignItems: 'center',
    },
    sessionInfo: {
        flex: 1,
        paddingRight: 8,
    },
    sessionExercise: {
        fontFamily: 'Avenir',
        fontSize: 15,
        fontWeight: 'bold',
        color: '#121F38',
    },
    sessionDate: {
        fontFamily: 'Avenir',
        fontSize: 12,
        color: '#8AA6B5',
        marginTop: 2,
    },
    badgeRow: {
        flexDirection: 'row',
        gap: 6,
        marginTop: 5,
    },
    badge: {
        backgroundColor: '#DFE9EF',
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 2,
    },
    badgeText: {
        fontFamily: 'Avenir',
        fontSize: 10,
        fontWeight: '800',
        color: '#42566A',
        letterSpacing: 0.5,
    },
    chevron: {
        marginRight: 18,
    },
    emptyText: {
        fontFamily: 'Avenir',
        fontSize: 13,
        color: '#8AA6B5',
        textAlign: 'center',
        lineHeight: 20,
        paddingVertical: 40,
        paddingHorizontal: 40,
    },

    // Profile Sheet
    sheet: { flex: 1, backgroundColor: '#DFE9EF' },
    sheetScroll: { alignItems: 'center', paddingTop: 12, paddingBottom: 40 },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 20 },
    sheetTitle: { fontSize: 17, fontWeight: 'bold', fontFamily: 'Avenir', color: '#121F38', marginBottom: 24 },
    avatarEditWrapper: { position: 'relative', marginBottom: 8 },
    cameraBadge: {
        position: 'absolute', bottom: 2, right: 2, width: 30, height: 30,
        borderRadius: 15, backgroundColor: '#44586B', justifyContent: 'center',
        alignItems: 'center', borderWidth: 2, borderColor: '#DFE9EF',
    },
    avatarHint: { fontFamily: 'Avenir', fontSize: 12, color: '#8AA6B5', marginBottom: 24 },
    sheetAvatar: { width: 100, height: 100, borderRadius: 50 },
    sheetAvatarPlaceholder: { backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
    fieldCard: {
        width: '90%', backgroundColor: '#F8FCFF', borderRadius: 20,
        paddingHorizontal: 20, paddingVertical: 16, marginBottom: 14,
    },
    fieldLabel: {
        fontFamily: 'Avenir', fontSize: 11, fontWeight: '700',
        color: '#8AA6B5', letterSpacing: 0.5, marginBottom: 8,
    },
    fieldInput: {
        fontFamily: 'Avenir', fontSize: 16, color: '#121F38',
        borderBottomWidth: 0.5, borderColor: '#DFE9EF', paddingBottom: 6,
    },
    saveButton: {
        width: '90%', height: 52, borderRadius: 26,
        backgroundColor: '#44586B', justifyContent: 'center', alignItems: 'center', marginTop: 8,
    },
    saveButtonDisabled: { backgroundColor: '#8AA6B5' },
    saveText: { fontFamily: 'Avenir', fontSize: 16, fontWeight: '700', color: '#F8FCFF' },
});

// ── Session Detail Styles ─────────────────────────────────────────────────────

const detail = StyleSheet.create({
    sheet: { flex: 1, backgroundColor: '#DFE9EF' },
    scroll: { alignItems: 'center', paddingTop: 12, paddingBottom: 40 },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 20 },
    title: { fontSize: 20, fontWeight: 'bold', fontFamily: 'Avenir', color: '#121F38', marginBottom: 4 },
    subtitle: { fontSize: 13, fontFamily: 'Avenir', color: '#8AA6B5', marginBottom: 14 },
    badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
    badge: { backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4 },
    badgeText: { fontFamily: 'Avenir', fontSize: 11, fontWeight: '800', color: '#42566A', letterSpacing: 0.5 },
    card: {
        width: '90%', backgroundColor: '#F8FCFF', borderRadius: 20,
        paddingHorizontal: 18, paddingVertical: 16, marginBottom: 14,
    },
    cardLabel: {
        fontFamily: 'Avenir', fontSize: 11, fontWeight: '700',
        color: '#8AA6B5', letterSpacing: 0.5, marginBottom: 8,
    },
    cardSub: { fontFamily: 'Avenir', fontSize: 11, color: '#8AA6B5', marginTop: 6 },
    chartWrap: { height: 160 },
    analysisChart: { width: '100%', height: 300 },
    kvRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.25, borderColor: '#DFE9EF' },
    kvKey: { fontFamily: 'Avenir', fontSize: 13, color: '#42566A' },
    kvVal: { fontFamily: 'Avenir', fontSize: 13, color: '#121F38', fontWeight: '600' },
    empty: { fontFamily: 'Avenir', fontSize: 13, color: '#8AA6B5', textAlign: 'center', marginTop: 30 },
    closeBtn: {
        width: '90%', height: 52, borderRadius: 26,
        backgroundColor: '#44586B', justifyContent: 'center', alignItems: 'center', marginTop: 16,
    },
    closeBtnText: { fontFamily: 'Avenir', fontSize: 16, fontWeight: '700', color: '#F8FCFF' },
});
