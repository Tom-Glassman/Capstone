import {View, Text, StyleSheet, Image, TouchableOpacity, Modal} from 'react-native'
import React, { useState, useEffect } from 'react'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { getMe } from '@/services/api';

const Index = () => {
    const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
    const [displayName, setDisplayName] = useState('');

    const [showProfile, setShowProfile] = useState(false);

    useEffect(() => {
        getMe().then(user => {
            setDisplayName(user.name ?? user.username);
            setProfileImageUrl(user.profile_image_url ?? null);
        }).catch(err => console.log('Failed to load user:', err));
    }, []);

    return (
        <View className="flex-1">
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => {setShowProfile(true)}}
                >
                    <View style={styles.profileRow}>
                        {/* Profile image — swap Image for icon once real URL is available */}
                        {profileImageUrl ? (
                            <Image
                                source={{ uri: profileImageUrl }}
                                style={styles.avatar}
                            />
                        ) : (
                            <View style={styles.avatarPlaceholder}>
                                <MaterialCommunityIcons name="account" size={28} color="#8AA6B5" />
                            </View>
                        )}

                        <Text style={styles.name}>{displayName}</Text>
                    </View>
                </TouchableOpacity>

            </View>

            <Text>Index</Text>

            <Modal
                visible = {showProfile}
                animationType="slide"
                presentationStyle="formSheet"
                allowSwipeDismissal={true}
                onRequestClose={() => {setShowProfile(false)}}
            >

            </Modal>
        </View>
    )
}
export default Index

const styles = StyleSheet.create({
    header: {
        flexDirection: 'column',
        justifyContent: 'flex-end',
        width: '100%',
        height: "13%",
        backgroundColor: '#DFE9EF',
    },
    profileRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        marginLeft: 20,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    avatarPlaceholder: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    name: {
        marginLeft: 10,
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
})
