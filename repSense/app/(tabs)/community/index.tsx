import {View, Text, StyleSheet, ScrollView, Pressable, Image, Modal} from 'react-native'
import React, {useState} from 'react'
import {FontAwesome, FontAwesome6} from "@expo/vector-icons";
import {router} from "expo-router";

const Index = () => {
const FRIENDS = [
    {
        key: "KK",
        name: "KK Porto",
        profilePhoto: require("../../../assets/profileImages/KK_profile.jpg")
    },
    {
        key: "Zak",
        name: "Zak Klusky",
        profilePhoto: require("../../../assets/profileImages/Zak_profile.jpg")
    },
    {
        key: "Connor",
        name: "Connor McEleney",
        profilePhoto: require("../../../assets/profileImages/Connor_profile.jpg")
    },
    {
        key: "Alex",
        name: "Alex Wise",
        profilePhoto: require("../../../assets/profileImages/Alex_profile.jpg")
    },
    {
        key: "Aaron",
        name: "Aaron Xu",
        profilePhoto: require("../../../assets/profileImages/Aaron_profile.jpg")
    }
]

    return (
        <View
            className = "flex-1"
        >
            <View
                style = {styles.header}
            >
                <Text
                    style = {styles.headerTitle}
                >
                    Community
                </Text>
            </View>
            <ScrollView
                style = {styles.container}
                showsVerticalScrollIndicator={true}
                contentContainerStyle = {{
                    minHeight: "100%",
                    paddingBottom: 10,
                }}
            >
                <Pressable
                    style = {styles.inviteFriendPill}
                >
                    <FontAwesome6
                        name = "people-pulling"
                        style = {styles.invitePillContent}
                    />
                    <Text
                        style = {styles.invitePillContent}
                    >
                        INVITE A FRIEND
                    </Text>
                </Pressable>

                {/* Friends */}
                <Pressable
                    style = {styles.friendsContainer}
                    onPress = {() => router.push({
                        pathname: '/community/friends'
                    })}
                >
                    <View style = {styles.subContainer}>
                        <Text style = {styles.sectionHeader}>
                            FRIENDS ({FRIENDS.length})
                        </Text>
                        <FontAwesome style = {styles.icon} name = 'angle-right'/>
                        {/*<View style = {{height: 100}}></View>*/}
                    </View>
                    <View
                        style = {styles.imageContainer}
                    >
                        {FRIENDS.map(friends => (
                            <Image
                                key = {friends.key}
                                style = {styles.profileImage}
                                source = {friends.profilePhoto}
                            />
                        ))}
                    </View>

                </Pressable>

                {/* Top Scores */}

                {/* Activity Feed*/}
                <View style = {styles.activityFeedContainer}>
                    <View style = {styles.subContainer}>
                        <Text style = {styles.sectionHeader}>
                            ACTIVITY FEED
                        </Text>
                        <FontAwesome style = {styles.icon} name = 'angle-right'/>
                    </View>
                    <ActivityPost userName={"Tom_Glass"} exercise={"BENCH PRESS"} note={"EMG showed improved engagement"} />
                    <ActivityPost userName={"KK"} exercise={"BARBELL CURL"} note={"Improved bar path consistency"} />
                    <ActivityPost userName={"Zak"} exercise={"CLOSE-GRIP BENCH"} note={"Some longer example output for this section"} />
                    <ActivityPost userName={"Connor"} exercise={"CLOSE-GRIP CURL"} note={"EMG showed higher physical output"} />
                    <ActivityPost userName={"Alex"} exercise={"BENCH PRESS"} note={"Improved form for consistent EMG output"} />
                    <ActivityPost userName={"Aaron"} exercise={"BENCH PRESS"} note={"EMG showed consistency between sides"} />



                    {/*<View style = {{height: 1200}}></View>*/}
                </View>

            </ScrollView>

            {/* Show Friends Modal */}

            {/*<Modal*/}
            {/*    visible={showFriends}*/}
            {/*    onRequestClose = {() => setShowFriends(false)}*/}
            {/*    animationType = 'fade'*/}
            {/*    presentationStyle = 'fullScreen'*/}
            {/*    style = {{}}*/}
            {/*>*/}
            {/*    <View style = {{width: '100%', height: '100%', backgroundColor: '#DFE9EF'}}>*/}
            {/*        <View style = {styles.modalHeader}>*/}
            {/*            <Pressable*/}
            {/*                onPress = {() => setShowFriends(false)}*/}
            {/*            >*/}
            {/*                <Text style = {styles.backButton}>*/}
            {/*                    Back*/}
            {/*                </Text>*/}
            {/*            </Pressable>*/}

            {/*            <Text style = {styles.modalTitle}>*/}
            {/*                Friends ({FRIENDS.length})*/}
            {/*            </Text>*/}
            {/*        </View>*/}
            {/*        <View style = {styles.friendsPill}></View>*/}
            {/*    </View>*/}


            {/*</Modal>*/}
        </View>
    )
}
export default Index

