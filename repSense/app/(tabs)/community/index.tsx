import { View, Text, StyleSheet, ScrollView, Pressable, Image, Share } from 'react-native'
import React, { useState, useEffect, useCallback } from 'react'
import { FontAwesome, FontAwesome6, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { getMe, Friend } from '@/services/api';

const Index = () => {
    const [friends, setFriends] = useState<Friend[]>([]);

    const loadFriends = useCallback(() => {
        getMe().then(user => setFriends(user.friends)).catch(err => console.log('Failed to load friends:', err));
    }, []);

    useEffect(() => { loadFriends(); }, [loadFriends]);

    return (
        <View className="flex-1">
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Community</Text>
            </View>

            <ScrollView
                style={styles.container}
                showsVerticalScrollIndicator={true}
                contentContainerStyle={{ minHeight: "100%", paddingBottom: 10 }}
            >
                <Pressable
                    style={styles.inviteFriendPill}
                    onPress={() => Share.share({
                        message: 'Train smarter with RepSense — track your lifts with EMG and barbell motion sensors. Download the app: https://expo.dev/accounts/tom/projects/repSense',
                    })}
                >
                    <FontAwesome6 name="people-pulling" style={styles.invitePillContent} />
                    <Text style={styles.invitePillContent}>INVITE A FRIEND</Text>
                </Pressable>

                {/* Friends */}
                <Pressable
                    style={styles.friendsContainer}
                    onPress={() => router.push({ pathname: '/community/friends' })}
                >
                    <View style={styles.subContainer}>
                        <Text style={styles.sectionHeader}>FRIENDS ({friends.length})</Text>
                        <FontAwesome style={styles.icon} name="angle-right" />
                    </View>
                    <View style={styles.imageContainer}>
                        {friends.length === 0 ? (
                            <Text style={styles.emptyText}>No friends added yet</Text>
                        ) : (
                            friends.map(f => (
                                <View key={f.id} style={styles.avatarWrapper}>
                                    {f.profile_image_url ? (
                                        <Image
                                            style={styles.profileImage}
                                            source={{ uri: f.profile_image_url }}
                                        />
                                    ) : (
                                        <View style={styles.profileImagePlaceholder}>
                                            <MaterialCommunityIcons name="account" size={26} color="#8AA6B5" />
                                        </View>
                                    )}
                                </View>
                            ))
                        )}
                    </View>
                </Pressable>

                {/* Activity Feed */}
                <View style={styles.activityFeedContainer}>
                    <View style={styles.subContainer}>
                        <Text style={styles.sectionHeader}>ACTIVITY FEED</Text>
                        <FontAwesome style={styles.icon} name="angle-right" />
                    </View>
                    <ActivityPost userName={"Tom_Glass"} exercise={"BENCH PRESS"} note={"EMG showed improved engagement"} />
                    <ActivityPost userName={"KK"} exercise={"BARBELL CURL"} note={"Improved bar path consistency"} />
                    <ActivityPost userName={"Zak"} exercise={"CLOSE-GRIP BENCH"} note={"Some longer example output for this section"} />
                    <ActivityPost userName={"Connor"} exercise={"CLOSE-GRIP CURL"} note={"EMG showed higher physical output"} />
                    <ActivityPost userName={"Alex"} exercise={"BENCH PRESS"} note={"Improved form for consistent EMG output"} />
                    <ActivityPost userName={"Aaron"} exercise={"BENCH PRESS"} note={"EMG showed consistency between sides"} />
                </View>
            </ScrollView>
        </View>
    );
};
export default Index;

const ActivityPost = ({ userName, exercise, note }: { userName: string; exercise: string; note: string }) => (
    <View style={styles.postContainer}>
        <Text style={styles.postUsername}>{userName}</Text>
        <Text style={styles.postExercise}>{exercise}</Text>
        <Text style={styles.postContent}>{note}</Text>
    </View>
);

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
        borderRadius: 27.5,
    },
    activityFeedContainer: {
        marginTop: 15,
        alignSelf: 'center',
        backgroundColor: '#F8FCFF',
        width: '90%',
        paddingVertical: 10,
        flexDirection: 'column',
        borderRadius: 27.5,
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
        marginRight: 15,
    },
    imageContainer: {
        flexDirection: 'row',
        marginVertical: 10,
        marginLeft: 25,
        alignItems: 'center',
    },
    avatarWrapper: {
        marginLeft: -10,
    },
    profileImage: {
        height: 50,
        width: 50,
        borderRadius: 25,
        borderWidth: 2,
        borderColor: '#F8FCFF',
    },
    profileImagePlaceholder: {
        height: 50,
        width: 50,
        borderRadius: 25,
        backgroundColor: '#DFE9EF',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#F8FCFF',
    },
    emptyText: {
        fontFamily: 'Avenir',
        fontSize: 13,
        color: '#8AA6B5',
        marginLeft: 10,
        marginBottom: 6,
    },
    postContainer: {
        flexDirection: 'column',
        alignSelf: 'center',
        width: "90%",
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
        color: "#507C95",
    },
    postContent: {
        marginLeft: 12,
        fontSize: 15,
        marginRight: 12,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
        color: "#121F38",
    },
});
