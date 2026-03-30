import { View, Text, StyleSheet, ScrollView } from 'react-native'
import React from 'react'
import { useBLEContext, EMGData, IMUData } from '@/context/BLEContext'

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

function IMUCard({
    label,
    connected,
    data,
}: {
    label: string;
    connected: boolean;
    data: IMUData | null;
}) {
    const fmt = (v: number | undefined) => v !== undefined ? v.toFixed(2) : '--';

    return (
        <View style={styles.card}>
            <View style={styles.subContainer}>
                <Text style={styles.sectionHeader}>{label.toUpperCase()} — IMU</Text>
                <View style={[styles.dot, { backgroundColor: connected ? '#22C55E' : '#EF4444' }]} />
            </View>

            {data || connected ? (
                <>
                    <View style={styles.row}>
                        <Text style={styles.groupLabel}>Accelerometer</Text>
                        <View style={styles.values}>
                            <Text style={styles.valueText}>X  <Text style={styles.valueNum}>{fmt(data?.accX)}</Text></Text>
                            <Text style={styles.valueText}>Y  <Text style={styles.valueNum}>{fmt(data?.accY)}</Text></Text>
                            <Text style={styles.valueText}>Z  <Text style={styles.valueNum}>{fmt(data?.accZ)}</Text></Text>
                        </View>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.row}>
                        <Text style={styles.groupLabel}>Gyroscope</Text>
                        <View style={styles.values}>
                            <Text style={styles.valueText}>X  <Text style={styles.valueNum}>{fmt(data?.gyrX)}</Text></Text>
                            <Text style={styles.valueText}>Y  <Text style={styles.valueNum}>{fmt(data?.gyrY)}</Text></Text>
                            <Text style={styles.valueText}>Z  <Text style={styles.valueNum}>{fmt(data?.gyrZ)}</Text></Text>
                        </View>
                    </View>
                </>
            ) : (
                <Text style={styles.noData}>Not connected</Text>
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

    return (
        <View
            className = "flex-1"
        >
            <View style = {styles.header}>
                <Text
                    style = {styles.headerTitle}
                >
                    Lift
                </Text>
            </View>

            <ScrollView
                style={styles.container}
                showsVerticalScrollIndicator={true}
                contentContainerStyle={{ minHeight: "100%", paddingBottom: 10 }}
            >
                <EMGCard connected={!!connectedVest} data={vestEMG} />
                <IMUCard label="Barbell — Left" connected={!!connectedLeftCap} data={leftCapIMU} />
                <IMUCard label="Barbell — Right" connected={!!connectedRightCap} data={rightCapIMU} />
            </ScrollView>
        </View>
    );
}

export default Index;

const styles = StyleSheet.create({
    header: {
        flexDirection: 'column',
        justifyContent: 'flex-end',
        width: '100%',
        height: "13%",
        backgroundColor: '#DFE9EF',
    },
    headerTitle: {
        alignSelf: 'center',
        marginBottom: 10,
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF',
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
});
