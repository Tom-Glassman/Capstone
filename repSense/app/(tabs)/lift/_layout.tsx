import { View, Text, StyleSheet } from 'react-native'
import React from 'react'
import { Stack } from 'expo-router'

const _Layout = () => {
    return (
        <Stack>
            <Stack.Screen
                name='index'
                options={{
                    headerShown: false,
                }}
            />
        </Stack>
    )
}
export default _Layout

const styles = StyleSheet.create({
    header: {
        justifyContent: 'flex-end',
        width: '100%',
        height: 100,
        backgroundColor: '#DFE9EF',
    },
    title: {
        alignSelf: 'center',
        marginBottom: 10,
        fontSize: 17,
        fontWeight: 'bold',
        fontFamily: 'Avenir',
        color: "#121F38",
    },
})
