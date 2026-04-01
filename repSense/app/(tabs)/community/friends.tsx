import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator } from 'react-native'
import React, { useState, useEffect } from 'react'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { getMe, getUserById, Friend, User } from '@/services/api'

type LeaderboardEntry = {
    id: number;
    displayName: string;
    username: string;
    profileImageUrl?: string;
    sessionCount: number;
    isSelf: boolean;
};

const MEDALS = ['🥇', '🥈', '🥉'];

const Friends = () => {
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const me = await getMe();

                // Current user as first entry
                const selfEntry: LeaderboardEntry = {
                    id: me.id,
                    displayName: me.name ?? me.username,
                    username: me.username,
                    profileImageUrl: me.profile_image_url,
                    sessionCount: me.sessions.length,
                    isSelf: true,
                };

                // Fetch each friend's full profile for session count
                const friendEntries = await Promise.all(
                    me.friends.map(async (f: Friend): Promise<LeaderboardEntry> => {
                        try {
                            const user: User = await getUserById(f.id);
                            return {
                                id: f.id,
                                displayName: user.name ?? user.username,
                                username: user.username,
                                profileImageUrl: user.profile_image_url,
                                sessionCount: user.sessions?.length ?? 0,
                                isSelf: false,
                            };
                        } catch {
                            // If endpoint not available, show friend with unknown count
                            return {
                                id: f.id,
                                displayName: f.name ?? f.username,
                                username: f.username,
                                profileImageUrl: f.profile_image_url,
                                sessionCount: 0,
                                isSelf: false,
                            };
                        }
                    })
                );

                const sorted = [selfEntry, ...friendEntries].sort(
                    (a, b) => b.sessionCount - a.sessionCount
                );
                setEntries(sorted);
            } catch (err) {
                console.log('Leaderboard load failed:', err);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    return (
        <View style={styles.container}>
            <View style={styles.friendsPill}>
                <View style={styles.pillHeader}>
                    <Text style={styles.headerText}>FRIENDS LEADERBOARD</Text>
                </View>

                {loading ? (
                    <ActivityIndicator
                        style={{ marginTop: 40 }}
                        size="large"
                        color="#8AA6B5"
                    />
                ) : entries.length === 0 ? (
                    <Text style={styles.emptyText}>Add friends to see the leaderboard</Text>
                ) : (
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 20 }}
                    >
                        {entries.map((entry, index) => (
                            <View
                                key={entry.id}
                                style={[
                                    styles.row,
                                    entry.isSelf && styles.selfRow,
                                    index !== entries.length - 1 && styles.rowBorder,
                                ]}
                            >
                                {/* Rank */}
                                <Text style={styles.medal}>
                                    {index < 3 ? MEDALS[index] : `${index + 1}`}
                                </Text>

                                {/* Avatar */}
                                {entry.profileImageUrl ? (
                                    <Image
                                        source={{ uri: entry.profileImageUrl }}
                                        style={styles.avatar}
                                    />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <MaterialCommunityIcons name="account" size={22} color="#8AA6B5" />
                                    </View>
                                )}

                                {/* Name */}
                                <View style={styles.nameBlock}>
                                    <Text style={styles.displayName} numberOfLines={1}>
                                        {entry.displayName}
                                        {entry.isSelf && <Text style={styles.youBadge}> (you)</Text>}
                                    </Text>
                                    <Text style={styles.username}>@{entry.username}</Text>
                                </View>

                                {/* Session count */}
                                <View style={styles.countBlock}>
                                    <Text style={styles.countNum}>{entry.sessionCount}</Text>
                                    <Text style={styles.countLabel}>sessions</Text>
                                </View>
                            </View>
                        ))}
                    </ScrollView>
                )}
            </View>
        </View>
    );
};
export default Friends;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF',
    },
    friendsPill: {
        alignSelf: 'center',
        marginTop: 'auto',
        marginBottom: 25,
        backgroundColor: '#F8FCFF',
        height: '80%',
        width: '90%',
        borderRadius: 45,
        overflow: 'hidden',
    },
    pillHeader: {
        width: '100%',
        height: 60,
        borderBottomWidth: 0.2,
        borderColor: '#8AA6B5',
        justifyContent: 'center',
    },
    headerText: {
        fontFamily: 'Avenir',
        color: '#42566A',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 25,
    },
    emptyText: {
        fontFamily: 'Avenir',
        color: '#8AA6B5',
        fontSize: 14,
        textAlign: 'center',
        marginTop: 40,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 14,
    },
    selfRow: {
        backgroundColor: '#EEF6FB',
    },
    rowBorder: {
        borderBottomWidth: 0.2,
        borderColor: '#DFE9EF',
    },
    medal: {
        fontSize: 18,
        width: 32,
        textAlign: 'center',
        fontFamily: 'Avenir',
        color: '#42566A',
        fontWeight: '700',
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        marginLeft: 8,
    },
    avatarPlaceholder: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: '#DFE9EF',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },
    nameBlock: {
        flex: 1,
        marginLeft: 12,
    },
    displayName: {
        fontFamily: 'Avenir',
        fontWeight: '700',
        fontSize: 15,
        color: '#121F38',
    },
    youBadge: {
        fontFamily: 'Avenir',
        fontWeight: '400',
        fontSize: 13,
        color: '#8AA6B5',
    },
    username: {
        fontFamily: 'Avenir',
        fontSize: 12,
        color: '#8AA6B5',
        marginTop: 1,
    },
    countBlock: {
        alignItems: 'center',
        minWidth: 48,
    },
    countNum: {
        fontFamily: 'Avenir',
        fontWeight: '800',
        fontSize: 20,
        color: '#2DB1ED',
    },
    countLabel: {
        fontFamily: 'Avenir',
        fontSize: 10,
        color: '#8AA6B5',
        fontWeight: '600',
    },
});
