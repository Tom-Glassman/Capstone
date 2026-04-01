import {
    View, Text, StyleSheet, TextInput,
    Pressable, ScrollView, Image, ActivityIndicator, Alert,
} from 'react-native'
import React, { useState } from 'react'
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons'
import { searchUsers, addFriend, Friend } from '@/services/api'

const AddFriend = () => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Friend[]>([]);
    const [searching, setSearching] = useState(false);
    const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
    const [searchedOnce, setSearchedOnce] = useState(false);

    const handleSearch = async () => {
        const q = query.trim();
        if (!q) return;
        setSearching(true);
        setSearchedOnce(true);
        try {
            const found = await searchUsers(q);
            setResults(found);
        } catch (err) {
            console.log('Search error:', err);
            Alert.alert('Error', 'Search failed. Please try again.');
        } finally {
            setSearching(false);
        }
    };

    const handleAdd = async (friend: Friend) => {
        try {
            await addFriend(friend.id);
            setAddedIds(prev => new Set(prev).add(friend.id));
        } catch (err) {
            console.log('Add friend error:', err);
            Alert.alert('Error', 'Could not add friend. Please try again.');
        }
    };

    return (
        <View style={styles.container}>
            <ScrollView
                showsVerticalScrollIndicator = {false}
                contentContainerStyle={{minHeight: "100%", paddingBottom: 10}}
            >
                {/* Search card */}
                <View style={styles.searchCard}>
                    <Text style={styles.cardLabel}>SEARCH BY USERNAME</Text>
                    <View style={styles.inputRow}>
                        <TextInput
                            style={styles.input}
                            value={query}
                            onChangeText={setQuery}
                            placeholder="Enter username..."
                            placeholderTextColor="#aaa"
                            autoCapitalize="none"
                            autoCorrect={false}
                            onSubmitEditing={handleSearch}
                            returnKeyType="search"
                        />
                        <Pressable
                            style={styles.searchButton}
                            onPress={handleSearch}
                            disabled={searching}
                        >
                            {searching
                                ? <ActivityIndicator size="small" color="#F8FCFF" />
                                : <Feather name="search" size={20} color="#F8FCFF" />
                            }
                        </Pressable>
                    </View>
                </View>

                {/* Results */}
                {searchedOnce && (
                    <View style={styles.resultsCard}>
                        <Text style={styles.cardLabel}>
                            {results.length === 0 ? 'NO RESULTS' : `RESULTS (${results.length})`}
                        </Text>
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingBottom: 12 }}
                        >
                            {results.map((f, index) => (
                                <View
                                    key={f.id}
                                    style={[
                                        styles.resultRow,
                                        index !== results.length - 1 && styles.rowBorder,
                                    ]}
                                >
                                    {/* Avatar */}
                                    {f.profile_image_url ? (
                                        <Image source={{ uri: f.profile_image_url }} style={styles.avatar} />
                                    ) : (
                                        <View style={styles.avatarPlaceholder}>
                                            <MaterialCommunityIcons name="account" size={24} color="#8AA6B5" />
                                        </View>
                                    )}

                                    {/* Name + username */}
                                    <View style={styles.nameBlock}>
                                        {f.name ? (
                                            <>
                                                <Text style={styles.displayName}>{f.name}</Text>
                                                <Text style={styles.username}>@{f.username}</Text>
                                            </>
                                        ) : (
                                            <Text style={styles.displayName}>@{f.username}</Text>
                                        )}
                                    </View>

                                    {/* Add button */}
                                    {addedIds.has(f.id) ? (
                                        <View style={styles.addedBadge}>
                                            <MaterialCommunityIcons name="check" size={16} color="#22C55E" />
                                            <Text style={styles.addedText}>Added</Text>
                                        </View>
                                    ) : (
                                        <Pressable style={styles.addButton} onPress={() => handleAdd(f)}>
                                            <Text style={styles.addButtonText}>Add</Text>
                                        </Pressable>
                                    )}
                                </View>
                            ))}
                        </ScrollView>
                    </View>
                )}

            </ScrollView>
        </View>
    );
};
export default AddFriend;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF',
        paddingTop: 125,
    },
    searchCard: {
        alignSelf: 'center',
        width: '90%',
        backgroundColor: '#F8FCFF',
        borderRadius: 27.5,
        paddingHorizontal: 20,
        paddingVertical: 18,
    },
    cardLabel: {
        fontFamily: 'Avenir',
        fontSize: 12,
        fontWeight: '700',
        color: '#8AA6B5',
        letterSpacing: 0.5,
        marginBottom: 12,
        marginLeft: 4,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    input: {
        flex: 1,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#DFE9EF',
        paddingHorizontal: 18,
        fontFamily: 'Avenir',
        fontSize: 15,
        color: '#121F38',
    },
    searchButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#44586B',
        justifyContent: 'center',
        alignItems: 'center',
    },
    resultsCard: {
        alignSelf: 'center',
        width: '90%',
        backgroundColor: '#F8FCFF',
        borderRadius: 27.5,
        paddingHorizontal: 20,
        paddingTop: 18,
        marginTop: 15,
        maxHeight: '65%',
    },
    resultRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
    },
    rowBorder: {
        borderBottomWidth: 0.2,
        borderColor: '#DFE9EF',
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
    },
    avatarPlaceholder: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#DFE9EF',
        justifyContent: 'center',
        alignItems: 'center',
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
    username: {
        fontFamily: 'Avenir',
        fontSize: 12,
        color: '#8AA6B5',
        marginTop: 1,
    },
    addButton: {
        backgroundColor: '#44586B',
        borderRadius: 20,
        paddingHorizontal: 18,
        paddingVertical: 8,
    },
    addButtonText: {
        fontFamily: 'Avenir',
        fontSize: 14,
        fontWeight: '700',
        color: '#F8FCFF',
    },
    addedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 6,
    },
    addedText: {
        fontFamily: 'Avenir',
        fontSize: 14,
        fontWeight: '600',
        color: '#22C55E',
    },
});
