import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Image,
    Pressable,
    Modal,
    TouchableOpacity,
    Animated,
    useWindowDimensions,
} from 'react-native'
import React, { useRef, useEffect, useState } from 'react'
import { FontAwesome, Ionicons, MaterialCommunityIcons, MaterialIcons, Octicons } from "@expo/vector-icons";
import { router } from 'expo-router'
import { useAuth } from "@/context/AuthContext";
import { useBLEContext } from "@/context/BLEContext";
import { Device } from 'react-native-ble-plx';

// Animated border wrapper — flashes blue when disconnected, solid green when connected
function ConnectableDevice({
    connected,
    onPress,
    children,
}: {
    connected: boolean;
    onPress: () => void;
    children: React.ReactNode;
}) {
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (connected) {
            anim.setValue(1);
            return;
        }
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: false }),
                Animated.timing(anim, { toValue: 0, duration: 700, useNativeDriver: false }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [connected]);

    const borderColor = anim.interpolate({
        inputRange: [0, 1],
        outputRange: ['transparent', connected ? '#22C55E' : '#90D5FF'],
    });

    return (
        <TouchableOpacity onPress={onPress} disabled={connected} activeOpacity={0.7}>
            <Animated.View style={[styles.deviceBorder, { borderColor }]}>
                {children}
            </Animated.View>
        </TouchableOpacity>
    );
}

const FITTING_IMAGES = [
    require('../../../assets/fittingInstructions/1.png'),
    require('../../../assets/fittingInstructions/2.png'),
    require('../../../assets/fittingInstructions/3.png'),
    require('../../../assets/fittingInstructions/4.png'),
    require('../../../assets/fittingInstructions/5.png'),
    require('../../../assets/fittingInstructions/6.png'),
    require('../../../assets/fittingInstructions/7.png'),
    require('../../../assets/fittingInstructions/8.png'),
    require('../../../assets/fittingInstructions/9.png'),
];

