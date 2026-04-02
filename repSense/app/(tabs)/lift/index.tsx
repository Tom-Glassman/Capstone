import { View, Text, StyleSheet, ScrollView, Image, Pressable, Animated, Modal, TouchableOpacity } from 'react-native'
import React, { useState, useRef, useEffect } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import ReAnimated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useBLEContext } from '@/context/BLEContext'
import { MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons'
import { CartesianChart, Line } from 'victory-native'

// ── Static fake data ────────────────────────────────────────────────────────

const N = 60;

const RAW_EMG = Array.from({ length: N }, (_, i) =>
    Math.sin(i * 0.4) * 280 + Math.sin(i * 1.3) * 120 + Math.sin(i * 7.1) * 60
);

const makeAcc = (phase: number) => Array.from({ length: N }, (_, i) => ({
    i,
    accX: Math.sin(i * 0.15 + phase) * 1.1,
    accY: Math.cos(i * 0.15 + phase + 0.5) * 0.7,
    accZ: Math.sin(i * 0.15 + phase + 1.2) * 1.4 + 1.0,
}));

const makeGyr = (phase: number) => Array.from({ length: N }, (_, i) => ({
    i,
    gyrX: Math.sin(i * 0.2 + phase + 0.3) * 45,
    gyrY: Math.cos(i * 0.2 + phase) * 30,
    gyrZ: Math.sin(i * 0.2 + phase + 1.5) * 20,
}));

const EMG_DATA      = RAW_EMG.map((emg, i) => ({ i, emg }));
const LEFT_ACC_DATA  = makeAcc(0);
const RIGHT_ACC_DATA = makeAcc(0.3);
const LEFT_GYR_DATA  = makeGyr(0);
const RIGHT_GYR_DATA = makeGyr(0.3);

// ── Exercise list ────────────────────────────────────────────────────────────

const EX = [
    { id: "bench",      name: "Bench Press",     icon: require("../../../assets/customIcons/bench.png") },
    { id: "curl",       name: "Barbell Curl",     icon: require("../../../assets/customIcons/curl.png") },
    { id: "closeBench", name: "Close-Grip Bench", icon: require("../../../assets/customIcons/closeBench.png") },
    { id: "closeCurl",  name: "Close-Grip Curl",  icon: require("../../../assets/customIcons/curl.png") },
    { id: "squat",      name: "Squat",            icon: require("../../../assets/customIcons/squat.png") },
] as const;

type ExID = typeof EX[number]["id"];

// ── Chart components ─────────────────────────────────────────────────────────

function EMGPreviewChart() {
    return (
        <CartesianChart data={EMG_DATA} xKey="i" yKeys={["emg"]}>
            {({ points }) => (
                <Line points={points.emg} color="#0A6BCC" strokeWidth={1.5} />
            )}
        </CartesianChart>
    );
}

function EMGDetailChart() {
    return (
        <View style={{ height: 200 }}>
            <CartesianChart data={EMG_DATA} xKey="i" yKeys={["emg"]}>
                {({ points }) => (
                    <Line points={points.emg} color="#0A6BCC" strokeWidth={2} />
                )}
            </CartesianChart>
        </View>
    );
}

function IMUPreviewChart({ data }: { data: typeof LEFT_ACC_DATA }) {
    return (
        <CartesianChart data={data} xKey="i" yKeys={["accZ"]}>
            {({ points }) => (
                <Line points={points.accZ} color="#0A6BCC" strokeWidth={1.5} />
            )}
        </CartesianChart>
    );
}

function IMUAccChart({ data }: { data: typeof LEFT_ACC_DATA }) {
    return (
        <View style={{ height: 160 }}>
            <CartesianChart data={data} xKey="i" yKeys={["accX", "accY", "accZ"]}>
                {({ points }) => (
                    <>
                        <Line points={points.accX} color="#EF4444" strokeWidth={2} />
                        <Line points={points.accY} color="#22C55E" strokeWidth={2} />
                        <Line points={points.accZ} color="#0A6BCC" strokeWidth={2} />
                    </>
                )}
            </CartesianChart>
        </View>
    );
}

function IMUGyrChart({ data }: { data: typeof LEFT_GYR_DATA }) {
    return (
        <View style={{ height: 160 }}>
            <CartesianChart data={data} xKey="i" yKeys={["gyrX", "gyrY", "gyrZ"]}>
                {({ points }) => (
                    <>
                        <Line points={points.gyrX} color="#EF4444" strokeWidth={2} />
                        <Line points={points.gyrY} color="#22C55E" strokeWidth={2} />
                        <Line points={points.gyrZ} color="#0A6BCC" strokeWidth={2} />
                    </>
                )}
            </CartesianChart>
        </View>
    );
}

// ── Legend ───────────────────────────────────────────────────────────────────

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

// ── BounceButton ─────────────────────────────────────────────────────────────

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

// ── Data card ────────────────────────────────────────────────────────────────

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
        connectedVest,
        connectedLeftCap,
        connectedRightCap,
        isRecording, startRecording, stopRecording,
    } = useBLEContext();

    const [activeEx, setActiveEx]         = useState<ExID>("bench");
    const [showWPU, setShowWPU]           = useState(false);
    const [showBSULeft, setShowBSULeft]   = useState(false);
    const [showBSURight, setShowBSURight] = useState(false);

    const allConnected = !!(connectedVest && connectedLeftCap && connectedRightCap);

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

                <View style={styles.cardsArea}>
                    <DataCard title="WPU — EMG" onPress={() => setShowWPU(true)}>
                        <EMGPreviewChart />
                    </DataCard>

                    <DataCard title="BSU Left — IMU" onPress={() => setShowBSULeft(true)}>
                        <IMUPreviewChart data={LEFT_ACC_DATA} />
                    </DataCard>

                    <DataCard title="BSU Right — IMU" onPress={() => setShowBSURight(true)}>
                        <IMUPreviewChart data={RIGHT_ACC_DATA} />
                    </DataCard>
                </View>
            </View>

            {/* ── Record button ── */}
            <View style={styles.recordBar}>
                <BounceButton
                    onPress={() => {
                        if (isRecording) {
                            const session = stopRecording();
                            console.log(`Recording stopped — EMG: ${session.emg.length}, Left BSU: ${session.leftIMU.length}, Right BSU: ${session.rightIMU.length}`);
                        } else {
                            startRecording();
                        }
                    }}
                    style={[styles.recordButton, isRecording && styles.recordButtonActive]}
                >
                    <Text style={styles.recordText}>{isRecording ? '■  STOP' : '●  RECORD'}</Text>
                </BounceButton>
            </View>

            {/* ── WPU Modal ── */}
            <DetailModal visible={showWPU} title="WPU — EMG" onClose={() => setShowWPU(false)}>
                <SectionLabel label="EMG SIGNAL" />
                <View style={styles.chartCard}>
                    <EMGDetailChart />
                </View>
                <Text style={styles.graphHint}>Raw EMG amplitude · {EMG_DATA.length} samples</Text>
            </DetailModal>

            {/* ── BSU Left Modal ── */}
            <DetailModal visible={showBSULeft} title="BSU Left — IMU" onClose={() => setShowBSULeft(false)}>
                <SectionLabel label="ACCELEROMETER  (g)" />
                <Legend items={[{ label: "X", color: "#EF4444" }, { label: "Y", color: "#22C55E" }, { label: "Z", color: "#0A6BCC" }]} />
                <View style={styles.chartCard}>
                    <IMUAccChart data={LEFT_ACC_DATA} />
                </View>

                <SectionLabel label="GYROSCOPE  (°/s)" />
                <Legend items={[{ label: "X", color: "#EF4444" }, { label: "Y", color: "#22C55E" }, { label: "Z", color: "#0A6BCC" }]} />
                <View style={styles.chartCard}>
                    <IMUGyrChart data={LEFT_GYR_DATA} />
                </View>
            </DetailModal>

            {/* ── BSU Right Modal ── */}
            <DetailModal visible={showBSURight} title="BSU Right — IMU" onClose={() => setShowBSURight(false)}>
                <SectionLabel label="ACCELEROMETER  (g)" />
                <Legend items={[{ label: "X", color: "#EF4444" }, { label: "Y", color: "#22C55E" }, { label: "Z", color: "#0A6BCC" }]} />
                <View style={styles.chartCard}>
                    <IMUAccChart data={RIGHT_ACC_DATA} />
                </View>

                <SectionLabel label="GYROSCOPE  (°/s)" />
                <Legend items={[{ label: "X", color: "#EF4444" }, { label: "Y", color: "#22C55E" }, { label: "Z", color: "#0A6BCC" }]} />
                <View style={styles.chartCard}>
                    <IMUGyrChart data={RIGHT_GYR_DATA} />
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

    btRow: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        marginHorizontal: '5%', marginTop: 12, marginBottom: 8,
        backgroundColor: '#F8FCFF', borderRadius: 16,
        paddingHorizontal: 18, paddingVertical: 10,
    },
    btLabel: { fontFamily: 'Avenir', fontSize: 14, fontWeight: '700', color: '#42566A' },

    cardsArea: { flex: 1, paddingHorizontal: '5%', gap: 10, paddingBottom: 8 },
    card: {
        flex: 1, backgroundColor: '#F8FCFF', borderRadius: 22, overflow: 'hidden',
    },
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
