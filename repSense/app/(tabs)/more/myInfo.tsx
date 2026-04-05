import { Picker } from "@react-native-picker/picker";
import React, { useState, useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, Alert } from 'react-native';
import { getMe, updateProfile } from '@/services/api';

// Height conversion helpers
const inchesToHeight = (inches: number): string => {
    const ft = Math.floor(inches / 12);
    const i = inches % 12;
    return `${ft}ft ${i}in`;
};

const heightToInches = (h: string): number => {
    const match = h.match(/(\d+)ft (\d+)in/);
    if (!match) return 0;
    return parseInt(match[1]) * 12 + parseInt(match[2]);
};

const MyInfo = () => {

    const [showBirthYear, setShowBirthYear]         = useState(false)
    const [showWeight, setShowWeight]               = useState(false)
    const [showHeight, setShowHeight]               = useState(false)
    const [showSex, setShowSex]                     = useState(false)
    const [showPrefferedName, setShowPrefferedName] = useState(false)

    const [tempVal, setTempVal]   = useState("")
    const [tempName, setTempName] = useState("")
    const [birthYear, setBirthYear] = useState("Enter");
    const [weight, setWeight]       = useState("Enter");
    const [height, setHeight]       = useState("Enter");
    const [sex, setSex]             = useState("Enter");
    const [name, setName]           = useState("Enter");

    useEffect(() => {
        getMe().then(user => {
            if (user.birth_year) setBirthYear(user.birth_year.toString());
            if (user.weight)     setWeight(user.weight.toString());
            if (user.height)     setHeight(inchesToHeight(user.height));
            if (user.sex)        setSex(user.sex);
            if (user.name)       setName(user.name);
        }).catch(err => console.log('Failed to load profile:', err));
    }, []);

    const save = (updates: Parameters<typeof updateProfile>[0]) => {
        updateProfile(updates).catch(err => {
            console.log('Failed to save:', err);
            Alert.alert('Error', 'Failed to save. Please try again.');
        });
    };

    const weightPicker: string[] = [];
    for (let i = 1; i <= 500; i++) weightPicker.push(i.toString());

    // Include Xft 0in entries (j starts at 0)
    const heightPicker: string[] = [];
    for (let i = 1; i <= 7; i++) {
        for (let j = 0; j < 12; j++) {
            heightPicker.push(`${i}ft ${j}in`);
        }
    }

    return (
        <View className="flex-1">
            <ScrollView
                showsHorizontalScrollIndicator={true}
                contentContainerStyle={{ minHeight: '100%', paddingBottom: 10 }}
            >
                <Pressable
                    style={[styles.buttonContainer, { marginTop: 115 }]}
                    onPress={() => { setTempVal(birthYear !== "Enter" ? birthYear : ""); setShowBirthYear(true); }}
                >
                    <Text style={styles.buttonName}>Birth year</Text>
                    <Text style={styles.selection}>{birthYear}</Text>
                </Pressable>

                <Pressable
                    style={styles.buttonContainer}
                    onPress={() => { setTempVal(weight !== "Enter" ? weight : ""); setShowWeight(true); }}
                >
                    <Text style={styles.buttonName}>Weight</Text>
                    <Text style={styles.selection}>{weight}</Text>
                </Pressable>

                <Pressable
                    style={styles.buttonContainer}
                    onPress={() => { setTempVal(height !== "Enter" ? height : ""); setShowHeight(true); }}
                >
                    <Text style={styles.buttonName}>Height</Text>
                    <Text style={styles.selection}>{height}</Text>
                </Pressable>

                <Pressable
                    onPress={() => { setTempVal(sex !== "Enter" ? sex : ""); setShowSex(true); }}
                    style={styles.buttonContainer}
                >
                    <Text style={styles.buttonName}>Sex</Text>
                    <Text style={styles.selection}>{sex}</Text>
                </Pressable>

                <Pressable
                    style={[styles.buttonContainer, { marginTop: 30 }]}
                    onPress={() => { setTempName(name !== "Enter" ? name : ""); setShowPrefferedName(true); }}
                >
                    <Text style={styles.buttonName}>Preferred Name</Text>
                    <Text style={styles.selection}>{name}</Text>
                </Pressable>
            </ScrollView>

            {/* Birth Year Modal */}
            <Modal visible={showBirthYear} animationType="fade" transparent={true} onRequestClose={() => setShowBirthYear(false)}>
                <View style={styles.overlay}>
                    <View style={styles.pickerModal}>
                        <View style={styles.pickerHeader}>
                            <Text style={styles.pickerTitle}>Birth year</Text>
                        </View>
                        <View style={styles.pickerWrapper}>
                            <Picker
                                selectedValue={tempVal}
                                onValueChange={(v) => setTempVal(v)}
                                style={styles.picker}
                                itemStyle={styles.pickerItem}
                            >
                                <Picker.Item label="Select Year" value="" enabled={false} />
                                {Array.from({ length: 60 }, (_, i) => (new Date().getFullYear() - i).toString()).map(y => (
                                    <Picker.Item key={y} label={y} value={y} />
                                ))}
                            </Picker>
                        </View>
                        <View style={styles.pickerFooter}>
                            <Pressable style={[styles.footerBox, { borderRightWidth: 0.2 }]} onPress={() => setShowBirthYear(false)}>
                                <Text style={[styles.pickerText, { color: '#C00000' }]}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.footerBox} onPress={() => {
                                setBirthYear(tempVal);
                                setShowBirthYear(false);
                                save({ birth_year: parseInt(tempVal) });
                            }}>
                                <Text style={[styles.pickerText, { color: '#121F38' }]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Weight Modal */}
            <Modal visible={showWeight} animationType="fade" transparent={true} onRequestClose={() => setShowWeight(false)}>
                <View style={styles.overlay}>
                    <View style={styles.pickerModal}>
                        <View style={styles.pickerHeader}>
                            <Text style={styles.pickerTitle}>Weight</Text>
                        </View>
                        <View style={styles.pickerWrapper}>
                            <Picker
                                selectedValue={tempVal}
                                onValueChange={(v) => setTempVal(v)}
                                style={styles.picker}
                                itemStyle={styles.pickerItem}
                            >
                                <Picker.Item label="Select Weight" value="" enabled={false} />
                                {weightPicker.map((item, index) => (
                                    <Picker.Item key={index} label={item} value={item} />
                                ))}
                            </Picker>
                        </View>
                        <View style={styles.pickerFooter}>
                            <Pressable style={[styles.footerBox, { borderRightWidth: 0.2 }]} onPress={() => setShowWeight(false)}>
                                <Text style={[styles.pickerText, { color: '#C00000' }]}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.footerBox} onPress={() => {
                                setWeight(tempVal);
                                setShowWeight(false);
                                save({ weight: parseInt(tempVal) });
                            }}>
                                <Text style={[styles.pickerText, { color: '#121F38' }]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Height Modal */}
            <Modal visible={showHeight} animationType="fade" transparent={true} onRequestClose={() => setShowHeight(false)}>
                <View style={styles.overlay}>
                    <View style={styles.pickerModal}>
                        <View style={styles.pickerHeader}>
                            <Text style={styles.pickerTitle}>Height</Text>
                        </View>
                        <View style={styles.pickerWrapper}>
                            <Picker
                                selectedValue={tempVal}
                                onValueChange={(v) => setTempVal(v)}
                                style={styles.picker}
                                itemStyle={styles.pickerItem}
                            >
                                <Picker.Item label="Select Height" value="" enabled={false} />
                                {heightPicker.map((item, index) => (
                                    <Picker.Item key={index} label={item} value={item} />
                                ))}
                            </Picker>
                        </View>
                        <View style={styles.pickerFooter}>
                            <Pressable style={[styles.footerBox, { borderRightWidth: 0.2 }]} onPress={() => setShowHeight(false)}>
                                <Text style={[styles.pickerText, { color: '#C00000' }]}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.footerBox} onPress={() => {
                                setHeight(tempVal);
                                setShowHeight(false);
                                save({ height: heightToInches(tempVal) });
                            }}>
                                <Text style={[styles.pickerText, { color: '#121F38' }]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Sex Modal */}
            <Modal visible={showSex} animationType="fade" transparent={true} onRequestClose={() => setShowSex(false)}>
                <View style={styles.overlay}>
                    <View style={styles.pickerModal}>
                        <View style={styles.pickerHeader}>
                            <Text style={styles.pickerTitle}>Sex</Text>
                        </View>
                        <View style={styles.pickerWrapper}>
                            <Picker
                                selectedValue={tempVal}
                                onValueChange={(v) => setTempVal(v)}
                                style={styles.picker}
                                itemStyle={styles.pickerItem}
                            >
                                <Picker.Item label="Select Sex" value="" enabled={false} />
                                <Picker.Item label="Male" value="Male" />
                                <Picker.Item label="Female" value="Female" />
                                <Picker.Item label="Prefer not to say" value="Prefer not to say" />
                            </Picker>
                        </View>
                        <View style={styles.pickerFooter}>
                            <Pressable style={[styles.footerBox, { borderRightWidth: 0.2 }]} onPress={() => setShowSex(false)}>
                                <Text style={[styles.pickerText, { color: '#C00000' }]}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.footerBox} onPress={() => {
                                setSex(tempVal);
                                setShowSex(false);
                                save({ sex: tempVal });
                            }}>
                                <Text style={[styles.pickerText, { color: '#121F38' }]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Preferred Name Modal */}
            <Modal visible={showPrefferedName} animationType="fade" transparent={true} onRequestClose={() => setShowPrefferedName(false)}>
                <View style={styles.overlay}>
                    <View style={styles.pickerModal}>
                        <View style={styles.pickerHeader}>
                            <Text style={styles.pickerTitle}>Preferred Name</Text>
                        </View>
                        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
                            <TextInput
                                style={styles.nameInput}
                                value={tempName}
                                onChangeText={setTempName}
                                placeholder="Enter your name"
                                placeholderTextColor="#aaa"
                                autoCapitalize="words"
                                autoFocus
                            />
                        </View>
                        <View style={styles.pickerFooter}>
                            <Pressable style={[styles.footerBox, { borderRightWidth: 0.2 }]} onPress={() => setShowPrefferedName(false)}>
                                <Text style={[styles.pickerText, { color: '#C00000' }]}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.footerBox} onPress={() => {
                                setName(tempName);
                                setShowPrefferedName(false);
                                save({ name: tempName });
                            }}>
                                <Text style={[styles.pickerText, { color: '#121F38' }]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    )
}
export default MyInfo

