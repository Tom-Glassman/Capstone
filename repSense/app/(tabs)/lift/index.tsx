import { View, Text, StyleSheet, ScrollView, Image, Pressable, Animated, Modal, TouchableOpacity } from 'react-native'
import React, { useState, useRef, useEffect } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import ReAnimated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useBLEContext } from '@/context/BLEContext'
import { uploadSession } from '@/services/api'
import { MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons'
import { CartesianChart, Line } from 'victory-native'

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_EMG_POINTS = 480; // 6 samples/packet × 80 packets
const MAX_CAP_POINTS = 80;

// ── Types ─────────────────────────────────────────────────────────────────────

type EMGPoint = { i: number; emg: number };
type CapPoint = { i: number; verticalAcc: number; horizontalAcc: number; lateralAcc: number; barTilt: number };

// ── Exercise list ─────────────────────────────────────────────────────────────

const EX = [
    { id: "bench",      name: "Bench Press",     icon: require("../../../assets/customIcons/bench.png") },
    { id: "curl",       name: "Barbell Curl",     icon: require("../../../assets/customIcons/curl.png") },
    { id: "closeBench", name: "Close-Grip Bench", icon: require("../../../assets/customIcons/closeBench.png") },
    { id: "closeCurl",  name: "Close-Grip Curl",  icon: require("../../../assets/customIcons/curl.png") },
    { id: "squat",      name: "Squat",            icon: require("../../../assets/customIcons/squat.png") },
] as const;

type ExID = typeof EX[number]["id"];

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyChartState({ message = 'Connect WPU and press RECORD' }: { message?: string }) {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 10 }}>
            <Text style={{ fontFamily: 'Avenir', fontSize: 11, color: '#8AA6B5', textAlign: 'center' }}>
                {message}
            </Text>
        </View>
    );
}

// ── Chart components ──────────────────────────────────────────────────────────

function EMGPreviewChart({ data }: { data: EMGPoint[] }) {
    if (data.length < 2) return <EmptyChartState />;
    return (
        <CartesianChart data={data} xKey="i" yKeys={["emg"]}>
            {({ points }) => (
                <Line points={points.emg} color="#0A6BCC" strokeWidth={1.5} />
            )}
        </CartesianChart>
    );
}

function EMGDetailChart({ data }: { data: EMGPoint[] }) {
    if (data.length < 2) return (
        <View style={{ height: 200 }}>
            <EmptyChartState />
        </View>
    );
    return (
        <View style={{ height: 200 }}>
            <CartesianChart data={data} xKey="i" yKeys={["emg"]}>
                {({ points }) => (
                    <Line points={points.emg} color="#0A6BCC" strokeWidth={2} />
                )}
            </CartesianChart>
        </View>
    );
}

function CapPreviewChart({ data }: { data: CapPoint[] }) {
    if (data.length < 2) return <EmptyChartState />;
    return (
        <CartesianChart data={data} xKey="i" yKeys={["verticalAcc"]}>
            {({ points }) => (
                <Line points={points.verticalAcc} color="#0A6BCC" strokeWidth={1.5} />
            )}
        </CartesianChart>
    );
}

function CapAccChart({ data }: { data: CapPoint[] }) {
    if (data.length < 2) return (
        <View style={{ height: 160 }}>
            <EmptyChartState />
        </View>
    );
    return (
        <View style={{ height: 160 }}>
            <CartesianChart data={data} xKey="i" yKeys={["verticalAcc", "horizontalAcc", "lateralAcc"]}>
                {({ points }) => (
                    <>
                        <Line points={points.verticalAcc}   color="#0A6BCC" strokeWidth={2} />
                        <Line points={points.horizontalAcc} color="#22C55E" strokeWidth={2} />
                        <Line points={points.lateralAcc}    color="#EF4444" strokeWidth={2} />
                    </>
                )}
            </CartesianChart>
        </View>
    );
}