const ActivityPost = ({ userName, exercise, note }: {userName: string, exercise: string, note: string}) => (
    <View style = {styles.postContainer}>
        <Text style = {styles.postUsername}>{userName}</Text>
        <Text style = {styles.postExercise}>{exercise}</Text>
        <Text style = {styles.postContent}>{note}</Text>
    </View>
)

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
        flex : 1,
        backgroundColor: '#DFE9EF',
    },
    inviteFriendPill: {
        alignSelf: 'center',
        justifyContent: 'center',
        backgroundColor: '#0A6BCC',
        height: 55,
        width: '90%',
        marginTop: 15,
        borderRadius: 27.5,
        flexDirection: 'row',
    },
    invitePillContent: {
        alignSelf: 'center',
        color: 'white',
        fontFamily: 'Avenir',
        fontSize: 16,
        fontWeight: 'bold',
        paddingHorizontal: 5,
    },

    friendsContainer: {
        marginTop: 15,
        alignSelf: 'center',
        backgroundColor: '#F8FCFF',
        width: '90%',
        paddingVertical: 10,
        flexDirection: 'column',
        borderRadius: 27.5
    },
    activityFeedContainer: {
        marginTop: 15,
        alignSelf: 'center',
        backgroundColor: '#F8FCFF',
        width: '90%',
        paddingVertical: 10,
        flexDirection: 'column',
        borderRadius: 27.5
    },
    sectionHeader: {
        fontFamily: 'Avenir',
        color: '#42566A',
        fontSize: 14,
        fontWeight: 'bold',
        marginLeft: 25,
    },
    subContainer: {
        flexDirection: 'row',
        marginTop: 10,
        marginBottom: 10,

    },
    icon: {
        marginLeft: 'auto',
        fontSize: 18,
        color: "#42566A",
        marginRight: 15
    },

    // Image
    profileImage: {
        height: 50,
        width: 50,
        borderRadius: 25,
        marginLeft: -10,
    },
    imageContainer: {
        flexDirection: 'row',
        marginVertical: 10,
        marginLeft: 25,
    },

    // Post
    postContainer: {
        flexDirection: 'column',
        alignSelf: 'center',
        width: "90%",
        //height: 55,
        backgroundColor: '#DFE9EF',
        borderRadius: 27.5,
        paddingVertical: 10,
        marginBottom: 5,
    },
    postUsername: {
        marginLeft: 12,
        fontSize: 12,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: '#507C95',
    },
    postExercise: {
        marginLeft: 12,
        fontSize: 12,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#507C95"
    },
    postContent: {
        marginLeft: 12,
        fontSize: 15,
        marginRight: 12,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#121F38",
    },

    // Modal
    modalHeader: {
        //justifyContent: 'center',
        width: '100%',
        height: "13%",
        backgroundColor: '#DFE9EF',
        justifyContent: 'flex-end'
    },
    backButton: {
        position: 'absolute',
        marginLeft: 20,
        marginBottom: 10,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#121F38",
        fontSize: 16,
        flexDirection: 'row',
        alignItems: 'center',
    },
    modalTitle: {
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
        alignSelf: 'center',
        fontSize: 17,
        marginBottom: 10,
    },


})