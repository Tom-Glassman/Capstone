import { View, Text, StyleSheet, ScrollView, Image, LayoutRectangle, Pressable, Modal, ActivityIndicator } from 'react-native'
import React, { useRef, useState, useEffect, useCallback } from 'react'
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import { getSessions, getSession, Session, SessionAnalysis, ChannelAnalysis } from '@/services/api';

const ANALYSIS_CHANNELS = ['ch3', 'ch4'];

// ── Coaching content (placeholder) ───────────────────────────────────────────

type FocusArea = "Form" | "Muscle" | "Strength";

type CoachingTip = {
    heading: string;
    body: string;
};

type CoachingContent = Record<string, Record<FocusArea, { summary: string; tips: CoachingTip[] }>>;

const COACHING: CoachingContent = {
    bench: {
        Form: {
            summary: "A solid bench foundation protects your joints and transfers more force into the bar.",
            tips: [
                { heading: "Grip Width", body: "Place hands just outside shoulder width. Your forearms should be vertical when the bar touches your chest." },
                { heading: "Bar Path", body: "Lower the bar to your lower chest / upper abdomen in a slight arc, not straight down." },
                { heading: "Foot Position", body: "Keep feet flat on the floor and drive them into the ground throughout the lift." },
                { heading: "Arch & Retraction", body: "Retract your shoulder blades and maintain a natural arch. This shortens the range of motion and protects your shoulders." },
            ],
        },
        Muscle: {
            summary: "Maximize chest activation by focusing on the mind-muscle connection and controlling each rep.",
            tips: [
                { heading: "Mind-Muscle Connection", body: "Think about squeezing your chest together as you press, rather than just moving the bar up." },
                { heading: "Slow Eccentric", body: "Lower the bar over 2–3 seconds to increase time under tension and chest engagement." },
                { heading: "Full Range of Motion", body: "Allow a full stretch at the bottom without bouncing off your chest." },
                { heading: "Peak Contraction", body: "Pause briefly at the top and consciously squeeze your pecs before the next rep." },
            ],
        },
        Strength: {
            summary: "Building a stronger bench requires smart programming, not just more weight every session.",
            tips: [
                { heading: "Progressive Overload", body: "Add small increments (1–2.5 kg) each week rather than large jumps to stay consistent." },
                { heading: "Periodization", body: "Cycle between volume phases (higher reps) and intensity phases (lower reps, heavier weight)." },
                { heading: "Accessory Work", body: "Tricep dips, overhead press, and dumbbell flyes all contribute to bench strength." },
                { heading: "Rest Periods", body: "For strength work, rest 3–5 minutes between sets to allow full nervous system recovery." },
            ],
        },
    },
    curl: {
        Form: {
            summary: "Keeping strict form on the curl isolates the bicep and prevents elbow and shoulder strain.",
            tips: [
                { heading: "Elbow Position", body: "Keep elbows pinned at your sides throughout the lift. Flaring them out shifts stress to the front delts." },
                { heading: "No Swinging", body: "Avoid using momentum from your hips or back. If you swing, reduce the weight." },
                { heading: "Supination", body: "Actively rotate your wrists outward (supinate) as you curl to fully contract the bicep." },
                { heading: "Full ROM", body: "Start from a fully extended position and curl all the way until your forearms are past parallel." },
            ],
        },
        Muscle: {
            summary: "The bicep responds well to high volume, slow eccentrics, and a strong peak contraction.",
            tips: [
                { heading: "Peak Contraction", body: "At the top of each rep, hold for 1 second and squeeze hard before lowering." },
                { heading: "Slow Eccentric", body: "Lower the bar slowly over 3 seconds. The bicep works hard during the lowering phase." },
                { heading: "Vary Your Grip", body: "Use both wide and narrow grips across your training week to hit different parts of the bicep." },
                { heading: "Volume", body: "The bicep is a smaller muscle — it responds well to higher rep ranges (10–15+) and multiple sets." },
            ],
        },
        Strength: {
            summary: "Stronger curls carryover to pulling movements. Focus on load progression and frequency.",
            tips: [
                { heading: "Load Progression", body: "Track your weights and aim to increase by 1–2.5 kg every 1–2 weeks." },
                { heading: "Frequency", body: "Training biceps 2–3 times per week with moderate volume yields better strength gains than once a week." },
                { heading: "Cheat Curls (Controlled)", body: "Occasional controlled cheat curls allow you to overload the top portion of the lift." },
                { heading: "Compound Carry-over", body: "Rows and pull-ups heavily involve the bicep — include them to build overall pulling strength." },
            ],
        },
    },
    closeBench: {
        Form: {
            summary: "Close-grip bench shifts emphasis to the triceps. Small tweaks in technique make a big difference.",
            tips: [
                { heading: "Grip Width", body: "Place hands shoulder-width apart or slightly closer. Too narrow causes wrist strain." },
                { heading: "Elbow Tuck", body: "Keep elbows tucked at roughly 45° to your torso to protect your shoulders and engage the triceps." },
                { heading: "Wrist Alignment", body: "Keep wrists straight and directly over your elbows throughout the press." },
                { heading: "Bar Path", body: "Press the bar in a slight arc back towards your face rather than straight up." },
            ],
        },
        Muscle: {
            summary: "Maximizing tricep engagement requires deliberate lockout and controlled lowering.",
            tips: [
                { heading: "Lockout Focus", body: "Fully lock out at the top of every rep — this is where the tricep is fully contracted." },
                { heading: "Slow Descent", body: "Lower the bar slowly to the lower chest to keep tension on the triceps throughout." },
                { heading: "Squeeze at Top", body: "At lockout, squeeze your triceps hard for 1 second before starting the next rep." },
                { heading: "Mind-Muscle", body: "Focus on pushing through your palms and feeling the tricep do the work, not the chest." },
            ],
        },
        Strength: {
            summary: "A stronger close-grip bench directly improves your competition bench lockout.",
            tips: [
                { heading: "Lockout Strength", body: "Close-grip bench is one of the best exercises for improving the top half of your competition bench." },
                { heading: "Board Press Variation", body: "Pressing to a board (partial ROM) lets you overload the lockout portion specifically." },
                { heading: "Volume Strategy", body: "Run close-grip as a secondary bench movement after your main bench work, 3–4 sets of 6–10." },
                { heading: "Tricep Accessories", body: "Skull crushers and pushdowns paired with close-grip bench build the tricep from multiple angles." },
            ],
        },
    },
    closeCurl: {
        Form: {
            summary: "A narrow grip shifts focus to the long head of the bicep and the brachialis.",
            tips: [
                { heading: "Narrow Grip", body: "Place hands 6–8 inches apart. This emphasizes the outer (long) head of the bicep." },
                { heading: "Neutral Wrist", body: "Keep wrists neutral and avoid excessive bending to prevent strain." },
                { heading: "Controlled Movement", body: "Use a slow, controlled tempo — avoid swinging the weight to compensate for the narrower grip." },
                { heading: "Elbow Stability", body: "Keep elbows fixed at your sides just as you would with a standard curl." },
            ],
        },
        Muscle: {
            summary: "The close-grip curl targets the long head and brachialis, adding depth and peak to your arms.",
            tips: [
                { heading: "Long Head Emphasis", body: "The narrow grip places more stretch on the long head, increasing its contribution to the lift." },
                { heading: "Brachialis Activation", body: "The brachialis runs under the bicep — training it pushes the bicep up and adds arm thickness." },
                { heading: "High Reps", body: "Use moderate weight and higher reps (12–15) to really pump the targeted muscles." },
                { heading: "Superset Option", body: "Superset wide-grip and close-grip curls to hit both heads of the bicep in one sequence." },
            ],
        },
        Strength: {
            summary: "Build variety into your curl training to develop a more complete and stronger bicep.",
            tips: [
                { heading: "Alternating Grips", body: "Rotate between standard, close, and hammer curls week-to-week to prevent adaptation." },
                { heading: "Load Progression", body: "Track and progressively overload the close-grip curl just as you would any other lift." },
                { heading: "Incline Variation", body: "Performing close-grip curls on an incline bench increases the stretch and range of motion." },
                { heading: "Frequency", body: "Include close-grip curls 1–2 times per week as a complement to your main curl variation." },
            ],
        },
    },
    squat: {
        Form: {
            summary: "Squat technique varies by body proportions, but key principles apply to everyone.",
            tips: [
                { heading: "Stance Width", body: "Stand slightly wider than shoulder width with toes turned out 15–30°. Adjust to what feels natural for your hips." },
                { heading: "Bracing", body: "Take a deep breath into your belly, brace your core like you're about to take a punch, and hold throughout the descent." },
                { heading: "Depth", body: "Aim for at least parallel (hip crease below knee). Deeper is fine if your form holds." },
                { heading: "Bar Position", body: "High bar sits on the traps (more quad focus). Low bar sits on the rear delts (more posterior chain)." },
            ],
        },
        Muscle: {
            summary: "Small changes in technique can shift emphasis between your quads, glutes, and hamstrings.",
            tips: [
                { heading: "Quad Focus", body: "Use a narrower stance and high bar position. Let your knees travel forward over your toes." },
                { heading: "Glute Focus", body: "Widen your stance, use low bar, and focus on pushing your hips back on the descent." },
                { heading: "Drive Through Heels", body: "Push the floor away through your heels and mid-foot — this strongly activates the glutes and hamstrings." },
                { heading: "Pause Squats", body: "Pausing 1–2 seconds at the bottom eliminates the stretch reflex and forces your muscles to work harder." },
            ],
        },
        Strength: {
            summary: "Squat strength is built through smart programming, addressing sticking points, and supportive accessories.",
            tips: [
                { heading: "Sticking Points", body: "If you fail just above parallel, your quads or bracing may be limiting you. If you fail at lockout, focus on glutes and hips." },
                { heading: "Belt Use", body: "A belt allows you to brace harder and typically adds 5–10% to your squat. Learn to use it correctly." },
                { heading: "Periodization", body: "Cycle between high-volume phases and max-strength phases across a 4–8 week block." },
                { heading: "Accessory Movements", body: "Romanian deadlifts, leg press, and Bulgarian split squats all build squat-specific strength." },
            ],
        },
    },
};