function CapTiltChart({ data }: { data: CapPoint[] }) {
    if (data.length < 2) return (
        <View style={{ height: 120 }}>
            <EmptyChartState />
        </View>
    );
    return (
        <View style={{ height: 120 }}>
            <CartesianChart data={data} xKey="i" yKeys={["barTilt"]}>
                {({ points }) => (
                    <Line points={points.barTilt} color="#F59E0B" strokeWidth={2} />
                )}
            </CartesianChart>
        </View>
    );
}

// ── Legend ────────────────────────────────────────────────────────────────────

function Legend({ items }: { items: { label: string; color: string }[] }) {
    return (
        <View style={styles.legend}>
            {items.map(({ label, color }) => (
                <View key={label} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: color }]} />
                    <Text style={styles.legendLabel}>{label}</Text>
                </View>
            ))}
        </View>
    );
}

// ── BounceButton ──────────────────────────────────────────────────────────────

const AnimatedPressable = ReAnimated.createAnimatedComponent(Pressable);

function BounceButton({ children, onPress, style }: { children: any; onPress: () => void; style?: any }) {
    const scale = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
    return (
        <AnimatedPressable
            style={[animatedStyle, style]}
            onPressIn={() => { scale.value = withSpring(0.93); }}
            onPressOut={() => { scale.value = withSpring(1); }}
            onPress={onPress}
        >
            {children}
        </AnimatedPressable>
    );
}

// ── Bluetooth indicator ───────────────────────────────────────────────────────

function BluetoothIndicator({ allConnected }: { allConnected: boolean }) {
    const pulse = useRef(new Animated.Value(1)).current;
    useEffect(() => {
        if (allConnected) { pulse.setValue(1); return; }
        const loop = Animated.loop(Animated.sequence([
            Animated.timing(pulse, { toValue: 0.25, duration: 700, useNativeDriver: true }),
            Animated.timing(pulse, { toValue: 1,    duration: 700, useNativeDriver: true }),
        ]));
        loop.start();
        return () => loop.stop();
    }, [allConnected]);

    return (
        <View style={styles.btRow}>
            <Text style={styles.btLabel}>Bluetooth Connection</Text>
            <Animated.View style={{ opacity: pulse }}>
                <MaterialCommunityIcons name="bluetooth" size={22} color={allConnected ? '#22C55E' : '#EF4444'} />
            </Animated.View>
        </View>
    );
}

// ── Data card ─────────────────────────────────────────────────────────────────

function DataCard({ title, onPress, children }: { title: string; onPress: () => void; children: React.ReactNode }) {
    return (
        <Pressable style={styles.card} onPress={onPress}>
            <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{title}</Text>
                <FontAwesome name="angle-right" size={18} color="#42566A" style={{ marginRight: 18 }} />
            </View>
            <View style={styles.cardGraph}>
                {children}
            </View>
        </Pressable>
    );
}

// ── Modal shell ───────────────────────────────────────────────────────────────

