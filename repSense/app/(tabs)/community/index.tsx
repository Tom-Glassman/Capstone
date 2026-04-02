import { View, Text, StyleSheet, ScrollView, Pressable, Image, Share, ActivityIndicator } from 'react-native'
import React, { useState, useCallback } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import { FontAwesome, FontAwesome6, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { getMe, getUserById, Friend, Session } from '@/services/api';

// ── Types ────────────────────────────────────────────────────────────────────

type FeedEntry = {
    key: string;
    displayName: string;
    username: string;
    profileImageUrl?: string;
    timestamp: string;
    sessionId: number;
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function relativeTime(ts: string): string {
    const diff = Date.now() - new Date(ts).getTime();
    const m = Math.floor(diff / 60000);
    const h = Math.floor(m / 60);
    const d = Math.floor(h / 24);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    if (d < 7)  return `${d}d ago`;
    return new Date(ts).toLocaleDateString();
}

// ── Components ───────────────────────────────────────────────────────────────

const ActivityPost = ({ entry }: { entry: FeedEntry }) => (
    <View style={styles.postContainer}>
        <View style={styles.postRow}>
            {entry.profileImageUrl ? (
                <Image source={{ uri: entry.profileImageUrl }} style={styles.postAvatar} />
            ) : (
                <View style={styles.postAvatarPlaceholder}>
                    <MaterialCommunityIcons name="account" size={20} color="#8AA6B5" />
                </View>
            )}
            <View style={styles.postText}>
                <View style={styles.postTopLine}>
                    <Text style={styles.postUsername}>{entry.displayName}</Text>
                    <Text style={styles.postTime}>{relativeTime(entry.timestamp)}</Text>
                </View>
                <Text style={styles.postExercise}>Workout Session</Text>
            </View>
        </View>
    </View>
);

// ── Index ─────────────────────────────────────────────────────────────────────

const Index = () => {
    const [friends, setFriends]       = useState<Friend[]>([]);
    const [feed, setFeed]             = useState<FeedEntry[]>([]);
    const [feedLoading, setFeedLoading] = useState(true);

    const loadData = useCallback(async () => {
        setFeedLoading(true);
        try {
            const me = await getMe();
            setFriends(me.friends);

            const entries: FeedEntry[] = [];

            // Own sessions
            for (const s of me.sessions) {
                entries.push({
                    key: `self-${s.id}`,
                    displayName: me.name ?? me.username,
                    username: me.username,
                    profileImageUrl: me.profile_image_url,
                    timestamp: s.timestamp,
                    sessionId: s.id,
                });
            }

            // Friend sessions
            await Promise.all(
                me.friends.map(async (f: Friend) => {
                    try {
                        const user = await getUserById(f.id);
                        for (const s of (user.sessions ?? [])) {
                            entries.push({
                                key: `friend-${f.id}-${s.id}`,
                                displayName: user.name ?? user.username,
                                username: user.username,
                                profileImageUrl: user.profile_image_url,
                                timestamp: s.timestamp,
                                sessionId: s.id,
                            });
                        }
                    } catch {
                        // getUserById not available for this friend — skip
                    }
                })
            );

            // Sort newest first
            entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            setFeed(entries);
        } catch (err) {
            console.log('Failed to load community data:', err);
        } finally {
            setFeedLoading(false);
        }
    }, []);

    useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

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
                {/* Invite */}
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
                                        <Image style={styles.profileImage} source={{ uri: f.profile_image_url }} />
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

                    {feedLoading ? (
                        <ActivityIndicator size="small" color="#8AA6B5" style={{ marginVertical: 20 }} />
                    ) : feed.length === 0 ? (
                        <Text style={styles.emptyFeed}>
                            No sessions yet. Record a lift or add friends to see activity here.
                        </Text>
                    ) : (
                        feed.map(entry => <ActivityPost key={entry.key} entry={entry} />)
                    )}
                </View>
            </ScrollView>
        </View>
    );
};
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
        paddingBottom: 14,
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
    avatarWrapper: { marginLeft: -10 },
    profileImage: {
        height: 50, width: 50, borderRadius: 25,
        borderWidth: 2, borderColor: '#F8FCFF',
    },
    profileImagePlaceholder: {
        height: 50, width: 50, borderRadius: 25,
        backgroundColor: '#DFE9EF', justifyContent: 'center', alignItems: 'center',
        borderWidth: 2, borderColor: '#F8FCFF',
    },
    emptyText: {
        fontFamily: 'Avenir', fontSize: 13, color: '#8AA6B5',
        marginLeft: 10, marginBottom: 6,
    },
    emptyFeed: {
        fontFamily: 'Avenir', fontSize: 13, color: '#8AA6B5',
        textAlign: 'center', marginHorizontal: 24, marginBottom: 16, lineHeight: 20,
    },

    // Post
    postContainer: {
        alignSelf: 'center',
        width: "90%",
        backgroundColor: '#DFE9EF',
        borderRadius: 20,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginBottom: 6,
    },
    postRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    postAvatar: {
        width: 38, height: 38, borderRadius: 19,
    },
    postAvatarPlaceholder: {
        width: 38, height: 38, borderRadius: 19,
        backgroundColor: '#F8FCFF', justifyContent: 'center', alignItems: 'center',
    },
    postText: { flex: 1 },
    postTopLine: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    },
    postUsername: {
        fontSize: 13, fontFamily: 'Avenir', fontWeight: 'bold', color: '#507C95',
    },
    postTime: {
        fontSize: 11, fontFamily: 'Avenir', color: '#8AA6B5',
    },
    postExercise: {
        fontSize: 14, fontFamily: 'Avenir', fontWeight: 'bold', color: '#121F38', marginTop: 2,
    },
});
