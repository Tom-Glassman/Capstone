import {View, Text, StyleSheet} from 'react-native'
import React from 'react'

const slides = [{
    id: '0',
    image: require('../../../assets/images/RepSense_Logo.png'),

}]

const UserGuideModal = () => {
    return (
        <View
            style = {styles.background}
        >
            <Text style  ={{color: "#FFFFFF"}}>UserGuideModal</Text>
        </View>
    )
}
export default UserGuideModal

const styles = StyleSheet.create({
    background: {
        backgroundColor: '#211F20',
        width: '100%',
        height: '100%',
    }

})