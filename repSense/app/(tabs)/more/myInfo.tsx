import { Picker } from "@react-native-picker/picker";
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
//import { Picker } from 'react-native-picker'


const MyInfo = () => {

    {/* Pressables*/}
    const [showBirthYear, setShowBirthYear] = useState(false)
    const [showWeight, setShowWeight] = useState(false)
    const [showHeight, setShowHeight] = useState(false)
    const [showSex, setShowSex] = useState(false)
    const [showPrefferedName, setShowPrefferedName] = useState(false)

    {/* Picker */}
    const [tempVal, setTempVal] = useState("null")
    const [birthYear, setBirthYear] = useState("Enter");
    const [weight, setWeight] = useState("Enter");
    const [height, setHeight] = useState("Enter");
    const [sex, setSex] = useState("Enter");
    const [name, setName] = useState();

    const weightPicker = [];
    for (let i = 1; i <= 500; i++) {
        weightPicker.push(i.toString());
    }
    const heightPicker = [];
    for (let i = 1; i < 8; i++) {
        for (let j = 1; j < 12; j++) {
            heightPicker.push(i.toString() + 'ft ' + j.toString() + 'in');
        }
    }

    return (
        <View className = "flex-1">
            <ScrollView
                showsHorizontalScrollIndicator={true}
                contentContainerStyle = {{
                    minHeight: '100%',
                    paddingBottom: 10,
                }}
            >
                {/* Birth Year*/}
                <Pressable
                    style = {[styles.buttonContainer, {marginTop: 115}]}
                    onPress={() => setShowBirthYear(true)}
                >
                    <Text style = {styles.buttonName}>Birth year</Text>
                    <Text style = {styles.selection}>{birthYear}</Text>
                </Pressable>

                {/* Weight*/}
                <Pressable
                    style = {styles.buttonContainer}
                    onPress={() => setShowWeight(true)}
                >
                    <Text style = {styles.buttonName}>Weight</Text>
                    <Text style = {styles.selection}>{weight}</Text>
                </Pressable>

                {/* Height*/}
                <Pressable
                    style = {styles.buttonContainer}
                    onPress = {() => setShowHeight(true)}
                >
                    <Text style = {styles.buttonName}>Height</Text>
                    <Text style = {styles.selection}>{height}</Text>
                </Pressable>

                {/* Sex */}
                <Pressable
                    onPress={() => {setShowSex(true)}}
                    style = {styles.buttonContainer}>
                    <Text style = {styles.buttonName}>Sex</Text>
                    <Text style = {styles.selection}>{sex}</Text>
                </Pressable>

                {/* Preferred Name*/}
                <View style = {
                    [styles.buttonContainer, {marginTop: 30}]
                }>
                    <Text style = {styles.buttonName}>Preferred Name</Text>
                    <Text style = {styles.selection}>Tom</Text>
                </View>
            </ScrollView>

            {/* Birth Year Modal*/}
            <Modal
                visible = {showBirthYear}
                animationType = "fade"
                transparent={true}
                onRequestClose = {() => setShowBirthYear(false)}
            >
                <View style = {{
                    height: '100%',
                    width: '100%',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.2)'
                }}>
                    <View style = {styles.pickerModal}>
                        <View style = {styles.pickerHeader}>
                            <Text style = {styles.pickerTitle}>
                                Birth year
                            </Text>
                        </View>
                        <Picker
                            selectedValue = {tempVal}
                            onValueChange = {(itemValue, itemIndex) =>
                            setTempVal(itemValue)
                        }>
                            <Picker.Item label = "Select Year" value = "" enabled = {false} />
                            <Picker.Item label = "1999" value = "1999" />
                            <Picker.Item label = "2000" value = "2000" />
                            <Picker.Item label = "2001" value = "2001" />
                            <Picker.Item label = "2002" value = "2002" />
                            <Picker.Item label = "2003" value = "2003" />
                            <Picker.Item label = "2004" value = "2004" />
                            <Picker.Item label = "2005" value = "2005" />
                            <Picker.Item label = "2006" value = "2006" />
                            <Picker.Item label = "2007" value = "2007" />
                            <Picker.Item label = "2008" value = "2008" />
                        </Picker>
                        <View style = {styles.pickerFooter}>
                            <Pressable
                                style ={[styles.footerBox, {borderRightWidth: 0.2}]}
                                onPress = {() => setShowBirthYear(false)}
                            >
                                <Text style = {[styles.pickerText, {color: '#C00000'}]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style = {styles.footerBox}
                                onPress = {() => {
                                    setBirthYear(tempVal);
                                setShowBirthYear(false);
                                }}
                            >
                                <Text style = {[styles.pickerText, {color: '#121F38'}]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Weight Modal */}
            <Modal
                visible = {showWeight}
                animationType = "fade"
                transparent={true}
                onRequestClose = {() => setShowWeight(false)}
            >
                <View style = {{
                    height: '100%',
                    width: '100%',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.2)'
                }}>
                    <View style = {styles.pickerModal}>
                        <View style = {styles.pickerHeader}>
                            <Text style = {styles.pickerTitle}>
                                Weight
                            </Text>
                        </View>
                        <Picker
                            selectedValue = {tempVal}
                            onValueChange = {(itemValue, itemIndex) =>
                                setTempVal(itemValue)
                            }>
                                <Picker.Item label = "Select Weight" value = "" enabled = {false} />
                            {weightPicker.map((item, index) => (
                                <Picker.Item key = {index} label = {item} value = {item} />
                            ))}

                        </Picker>
                        <View style = {styles.pickerFooter}>
                            <Pressable
                                style ={[styles.footerBox, {borderRightWidth: 0.2}]}
                                onPress = {() => setShowWeight(false)}
                            >
                                <Text style = {[styles.pickerText, {color: '#C00000'}]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style = {styles.footerBox}
                                onPress = {() => {
                                    setWeight(tempVal);
                                    setShowWeight(false);
                                }}
                            >
                                <Text style = {[styles.pickerText, {color: '#121F38'}]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Height Modal */}
            <Modal
                visible = {showHeight}
                animationType = "fade"
                transparent={true}
                onRequestClose = {() => setShowHeight(false)}
            >
                <View style = {{
                    height: '100%',
                    width: '100%',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.2)'
                }}>
                    <View style = {styles.pickerModal}>
                        <View style = {styles.pickerHeader}>
                            <Text style = {styles.pickerTitle}>
                                Height
                            </Text>
                        </View>
                        <Picker
                            selectedValue = {tempVal}
                            onValueChange = {(itemValue, itemIndex) =>
                                setTempVal(itemValue)
                            }>
                                <Picker.Item label = "Select Height" value = "" enabled = {false} />
                            {heightPicker.map((item, index) => (
                                <Picker.Item key = {index} label = {item} value = {item} />
                            ))}

                        </Picker>
                        <View style = {styles.pickerFooter}>
                            <Pressable
                                style ={[styles.footerBox, {borderRightWidth: 0.2}]}
                                onPress = {() => setShowHeight(false)}
                            >
                                <Text style = {[styles.pickerText, {color: '#C00000'}]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style = {styles.footerBox}
                                onPress = {() => {
                                    setHeight(tempVal);
                                    setShowHeight(false);
                                }}
                            >
                                <Text style = {[styles.pickerText, {color: '#121F38'}]}>Set</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Sex Modal*/}
            <Modal
                visible = {showSex}
                animationType = "fade"
                transparent={true}
                onRequestClose = {() => setShowSex(false)}
            >
                <View style = {{
                    height: '100%',
                    width: '100%',
                    justifyContent: 'center',
                    backgroundColor: 'rgba(0,0,0,0.2)'
                }}>
                    <View style = {styles.pickerModal}>
                        <View style = {styles.pickerHeader}>
                            <Text style = {styles.pickerTitle}>
                                Sex
                            </Text>
                        </View>
                        <Picker
                    
                            selectedValue = {tempVal}
                            onValueChange = {(itemValue, itemIndex) =>
                                setTempVal(itemValue)
                            }
                            >
                            <Picker.Item label = "Select Sex" value = "" enabled = {false} />
                            <Picker.Item label = "Male" value = "Male" />
                            <Picker.Item label = "Female" value = "Female" />
                            <Picker.Item label = "Prefer not to say" value = "Prefer not to say" />
                        </Picker>
                        <View style = {styles.pickerFooter}>
                            <Pressable
                                style ={[styles.footerBox, {borderRightWidth: 0.2}]}
                                onPress = {() => setShowSex(false)}
                            >
                                <Text style = {[styles.pickerText, {color: '#C00000'}]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style = {styles.footerBox}
                                onPress = {() => {
                                    setSex(tempVal);
                                    setShowSex(false);
                                }}
                            >
                                <Text style = {[styles.pickerText, {color: '#121F38'}]}>Set</Text>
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

    pickerModal: {
        backgroundColor: '#FFFFFF',
        width: '75%',
        alignSelf: 'center',
        height: 350,
        borderRadius: 25,
    },
    pickerHeader: {
        height: '19%',
        justifyContent: 'center',
        borderColor: '#8AA6B5',
        borderBottomWidth: 0.2
    },
    pickerTitle: {
        color: '#2DB1ED',
        fontSize: 20,
        fontWeight: 800,
        fontFamily: 'Avenir',
        marginLeft: 20,
    },
    pickerFooter: {
        width: '100%',
        height: '19%',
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
    }
})