const Index = () => {
    const { width, height } = useWindowDimensions();
    const [showDeviceModal, setShowDeviceModal] = useState(false);
    const [showUserGuide, setShowUserGuide] = useState(false);
    const [showFittingInstructions, setShowFittingInstructions] = useState(false);
    const [fittingPage, setFittingPage] = useState(0);
    const [signOut, setSignOut] = useState(false);

    const {
        requestPermissions,
        scanForPeripherals,
        allDevices,
        connectedVest,
        connectedLeftCap,
        connectedRightCap,
        connectVest,
        connectLeftCap,
        connectRightCap,
    } = useBLEContext();

    const { logout } = useAuth();

    const scanForDevices = async () => {
        const granted = await requestPermissions();
        if (granted) scanForPeripherals();
    };

    // Returns the first scanned device not already assigned to a slot
    const nextAvailable = (): Device | null => {
        const used = new Set([connectedVest?.id, connectedLeftCap?.id, connectedRightCap?.id]);
        return allDevices.find(d => !used.has(d.id)) ?? null;
    };

    const allConnected = !!(connectedVest && connectedLeftCap && connectedRightCap);

    return (
        <View className="flex-1">
            <View style={styles.header}>
                <Text style={styles.headerTitle}>More</Text>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={true}
                contentContainerStyle={{ minHeight: "100%", paddingBottom: 10 }}
            >
                <Text style={styles.sectionHeader}>MY REPSENSE</Text>

                <Pressable
                    style={styles.connectionButton}
                    onPress={() => {
                        setShowDeviceModal(true);
                        scanForDevices();
                    }}
                >
                    <Text style={styles.connectionStatus}>
                        <Ionicons
                            name={allConnected ? "checkmark-circle" : "close-circle"}
                            size={30}
                            color={allConnected ? "#22C55E" : "#EF4444"}
                        />
                    </Text>
                    <Text style={styles.buttonName}>RepSense Devices</Text>
                    <Text style={styles.icon}>
                        <MaterialCommunityIcons name="bluetooth-connect" size={35} />
                    </Text>
                </Pressable>

                <Text style={styles.sectionHeader}>HELP & SUPPORT</Text>

                <Pressable style={styles.genericButton} onPress={() => setShowUserGuide(true)}>
                    <Text style={styles.buttonIcon}>
                        <MaterialCommunityIcons name="comment-question-outline" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>User Guide</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>

                <Pressable style={styles.genericButton} onPress={() => setShowFittingInstructions(true)}>
                    <Text style={styles.buttonIcon}>
                        <MaterialCommunityIcons name="hanger" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>Fitting Instructions</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>

                <Text style={styles.sectionHeader}>SETTINGS</Text>

                <Pressable
                    style={styles.genericButton}
                    onPress={() => router.push({ pathname: '/more/settings' })}
                >
                    <Text style={styles.buttonIcon}>
                        <Ionicons name="settings" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>Settings</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>

                <Pressable
                    style={styles.genericButton}
                    onPress={() => router.push({ pathname: '/more/myInfo' })}
                >
                    <Text style={styles.buttonIcon}>
                        <MaterialIcons name="person-outline" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>My Info</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>

                <Pressable
                    style={styles.genericButton}
                    onPress={() => router.push({ pathname: '/more/appleHealth' })}
                >
                    <Text style={styles.buttonIcon}>
                        <MaterialCommunityIcons name="table-heart" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>Connect to Apple Health</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>

                <Pressable style={styles.genericButton} onPress={() => setSignOut(true)}>
                    <Text style={styles.buttonIcon}>
                        <Octicons name="sign-out" size={35} />
                    </Text>
                    <Text style={styles.buttonName}>Sign Out</Text>
                    <Text style={styles.icon}>
                        <FontAwesome name="angle-right" size={20} />
                    </Text>
                </Pressable>
            </ScrollView>

            {/* RepSense Devices Modal */}
            <Modal
                visible={showDeviceModal}
                animationType="slide"
                presentationStyle="formSheet"
                onRequestClose={() => setShowDeviceModal(false)}
                allowSwipeDismissal={true}
            >
                <View style={styles.modalContainer}>
                    <View style={styles.modalHeader}>
                        <Pressable onPress={() => setShowDeviceModal(false)}>
                            <Text style={styles.closeButton}>Close</Text>
                        </Pressable>
                        <Text style={styles.modalTitle}>RepSense Devices</Text>
                    </View>

                    <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
                        {/* Vest */}
                        <Text style={[styles.modalTitleSmall, { marginTop: 24 }]}>
                            Wearable Unit
                        </Text>
                        <View style={styles.deviceRow}>
                            <ConnectableDevice
                                connected={!!connectedVest}
                                onPress={() => {
                                    const d = nextAvailable();
                                    if (d) connectVest(d);
                                }}
                            >
                                <Image
                                    style={styles.connectionImage}
                                    source={require('../../../assets/images/WPU.png')}
                                />
                            </ConnectableDevice>
                        </View>
                        <Text style={styles.deviceStatusText}>
                            {connectedVest ? `Connected: ${connectedVest.name ?? connectedVest.id}` : 'Tap to connect'}
                        </Text>

                        {/* Caps */}
                        <Text style={[styles.modalTitleSmall, { marginTop: 28 }]}>
                            Barbell Units
                        </Text>
                        <View style={styles.capsRow}>
                            <View style={styles.capSlot}>
                                <ConnectableDevice
                                    connected={!!connectedLeftCap}
                                    onPress={() => {
                                        const d = nextAvailable();
                                        if (d) connectLeftCap(d);
                                    }}
                                >
                                    <Image
                                        style={styles.connectionImage}
                                        source={require('../../../assets/images/BSU_Left.png')}
                                    />
                                </ConnectableDevice>
                                <Text style={styles.deviceStatusText}>
                                    {connectedLeftCap
                                        ? `Connected: ${connectedLeftCap.name ?? connectedLeftCap.id}`
                                        : 'Tap to connect'}
                                </Text>
                            </View>

                            <View style={styles.capSlot}>
                                <ConnectableDevice
                                    connected={!!connectedRightCap}
                                    onPress={() => {
                                        const d = nextAvailable();
                                        if (d) connectRightCap(d);
                                    }}
                                >
                                    <Image
                                        style={styles.connectionImage}
                                        source={require('../../../assets/images/BSU_Right.png')}
                                    />
                                </ConnectableDevice>
                                <Text style={styles.deviceStatusText}>
                                    {connectedRightCap
                                        ? `Connected: ${connectedRightCap.name ?? connectedRightCap.id}`
                                        : 'Tap to connect'}
                                </Text>
                            </View>
                        </View>

                        {/* Scanning status */}
                        <View style={styles.scanStatus}>
                            <Text style={styles.connectionPendingMessage}>
                                {allDevices.length === 0
                                    ? 'Scanning for devices...'
                                    : `${allDevices.length} device(s) found nearby`}
                            </Text>
                        </View>
                    </ScrollView>
                </View>
            </Modal>

            {/* User Guide Modal */}
            <Modal
                visible={showUserGuide}
                animationType="slide"
                presentationStyle="formSheet"
                allowSwipeDismissal={true}
                onRequestClose={() => setShowUserGuide(false)}
            >
                <View style={styles.modalHeaderSmall}>
                    <Pressable onPress={() => setShowUserGuide(false)}>
                        <Text style={styles.modalBack}>Close</Text>
                    </Pressable>
                    <Text style={styles.modalTitleSmall}>User Guide</Text>
                </View>
            </Modal>

            {/* Fitting Instructions Modal */}
            <Modal
                visible={showFittingInstructions}
                animationType="slide"
                presentationStyle="fullScreen"
                onRequestClose={() => setShowFittingInstructions(false)}
            >
                <View style={{ flex: 1, backgroundColor: '#000' }}>
                    {/* Close button overlaid on top */}
                    <Pressable
                        style={styles.fittingClose}
                        onPress={() => { setShowFittingInstructions(false); setFittingPage(0); }}
                    >
                        <Text style={styles.fittingCloseText}>Close</Text>
                    </Pressable>

                    {/* Swipeable images */}
                    <ScrollView
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={e => {
                            const page = Math.round(e.nativeEvent.contentOffset.x / width);
                            setFittingPage(page);
                        }}
                        style={{ flex: 1 }}
                    >
                        {FITTING_IMAGES.map((src, i) => (
                            <Image
                                key={i}
                                source={src}
                                style={{ width, height, resizeMode: 'contain' }}
                            />
                        ))}
                    </ScrollView>

                    {/* Page dots */}
                    <View style={styles.dotsRow}>
                        {FITTING_IMAGES.map((_, i) => (
                            <View
                                key={i}
                                style={[styles.dot, i === fittingPage && styles.dotActive]}
                            />
                        ))}
                    </View>
                </View>
            </Modal>

            {/* Sign Out Modal */}
            <Modal
                visible={signOut}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setSignOut(false)}
            >
                <View style={{ height: "100%", width: "100%", justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.3)' }}>
                    <Pressable style={styles.signOutButtonContainer} onPress={() => logout()}>
                        <Text style={{ fontSize: 20, color: '#0179FC', alignSelf: 'center' }}>
                            Sign Out
                        </Text>
                    </Pressable>
                    <Pressable style={styles.signOutButtonContainer} onPress={() => setSignOut(false)}>
                        <Text style={{ fontSize: 20, color: '#0179FC', alignSelf: 'center', fontWeight: 'bold' }}>
                            Cancel
                        </Text>
                    </Pressable>
                    <View style={{ height: 25 }} />
                </View>
            </Modal>
        </View>
    );
}

