import {View, Text, StyleSheet, ScrollView, Image, LayoutRectangle, Pressable, TouchableOpacity} from 'react-native'
import React, {useRef, useState} from 'react'
import {SafeAreaView} from "react-native-safe-area-context";
import {useNavigation} from "@react-navigation/native";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import {LinearGradient} from "expo-linear-gradient";
import {ImageBackground} from "expo-image";


function Pathway({id}: {id: string}) {
    const exercise = EX.find(i => i.id == id)
    return (
        <View>
            <View
                style = {{
                    flexDirection: 'row',
                    justifyContent: 'center',
                }}
            >
                <View
                    style = {styles.pathPill}
                >
                    <View style = {{
                        flexDirection: 'row',
                        justifyContent: 'space-between'
                    }}>
                        <View>
                            <Text style = {styles.subHeading}>
                                PATHWAY
                            </Text>
                            <Text style = {styles.pathHeading}>
                                {exercise?.name}
                            </Text>
                        </View>
                    </View>


                </View>




            </View>

            <View
                style = {styles.pillConnector}
            >
            </View>
            <View>
                {exercise?.paths.map((path, index) =>
                    <View
                        key = {path}
                    >
                        <BounceButton
                            onPress={() => {}}
                        >
                            <View style = {styles.skillPill}>
                                <Text
                                    style = {styles.subHeading}
                                >
                                    SKILL {index + 1}
                                </Text>
                                <Text
                                    style = {styles.pathHeading}
                                >
                                    {path}
                                </Text>
                            </View>
                        </BounceButton>
                        {index !== exercise?.paths.length - 1 && (
                            <View style = {styles.pillConnector}></View>
                        )}
                    </View>
                )}
            </View>
        </View>
    )
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function BounceButton({ children, onPress } : {children: any, onPress: any}) {
    const scale = useSharedValue(1);
    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{scale: scale.value}],
        }
    })
    return(
        <AnimatedPressable
            style = {animatedStyle}
            onPressIn = {() => {
                scale.value = withSpring(0.9);
            }}
            onPressOut = {() => {
                scale.value = withSpring(1);
            }}
            onPress={onPress}
            >
            {children}
        </AnimatedPressable>
    )
}

const EX = [
    {
        id: "bench",
        name: "Bench Press",
        route: "Benching",
        paths: ["Form", "Muscle", "Strength"],
        icon: require("../../../assets/customIcons/bench.png"),
    },
    {
        id: "curl",
        name: "Barbell Curl",
        route: "Curl",
        paths: ["Form", "Muscle", "Strength"],
        icon: require("../../../assets/customIcons/curl.png"),
    },
    {
        id: "closeBench",
        name: "Close-Grip Bench",
        route: "closeBench",
        paths: ["Form", "Muscle", "Strength"],
        icon: require("../../../assets/customIcons/closeBench.png"),
    },
    {
        id: "closeCurl",
        name: "Close-Grip Curl",
        route: "closeCurl",
        paths: ["Form", "Muscle", "Strength"],
        icon: require("../../../assets/customIcons/curl.png"),
    },
    {
        id: "squat",
        name: "Squat",
        route: "squat",
        paths: ["Form", "Muscle", "Strength"],
        icon: require("../../../assets/customIcons/squat.png"),
    },
] as const;

const Index = () => {



    type SectionID = typeof EX[number]["id"];

    const navigation = useNavigation();
    const scrollRef = useRef<ScrollView>(null);

    const [activeTab, setActiveTab] = useState<SectionID>("bench");

    const buttonLayouts = useRef<Record<string, LayoutRectangle>>({});

    const activeButton = EX.find(s => s.id === activeTab);

    return (
        <View
            style = {styles.container}
        >
            <View style = {styles.header}>
                <SafeAreaView style = {{padding: 0}}>
                    <Text style = {styles.headerTitle}>
                        Coaching
                    </Text>

                    {/*Horizontal Scroll for Exercise*/}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{
                            //minWidth: "150%",
                            //justifyContent: 'space-evenly',
                            marginTop: 20,
                            gap: 10,
                            marginHorizontal: 15,
                        }}
                    >

                        {EX.map((ex) => {
                            const isActive = ex.id === activeTab;
                            return (
                                <Pressable
                                    key = {ex.id}
                                    id = {ex.id}
                                    onLayout={(e) => {
                                        buttonLayouts.current[ex.id] = e.nativeEvent.layout;
                                    }}
                                    onPress = {() => {
                                        setActiveTab(ex.id);
                                    }}
                                    style = {[styles.exercisePill, isActive && styles.activeExercisePill]}
                                >
                                    <Image
                                        style = {styles.icon}
                                        source = {(ex.icon)}
                                    >
                                    </Image>
                                    <Text
                                        style ={[
                                            styles.nonActivePillText,
                                            isActive && styles.activePillText,
                                        ]}
                                    >
                                        {ex.name.toUpperCase()}
                                    </Text>

                                </Pressable>
                                )
                        })}
                    </ScrollView>
                </SafeAreaView>
            </View>

            <ScrollView
                className = 'flex-1'
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                    minHeight: "100%",
                    paddingBottom: 10,
                }}
            >
                <Pathway
                    id = {activeTab}
                />
            </ScrollView>

        </View>
    )
}
export default Index

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF',
    },
    header: {
        width: "100%",
        height: "21%",
        backgroundColor: "#DFE9EF",
    },
    headerTitle: {
        marginTop: 5,
        alignSelf: 'center',
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
    exercisePill: {
        flexDirection: 'row',
        alignSelf: 'center',
        alignItems: 'center',
        height: 47,
        justifyContent: 'center',
        //paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 30,
        backgroundColor: '#F8FCFF',
        marginBottom: 22
    },
    activeExercisePill: {
        flexDirection: 'row',
        alignSelf: 'center',
        alignItems: 'center',
        height: 47,
        justifyContent: 'center',
        //paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 30,
        backgroundColor: '#44586B',
        marginBottom: 22
    },
    nonActivePillText: {
        fontSize: 14,
        color: "#5D7C95",
        fontWeight: 800,
        fontFamily: 'Avenir',
    },
    activePillText: {
        fontSize: 14,
        color: "#F8FCFF",
        fontWeight: 800,
        fontFamily: 'Avenir',
    },
    icon: {
      height: 30,
      width: 30,
    },

    //Pathway
    pathPill: {
        marginTop: 15,
        alignSelf: 'center',
        width: "90%",
        paddingHorizontal: 15,
        height: 80,
        backgroundColor: '#F8FCFF',
        borderRadius: 40,
        justifyContent: 'center',
        paddingLeft: 25,
    },
    subHeading: {
        justifyContent: 'center',
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#8AA6B5",
        fontSize: 12,
    },
    pathHeading: {
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#121F38",
        fontSize: 15,
    },
    pillConnector: {
      alignSelf: 'center',
      height: 20,
      width: 10,
      backgroundColor: '#F8FCFF',
    },
    skillPill: {
        alignSelf: 'center',
        width: "90%",
        height: 150,
        paddingHorizontal: 15,
        backgroundColor: "#F8FCFF",
        borderRadius: 40,
        justifyContent: 'flex-start',
        paddingLeft: 25,
        paddingTop: 25
    }
})
