import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Image,
    Pressable,
    Modal
} from 'react-native'
import React, {useRef, useState} from 'react'
import {FontAwesome, FontAwesome5, Ionicons, MaterialCommunityIcons, MaterialIcons, Octicons} from "@expo/vector-icons";
import {router} from 'expo-router'
import {useAuth} from "@/context/AuthContext";
import useBLE from "./useBLE"




const Index = () => {
    const [ showCapConnection, setShowCapConnection ] = useState(false)
    const [ showVestConnection, setShowVestConnection ] = useState(false)
    const [ showUserGuide, setShowUserGuide ] = useState(false)
    const [ showFittingInstructions, setShowFittingInstructions ] = useState(false)

    // Using Routing / Need to use Dev Build
    const [ connectToAppleHealth, setConnectToAppleHealth ] = useState(false)
    const [ signOut, setSignOut ] = useState(false)

    const [connectedStatus, setConnectedStatus ] = useState({
        vest: false,
        leftCap: false,
        rightCap: false,
    })
    const {
        requestPermissions,
        scanForPeripherals,
        allDevices,
        connectToDevice,
        connectedDevice,
        position,
    } = useBLE();

    const scanForDevices = async () => {
        const isPermissionEnabled = await requestPermissions();
        if (isPermissionEnabled) {
            scanForPeripherals()
        }
    }

    function ConnectionMessage() {
        if (!connectedDevice) {
            return (
                <View>
                    <Text style = {[styles.modalTitleSmall, {marginTop: 20}]}>Connecting to RepSense Devices</Text>
                    <View style = {{
                        backgroundColor: '#FAFAFC',
                        height: 100,
                        width: '90%',
                        justifyContent: 'space-evenly',
                        paddingLeft: 20,
                        alignSelf: 'center',
                        marginTop: 10
                    }}>
                        <Text style = {styles.connectionPendingMessage}>
                            1.  Make sure devices are charged
                        </Text>
                        <Text style = {styles.connectionPendingMessage}>
                            2.  Hold your phone near the wearable unit
                        </Text>

                    </View>
                </View>
                )
        } else {
            return(
                <View>
                    <Text style = {[styles.modalTitleSmall, {marginTop: 20}]}>Devices Connected</Text>
                </View>
                )
        }
    }


    const { logout } = useAuth();

    return (
        <View
            className = "flex-1"
        >
            <View
                style = {styles.header}
            >
                <Text style = {styles.headerTitle}>
                    More
                </Text>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={true}
                contentContainerStyle = {{
                    minHeight: "100%",
                    paddingBottom: 10,
                }}
            >

                <Text style={styles.sectionHeader}>
                    MY REPSENSE
                </Text>

                {/*Cap Connection Button*/}
                <Pressable
                    style = {styles.connectionButton}
                    onPress = {() =>
                    {
                        setShowCapConnection(true);
                        scanForDevices();
                    }}
                >
                    <Text style = {styles.connectionStatus}>
                        <Ionicons
                            name = {(connectedStatus.leftCap && connectedStatus.rightCap && connectedStatus.vest) ? "checkmark-circle" : "close-circle"}
                            size = {30}
                            color = {(connectedStatus.leftCap && connectedStatus.rightCap && connectedStatus.vest) ? "#22C55E" : "#EF4444"}
                        />
                    </Text>
                    <Text style = {styles.buttonName}>
                        RepSense Devices
                    </Text>
                    <Text style = {styles.icon}>
                        <MaterialCommunityIcons name = "bluetooth-connect"
                                                size = {35}
                        />
                    </Text>
                </Pressable>

                {/*/!* Vest Connection Button*!/*/}
                {/*<Pressable style = {styles.connectionButton}*/}
                {/*           onPress={() => setShowVestConnection(true)}>*/}
                {/*    <Text style = {styles.connectionStatus}>*/}
                {/*        <Ionicons*/}
                {/*            name = {connectedStatus.vest ? "checkmark-circle" : "close-circle"}*/}
                {/*            size = {30}*/}
                {/*            color = {connectedStatus.vest ? "#22C55E" : "#EF4444"}*/}
                {/*        />*/}
                {/*    </Text>*/}
                {/*    <Text style = {styles.buttonName}>*/}
                {/*        Vest*/}
                {/*    </Text>*/}
                {/*    <Text style = {styles.icon}>*/}
                {/*        <FontAwesome5 name = "vest-patches"*/}
                {/*                      size = {35}*/}
                {/*        />*/}
                {/*    </Text>*/}
                {/*</Pressable>*/}

                {/* Help & Support Header*/}
                <Text
                    style = {styles.sectionHeader}
                >
                    HELP & SUPPORT
                </Text>
                <Pressable
                    style = {styles.genericButton}
                    onPress = {() => setShowUserGuide(true)}
                >
                    <Text style = {styles.buttonIcon}>
                        <MaterialCommunityIcons name="comment-question-outline" size = {35}/>
                    </Text>
                    <Text style = {styles.buttonName}>
                        User Guide
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>

                {/* Fitting Instructions Button*/}
                <Pressable style = {styles.genericButton}
                           onPress={() => setShowFittingInstructions(true)}>
                    <Text style = {styles.buttonIcon}>
                        <MaterialCommunityIcons name="hanger"
                                                size = {35}/>
                    </Text>
                    <Text style = {styles.buttonName}>
                        Fitting Instructions
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>

                {/* Settings Header*/}
                <Text style = {styles.sectionHeader}>
                    SETTINGS
                </Text>

                {/* Settings Button*/}
                <Pressable style = {styles.genericButton}
                           //onPress={() => setShowSettings(true)}
                    onPress={() =>
                        router.push({
                            pathname: '/more/settings',

                        })
                    }
                >
                    <Text style = {styles.buttonIcon}>
                        <Ionicons name="settings"
                                  size = {35}/>
                    </Text>
                    <Text style = {styles.buttonName}>
                        Settings
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>

                {/* My Info Button*/}
                <Pressable style={styles.genericButton}
                           //onPress={() => setMyInfo(true)}
                           onPress={() =>
                               router.push({
                                   pathname: '/more/myInfo',

                               })
                           }
                >
                    <Text style = {styles.buttonIcon}>
                        <MaterialIcons name = "person-outline"
                                       size = {35}/>
                    </Text>
                    <Text style = {styles.buttonName}>
                        My Info
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>

                {/* Connect to Apple Health Button*/}
                <Pressable style = {styles.genericButton}
                           //onPress = {() => setConnectToAppleHealth(true)}
                           onPress={() =>
                               router.push({
                                   pathname: '/more/appleHealth',

                               })
                           }
                >
                    <Text style = {styles.buttonIcon}>
                        <MaterialCommunityIcons name="table-heart"
                                                size = {35} />
                    </Text>
                    <Text style = {styles.buttonName}>
                        Connect to Apple Health
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>

                {/* Sign Out Button*/}
                <Pressable style = {styles.genericButton}
                           onPress={() => setSignOut(true)}>
                    <Text style = {styles.buttonIcon}>
                        <Octicons name="sign-out"
                                  size = {35}/>
                    </Text>
                    <Text style = {styles.buttonName}>
                        Sign Out
                    </Text>
                    <Text style = {styles.icon}>
                        <FontAwesome name="angle-right"
                                     size = {20}/>
                    </Text>
                </Pressable>
            </ScrollView>

            {/*Modals*/}
            {/*Barbell Cap Modal*/}
            <Modal
                visible = {showCapConnection}
                animationType = "slide"
                presentationStyle="formSheet"
                onRequestClose = {() => setShowCapConnection(false)}
                allowSwipeDismissal = {true}
            >
                <View style = {styles.modalContainer}>
                    <View style = {styles.modalHeader}>
                        <Pressable
                            onPress = {() => setShowCapConnection(false)}
                        >
                            <Text style = {styles.closeButton}>
                                Close
                            </Text>
                        </Pressable>
                        <Text style = {styles.modalTitle}>
                            RepSense Devices
                        </Text>
                    </View>
                    <ScrollView
                        showsVerticalScrollIndicator={true}
                        contentContainerStyle = {{
                            minHeight: "100%",
                            paddingBottom: 10,
                        }}>
                        <View>
                            <View style = {styles.deviceConnection}>
                                <Text style = {styles.modalTitleSmall}>RepSense Wearable Unit</Text>
                                <Image
                                    style = {[styles.connectionImage, {marginTop: 30}]}
                                    source = {require('../../../assets/images/Vest.png')} />
                            </View>
                            <View style = {styles.deviceConnection}>
                                <Text style = {styles.modalTitleSmall}>RepSense Cap Units</Text>
                                <View
                                    style = {{flexDirection: 'row', justifyContent: 'space-evenly', width: '100%'}}
                                >
                                    <Image
                                        style = {[styles.connectionImage, {marginTop: 30}]}
                                        source = {require('../../../assets/images/CapVector.png')} />
                                    <Image
                                        style = {[styles.connectionImage, {marginTop: 30}]}
                                        source = {require('../../../assets/images/CapVector.png')} />
                                </View>
                            </View>
                        </View>
                        <ConnectionMessage />
                        <Pressable
                            onPress = {() => setConnectedStatus(
                                prev => ({...prev, vest: !prev.vest, leftCap: !prev.leftCap, rightCap: !prev.rightCap }),)}
                        >
                            {/*<View style = {styles.connectButton}></View>*/}
                        </Pressable>

                        {allDevices.map(device => (
                            <Pressable
                                key = {device.id}
                                style = {styles.connectButton}
                                onPress = {() =>
                                    connectToDevice(device)
                                    }
                            >
                                <Text>
                                    {device.name ?? "Unknown Device"}
                                </Text>
                            </Pressable>
                            // <Text key = {device.id}> {device.name ?? "UnknownDevice"} </Text>
                        ))}
                        <Text>{position}</Text>

                    </ScrollView>
                </View>
            </Modal>

            {/*/!*Vest Modal*!/*/}
            {/*<Modal*/}
            {/*    visible = {showVestConnection}*/}
            {/*    animationType = "slide"*/}
            {/*    presentationStyle="formSheet"*/}
            {/*    onRequestClose = {() => setShowVestConnection(false)}*/}
            {/*    allowSwipeDismissal = {true}*/}
            {/*>*/}
            {/*    <View style = {styles.modalContainer}>*/}
            {/*        <View style = {styles.modalHeader}>*/}
            {/*            <Pressable*/}
            {/*                onPress = {() => setShowVestConnection(false)}*/}
            {/*            >*/}
            {/*                <Text style = {{*/}
            {/*                    marginLeft: 15,*/}
            {/*                    fontSize: 17,*/}
            {/*                    marginTop: 25,*/}
            {/*                    color: "#494C65"*/}
            {/*                }}>*/}
            {/*                    Close*/}
            {/*                </Text>*/}
            {/*            </Pressable>*/}
            {/*            <Text style = {styles.modalTitle}>*/}
            {/*                My RepSense Vest*/}
            {/*            </Text>*/}
            {/*        </View>*/}
            {/*        <ScrollView*/}
            {/*            className = "flex-1"*/}
            {/*            showsVerticalScrollIndicator={false}*/}
            {/*            contentContainerStyle={{*/}
            {/*                minHeight : "100%",*/}
            {/*                paddingBottom: 10*/}
            {/*            }}*/}
            {/*        >*/}
            {/*            <View style = {{alignItems: 'center'}}>*/}
            {/*                <Image*/}
            {/*                    style = {styles.connectionImage}*/}
            {/*                    source = {require('../../../assets/images/Vest.png')}*/}
            {/*                />*/}
            {/*            </View>*/}
            {/*            <Pressable*/}
            {/*                style = {styles.connectButton}*/}
            {/*                onPress = {() => setConnectedStatus(*/}
            {/*                    prev => ({...prev, vest: !prev.vest}))}*/}
            {/*            >*/}
            {/*                <Text> Connect to Vest</Text>*/}
            {/*            </Pressable>*/}
            {/*        </ScrollView>*/}
            {/*    </View>*/}
            {/*</Modal>*/}

            {/* User Guide Modal*/}
            <Modal
                visible = {showUserGuide}
                animationType = "slide"
                presentationStyle = "formSheet"
                allowSwipeDismissal = {true}
                onRequestClose = {() => setShowUserGuide(false)}
            >
                <View
                    style = {styles.modalHeaderSmall}
                >
                    <Pressable
                        onPress = {() => setShowUserGuide(false)}
                    >
                        <Text style = {styles.modalBack}>
                            Close
                        </Text>
                    </Pressable>
                    <Text style = {styles.modalTitleSmall}>
                        User Guide
                    </Text>
                </View>
            </Modal>

            {/* Fitting Instructions Modal*/}
            <Modal
                visible = {showFittingInstructions}
                animationType = "slide"
                presentationStyle = "formSheet"
                allowSwipeDismissal = {true}
                onRequestClose = {() => setShowFittingInstructions(false)}
            >
                <View
                    style = {styles.modalHeaderSmall}
                >
                    <Pressable
                        onPress = {() => setShowFittingInstructions(false)}
                    >
                        <Text style = {styles.modalBack}>
                            Close
                        </Text>
                    </Pressable>
                    <Text style = {styles.modalTitleSmall}>
                        Fitting Instructions
                    </Text>
                </View>
            </Modal>

            {/* Sign Out Modal*/}
            <Modal
                visible = {signOut}
                animationType = "fade"
                transparent = {true}
                onRequestClose = {() => setSignOut(false)}
            >
                <View
                    style = {{
                        height: "100%",
                        width: "100%",
                        justifyContent: 'flex-end',
                        backgroundColor: 'rgba(0,0,0, 0.3)'
                    }}>
                    <Pressable
                        style = {styles.signOutButtonContainer}
                        onPress={() => {logout()}}
                    >
                        <Text
                            style = {{
                                fontSize: 20,
                                color: '#0179FC',
                                alignSelf: 'center'
                            }}
                        >
                            Sign Out
                        </Text>
                    </Pressable>
                    <Pressable
                        style = {styles.signOutButtonContainer}
                        onPress={() => setSignOut(false)}>
                        <Text
                            style = {{
                                fontSize: 20,
                                color: '#0179FC',
                                alignSelf: 'center',
                                fontWeight: 'bold',
                            }}
                        >
                            Cancel
                        </Text>
                    </Pressable>
                    <View
                        style = {{height: 25}}
                    >
                    </View>
                </View>
            </Modal>
        </View>


    )
}
export default Index