// ── Types ─────────────────────────────────────────────────────────────────────

type ExID = typeof EX[number]["id"];

// ── Exercise list ─────────────────────────────────────────────────────────────

const EX = [
    { id: "bench",      name: "Bench Press",     icon: require("../../../assets/customIcons/bench.png") },
    { id: "curl",       name: "Barbell Curl",     icon: require("../../../assets/customIcons/curl.png") },
    { id: "closeBench", name: "Close-Grip Bench", icon: require("../../../assets/customIcons/closeBench.png") },
    { id: "closeCurl",  name: "Close-Grip Curl",  icon: require("../../../assets/customIcons/curl.png") },
    { id: "squat",      name: "Squat",            icon: require("../../../assets/customIcons/squat.png") },
] as const;

const FOCUS_AREAS: FocusArea[] = ["Form", "Muscle", "Strength"];

// ── BounceButton ──────────────────────────────────────────────────────────────

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function BounceButton({ children, onPress }: { children: any; onPress: () => void }) {
    const scale = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
    return (
        <AnimatedPressable
            style={animatedStyle}
            onPressIn={() => { scale.value = withSpring(0.93); }}
            onPressOut={() => { scale.value = withSpring(1); }}
            onPress={onPress}
        >
            {children}
        </AnimatedPressable>
    );
}

