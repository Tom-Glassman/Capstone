import { View, Text, StyleSheet, Image, TouchableOpacity, Modal, TextInput, Pressable, Alert, ActivityIndicator, ScrollView } from 'react-native'
import React, { useState, useEffect } from 'react'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { getMe, updateProfile } from '@/services/api';

const Index = () => {
    const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
    const [displayName, setDisplayName] = useState('');
    const [showProfile, setShowProfile] = useState(false);

    // Modal edit state
    const [editName, setEditName] = useState('');
    const [editImageUri, setEditImageUri] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getMe().then(user => {
            setDisplayName(user.name ?? user.username);
            setProfileImageUrl(user.profile_image_url ?? null);
        }).catch(err => console.log('Failed to load user:', err));
    }, []);

    const openModal = () => {
        setEditName(displayName);
        setEditImageUri(profileImageUrl);
        setShowProfile(true);
    };

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission needed', 'Allow photo library access in Settings to change your profile picture.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.4,
            base64: true,
        });
        if (!result.canceled && result.assets.length > 0) {
            const asset = result.assets[0];
            const dataUri = `data:image/jpeg;base64,${asset.base64}`;
            setEditImageUri(dataUri);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const updates: Parameters<typeof updateProfile>[0] = {};
            const trimmedName = editName.trim();

            if (trimmedName && trimmedName !== displayName) updates.name = trimmedName;
            if (editImageUri !== profileImageUrl)           updates.profile_image_url = editImageUri ?? undefined;

            if (Object.keys(updates).length > 0) {
                await updateProfile(updates);
                if (updates.name !== undefined)              setDisplayName(updates.name);
                if (updates.profile_image_url !== undefined) setProfileImageUrl(updates.profile_image_url ?? null);
            }
            setShowProfile(false);
        } catch (err) {
            console.log('Save error:', err);
            Alert.alert('Error', 'Failed to save. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <View className="flex-1">
            <View style={styles.header}>
                <TouchableOpacity onPress={openModal}>
                    <View style={styles.profileRow}>
                        {profileImageUrl ? (
                            <Image source={{ uri: profileImageUrl }} style={styles.avatar} />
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

            {/* Profile Edit Sheet */}
            <Modal
                visible={showProfile}
                animationType="slide"
                presentationStyle="formSheet"
                allowSwipeDismissal={true}
                onRequestClose={() => setShowProfile(false)}
            >
                <View style={styles.sheet}>
                    <ScrollView
                        contentContainerStyle={styles.sheetScroll}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Handle */}
                        <View style={styles.handle} />

                        <Text style={styles.sheetTitle}>Edit Profile</Text>

                        {/* Tappable avatar */}
                        <TouchableOpacity style={styles.avatarEditWrapper} onPress={pickImage} activeOpacity={0.8}>
                            {editImageUri ? (
                                <Image source={{ uri: editImageUri }} style={styles.sheetAvatar} />
                            ) : (
                                <View style={[styles.sheetAvatar, styles.sheetAvatarPlaceholder]}>
                                    <MaterialCommunityIcons name="account" size={52} color="#8AA6B5" />
                                </View>
                            )}
                            <View style={styles.cameraBadge}>
                                <MaterialCommunityIcons name="camera" size={16} color="#F8FCFF" />
                            </View>
                        </TouchableOpacity>

                        <Text style={styles.avatarHint}>Tap to change photo</Text>

                        {/* Preferred name field */}
                        <View style={styles.fieldCard}>
                            <Text style={styles.fieldLabel}>PREFERRED NAME</Text>
                            <TextInput
                                style={styles.fieldInput}
                                value={editName}
                                onChangeText={setEditName}
                                placeholder="Your name"
                                placeholderTextColor="#aaa"
                                autoCapitalize="words"
                            />
                        </View>

                        {/* Save */}
                        <Pressable
                            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                            onPress={handleSave}
                            disabled={saving}
                        >
                            {saving
                                ? <ActivityIndicator size="small" color="#F8FCFF" />
                                : <Text style={styles.saveText}>Save</Text>
                            }
                        </Pressable>
                    </ScrollView>
                </View>
            </Modal>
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

    // ── Sheet ──
    sheet: {
        flex: 1,
        backgroundColor: '#DFE9EF',
    },
    sheetScroll: {
        alignItems: 'center',
        paddingTop: 12,
        paddingBottom: 40,
    },
    handle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#CBD5E1',
        marginBottom: 20,
    },
    sheetTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: '#121F38',
        marginBottom: 24,
    },
    avatarEditWrapper: {
        position: 'relative',
        marginBottom: 8,
    },
    cameraBadge: {
        position: 'absolute',
        bottom: 2,
        right: 2,
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#44586B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#DFE9EF',
    },
    avatarHint: {
        fontFamily: 'Avenir',
        fontSize: 12,
        color: '#8AA6B5',
        marginBottom: 24,
    },
    sheetAvatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
    },
    sheetAvatarPlaceholder: {
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    fieldCard: {
        width: '90%',
        backgroundColor: '#F8FCFF',
        borderRadius: 20,
        paddingHorizontal: 20,
        paddingVertical: 16,
        marginBottom: 14,
    },
    fieldLabel: {
        fontFamily: 'Avenir',
        fontSize: 11,
        fontWeight: '700',
        color: '#8AA6B5',
        letterSpacing: 0.5,
        marginBottom: 8,
    },
    fieldInput: {
        fontFamily: 'Avenir',
        fontSize: 16,
        color: '#121F38',
        borderBottomWidth: 0.5,
        borderColor: '#DFE9EF',
        paddingBottom: 6,
    },
    saveButton: {
        width: '90%',
        height: 52,
        borderRadius: 26,
        backgroundColor: '#44586B',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 8,
    },
    saveButtonDisabled: {
        backgroundColor: '#8AA6B5',
    },
    saveText: {
        fontFamily: 'Avenir',
        fontSize: 16,
        fontWeight: '700',
        color: '#F8FCFF',
    },
});
