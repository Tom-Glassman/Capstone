import {View, Text} from 'react-native'
import React from 'react'
import {Tabs} from "expo-router";
import {ImageBackground} from "expo-image";
import {Entypo, FontAwesome, FontAwesome6, Ionicons, MaterialCommunityIcons} from "@expo/vector-icons";
import {LinearGradient} from "expo-linear-gradient";

const _Layout = () => {
    return (
        <Tabs screenOptions={{
            tabBarStyle: {
                //backgroundColor: "#2b2d3b",
                backgroundColor: "#F8FCFF",
                height: "10%",
            },
            //tabBarActiveTintColor: "#ddde68",
            tabBarActiveTintColor: "#0A6BCC",
            tabBarInactiveTintColor: "#5D7C95"
        }}
        >
            <Tabs.Screen
                name="index/index"
                options={{
                    title: 'Home',
                    headerShown: false,
                    tabBarIconStyle :{
                        alignItems:'center',
                        justifyContent:  'center',
                        top: "10%"
                    },
                    tabBarLabelStyle : {
                        alignItems: 'center',
                        justifyContent: 'center',
                        top: "15%"
                    },
                    tabBarIcon:
                        ({ color }) =>
                                <FontAwesome
                                    size = {28}
                                    name = "home"
                                    color={color}
                                />
                }}
            />
            <Tabs.Screen
                name="coaching/index"
                options={{
                    href: "/coaching",
                    title: 'Coaching',
                    tabBarIconStyle :{
                        alignItems:'center',
                        justifyContent:  'center',
                        top: "10%"
                    },
                    tabBarLabelStyle : {
                        alignItems: 'center',
                        justifyContent: 'center',
                        top: "15%"
                    },
                    headerShown: false,
                    tabBarIcon: ({color}) =>
                        <MaterialCommunityIcons
                            size = {28}
                            name = "target"
                            color={color} />
                }}
            />
            <Tabs.Screen
                name="lift"
                options={{
                    href: "/(tabs)/lift",
                    title: 'Lift',
                    tabBarIconStyle :{
                        alignItems:'center',
                        justifyContent:  'center',
                        top: "10%"
                    },
                    tabBarLabelStyle : {
                        alignItems: 'center',
                        justifyContent: 'center',
                        top: "15%"
                    },
                    headerShown: false,
                    tabBarIcon: ({ color}) =>
                        <MaterialCommunityIcons
                            size = {28}
                            name = "weight-lifter"
                            color={color} />
                }}
            />
            <Tabs.Screen
                name="community"
                options={{
                    href: "/(tabs)/community",
                    title: 'Community',
                    tabBarIconStyle :{
                        alignItems:'center',
                        justifyContent:  'center',
                        top: "10%"
                    },
                    tabBarLabelStyle : {
                        alignItems: 'center',
                        justifyContent: 'center',
                        top: "15%"
                    },
                    headerShown: false,
                    tabBarIcon: ({color}) =>
                        <FontAwesome6
                            size = {25}
                            name = "people-group"
                            color={color} />
                }}
            />

            <Tabs.Screen
                name="more"
                options={{
                    href: "/(tabs)/more",
                    title: 'More',
                    tabBarIconStyle :{
                        alignItems:'center',
                        justifyContent:  'center',
                        top: "10%"
                    },
                    tabBarLabelStyle : {
                        alignItems: 'center',
                        justifyContent: 'center',
                        top: "15%"
                    },
                    headerShown: false,
                    headerTintColor: 'white',
                    // headerStyle: {
                    //   backgroundColor: '#2b2d3b',
                    //     borderColor: '#494c65',
                    // },
                    tabBarIcon: ({color}) =>
                        <Entypo
                            size = {28}
                            name = "dots-three-horizontal"
                            color={color} />
                }}
            />
        </Tabs>
    )
}
export default _Layout
