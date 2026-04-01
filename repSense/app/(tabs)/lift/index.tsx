import { View, Text, StyleSheet, ScrollView, Image, Pressable } from 'react-native'
import React, { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import { useBLEContext, EMGData, IMUData } from '@/context/BLEContext'
import { MaterialCommunityIcons } from '@expo/vector-icons'

const EX = [
    {
        id: "bench",
        name: "Bench Press",
        icon: require("../../../assets/customIcons/bench.png"),
    },
    {
        id: "curl",
        name: "Barbell Curl",
        icon: require("../../../assets/customIcons/curl.png"),
    },
    {
        id: "closeBench",
        name: "Close-Grip Bench",
        icon: require("../../../assets/customIcons/closeBench.png"),
    },
    {
        id: "closeCurl",
        name: "Close-Grip Curl",
        icon: require("../../../assets/customIcons/curl.png"),
    },
    {
        id: "squat",
        name: "Squat",
        icon: require("../../../assets/customIcons/squat.png"),
    },
] as const;

type ExID = typeof EX[number]["id"];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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

function DeviceStatus({ label, connected }: { label: string; connected: boolean }) {
    return (
        <View style={styles.deviceItem}>
            <View style={[styles.deviceDot, { backgroundColor: connected ? '#22C55E' : '#EF4444' }]} />
            <Text style={styles.deviceLabel}>{label}</Text>
        </View>
    );
}

function EMGCard({ connected, data }: { connected: boolean; data: EMGData | null }) {
    return (
        <View style={styles.card}>
            <View style={styles.subContainer}>
                <Text style={styles.sectionHeader}>VEST — EMG</Text>
                <View style={[styles.dot, { backgroundColor: connected ? '#22C55E' : '#EF4444' }]} />
            </View>
            {data ? (
                <>
                    <Text style={styles.metaText}>
                        Samples per packet: <Text style={styles.valueNum}>{data.samples.length}</Text>
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sampleScroll}>
                        {data.samples.map((s, i) => (
                            <View key={i} style={styles.sampleChip}>
                                <Text style={styles.sampleText}>{s}</Text>
                            </View>
                        ))}
                    </ScrollView>
                </>
            ) : (
                <Text style={styles.noData}>
                    {connected ? 'Waiting for data...' : 'Not connected'}
                </Text>
            )}
        </View>
    );
}

