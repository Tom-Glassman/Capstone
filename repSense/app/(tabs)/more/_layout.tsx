import {View, Text, StyleSheet, TouchableOpacity} from 'react-native'
import React from 'react'
import {router, Stack} from 'expo-router'
import {FontAwesome, Ionicons} from "@expo/vector-icons";

const _Layout = () => {
    return (
        <Stack>
            <Stack.Screen
                name = 'index'
                options = {{
                    headerShown: false,
                }}
            />
            <Stack.Screen
                name = 'settings'
                options = {{
                    headerBackTitle: 'More',
                    header: () => (
                        <View className = 'flex-1'>
                            <View style = {styles.header}>
                                <TouchableOpacity
                                    style = {styles.backButton}
                                    onPress={() => {router.back()}}
                                >
                                    <FontAwesome name = 'angle-left' size={28} color = '#121F38' style ={{fontWeight: 'bold'}}/>
                                    <Text style = {styles.backTitle}>More</Text>
                                </TouchableOpacity>

                                <Text style = {styles.title}>Settings</Text>
                            </View>
                        </View>

                    )

                }}
            />
            <Stack.Screen
                name = 'myInfo'
                options = {{
                    headerBackTitle: 'More',
                    header: () => (
                        <View className = 'flex-1'>
                            <View style = {styles.header}>
                                <TouchableOpacity
                                    style = {styles.backButton}
                                    onPress={() => {router.back()}}
                                >
                                    <FontAwesome name = 'angle-left' size={28} color = '#121F38' style ={{fontWeight: 'bold'}}/>
                                    <Text style = {styles.backTitle}>More</Text>
                                </TouchableOpacity>

                                <Text style = {styles.title}>My Info</Text>
                            </View>
                        </View>

                    )

                }}
            />
            <Stack.Screen
                name = 'appleHealth'
                options = {{
                    headerBackTitle: 'More',
                    header: () => (
                        <View className = 'flex-1'>
                            <View style = {styles.header}>
                                <TouchableOpacity
                                    style = {styles.backButton}
                                    onPress={() => {router.back()}}
                                >
                                    <FontAwesome name = 'angle-left' size={28} color = '#121F38' style ={{fontWeight: 'bold'}}/>
                                    <Text style = {styles.backTitle}>More</Text>
                                </TouchableOpacity>

                                <Text style = {styles.title}>Connect to Apple Health</Text>
                            </View>
                        </View>

                    )

                }}
            />

        </Stack>
    )
}
export default _Layout

const styles = StyleSheet.create({
    header: {
        justifyContent: 'flex-end',
        width: '100%',
        height: 100,
        backgroundColor: '#DFE9EF',
    },
    title: {
        alignSelf: 'center',
        marginBottom: 10,
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
    backButton: {
        position: 'absolute',
        left: 16,
        bottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backTitle: {
        marginLeft: 4,
        fontSize: 16,
        color: '#121F38',
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        marginTop: 2
    },

})