// ── Focus Area Modal ──────────────────────────────────────────────────────────

function FocusAreaModal({
    exerciseId,
    focusArea,
    exerciseName,
    latestSessionId,
    sessionDate,
    onClose,
}: {
    exerciseId: ExID | null;
    focusArea: FocusArea | null;
    exerciseName: string;
    latestSessionId: number | null;
    sessionDate: string | null;
    onClose: () => void;
}) {
    const content = exerciseId && focusArea ? COACHING[exerciseId]?.[focusArea] : null;

    return (
        <Modal
            visible={!!content}
            animationType="slide"
            presentationStyle="formSheet"
            allowSwipeDismissal
            onRequestClose={onClose}
        >
            <View style={modal.sheet}>
                <ScrollView contentContainerStyle={modal.scroll} showsVerticalScrollIndicator={false}>
                    <View style={modal.handle} />

                    <Text style={modal.overline}>{exerciseName.toUpperCase()}</Text>
                    <Text style={modal.title}>{focusArea}</Text>
                    {content && <Text style={modal.summary}>{content.summary}</Text>}

                    {content?.tips.map((tip, i) => (
                        <View key={i} style={modal.tipCard}>
                            <View style={modal.tipIndex}>
                                <Text style={modal.tipIndexText}>{i + 1}</Text>
                            </View>
                            <View style={modal.tipBody}>
                                <Text style={modal.tipHeading}>{tip.heading}</Text>
                                <Text style={modal.tipText}>{tip.body}</Text>
                            </View>
                        </View>
                    ))}

                    {exerciseId === 'bench' && (
                        <View style={{ width: '100%' }}>
                            <EMGAnalysisSection
                                exerciseId={exerciseId}
                                latestSessionId={latestSessionId}
                                sessionDate={sessionDate}
                            />
                        </View>
                    )}

                    <Pressable style={modal.closeBtn} onPress={onClose}>
                        <Text style={modal.closeBtnText}>Got it</Text>
                    </Pressable>
                </ScrollView>
            </View>
        </Modal>
    );
}