function BarbellCard({
    leftConnected, rightConnected,
    leftIMU, rightIMU,
}: {
    leftConnected: boolean; rightConnected: boolean;
    leftIMU: IMUData | null; rightIMU: IMUData | null;
}) {
    const fmt = (v: number | undefined) => v !== undefined ? v.toFixed(2) : '--';
    const connected = leftConnected || rightConnected;
    const hasData = leftIMU !== null || rightIMU !== null;

    // Tilt: difference in vertical (Z) acceleration between caps.
    // Positive → left side higher, negative → right side higher.
    const leftZ  = leftIMU?.accZ  ?? 0;
    const rightZ = rightIMU?.accZ ?? 0;
    const delta  = leftZ - rightZ;

    // Map delta (in g's) to display angle, clamped to ±25°.
    // ~0.17g per degree when the cap is on the end of a standard barbell.
    const displayAngle = Math.max(-25, Math.min(25, delta * 15));
    const balanced = Math.abs(displayAngle) < 3;

    // Average vertical movement from both caps (rep signal)
    const avgAccZ = hasData ? ((leftIMU?.accZ ?? rightIMU?.accZ ?? 0) + (rightIMU?.accZ ?? leftIMU?.accZ ?? 0)) / 2 : 0;

    return (
        <View style={styles.card}>
            <View style={styles.subContainer}>
                <Text style={styles.sectionHeader}>BARBELL — IMU</Text>
                <View style={[styles.dot, { backgroundColor: connected ? '#22C55E' : '#EF4444' }]} />
            </View>

            {hasData ? (
                <>
                    {/* ── Barbell angle visualizer ── */}
                    <View style={styles.angleContainer}>
                        {/* Rotating barbell */}
                        <View style={[styles.barbellWrapper, { transform: [{ rotate: `${displayAngle}deg` }] }]}>
                            {/* Left cap */}
                            <View style={[styles.barbellCap, { backgroundColor: leftConnected ? '#22C55E' : '#CBD5E1' }]} />
                            <View style={styles.barbellShaft} />
                            {/* Right cap */}
                            <View style={[styles.barbellCap, { backgroundColor: rightConnected ? '#22C55E' : '#CBD5E1' }]} />
                        </View>

                        {/* Angle label */}
                        <View style={styles.angleRow}>
                            <MaterialCommunityIcons
                                name={balanced ? 'check-circle-outline' : 'alert-circle-outline'}
                                size={16}
                                color={balanced ? '#22C55E' : '#F59E0B'}
                            />
                            <Text style={[styles.angleText, { color: balanced ? '#22C55E' : '#F59E0B' }]}>
                                {balanced
                                    ? 'Level'
                                    : `${Math.abs(displayAngle).toFixed(1)}° ${displayAngle > 0 ? 'left high' : 'right high'}`
                                }
                            </Text>
                            <Text style={styles.deltaText}>  Δ {delta >= 0 ? '+' : ''}{delta.toFixed(3)} g</Text>
                        </View>

                        {/* Vertical movement */}
                        <Text style={styles.movText}>
                            Vertical acc  <Text style={styles.valueNum}>{avgAccZ.toFixed(3)} g</Text>
                        </Text>
                    </View>

                    <View style={styles.divider} />

                    {/* ── Side-by-side raw data ── */}
                    <View style={styles.capsRow}>
                        {/* Left */}
                        <View style={styles.capBlock}>
                            <Text style={[styles.capLabel, { color: leftConnected ? '#22C55E' : '#CBD5E1' }]}>LEFT CAP</Text>
                            <Text style={styles.capField}>AccX <Text style={styles.valueNum}>{fmt(leftIMU?.accX)}</Text></Text>
                            <Text style={styles.capField}>AccY <Text style={styles.valueNum}>{fmt(leftIMU?.accY)}</Text></Text>
                            <Text style={styles.capField}>AccZ <Text style={styles.valueNum}>{fmt(leftIMU?.accZ)}</Text></Text>
                            <Text style={[styles.capField, { marginTop: 6 }]}>GyrX <Text style={styles.valueNum}>{fmt(leftIMU?.gyrX)}</Text></Text>
                            <Text style={styles.capField}>GyrY <Text style={styles.valueNum}>{fmt(leftIMU?.gyrY)}</Text></Text>
                            <Text style={styles.capField}>GyrZ <Text style={styles.valueNum}>{fmt(leftIMU?.gyrZ)}</Text></Text>
                        </View>

                        <View style={styles.capColumnDivider} />

                        {/* Right */}
                        <View style={styles.capBlock}>
                            <Text style={[styles.capLabel, { color: rightConnected ? '#22C55E' : '#CBD5E1' }]}>RIGHT CAP</Text>
                            <Text style={styles.capField}>AccX <Text style={styles.valueNum}>{fmt(rightIMU?.accX)}</Text></Text>
                            <Text style={styles.capField}>AccY <Text style={styles.valueNum}>{fmt(rightIMU?.accY)}</Text></Text>
                            <Text style={styles.capField}>AccZ <Text style={styles.valueNum}>{fmt(rightIMU?.accZ)}</Text></Text>
                            <Text style={[styles.capField, { marginTop: 6 }]}>GyrX <Text style={styles.valueNum}>{fmt(rightIMU?.gyrX)}</Text></Text>
                            <Text style={styles.capField}>GyrY <Text style={styles.valueNum}>{fmt(rightIMU?.gyrY)}</Text></Text>
                            <Text style={styles.capField}>GyrZ <Text style={styles.valueNum}>{fmt(rightIMU?.gyrZ)}</Text></Text>
                        </View>
                    </View>
                </>
            ) : (
                <Text style={styles.noData}>
                    {connected ? 'Waiting for data...' : 'Not connected'}
                </Text>
            )}
        </View>
    );
}

const Index = () => {
    const {
        connectedVest, vestEMG,
        connectedLeftCap, leftCapIMU,
        connectedRightCap, rightCapIMU,
    } = useBLEContext();

    const [activeEx, setActiveEx] = useState<ExID>("bench");
    const [isRecording, setIsRecording] = useState(false);

    return (
        <View style={styles.container}>
            {/* Header with title + exercise pills */}
            <View style={styles.header}>
                <SafeAreaView style={{ padding: 0 }}>
                    <Text style={styles.headerTitle}>Lift</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{
                            marginTop: 20,
                            gap: 10,
                            marginHorizontal: 15,
                        }}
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

            <ScrollView
                style={styles.scrollArea}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 30 }}
            >
                {/* Device status row */}
                <View style={styles.deviceRow}>
                    <DeviceStatus label="VEST" connected={!!connectedVest} />
                    <DeviceStatus label="L.CAP" connected={!!connectedLeftCap} />
                    <DeviceStatus label="R.CAP" connected={!!connectedRightCap} />
                </View>

                {/* Record button */}
                <BounceButton
                    onPress={() => setIsRecording(r => !r)}
                    style={[styles.recordButton, isRecording && styles.recordButtonActive]}
                >
                    <Text style={styles.recordText}>
                        {isRecording ? '■  STOP' : '●  RECORD'}
                    </Text>
                </BounceButton>

                {/* Data cards */}
                <EMGCard connected={!!connectedVest} data={vestEMG} />
                <BarbellCard
                    leftConnected={!!connectedLeftCap}
                    rightConnected={!!connectedRightCap}
                    leftIMU={leftCapIMU}
                    rightIMU={rightCapIMU}
                />
            </ScrollView>
        </View>
    );
};

