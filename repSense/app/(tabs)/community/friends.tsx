import {View, Text, StyleSheet} from 'react-native'
import React from 'react'

const Friends = () => {
    return (
        <View style = {styles.container}>
            <View style = {styles.friendsPill}>
                <View style = {styles.pillHeader}>
                    <Text style = {styles.headerText}>
                        FRIENDS LEADERBOARD
                    </Text>
                </View>
            </View>
        </View>
    )
}
export default Friends

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#DFE9EF'
    },
    friendsPill: {
        alignSelf: 'center',
        marginTop: 'auto',
        marginBottom: 25,
        backgroundColor: '#F8FCFF',
        height: '80%',
        width: '90%',
        borderRadius: 45,
    },
    pillHeader: {
        width: '100%',
        height: '10%',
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
    filterSelection: {

    }
})