// ── EMG Analysis Section ──────────────────────────────────────────────────────

function EMGAnalysisSection({ exerciseId, latestSessionId, sessionDate }: {
    exerciseId: ExID;
    latestSessionId: number | null;
    sessionDate: string | null;
}) {
    const [analysis, setAnalysis] = useState<SessionAnalysis | null>(null);
    const [loading, setLoading]   = useState(false);

    useEffect(() => {
        if (!latestSessionId) { setAnalysis(null); return; }
        setLoading(true);
        getSession(latestSessionId)
            .then(s => setAnalysis(s.analysis_results ?? null))
            .catch(() => setAnalysis(null))
            .finally(() => setLoading(false));
    }, [latestSessionId]);

    if (!latestSessionId) return (
        <View style={analysis_styles.emptyCard}>
            <Text style={analysis_styles.emptyText}>
                No sessions recorded for this exercise yet.{'\n'}Record a lift to see your EMG analysis here.
            </Text>
        </View>
    );

    const dateLabel = sessionDate
        ? new Date(sessionDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        : '';

    return (
        <View style={analysis_styles.section}>
            <Text style={analysis_styles.sectionTitle}>EMG ANALYSIS</Text>
            {dateLabel ? <Text style={analysis_styles.sectionDate}>Most recent session  ·  {dateLabel}</Text> : null}

            {loading && (
                <ActivityIndicator size="small" color="#8AA6B5" style={{ marginVertical: 20 }} />
            )}

            {!loading && !analysis && (
                <View style={analysis_styles.emptyCard}>
                    <Text style={analysis_styles.emptyText}>Analysis not yet available for this session.</Text>
                </View>
            )}

                    {!loading && analysis && (() => {
                // Build list of channel entries — new format or legacy single-channel
                const entries: { key: string; data: ChannelAnalysis }[] = [];
                if (analysis.channels && Object.keys(analysis.channels).length > 0) {
                    ANALYSIS_CHANNELS.forEach(k => {
                        if (analysis.channels![k]) entries.push({ key: k, data: analysis.channels![k] });
                    });
                } else if (analysis.chart_emg_b64) {
                    entries.push({ key: 'ch1', data: {
                        chart_emg_b64: analysis.chart_emg_b64,
                        chart_rms_b64: analysis.chart_rms_b64 ?? '',
                        chart_variance_b64: analysis.chart_variance_b64 ?? '',
                    }});
                }

                if (entries.length === 0) return (
                    <View style={analysis_styles.emptyCard}>
                        <Text style={analysis_styles.emptyText}>Analysis not yet available for this session.</Text>
                    </View>
                );

                return entries.map(({ key, data }) => (
                    <View key={key} style={analysis_styles.channelBlock}>
                        <Text style={analysis_styles.channelLabel}>{key.toUpperCase()}</Text>

                        <View style={analysis_styles.chartCard}>
                            <Text style={analysis_styles.chartTitle}>Raw EMG Signal</Text>
                            <Text style={analysis_styles.chartDesc}>Raw int32 amplitude values over time.</Text>
                            <Image source={{ uri: `data:image/png;base64,${data.chart_emg_b64}` }} style={analysis_styles.chart} resizeMode="contain" />
                        </View>

                        <View style={analysis_styles.chartCard}>
                            <Text style={analysis_styles.chartTitle}>RMS Envelope + Rep Peaks + Fatigue Trend</Text>
                            <Text style={analysis_styles.chartDesc}>RMS envelope · orange rep peaks · black dashed fatigue trend</Text>
                            <Image source={{ uri: `data:image/png;base64,${data.chart_rms_b64}` }} style={analysis_styles.chart} resizeMode="contain" />
                        </View>

                        <View style={analysis_styles.chartCard}>
                            <Text style={analysis_styles.chartTitle}>Per-Rep Variance</Text>
                            <Text style={analysis_styles.chartDesc}>Gray bars per rep · purple dashed trend (rising = less consistent)</Text>
                            <Image source={{ uri: `data:image/png;base64,${data.chart_variance_b64}` }} style={analysis_styles.chart} resizeMode="contain" />
                        </View>
                    </View>
                ));
            })()}
        </View>
    );
}

// ── Pathway ───────────────────────────────────────────────────────────────────

function Pathway({ id, onSelectFocus }: {
    id: ExID;
    onSelectFocus: (area: FocusArea) => void;
}) {
    const exercise = EX.find(e => e.id === id);
    if (!exercise) return null;

    return (
        <View>
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                <View style={styles.pathPill}>
                    <Text style={styles.subHeading}>PATHWAY</Text>
                    <Text style={styles.pathHeading}>{exercise.name}</Text>
                </View>
            </View>

            <View style={styles.pillConnector} />

            {FOCUS_AREAS.map((area, index) => (
                <View key={area}>
                    <BounceButton onPress={() => onSelectFocus(area)}>
                        <View style={styles.skillPill}>
                            <Text style={styles.subHeading}>FOCUS AREA {index + 1}</Text>
                            <Text style={styles.pathHeading}>{area}</Text>
                            <Text style={styles.pillHint}>Tap to view coaching tips →</Text>
                        </View>
                    </BounceButton>
                    {index < FOCUS_AREAS.length - 1 && <View style={styles.pillConnector} />}
                </View>
            ))}
        </View>
    );
}

// ── Index ─────────────────────────────────────────────────────────────────────

const Index = () => {
    const [activeTab, setActiveTab]   = useState<ExID>("bench");
    const [selectedFocus, setSelectedFocus] = useState<FocusArea | null>(null);
    const buttonLayouts = useRef<Record<string, LayoutRectangle>>({});

    // Most recent session ID + date per exercise
    const [latestByExercise, setLatestByExercise] = useState<
        Record<string, { id: number; timestamp: string } | null>
    >({});

    useFocusEffect(useCallback(() => {
        getSessions().then(sessions => {
            const map: Record<string, { id: number; timestamp: string }> = {};
            for (const s of sessions) {
                const ex = (s.barbell_motion as any)?.exercise as string | undefined;
                if (!ex) continue;
                const existing = map[ex];
                if (!existing || new Date(s.timestamp) > new Date(existing.timestamp)) {
                    map[ex] = { id: s.id, timestamp: s.timestamp };
                }
            }
            setLatestByExercise(map);
        }).catch(() => {});
    }, []));

    const activeExercise = EX.find(e => e.id === activeTab);
    const latestForTab   = latestByExercise[activeTab] ?? null;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <SafeAreaView style={{ padding: 0 }}>
                    <Text style={styles.headerTitle}>Coaching</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ marginTop: 20, gap: 10, marginHorizontal: 15 }}
                    >
                        {EX.map((ex) => {
                            const isActive = ex.id === activeTab;
                            return (
                                <Pressable
                                    key={ex.id}
                                    id={ex.id}
                                    onLayout={(e) => { buttonLayouts.current[ex.id] = e.nativeEvent.layout; }}
                                    onPress={() => setActiveTab(ex.id)}
                                    style={[styles.exercisePill, isActive && styles.activeExercisePill]}
                                >
                                    <Image style={styles.icon} source={ex.icon} />
                                    <Text style={[styles.nonActivePillText, isActive && styles.activePillText]}>
                                        {ex.name.toUpperCase()}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </SafeAreaView>
            </View>

            <ScrollView
                className="flex-1"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ minHeight: "100%", paddingBottom: 30 }}
            >
                <Pathway
                    id={activeTab}
                    onSelectFocus={setSelectedFocus}
                />
            </ScrollView>

            <FocusAreaModal
                exerciseId={selectedFocus ? activeTab : null}
                focusArea={selectedFocus}
                exerciseName={activeExercise?.name ?? ''}
                latestSessionId={latestForTab?.id ?? null}
                sessionDate={latestForTab?.timestamp ?? null}
                onClose={() => setSelectedFocus(null)}
            />
        </View>
    );
};