const styles = StyleSheet.create({
    buttonContainer: {
        flexDirection: 'row',
        width: '100%',
        height: 60,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
    },
    buttonName: {
        fontFamily: 'Avenir',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 20,
    },
    selection: {
        color: '#2DB1ED',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        marginLeft: 'auto',
        marginRight: 20,
    },
    overlay: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.2)',
    },
    pickerModal: {
        backgroundColor: '#FFFFFF',
        width: '75%',
        alignSelf: 'center',
        height: 350,
        borderRadius: 25,
        overflow: 'hidden',
    },
    pickerHeader: {
        height: 66,
        justifyContent: 'center',
        borderColor: '#8AA6B5',
        borderBottomWidth: 0.2,
    },
    pickerTitle: {
        color: '#2DB1ED',
        fontSize: 20,
        fontWeight: '800',
        fontFamily: 'Avenir',
        marginLeft: 20,
    },
    pickerWrapper: {
        width: '100%',
        height: 218,
        backgroundColor: '#FFFFFF',
    },
    picker: {
        width: '100%',
        height: 218,
        backgroundColor: '#FFFFFF',
    },
    pickerItem: {
        fontSize: 16,
        color: '#121F38',
        fontFamily: 'Avenir',
        height: 218,
    },
    pickerFooter: {
        width: '100%',
        height: 66,
        borderColor: '#8AA6B5',
        borderTopWidth: 0.2,
        flexDirection: 'row',
    },
    footerBox: {
        width: '50%',
        height: '100%',
        justifyContent: 'center',
    },
    pickerText: {
        justifyContent: 'center',
        alignSelf: 'center',
        fontSize: 18,
        fontFamily: 'Avenir',
        fontWeight: 'bold',
    },
    nameInput: {
        borderWidth: 1,
        borderColor: '#DFE9EF',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        fontFamily: 'Avenir',
        color: '#121F38',
    },
})