const styles= StyleSheet.create ({
    container: {
        flex : 1,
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
        justifyContent: 'flex-start',
    },
    buttonIcon: {
        marginLeft: 20,
        color: "#8AA6B5"
    },
    icon: {
        marginLeft: 'auto',
        marginRight: 20,
        color: "#8AA6B5",
    },

    // Modals
    modalContainer : {
        width: "100%",
        height: '100%',
        backgroundColor: '#FFFFFF'
    },

    modalHeader : {
        flexDirection: 'column',
        height: "17%",
        width: "100%",
        borderWidth: 1,
        borderColor: "#D3D3D3"
    },
    modalTitle : {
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
        fontWeight: 500,
    },
    connectButton: {
        alignSelf: 'center',
        flexDirection: 'row',
        backgroundColor: '#90D5FF',
        borderRadius: 5,
        padding: 15,
        marginTop: 10,
    },
    connectionImage : {
        width: 110,
        height: 110,
    },
    signOutButtonContainer: {
        width: '95%',
        alignSelf: 'center',
        justifyContent: 'center',
        backgroundColor: '#F8FCFF',
        height: 55,
        borderRadius: 15,
        marginBottom: 10
    },

    modalHeaderSmall: {
        //flexDirection: 'row',
        backgroundColor: '#DFE9EF',
        height: '7%',
        width: '100%',
        justifyContent: 'center',
        //alignSelf: 'center',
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
    deviceConnection: {
        alignItems: 'center',
        justifyContent: 'center',
        height: 200,
        borderColor: '#8AA6B5',
        //borderWidth: 0.5,
    },
    connectionPendingMessage: {
        fontSize: 16,
        fontFamily: 'Avenir',
        color: '#5C697D'
    }
})