export default Index;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#DFE9EF' },
    header: { width: '100%', height: '21%', backgroundColor: '#DFE9EF' },
    headerTitle: {
        marginTop: 5, alignSelf: 'center', fontSize: 17,
        fontWeight: 'bold', fontFamily: 'Avenir', color: '#121F38',
    },
    exercisePill: {
        flexDirection: 'row', alignSelf: 'center', alignItems: 'center',
        height: 47, justifyContent: 'center', paddingHorizontal: 16,
        borderRadius: 30, backgroundColor: '#F8FCFF', marginBottom: 22,
    },
    activeExercisePill: {
        flexDirection: 'row', alignSelf: 'center', alignItems: 'center',
        height: 47, justifyContent: 'center', paddingHorizontal: 16,
        borderRadius: 30, backgroundColor: '#44586B', marginBottom: 22,
    },
    nonActivePillText: { fontSize: 14, color: '#5D7C95', fontWeight: '800', fontFamily: 'Avenir' },
    activePillText:    { fontSize: 14, color: '#F8FCFF', fontWeight: '800', fontFamily: 'Avenir' },
    icon: { height: 30, width: 30 },
    pathPill: {
        marginTop: 15, alignSelf: 'center', width: '90%',
        paddingHorizontal: 15, height: 80, backgroundColor: '#F8FCFF',
        borderRadius: 40, justifyContent: 'center', paddingLeft: 25,
    },
    subHeading: { fontFamily: 'Avenir', fontWeight: 'bold', color: '#8AA6B5', fontSize: 12 },
    pathHeading: { fontFamily: 'Avenir', fontWeight: 'bold', color: '#121F38', fontSize: 15 },
    pillHint: { fontFamily: 'Avenir', fontSize: 12, color: '#8AA6B5', marginTop: 6 },
    pillConnector: { alignSelf: 'center', height: 20, width: 10, backgroundColor: '#F8FCFF' },
    skillPill: {
        alignSelf: 'center', width: '90%', minHeight: 110,
        paddingHorizontal: 15, backgroundColor: '#F8FCFF',
        borderRadius: 40, justifyContent: 'center',
        paddingLeft: 25, paddingVertical: 20,
    },
});