export default Index;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FCFF',
    },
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
    sectionHeader: {
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        fontSize: 15,
        marginLeft: 25,
        marginTop: 35,
        marginBottom: 10,
    },
    connectionButton: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        width: "100%",
        height: 80,
        borderColor: '#8AA6B5',
        borderWidth: 0.25,
        borderTopWidth: 0,
        alignItems: 'center',
    },
    genericButton: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        width: "100%",
        height: 65,
        borderColor: '#8AA6B5',
        borderWidth: 0.25,
        borderTopWidth: 0,
        alignItems: 'center',
    },
    connectionStatus: {
        marginLeft: 25,
    },
    buttonName: {
        marginLeft: 20,
        fontFamily: 'Avenir',
        fontSize: 15,
        fontWeight: 'bold',
    },
    buttonIcon: {
        marginLeft: 20,
        color: "#8AA6B5",
    },
    icon: {
        marginLeft: 'auto',
        marginRight: 20,
        color: "#8AA6B5",
    },
    modalContainer: {
        width: "100%",
        height: '100%',
        backgroundColor: '#FFFFFF',
    },
    modalHeader: {
        flexDirection: 'column',
        height: "17%",
        width: "100%",
        borderWidth: 1,
        borderColor: "#D3D3D3",
    },
    modalTitle: {
        fontSize: 33,
        fontWeight: 'bold',
        color: "#121F38",
        marginLeft: 25,
        marginTop: "auto",
        marginBottom: 25,
        fontFamily: 'Avenir',
    },
    closeButton: {
        marginLeft: 25,
        fontSize: 17,
        marginTop: 25,
        color: "#8AA6B5",
        fontFamily: 'Avenir',
        fontWeight: '500',
    },
    deviceBorder: {
        borderWidth: 3,
        borderRadius: 14,
        padding: 8,
    },
    connectionImage: {
        width: 110,
        height: 110,
    },
    deviceRow: {
        alignItems: 'center',
        marginTop: 12,
    },
    capsRow: {
        flexDirection: 'row',
        justifyContent: 'space-evenly',
        marginTop: 12,
    },
    capSlot: {
        alignItems: 'center',
    },
    deviceStatusText: {
        marginTop: 8,
        fontSize: 12,
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        textAlign: 'center',
    },
    scanStatus: {
        marginTop: 24,
        alignItems: 'center',
    },
    signOutButtonContainer: {
        width: '95%',
        alignSelf: 'center',
        justifyContent: 'center',
        backgroundColor: '#F8FCFF',
        height: 55,
        borderRadius: 15,
        marginBottom: 10,
    },
    modalHeaderSmall: {
        backgroundColor: '#DFE9EF',
        height: '7%',
        width: '100%',
        justifyContent: 'center',
    },
    modalBack: {
        position: 'absolute',
        marginLeft: 20,
        fontFamily: 'Avenir',
        fontSize: 16,
        fontWeight: 'bold',
        flexDirection: 'row',
        alignItems: 'center',
    },
    modalTitleSmall: {
        alignSelf: 'center',
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
    connectionPendingMessage: {
        fontSize: 14,
        fontFamily: 'Avenir',
        color: '#5C697D',
    },
    fittingClose: {
        position: 'absolute',
        top: 60,
        left: 20,
        zIndex: 10,
        backgroundColor: 'rgba(0,0,0,0.45)',
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 6,
    },
    fittingCloseText: {
        color: '#FFF',
        fontFamily: 'Avenir',
        fontWeight: '600',
        fontSize: 15,
    },
    dotsRow: {
        position: 'absolute',
        bottom: 40,
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: 'rgba(255,255,255,0.4)',
    },
    dotActive: {
        backgroundColor: '#FFF',
        width: 10,
        height: 10,
        borderRadius: 5,
    },
});