export default Index;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF',
    },
    header: {
        width: '100%',
        height: '21%',
        backgroundColor: '#DFE9EF',
    },
    headerTitle: {
        marginTop: 5,
        alignSelf: 'center',
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: '#121F38',
    },
    exercisePill: {
        flexDirection: 'row',
        alignSelf: 'center',
        alignItems: 'center',
        height: 47,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 30,
        backgroundColor: '#F8FCFF',
        marginBottom: 22,
    },
    activeExercisePill: {
        flexDirection: 'row',
        alignSelf: 'center',
        alignItems: 'center',
        height: 47,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 30,
        backgroundColor: '#44586B',
        marginBottom: 22,
    },
    nonActivePillText: {
        fontSize: 14,
        color: '#5D7C95',
        fontWeight: '800',
        fontFamily: 'Avenir',
    },
    activePillText: {
        fontSize: 14,
        color: '#F8FCFF',
        fontWeight: '800',
        fontFamily: 'Avenir',
    },
    icon: {
        height: 30,
        width: 30,
    },
    scrollArea: {
        flex: 1,
    },
    deviceRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 24,
        marginTop: 16,
        marginBottom: 4,
    },
    deviceItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    deviceDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    deviceLabel: {
        fontSize: 12,
        fontFamily: 'Avenir',
        fontWeight: '700',
        color: '#42566A',
        letterSpacing: 0.5,
    },
    recordButton: {
        alignSelf: 'center',
        marginTop: 18,
        marginBottom: 4,
        width: '60%',
        height: 56,
        borderRadius: 28,
        backgroundColor: '#44586B',
        justifyContent: 'center',
        alignItems: 'center',
    },
    recordButtonActive: {
        backgroundColor: '#C00000',
    },
    recordText: {
        fontSize: 16,
        fontFamily: 'Avenir',
        fontWeight: '800',
        color: '#F8FCFF',
        letterSpacing: 1,
    },
    card: {
        marginTop: 15,
        alignSelf: 'center',
        backgroundColor: '#F8FCFF',
        width: '90%',
        paddingVertical: 10,
        paddingBottom: 16,
        flexDirection: 'column',
        borderRadius: 27.5,
        height: 180,
    },
    subContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 10,
    },
    sectionHeader: {
        fontFamily: 'Avenir',
        color: '#42566A',
        fontSize: 14,
        fontWeight: 'bold',
        marginLeft: 25,
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginLeft: 'auto',
        marginRight: 15,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 25,
    },
    divider: {
        height: 0.5,
        backgroundColor: '#DFE9EF',
        marginHorizontal: 25,
    },
    groupLabel: {
        fontSize: 13,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        fontWeight: '600',
        width: 110,
    },
    values: {
        flexDirection: 'row',
        gap: 16,
    },
    valueText: {
        fontSize: 13,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
    },
    valueNum: {
        fontSize: 14,
        fontFamily: 'Avenir',
        color: '#121F38',
        fontWeight: '600',
    },
    metaText: {
        fontSize: 13,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        marginLeft: 25,
        marginBottom: 8,
    },
    sampleScroll: {
        paddingLeft: 25,
        marginBottom: 4,
    },
    sampleChip: {
        backgroundColor: '#DFE9EF',
        borderRadius: 27.5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        marginRight: 6,
    },
    sampleText: {
        fontSize: 13,
        fontFamily: 'Avenir',
        color: '#121F38',
        fontWeight: '600',
    },
    noData: {
        fontSize: 13,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        textAlign: 'center',
        paddingVertical: 8,
        paddingBottom: 4,
    },

    // ── Barbell card ──
    angleContainer: {
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 25,
    },
    barbellWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
    },
    barbellCap: {
        width: 18,
        height: 36,
        borderRadius: 6,
    },
    barbellShaft: {
        flex: 1,
        height: 10,
        backgroundColor: '#CBD5E1',
        borderRadius: 5,
        marginHorizontal: 4,
        minWidth: 160,
    },
    angleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginBottom: 6,
    },
    angleText: {
        fontSize: 14,
        fontFamily: 'Avenir',
        fontWeight: '700',
    },
    deltaText: {
        fontSize: 12,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
    },
    movText: {
        fontSize: 12,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        marginTop: 2,
    },
    capsRow: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    capBlock: {
        flex: 1,
        paddingHorizontal: 8,
    },
    capColumnDivider: {
        width: 0.5,
        backgroundColor: '#DFE9EF',
        marginVertical: 4,
    },
    capLabel: {
        fontSize: 11,
        fontFamily: 'Avenir',
        fontWeight: '800',
        letterSpacing: 0.5,
        marginBottom: 6,
    },
    capField: {
        fontSize: 12,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        marginBottom: 2,
    },
});
