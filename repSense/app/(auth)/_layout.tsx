import {View, Text} from 'react-native'
import React from 'react'
import {Stack, Tabs} from "expo-router";
import {ImageBackground} from "expo-image";
import {Entypo, FontAwesome, FontAwesome6, Ionicons, MaterialCommunityIcons} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";

const _Layout = () => {
    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name = "login" />
            <Stack.Screen name = "register" />
        </Stack>
    )
}
export default _Layout