function DetailModal({ visible, title, onClose, children }: {
    visible: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) {
    return (
        <Modal visible={visible} animationType="slide" presentationStyle="formSheet" allowSwipeDismissal onRequestClose={onClose}>
            <View style={styles.modalContainer}>
                <View style={styles.modalHeader}>
                    <TouchableOpacity onPress={onClose}>
                        <Text style={styles.modalClose}>Close</Text>
                    </TouchableOpacity>
                    <Text style={styles.modalTitle}>{title}</Text>
                    <View style={{ width: 50 }} />
                </View>
                <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                    {children}
                </ScrollView>
            </View>
        </Modal>
    );
}

function SectionLabel({ label }: { label: string }) {
    return <Text style={styles.sectionLabel}>{label}</Text>;
}

// ── Index ─────────────────────────────────────────────────────────────────────

const Index = () => {
    const {
        connectedWPU,
        systemStatus,
        latestPacket,
        latestRepMeta,
        isRecording,
        startRecording,
        stopRecording,
    } = useBLEContext();

    const [activeEx, setActiveEx]         = useState<ExID>("bench");
    const [showWPU, setShowWPU]           = useState(false);
    const [showBSULeft, setShowBSULeft]   = useState(false);
    const [showBSURight, setShowBSURight] = useState(false);

    const [repCount, setRepCount] = useState(0);

    useEffect(() => {
        if (latestRepMeta) {
            console.log('[RepMeta]', JSON.stringify(latestRepMeta));
        }
        if (latestRepMeta && isRecording) {
            setRepCount(latestRepMeta.repCount);
        }
    }, [latestRepMeta]);

    // Rolling chart data
    const [emgData, setEmgData]           = useState<EMGPoint[]>([]);
    const [leftCapData, setLeftCapData]   = useState<CapPoint[]>([]);
    const [rightCapData, setRightCapData] = useState<CapPoint[]>([]);

    const emgIndexRef = useRef(0);
    const capIndexRef = useRef(0);

    const allConnected = !!connectedWPU && systemStatus === 0;

    // Append new data on each incoming packet
    useEffect(() => {
        if (!latestPacket) return;

        const emgStart = emgIndexRef.current;
        emgIndexRef.current += latestPacket.body.emgSamples.length;

        setEmgData(prev => {
            const newPoints: EMGPoint[] = latestPacket.body.emgSamples.map((emg, j) => ({
                i: emgStart + j,
                emg,
            }));
            return [...prev, ...newPoints].slice(-MAX_EMG_POINTS);
        });

        const capI = capIndexRef.current++;

        setLeftCapData(prev => [...prev, {
            i: capI,
            verticalAcc:   latestPacket.cap1.verticalAcc,
            horizontalAcc: latestPacket.cap1.horizontalAcc,
            lateralAcc:    latestPacket.cap1.lateralAcc,
            barTilt:       latestPacket.cap1.barTilt,
        }].slice(-MAX_CAP_POINTS));

        setRightCapData(prev => [...prev, {
            i: capI,
            verticalAcc:   latestPacket.cap2.verticalAcc,
            horizontalAcc: latestPacket.cap2.horizontalAcc,
            lateralAcc:    latestPacket.cap2.lateralAcc,
            barTilt:       latestPacket.cap2.barTilt,
        }].slice(-MAX_CAP_POINTS));
    }, [latestPacket]);

    const handleRecord = async () => {
        if (isRecording) {
            const session = stopRecording();
            console.log(`Recording stopped — ${session.packets.length} packets, ${session.repMetadata.length} rep metadata packets`);

            // ── Uncomment the block below to upload the session to the backend ──────
            //
            // Build EMG signals: 6 named channels, each an array of all samples
            const emgSignals: Record<string, number[]> = {
                ch1: session.packets.map(p => p.body.emgSamples[0]),
                ch2: session.packets.map(p => p.body.emgSamples[1]),
                ch3: session.packets.map(p => p.body.emgSamples[2]),
                ch4: session.packets.map(p => p.body.emgSamples[3]),
                ch5: session.packets.map(p => p.body.emgSamples[4]),
                ch6: session.packets.map(p => p.body.emgSamples[5]),
            };

            // Build barbell motion: per-cap arrays of each field + rep metadata
            const barbellMotion = {
                exercise: activeEx,
                cap1: {
                    time:          session.packets.map(p => p.cap1.time),
                    verticalAcc:   session.packets.map(p => p.cap1.verticalAcc),
                    horizontalAcc: session.packets.map(p => p.cap1.horizontalAcc),
                    lateralAcc:    session.packets.map(p => p.cap1.lateralAcc),
                    barTilt:       session.packets.map(p => p.cap1.barTilt),
                    phase:         session.packets.map(p => p.cap1.phase),
                },
                cap2: {
                    time:          session.packets.map(p => p.cap2.time),
                    verticalAcc:   session.packets.map(p => p.cap2.verticalAcc),
                    horizontalAcc: session.packets.map(p => p.cap2.horizontalAcc),
                    lateralAcc:    session.packets.map(p => p.cap2.lateralAcc),
                    barTilt:       session.packets.map(p => p.cap2.barTilt),
                    phase:         session.packets.map(p => p.cap2.phase),
                },
                repMetadata: session.repMetadata,
            };

            try {
                await uploadSession(emgSignals, barbellMotion);
                console.log('[Session] Uploaded successfully');
            } catch (e: any) {
                console.log('[Session] Upload failed:', e?.message ?? e);
            }
            // ─────────────────────────────────────────────────────────────────────

        } else {
            // Clear charts and rep counter for a fresh recording
            setEmgData([]);
            setLeftCapData([]);
            setRightCapData([]);
            setRepCount(0);
            emgIndexRef.current = 0;
            capIndexRef.current = 0;
            await startRecording();
        }
    };

    return (
        <View style={styles.container}>

            {/* ── Header ── */}
            <View style={styles.header}>
                <SafeAreaView style={{ padding: 0 }}>
                    <Text style={styles.headerTitle}>Lift</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ marginTop: 20, gap: 10, marginHorizontal: 15 }}
                    >
                        {EX.map((ex) => {
                            const isActive = ex.id === activeEx;
                            return (
                                <Pressable
                                    key={ex.id}
                                    onPress={() => setActiveEx(ex.id)}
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

            {/* ── Body ── */}
            <View style={styles.body}>
                <BluetoothIndicator allConnected={allConnected} />

                {isRecording && (
                    <View style={styles.repRow}>
                        <Text style={styles.repLabel}>REPS</Text>
                        <Text style={styles.repCount}>{repCount}</Text>
                    </View>
                )}

                <View style={styles.cardsArea}>
                    <DataCard title="WPU — EMG" onPress={() => setShowWPU(true)}>
                        <EMGPreviewChart data={emgData} />
                    </DataCard>

                    <DataCard title="BSU Left — IMU" onPress={() => setShowBSULeft(true)}>
                        <CapPreviewChart data={leftCapData} />
                    </DataCard>

                    <DataCard title="BSU Right — IMU" onPress={() => setShowBSURight(true)}>
                        <CapPreviewChart data={rightCapData} />
                    </DataCard>
                </View>
            </View>

            {/* ── Record button ── */}
            <View style={styles.recordBar}>
                <BounceButton
                    onPress={handleRecord}
                    style={[styles.recordButton, isRecording && styles.recordButtonActive]}
                >
                    <Text style={styles.recordText}>{isRecording ? '■  STOP' : '●  RECORD'}</Text>
                </BounceButton>
            </View>

            {/* ── WPU Modal ── */}
            <DetailModal visible={showWPU} title="WPU — EMG" onClose={() => setShowWPU(false)}>
                <SectionLabel label="EMG SIGNAL" />
                <View style={styles.chartCard}>
                    <EMGDetailChart data={emgData} />
                </View>
                <Text style={styles.graphHint}>{emgData.length} samples</Text>
            </DetailModal>

            {/* ── BSU Left Modal ── */}
            <DetailModal visible={showBSULeft} title="BSU Left — IMU" onClose={() => setShowBSULeft(false)}>
                <SectionLabel label="ACCELERATION  (m/s²)" />
                <Legend items={[
                    { label: "Vertical",    color: "#0A6BCC" },
                    { label: "Horizontal",  color: "#22C55E" },
                    { label: "Lateral",     color: "#EF4444" },
                ]} />
                <View style={styles.chartCard}>
                    <CapAccChart data={leftCapData} />
                </View>

                <SectionLabel label="BAR TILT  (rad)" />
                <View style={styles.chartCard}>
                    <CapTiltChart data={leftCapData} />
                </View>
            </DetailModal>

            {/* ── BSU Right Modal ── */}
            <DetailModal visible={showBSURight} title="BSU Right — IMU" onClose={() => setShowBSURight(false)}>
                <SectionLabel label="ACCELERATION  (m/s²)" />
                <Legend items={[
                    { label: "Vertical",    color: "#0A6BCC" },
                    { label: "Horizontal",  color: "#22C55E" },
                    { label: "Lateral",     color: "#EF4444" },
                ]} />
                <View style={styles.chartCard}>
                    <CapAccChart data={rightCapData} />
                </View>

                <SectionLabel label="BAR TILT  (rad)" />
                <View style={styles.chartCard}>
                    <CapTiltChart data={rightCapData} />
                </View>
            </DetailModal>

        </View>
    );
};

export default Index;

const styles = StyleSheet.create({
    container:   { flex: 1, backgroundColor: '#DFE9EF' },
    header:      { width: '100%', height: '21%', backgroundColor: '#DFE9EF' },
    headerTitle: { marginTop: 5, alignSelf: 'center', fontSize: 17, fontWeight: 'bold', fontFamily: 'Avenir', color: '#121F38' },
    body:        { flex: 1, paddingBottom: 88 },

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
    icon:              { height: 30, width: 30 },

    repRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        marginHorizontal: '5%', marginBottom: 8,
        backgroundColor: '#F8FCFF', borderRadius: 16,
        paddingHorizontal: 18, paddingVertical: 10,
    },
    repLabel: { fontFamily: 'Avenir', fontSize: 14, fontWeight: '700', color: '#42566A' },
    repCount:  { fontFamily: 'Avenir', fontSize: 28, fontWeight: '800', color: '#0A6BCC' },

    btRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        marginHorizontal: '5%', marginTop: 12, marginBottom: 8,
        backgroundColor: '#F8FCFF', borderRadius: 16,
        paddingHorizontal: 18, paddingVertical: 10,
    },
    btLabel: { fontFamily: 'Avenir', fontSize: 14, fontWeight: '700', color: '#42566A' },

    cardsArea: { flex: 1, paddingHorizontal: '5%', gap: 10, paddingBottom: 8 },
    card:      { flex: 1, backgroundColor: '#F8FCFF', borderRadius: 22, overflow: 'hidden' },
    cardHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingLeft: 20, paddingVertical: 10,
    },
    cardTitle: { fontFamily: 'Avenir', fontSize: 13, fontWeight: '800', color: '#42566A' },
    cardGraph:  { flex: 1, marginHorizontal: 10, marginBottom: 10 },

    recordBar: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        paddingBottom: 28, paddingTop: 12, backgroundColor: '#DFE9EF', alignItems: 'center',
    },
    recordButton:       { width: '60%', height: 52, borderRadius: 26, backgroundColor: '#0A6BCC', justifyContent: 'center', alignItems: 'center' },
    recordButtonActive: { backgroundColor: '#C00000' },
    recordText:         { fontSize: 16, fontFamily: 'Avenir', fontWeight: '800', color: '#F8FCFF', letterSpacing: 1 },

    modalContainer: { flex: 1, backgroundColor: '#DFE9EF' },
    modalHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
        borderBottomWidth: 0.3, borderColor: '#8AA6B5',
    },
    modalClose: { fontFamily: 'Avenir', fontSize: 16, color: '#8AA6B5', fontWeight: '600', width: 50 },
    modalTitle: { fontFamily: 'Avenir', fontSize: 17, fontWeight: 'bold', color: '#121F38' },

    sectionLabel: {
        fontFamily: 'Avenir', fontSize: 11, fontWeight: '800',
        color: '#8AA6B5', letterSpacing: 0.8, marginTop: 20, marginBottom: 6,
    },
    chartCard: {
        backgroundColor: '#F8FCFF', borderRadius: 16, overflow: 'hidden',
        paddingHorizontal: 8, paddingVertical: 4,
    },
    graphHint: { fontFamily: 'Avenir', fontSize: 11, color: '#8AA6B5', marginTop: 8 },

    legend: { flexDirection: 'row', gap: 16, marginBottom: 8 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendLabel: { fontFamily: 'Avenir', fontSize: 12, color: '#42566A', fontWeight: '600' },
});