const modal = StyleSheet.create({
    sheet: { flex: 1, backgroundColor: '#DFE9EF' },
    scroll: { alignItems: 'center', paddingTop: 12, paddingBottom: 40 },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 20 },
    overline: { fontFamily: 'Avenir', fontSize: 11, fontWeight: '700', color: '#8AA6B5', letterSpacing: 1, marginBottom: 4 },
    title: { fontSize: 26, fontWeight: 'bold', fontFamily: 'Avenir', color: '#121F38', marginBottom: 10 },
    summary: { fontFamily: 'Avenir', fontSize: 14, color: '#42566A', textAlign: 'center', lineHeight: 21, marginBottom: 24, width: '85%' },
    tipCard: { flexDirection: 'row', width: '90%', backgroundColor: '#F8FCFF', borderRadius: 20, padding: 16, marginBottom: 10, gap: 14 },
    tipIndex: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#DFE9EF', justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginTop: 2 },
    tipIndexText: { fontFamily: 'Avenir', fontSize: 13, fontWeight: '800', color: '#44586B' },
    tipBody: { flex: 1 },
    tipHeading: { fontFamily: 'Avenir', fontSize: 14, fontWeight: '700', color: '#121F38', marginBottom: 4 },
    tipText: { fontFamily: 'Avenir', fontSize: 13, color: '#42566A', lineHeight: 19 },
    placeholder: { fontFamily: 'Avenir', fontSize: 12, color: '#8AA6B5', textAlign: 'center', marginTop: 20, marginBottom: 10, width: '80%', lineHeight: 18, fontStyle: 'italic' },
    closeBtn: { width: '90%', height: 52, borderRadius: 26, backgroundColor: '#44586B', justifyContent: 'center', alignItems: 'center', marginTop: 16 },
    closeBtnText: { fontFamily: 'Avenir', fontSize: 16, fontWeight: '700', color: '#F8FCFF' },
});

const analysis_styles = StyleSheet.create({
    section: { width: '90%', alignSelf: 'center', marginTop: 24, marginBottom: 10 },
    sectionTitle: { fontFamily: 'Avenir', fontSize: 12, fontWeight: '800', color: '#8AA6B5', letterSpacing: 1, marginBottom: 4 },
    sectionDate: { fontFamily: 'Avenir', fontSize: 12, color: '#8AA6B5', marginBottom: 14 },
    chartCard: { backgroundColor: '#F8FCFF', borderRadius: 20, padding: 16, marginBottom: 12 },
    chartTitle: { fontFamily: 'Avenir', fontSize: 14, fontWeight: '700', color: '#121F38', marginBottom: 4 },
    chartDesc: { fontFamily: 'Avenir', fontSize: 12, color: '#8AA6B5', lineHeight: 17, marginBottom: 10 },
    chart: { width: '100%', height: 260 },
    emptyCard: { backgroundColor: '#F8FCFF', borderRadius: 20, padding: 20, alignItems: 'center' },
    emptyText: { fontFamily: 'Avenir', fontSize: 13, color: '#8AA6B5', textAlign: 'center', lineHeight: 20 },
    channelBlock: { marginBottom: 16 },
    channelLabel: { fontFamily: 'Avenir', fontSize: 13, fontWeight: '800', color: '#44586B', marginBottom: 8, marginLeft: 4 },
});
